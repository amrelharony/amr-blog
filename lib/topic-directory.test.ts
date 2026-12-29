import { directorySize, directorySlice, topicPage } from "./directory";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TagsPage from "@/app/tags/page";
import { topicDirectory, type TopicRow } from "./archive";

const db = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  range: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({ from: () => db }),
}));

const rows = [
  { slug: "credit", tags: ["zero interest", "AI & risk", "banking"] },
  { slug: "trading", tags: ["AI & risk", "auction", "auction", ""] },
  { slug: "untagged", tags: null },
];

describe("Topic directory", () => {
  beforeEach(() => vi.clearAllMocks());

  it("orders topics alphabetically within each destination and links the destination once", () => {
    expect(topicDirectory(rows)).toEqual({
      total: 4,
      shared: [{ tag: "AI & risk", count: 2 }],
      direct: [
        { slug: "trading", label: "auction" },
        { slug: "credit", label: "banking · zero interest" },
      ],
    });
  });

  it("renders crawlable article and collection links before hydration with no extra reads", async () => {
    db.range.mockResolvedValueOnce({ data: rows });
    const html = renderToStaticMarkup(await TagsPage());
    expect(db.select).toHaveBeenCalledWith("slug,tags,category");
    expect(db.eq).toHaveBeenCalledWith("published", true);
    expect(db.range).toHaveBeenCalledTimes(1);
    expect(html).toContain('href="/tag/AI%20%26%20risk"');
    expect(html).toContain('href="/p/credit">banking · zero interest</a>');
    expect(html).toContain('href="/p/trading">auction</a>');
    expect(html).not.toContain('href="/tag/auction"');
    expect(html).not.toContain('href="/p/untagged"');
  });

  it("keeps an empty directory readable", async () => {
    db.range.mockResolvedValueOnce({ data: [] });
    expect(renderToStaticMarkup(await TagsPage())).toContain("No topics yet.");
  });

  it("keeps all topics across paginated directories at archive scale", async () => {
    const articles = Array.from({ length: 3122 }, (_, i): TopicRow => ({
      slug: `article-${i}-`.padEnd(69, "a"),
      tags: [],
    }));
    for (let i = 0; i < 9298; i++) {
      const tag = `topic name ${i}`;
      articles[i % articles.length].tags!.push(tag);
      if (i < 2365) articles[i + 1].tags!.push(tag);
    }
    db.range.mockImplementation((from: number, to: number) => ({ data: articles.slice(from, to + 1) }));
    const html = renderToStaticMarkup(await TagsPage());
    expect(db.range).toHaveBeenCalledTimes(4);
    expect(html).toContain('href="/tags/t"');
    expect(Buffer.byteLength(html)).toBeLessThan(250 * 1024);
    const every = [];
    for (let i = 1; i <= Math.ceil(9298 / directorySize); i++) {
      const slice = topicPage(articles, "t", i === 1 ? undefined : [String(i)])!;
      every.push(...slice.rows);
      expect(slice.topics.total).toBe(slice.rows.length);
      expect(Buffer.byteLength(JSON.stringify(slice.topics))).toBeLessThan(100 * 1024);
    }
    expect(every).toHaveLength(9298);
    expect(new Set(every).size).toBe(9298);
  });

  it("partitions months once and rejects aliases, extra segments and empty pages", () => {
    const rows = Array.from({ length: 493 }, (_, i) => i);
    expect([undefined, ["2"], ["3"]].flatMap(rest => directorySlice(rows, rest)!.rows)).toEqual(rows);
    for (const rest of [["1"], ["02"], ["0"], ["4"], ["2","3"], ["-2"], ["2.0"]]) {
      expect(directorySlice(rows, rest)).toBeNull();
    }
  });
});
