import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SeriesPage, { generateMetadata } from "@/app/series/[name]/page";
import { getSeriesSiblings } from "@/lib/queries/articles";

const db = vi.hoisted(() => ({
  data: [
    { id: "a", slug: "start", title: "First topic", series_order: 0,
      excerpt: "Look at <risk> & cost. #Tech #AI", created_at: "2026-03-15T10:00:00Z" },
    { id: "b", slug: "second", title: "Next topic", series_order: 0,
      excerpt: "Measure what changed.", created_at: "2026-03-16T10:00:00Z" },
  ],
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
}));

vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({ from: () => db }),
}));

const params = Promise.resolve({ name: "Risk%2520%2526%2520AI" });

describe("Series discovery", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exposes ordered links, publication dates and escaped excerpts in initial HTML", async () => {
    const html = renderToStaticMarkup(await SeriesPage({ params }));
    expect(db.select).toHaveBeenCalledTimes(1);
    expect(db.eq).toHaveBeenCalledWith("published", true);
    expect(db.eq).toHaveBeenCalledWith("series_name", "Risk & AI");
    expect(db.order.mock.calls.map(([column]) => column)).toEqual(["series_order", "created_at", "id"]);
    expect(html).toContain('href="/p/start"');
    expect(html.indexOf('href="/p/start"')).toBeLessThan(html.indexOf('href="/p/second"'));
    expect(html).toContain("Part 1 of 2");
    expect(html).toContain("Part 2 of 2");
    expect(html).toContain("2026-03-15T10:00:00.000Z");
    expect(html).toContain("Look at &lt;risk&gt; &amp; cost.");
    expect(html).toContain("Measure what changed.");
    expect(html).not.toContain("#Tech");
  });

  it("uses the series URL for search and sharing, encoded only once", async () => {
    const meta = await generateMetadata({ params });
    expect(meta.alternates?.canonical).toBe("/series/Risk%20%26%20AI");
    expect(meta.openGraph?.url).toBe(meta.alternates?.canonical);
    expect(meta.description).toContain("Look at <risk> & cost.");
  });

  it("keeps one-part readers on a useful landing page and omits an empty preview", async () => {
    db.order.mockReturnValueOnce(db).mockReturnValueOnce(db)
      .mockReturnValueOnce({ data: [{ ...db.data[0], excerpt: null }] });
    const html = renderToStaticMarkup(await SeriesPage({ params }));
    expect(html).toContain("1 article by");
    expect(html).toContain("First topic");
    expect(html).not.toContain("Part 1 of 1");
    expect(html).not.toContain("<p></p>");
  });

  it("keeps the smaller projection for previous and next links on article pages", async () => {
    await getSeriesSiblings("Risk & AI");
    expect(db.select).toHaveBeenCalledWith("id,title,slug,series_order");
    expect(db.order.mock.calls.map(([column]) => column)).toEqual(["series_order", "created_at", "id"]);
  });
});
