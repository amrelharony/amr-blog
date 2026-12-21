import { describe, expect, it } from "vitest";
import { recommendation, viewMilestone } from "./recommendations";
import type { ArticleCard } from "./types";

describe("cached recommendations", () => {
  it("does not serialize exact views, reactions or irrelevant card data", () => {
    const article: ArticleCard = {
      id: "same", title: "Example", slug: "example", created_at: "2026-05-12T12:00:00Z",
      views: 121, reactions: { heart: 9 }, cover_image: "url",
      tags: [], excerpt: "Only on the first pick", series_name: null,
    };
    const cached = recommendation(article);
    expect(cached).toEqual(recommendation({ ...article, views: 198, reactions: {} }));
    expect(cached.excerpt).toBeUndefined();
    expect(cached.milestone).toBe(100);
    expect(recommendation(article, true).excerpt).toBe(article.excerpt);
    expect(recommendation({ ...article, title: "Edited" })).not.toEqual(cached);
  });

  it("never exaggerates counts, and never displays a positive value for zero", () => {
    expect([0, 1, 4, 5, 10, 39, 123, 586, 1000, NaN, -1].map(viewMilestone))
      .toEqual([0, 1, 2, 5, 10, 20, 100, 500, 1000, 0, 0]);
  });
});
