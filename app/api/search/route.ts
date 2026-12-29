// Full-text search endpoint backing FeedSearch and the command palette.
// Anonymous + RLS-safe (cookie-less public client), so responses are CDN
// cacheable. GET route handlers are dynamic by default (Next 15+); freshness
// is controlled purely by the Cache-Control header below.
import { NextRequest } from "next/server";
import { searchArticles, matchArticlesByVector } from "@/lib/queries/articles";
import { searchThoughts } from "@/lib/queries/microblog";
import { categoryByLabel } from "@/lib/categories";
import { searchGuides } from "@/lib/guide-search";
import { embedText } from "@/lib/embeddings";
import { createIpWindow, clientIpFrom } from "@/lib/rate-limit/ip-window";
import { logEvent } from "@/lib/log";
import {
  EMPTY_SEARCH_RESPONSE,
  buildSnippet,
  fuseResults,
  matchedTags,
  sanitizeSearchQuery,
  type SearchResponse,
} from "@/lib/search";

// Optional semantic arm (SEARCH_HYBRID=1): embed the query, pull vector
// neighbours, and fuse with the full-text ranking. Fails open to FTS-only on
// any error (embeddings unconfigured, migration not applied, timeouts).
async function vectorArm(q: string, limit: number) {
  if (process.env.SEARCH_HYBRID !== "1") return [];
  try {
    const vector = await embedText(q);
    return await matchArticlesByVector(vector, limit);
  } catch (e) {
    console.error("[api/search] vector arm fail-open:", e instanceof Error ? e.message : e);
    return [];
  }
}

export const runtime = "nodejs";

const CACHE_OK = "public, s-maxage=60, stale-while-revalidate=300";

// Per-IP backstop against cache-busting floods (unique q= strings bypass the
// CDN). In-memory/per-instance by design — see lib/rate-limit/ip-window.ts.
const limiter = createIpWindow({ limit: 60, windowMs: 60_000 });

function json(body: SearchResponse, cacheControl: string) {
  return Response.json(body, { headers: { "Cache-Control": cacheControl } });
}

export async function GET(request: NextRequest) {
  const ip = clientIpFrom(request.headers);
  const gate = limiter.check(ip);
  if (!gate.allowed) {
    logEvent("search.rate_limited", { ip });
    return Response.json(
      { error: "rate_limited" },
      {
        status: 429,
        // no-store is critical: a cached 429 would poison the shared CDN entry.
        headers: { "Retry-After": String(gate.retryAfterSec), "Cache-Control": "no-store" },
      },
    );
  }

  const q = sanitizeSearchQuery(request.nextUrl.searchParams.get("q") || "");
  if (q.length < 2) return json(EMPTY_SEARCH_RESPONSE, CACHE_OK);
  // Optional category narrowing (used by /search). Unknown labels → no filter.
  const rawCat = request.nextUrl.searchParams.get("category") || "";
  const category = categoryByLabel(rawCat)?.label ?? null;

  const guides = category && category !== "Fintech" ? [] : searchGuides(q);
  try {
    const [articleRows, thoughtRows, vecRows] = await Promise.all([
      searchArticles(q, 12, category),
      searchThoughts(q),
      vectorArm(q, 12),
    ]);
    let ranked = articleRows;
    if (vecRows.length > 0) {
      const vecFiltered = category ? vecRows.filter((v) => v.category === category) : vecRows;
      ranked = fuseResults(ranked, vecFiltered, (a) => a.slug, 12);
    }
    return json(
      {
        ...(guides.length ? { guides } : {}),
        articles: ranked.map((a) => ({
          type: "article" as const,
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt || "",
          snippet: buildSnippet(a.content, q),
          tags: a.tags || [],
          created_at: a.created_at,
          views: a.views || 0,
        })),
        thoughts: thoughtRows.map((t) => ({
          type: "thought" as const,
          id: t.id,
          snippet: buildSnippet(t.content, q),
          created_at: t.created_at,
        })),
        tags: matchedTags(ranked, q),
      },
      CACHE_OK,
    );
  } catch (e) {
    // A failed upstream query is different from a successful search with no hits.
    logEvent("search.unavailable", { reason: e instanceof Error ? e.name : "query_failed" });
    if (guides.length && q.includes(" ")) return json({ ...EMPTY_SEARCH_RESPONSE, guides }, "no-store");
    return Response.json({ error: "search_unavailable" }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
}
