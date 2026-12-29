// Pure helpers for the server-backed full-text search (no Supabase, no DOM —
// fully unit-testable). The actual queries live in lib/queries/*; the route
// handler at app/api/search wires both together.
//
// Articles are matched on `search_vector`, a stored tsvector with a GIN index that a
// trigger keeps current. Thoughts are few, so they are matched on their plain text.

export interface SearchResultArticle {
  type: "article";
  slug: string;
  title: string;
  excerpt: string;
  snippet: string;
  tags: string[];
  created_at: string;
  views: number;
}

export interface SearchResultThought {
  type: "thought";
  id: string;
  snippet: string;
  created_at: string;
}

export interface GuideHit {
  type: "episode" | "case";
  title: string;
  detail: string;
  href: string;
  label: string;
  lang: "en" | "ar";
}

export interface SearchResponse {
  guides?: GuideHit[];
  articles: SearchResultArticle[];
  thoughts: SearchResultThought[];
  tags: string[];
}

export const EMPTY_SEARCH_RESPONSE: SearchResponse = { articles: [], thoughts: [], tags: [] };

/**
 * Make a raw query safe to embed in a PostgREST `.or()` filter string, where
 * commas separate conditions, parens group them, and double quotes delimit
 * values — unescaped they corrupt the filter. websearch_to_tsquery itself is
 * safe with arbitrary input on the Postgres side.
 */
export function sanitizeSearchQuery(raw: string): string {
  return raw
    .replace(/[,()"\\]/g, " ")
    .replace(/[\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .trim();
}

/** Lowercased word terms of a sanitized query, for ranking and highlighting. */
export function queryTerms(q: string): string[] {
  return q.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Tests for a term at the start of a word. Searching "ai" must not count "Retail" or
 * "Supply chain" as hits, so short terms have to be the whole word as well.
 */
function wordTest(term: string): (text: string) => boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const end = term.length < 4 ? "(?![\\p{L}\\p{N}])" : "";
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}${end}`, "iu");
  return (text) => re.test(text);
}

interface RankableArticle {
  title: string;
  excerpt: string | null;
  content: string | null;
  tags: string[] | null;
  views: number | null;
  created_at: string;
}

/**
 * Rank matched rows in TS — PostgREST can't ORDER BY ts_rank without an RPC
 * (a migration), and result sets are tiny. Field weights: title 8, tag 4,
 * excerpt 2, body 1 per matched term; views then recency break ties.
 */
export function rankSearchResults<T extends RankableArticle>(rows: T[], q: string): T[] {
  const tests = queryTerms(q).map(wordTest);
  // Score once per row, not per comparison: `content` can be tens of KB.
  const scored = rows.map((a) => {
    let s = 0;
    for (const has of tests) {
      if (has(a.title)) s += 8;
      if ((a.tags || []).some(has)) s += 4;
      if (has(a.excerpt || "")) s += 2;
      if (has(a.content || "")) s += 1;
    }
    return { a, s };
  });
  return scored
    .sort(
      (x, y) =>
        y.s - x.s ||
        (y.a.views || 0) - (x.a.views || 0) ||
        y.a.created_at.localeCompare(x.a.created_at),
    )
    .map((x) => x.a);
}

/** Crude markdown → plain text (good enough for snippet display). */
export function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[!(?:NOTE|TIP|WARNING|DANGER|IMPORTANT|CAUTION|QUOTE)\]/gi, " ")
    // Bounded inner classes ({0,512}/{0,2048}/{1,2048}): an unbounded [^\]]*/[^>]+ over
    // a long run of '[' or '<' backtracks quadratically, and this runs on the FULL body
    // for every /api/search hit. buildSnippet also pre-truncates as the primary bound.
    .replace(/!\[([^\]]{0,512})\]\([^)]{0,2048}\)/g, "$1")
    .replace(/\[([^\]]{0,512})\]\([^)]{0,2048}\)/g, "$1")
    .replace(/<[^>]{1,2048}>/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_~`|]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Plain-text window of ~len chars around the first term hit, with ellipses.
 * Falls back to the document head when no term matches the stripped text.
 */
export function buildSnippet(content: string, q: string, len = 160): string {
  // Truncate before stripping: a snippet needs only a small window, and stripMarkdown
  // runs several regexes over the whole body — capping the input bounds /api/search
  // CPU so a pathological body can't burn seconds per (cache-bypassing) query.
  const text = stripMarkdown((content || "").slice(0, 20000));
  if (!text) return "";
  const lower = text.toLowerCase();
  let hit = -1;
  for (const term of queryTerms(q)) {
    const i = lower.indexOf(term);
    if (i !== -1 && (hit === -1 || i < hit)) hit = i;
  }
  let start = hit === -1 ? 0 : Math.max(0, hit - Math.floor(len / 4));
  let end = Math.min(text.length, start + len);
  // Don't slice through a surrogate pair — a lone surrogate renders as U+FFFD (�). If the
  // window starts on a low surrogate, its high half was already excluded, so skip it; if it
  // ends just after a high surrogate, its low half is excluded, so drop the high half too.
  const isLow = (c: number) => c >= 0xdc00 && c <= 0xdfff;
  const isHigh = (c: number) => c >= 0xd800 && c <= 0xdbff;
  if (start > 0 && isLow(text.charCodeAt(start))) start++;
  if (end < text.length && isHigh(text.charCodeAt(end - 1))) end--;
  let out = text.slice(start, end).trim();
  if (start > 0) out = "…" + out;
  if (end < text.length) out = out + "…";
  return out;
}

/**
 * Reciprocal-rank fusion of two ranked lists (full-text + vector arms of
 * hybrid search). Standard RRF: score(item) = Σ 1/(k + rank); items present
 * in both lists rise. Stable for k=60 (the conventional constant).
 */
export function fuseResults<T>(
  a: T[],
  b: T[],
  key: (x: T) => string,
  limit = 12,
  k = 60,
): T[] {
  const scores = new Map<string, { item: T; score: number }>();
  for (const [list, weight] of [
    [a, 1],
    [b, 1],
  ] as [T[], number][]) {
    list.forEach((item, rank) => {
      const id = key(item);
      const cur = scores.get(id);
      const s = weight / (k + rank + 1);
      if (cur) cur.score += s;
      else scores.set(id, { item, score: s });
    });
  }
  return [...scores.values()]
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((x) => x.item);
}

/** Tag names from matched articles that themselves match the query, unique, capped. */
export function matchedTags(rows: { tags: string[] | null }[], q: string, max = 6): string[] {
  const tests = queryTerms(q).map(wordTest);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of rows) {
    for (const tag of row.tags || []) {
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      if (tests.some((has) => has(tag))) {
        seen.add(key);
        out.push(tag);
        if (out.length >= max) return out;
      }
    }
  }
  return out;
}
