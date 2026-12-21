import { describe, it, expect } from "vitest";
import { articleCrumbs, categoryCrumbs, breadcrumbJsonLd } from "./breadcrumbs";
import { CATEGORIES } from "./categories";

const site = "https://blog.example.com";

describe("articleCrumbs", () => {
  const article = { title: "My Post", slug: "my-post", tags: ["national semiconductor"] };

  it.each(CATEGORIES)("uses the canonical $label trail before the year or first tag", category => {
    const crumbs = articleCrumbs({
      ...article, category: ` ${category.label.toUpperCase()} `, created_at: "2026-06-14",
    }, site);
    expect(crumbs).toEqual([
      ...categoryCrumbs(category, site),
      { name: "My Post", item: `${site}/p/my-post` },
    ]);
    expect(crumbs[1]).toEqual({ name: category.label, item: `${site}/category/${category.slug}` });
  });

  it.each([null, "", "Unknown"])("falls back to the UTC archive for category %s", category => {
    const crumbs = articleCrumbs({ ...article, category, created_at: "2026-01-01T00:15:00+02:00" }, site);
    expect(crumbs[1]).toEqual({ name: "2025 Archive", item: `${site}/archive/2025` });
    expect(breadcrumbJsonLd(crumbs).itemListElement[1]).toMatchObject({ ...crumbs[1], position: 2 });
  });

  it.each([null, "", "invalid"])("omits the parent if the date is unusable (%s)", date => {
    expect(articleCrumbs({ ...article, created_at: date }, site)).toEqual([
      { name: "Home", item: site },
      { name: "My Post", item: `${site}/p/my-post` },
    ]);
  });
});

describe("categoryCrumbs", () => {
  it("builds Home → category hub", () => {
    expect(categoryCrumbs({ label: "Fintech", slug: "fintech" }, site)).toEqual([
      { name: "Home", item: site },
      { name: "Fintech", item: `${site}/category/fintech` },
    ]);
  });
});

describe("breadcrumbJsonLd", () => {
  it("numbers positions 1..n and preserves names/items", () => {
    const ld = breadcrumbJsonLd([
      { name: "Home", item: site },
      { name: "Post", item: `${site}/p/post` },
    ]);
    expect(ld["@type"]).toBe("BreadcrumbList");
    expect(ld.itemListElement.map((e) => e.position)).toEqual([1, 2]);
    expect(ld.itemListElement[1]).toMatchObject({ name: "Post", item: `${site}/p/post` });
  });
});
