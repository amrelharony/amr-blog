import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/search/route";
import { searchArticles } from "@/lib/queries/articles";

vi.mock("@/lib/queries/articles", () => ({
  searchArticles: vi.fn(),
  matchArticlesByVector: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/lib/queries/microblog", () => ({ searchThoughts: vi.fn().mockResolvedValue([]) }));
vi.mock("@/lib/embeddings", () => ({ embedText: vi.fn().mockResolvedValue([]) }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));

describe("Search API availability", () => {
  it.each([
    ["Bishoy Sawiris", "/podcast/bishoy-sawiris"],
    ["Hesham Abboud", "/podcast#episode-31"],
    ["review capacity", "/review-capacity"],
    ["payment disputes", "/review-capacity"],
    ["مراجعة المدفوعات", "/ar/review-capacity"],
  ])("ranks %s even with no indexed articles", async (term, href) => {
    vi.mocked(searchArticles).mockResolvedValueOnce([]);
    const response = await GET(new NextRequest("https://example.org/api/search?q=" + encodeURIComponent(term)));
    expect((await response.json()).guides[0].href).toBe(href);
  });

  it("preserves the short query health check", async () => {
    const response = await GET(new NextRequest("https://example.org/api/search?q=a"));
    expect(await response.json()).toEqual({ articles: [], thoughts: [], tags: [] });
  });

  it("signals an upstream failure so the feed uses its local filter", async () => {
    vi.mocked(searchArticles).mockRejectedValueOnce(new Error("upstream timeout"));
    const response = await GET(new NextRequest("https://example.org/api/search?q=bank"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "search_unavailable" });
  });

  it("distinguishes a successful search with no matches", async () => {
    vi.mocked(searchArticles).mockResolvedValueOnce([]);
    const response = await GET(new NextRequest("https://example.org/api/search?q=nomatches"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ articles: [], thoughts: [], tags: [] });
  });
});
