import { cache } from "react";
import type { TopicRow } from "@/lib/archive";
import { createPublicClient } from "@/lib/supabase/public";
import { rankRelated } from "@/lib/ranking";
import { rankSearchResults, sanitizeSearchQuery } from "@/lib/search";
import type { Article, ArticleCard } from "@/lib/types";

const CARD_COLUMNS =
  "id,title,slug,excerpt,created_at,tags,views,reactions,cover_image,series_name,category";

/**
 * Build a quoted Postgres text-array literal for `.contains()`.
 *
 * postgrest-js serializes the ARRAY form as `cs.{a,b}` by raw `value.join(",")`
 * (postgrest-js `contains()`), with no quoting — so a tag is NOT parameterized the
 * way the call sites used to assume. A tag containing a comma silently became two
 * array elements ("has both tags" instead of the one literal tag), and a `{`/`}`
 * produced a malformed array literal that PostgREST rejects — surfacing as a 500 on
 * a public feed URL. Passing a STRING instead makes postgrest-js emit it verbatim,
 * so we do the quoting ourselves: wrap in double quotes, backslash-escape `\` and `"`.
 */
export function pgTextArrayLiteral(values: string[]): string {
  return `{${values.map((v) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")}}`;
}

/** Published articles for the feed, newest first (range-paged for load-more). */
export async function getFeedArticles(limit = 50, offset = 0): Promise<ArticleCard[]> {
  const sb = createPublicClient();
  const { data, error } = await sb
    .from("longform_articles")
    .select(CARD_COLUMNS)
    .eq("published", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false }) // stable tiebreaker so offset paging can't skip/dupe on tied dates
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data ?? []) as ArticleCard[];
}

// Explicit column list (not "*") so heavyweight non-render columns — notably
// the 384-float `embedding` vector — never ride along on every article render.
const ARTICLE_COLUMNS =
  "id,created_at,title,slug,excerpt,content,cover_image,tags,category," +
  "source_url,published,views,reactions,scheduled_at,linkedin_posted,series_name," +
  "series_order,tldr,pdf_url,pdf_name";

/**
 * One published article by slug, or null.
 *
 * Wrapped in React `cache` because generateMetadata and the page both call it in
 * one render. Next merges identical fetches only while they carry no AbortSignal,
 * and the public client's timeout (lib/supabase/public.ts) puts one on every
 * request. Without this, every article render would read the full row twice.
 */
export const getArticleBySlug = cache(async (slug: string): Promise<Article | null> => {
  const sb = createPublicClient();
  const { data, error } = await sb
    .from("longform_articles")
    .select(ARTICLE_COLUMNS)
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as Article) ?? null;
});

/**
 * Prebuild the recent feed and popular older links, not the entire archive on
 * every release. Both windows are bounded and have deterministic tiebreakers.
 * Unlisted posts still render on first request. Discovery and the sitemap use
 * the separate, exhaustive queries below.
 */
export async function getPrebuiltArticleSlugs(): Promise<string[]> {
  const sb = createPublicClient();
  async function windowBy(field: "created_at" | "views", count: number) {
    const { data, error } = await sb
      .from("longform_articles")
      .select("slug")
      .eq("published", true)
      .order(field, { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(count);
    if (error) throw error;
    return (data ?? []).map(row => row.slug as string);
  }
  const [newest, popular] = await Promise.all([windowBy("created_at", 192), windowBy("views", 128)]);
  return [...new Set([...newest, ...popular])];
}

// PostgREST caps a single response at ~1000 rows, so anything that must cover
// the whole table (the sitemap, archives and indexes) must page explicitly.
const PG_PAGE = 1000;

/** Every published article's sitemap fields (slug/date), paged past the cap. */
export async function getAllPublishedForSitemap(): Promise<
  Pick<ArticleCard, "slug" | "created_at" | "series_name">[]
> {
  const sb = createPublicClient();
  const out: Pick<ArticleCard, "slug" | "created_at" | "series_name">[] = [];
  for (let from = 0; from < 200000; from += PG_PAGE) {
    const { data, error } = await sb
      .from("longform_articles")
      .select("slug,created_at,series_name")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PG_PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as Pick<ArticleCard, "slug" | "created_at" | "series_name">[];
    out.push(...rows);
    if (rows.length < PG_PAGE) break;
  }
  return out;
}

/** Every published article's archive fields (slug/title/date/category), paged past the cap. */
export async function getAllPublishedForArchive(): Promise<
  Pick<ArticleCard, "slug" | "title" | "created_at" | "category">[]
> {
  const sb = createPublicClient();
  const out: Pick<ArticleCard, "slug" | "title" | "created_at" | "category">[] = [];
  for (let from = 0; from < 200000; from += PG_PAGE) {
    const { data, error } = await sb
      .from("longform_articles")
      .select("slug,title,created_at,category")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PG_PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as Pick<ArticleCard, "slug" | "title" | "created_at" | "category">[];
    out.push(...rows);
    if (rows.length < PG_PAGE) break;
  }
  return out;
}

/** Every published article's tags and category (for the /tags index), paged past the cap. */
export async function getAllPublishedTagRows(): Promise<TopicRow[]> {
  const sb = createPublicClient();
  const out: TopicRow[] = [];
  for (let from = 0; from < 200000; from += PG_PAGE) {
    const { data, error } = await sb
      .from("longform_articles")
      .select("slug,tags,category")
      .eq("published", true)
      .order("id", { ascending: true })
      .range(from, from + PG_PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as TopicRow[];
    out.push(...rows);
    if (rows.length < PG_PAGE) break;
  }
  return out;
}

/** series_name/date pairs of all published series parts (for the /series index), paged. */
export async function getAllSeriesRows(): Promise<
  { series_name: string | null; created_at: string }[]
> {
  const sb = createPublicClient();
  const out: { series_name: string | null; created_at: string }[] = [];
  for (let from = 0; from < 200000; from += PG_PAGE) {
    const { data, error } = await sb
      .from("longform_articles")
      .select("series_name,created_at")
      .eq("published", true)
      .not("series_name", "is", null)
      .order("id", { ascending: true })
      .range(from, from + PG_PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as { series_name: string | null; created_at: string }[];
    out.push(...rows);
    if (rows.length < PG_PAGE) break;
  }
  return out;
}

/**
 * Related articles: nearest by embedding (db/migrations/0011) when the article has
 * one, otherwise tag overlap over the 20 most recent.
 *
 * The embedding is read first and passed to match_articles. match_related_articles
 * does both in one call, but Postgres can't use the vector index for its join: it
 * compared all 3,000 articles, 1.4 s a page against 0.5 s this way, and some pages
 * hit the 3 s limit and fell back to tags.
 */
export async function getRelatedArticles(
  article: {
    id: string;
    tags: string[];
  },
  n = 4,
): Promise<ArticleCard[]> {
  const sb = createPublicClient();

  try {
    const { data: source } = await sb
      .from("longform_articles")
      .select("embedding")
      .eq("id", article.id)
      .maybeSingle();
    if (source?.embedding) {
      // One extra, because the nearest article is the article itself.
      const { data, error } = await sb.rpc("match_articles", {
        p_embedding: source.embedding,
        p_count: n + 1,
      });
      const near = ((data ?? []) as ArticleCard[]).filter((a) => a.id !== article.id).slice(0, n);
      if (!error && near.length > 0) return near;
    }
  } catch {
    /* fall through to tag ranking */
  }

  const { data, error } = await sb
    .from("longform_articles")
    .select(CARD_COLUMNS)
    .eq("published", true)
    .neq("id", article.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return rankRelated((data ?? []) as ArticleCard[], article.tags || [], n);
}

/**
 * "Read next" pick + related grid from ONE ranked pool: the top pick becomes
 * the prominent Read-next card, the rest feed the related grid. Kept as a
 * single seam so semantic (vector) ranking can replace the pool without
 * touching the article page.
 */
export async function getReadNextAndRelated(article: {
  id: string;
  tags: string[];
}): Promise<{ readNext: ArticleCard | null; related: ArticleCard[] }> {
  const ranked = await getRelatedArticles(article, 5);
  return { readNext: ranked[0] ?? null, related: ranked.slice(1) };
}

/** ArticleCard plus the markdown body — used server-side to build search snippets. */
export type SearchableArticle = ArticleCard & { content: string };

// How many cards each half of a search may return for ranking.
const SEARCH_WINDOW = 100;

/**
 * Full-text search over title, excerpt and body, best match first.
 *
 * `search_vector` is a stored, GIN-indexed tsvector that a trigger keeps current.
 * Matching on it takes about 20 ms. Matching on the plain columns made Postgres
 * parse all 3,000 bodies again for every search: over 2 s, close enough to the
 * anon role's 3 s limit that some searches failed.
 *
 * PostgREST can't order by ts_rank, so a common word ("strategy" is in 1,100
 * articles) needs a window. The newest matches alone would leave out older articles
 * with the word in their title, which should come first, so those are read as well.
 * Bodies are only needed for the snippets, so only the final `limit` rows carry one.
 */
export async function searchArticles(
  q: string,
  limit = 12,
  category?: string | null,
): Promise<SearchableArticle[]> {
  q = sanitizeSearchQuery(q);
  if (!q) return [];
  const sb = createPublicClient();
  const matching = (column: "search_vector" | "title") => {
    let query = sb
      .from("longform_articles")
      .select(CARD_COLUMNS)
      .eq("published", true)
      .textSearch(column, q, { type: "websearch", config: "english" });
    if (category) query = query.eq("category", category);
    // LIMIT without ORDER BY would leave the selection to heap order.
    return query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(SEARCH_WINDOW);
  };
  // After some hours without a search the index and the rows have to come from disk, and
  // that can pass the anon role's 3 s limit. By then they are in memory, so asking once
  // more is quick. 57014 is Postgres's code for a cancelled statement.
  const patiently = async (column: "search_vector" | "title") => {
    const first = await matching(column);
    return first.error?.code === "57014" ? await matching(column) : first;
  };
  const [inTitle, anywhere] = await Promise.all([patiently("title"), patiently("search_vector")]);
  if (inTitle.error) throw inTitle.error;
  if (anywhere.error) throw anywhere.error;

  // Postgres also matches word forms ("banks" finds "Bank"), which the ranking can't
  // see, so the title matches go first as a group.
  const titled = ((inTitle.data ?? []) as ArticleCard[]).map((a) => ({ ...a, content: "" }));
  const seen = new Set(titled.map((a) => a.id));
  const rest = ((anywhere.data ?? []) as ArticleCard[])
    .filter((a) => !seen.has(a.id))
    .map((a) => ({ ...a, content: "" }));
  const best = [...rankSearchResults(titled, q), ...rankSearchResults(rest, q)].slice(0, limit);
  if (best.length === 0) return [];

  // Without the bodies the snippets fall back to the excerpts, so a failure here
  // is not worth losing the results for.
  const { data: bodies } = await sb
    .from("longform_articles")
    .select("id,content")
    .in("id", best.map((a) => a.id));
  const content = new Map((bodies ?? []).map((row) => [row.id as string, row.content as string | null]));
  return best.map((a) => ({ ...a, content: content.get(a.id) ?? "" }));
}

/**
 * Vector-similarity hits for the hybrid search arm (match_articles RPC from
 * db/migrations/0011). Rows carry no content (snippets fall back to excerpts).
 */
export async function matchArticlesByVector(
  vector: number[],
  limit = 12,
): Promise<SearchableArticle[]> {
  const sb = createPublicClient();
  const { data, error } = await sb.rpc("match_articles", {
    p_embedding: JSON.stringify(vector),
    p_count: limit,
  });
  if (error) throw error;
  return ((data ?? []) as ArticleCard[]).map(
    (a) => ({ ...a, content: "" }) as SearchableArticle,
  );
}

/** Published articles in a category, newest first — range-paged for archives. */
export async function getArticlesByCategory(
  category: string,
  limit = 24,
  offset = 0,
): Promise<ArticleCard[]> {
  const sb = createPublicClient();
  const { data, error } = await sb
    .from("longform_articles")
    .select(CARD_COLUMNS)
    .eq("published", true)
    .eq("category", category)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false }) // stable tiebreaker so offset paging can't skip/dupe on tied dates
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data ?? []) as ArticleCard[];
}

/** Exact count of published articles in a category (for pagination + JSON-LD). */
export async function getCategoryCount(category: string): Promise<number> {
  const sb = createPublicClient();
  const { count, error } = await sb
    .from("longform_articles")
    .select("id", { count: "exact", head: true })
    .eq("published", true)
    .eq("category", category);
  if (error) throw error;
  return count ?? 0;
}

/** Published articles carrying a given tag, newest first — range-paged for archives. */
export async function getArticlesByTag(
  tag: string,
  limit = 24,
  offset = 0,
): Promise<ArticleCard[]> {
  const sb = createPublicClient();
  const { data, error } = await sb
    .from("longform_articles")
    .select(CARD_COLUMNS)
    .eq("published", true)
    .contains("tags", pgTextArrayLiteral([tag]))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false }) // stable tiebreaker so offset paging can't skip/dupe on tied dates
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data ?? []) as ArticleCard[];
}

/** Exact count of published articles carrying a given tag (for pagination + count). */
export async function getTagCount(tag: string): Promise<number> {
  const sb = createPublicClient();
  const { count, error } = await sb
    .from("longform_articles")
    .select("id", { count: "exact", head: true })
    .eq("published", true)
    .contains("tags", pgTextArrayLiteral([tag]));
  if (error) throw error;
  return count ?? 0;
}

export interface SeriesSibling {
  id: string;
  title: string;
  slug: string;
  series_order: number;
}

const SERIES_COLUMNS = "id,title,slug,series_order";

/** Keep article navigation and the series landing page in the same reading order. */
async function orderedSeries<T extends SeriesSibling>(seriesName: string, columns: string): Promise<T[]> {
  const sb = createPublicClient();
  const { data, error } = await sb
    .from("longform_articles")
    .select(columns)
    .eq("published", true)
    .eq("series_name", seriesName)
    // created_at (then id) breaks ties: the editor defaults every part to
    // series_order = 0, and without a stable tiebreaker Postgres row order is
    // unspecified, so "Part N of M" and prev/next nav could swap between ISR builds.
    .order("series_order", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as T[];
}

export function getSeriesSiblings(seriesName: string) {
  return orderedSeries<SeriesSibling>(seriesName, SERIES_COLUMNS);
}

type SeriesPart = SeriesSibling & Pick<Article, "excerpt" | "created_at">;

// Metadata and page share a single read. Only the directory needs these extra fields.
export const getSeriesParts = cache((seriesName: string) =>
  orderedSeries<SeriesPart>(seriesName, `${SERIES_COLUMNS},excerpt,created_at`),
);
