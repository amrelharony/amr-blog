import { Children, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ArticlePage, { generateMetadata } from "@/app/p/[slug]/page";
import { generateMetadata as tagMetadata } from "@/app/tag/[tag]/page";
import { GET as jsonFeed } from "@/app/feed.json/route";
import { GET as rssFeed } from "@/app/feed.xml/route";
import { GET as sitemap } from "@/app/sitemap.xml/route";
import { author, SITE } from "./community";
import { reviewDate, reviewLanguages } from "./review-capacity";

// The published date belongs to the article. Later row writes can include engagement.
const article = {
  id: "1",
  title: "The Chinese Housing Paradox",
  slug: "the-chinese-housing-paradox-empty-homes-high-prices",
  created_at: "2023-10-31T06:30:00+00:00",
  updated_at: "2026-12-15T14:44:33.430068+00:00",
  content: "Article text",
  excerpt: "An introduction",
  tags: ["housing paradox"],
  category: "Business",
  views: 3,
};
const path = "/p/" + article.slug;
const url = SITE + path;

// Next bundles a React that has ViewTransition. The npm one these tests run on doesn't yet.
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return { ...react, ViewTransition: react.Fragment };
});
vi.mock("@/lib/queries/articles", () => ({
  getArticleBySlug: async () => article,
  getArticlesByTag: async () => [article],
  getReadNextAndRelated: async () => ({ readNext: null, related: [] }),
  getAllPublishedForSitemap: async () => [article],
}));
vi.mock("@/lib/supabase/browser", () => ({ getBrowserClient: () => ({}) }));
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({
    from: () => ({
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      limit: async () => ({ data: [article], error: null }),
    }),
  }),
}));

describe("Public article discovery", () => {
  it("keeps publication and authorship on the canonical page without implying an edit", async () => {
    const params = Promise.resolve({ slug: article.slug });
    const metadata = await generateMetadata({ params });
    expect(metadata.alternates?.canonical).toBe(path);
    expect(metadata.openGraph).toMatchObject({ publishedTime: article.created_at, url: path });
    expect(metadata.openGraph).not.toHaveProperty("modifiedTime");
    const page = await ArticlePage({ params });
    const scripts = Children.toArray(page.props.children).flatMap(child => {
      if (!isValidElement<{ dangerouslySetInnerHTML: { __html: string } }>(child) || child.type !== "script") return [];
      return [JSON.parse(child.props.dangerouslySetInnerHTML.__html)];
    });
    const post = scripts.find(item => item["@type"] === "BlogPosting");
    expect(post).toMatchObject({ url, datePublished: article.created_at, author: { "@id": author["@id"] } });
    expect(post).not.toHaveProperty("dateModified");
  });

  it("uses the category in both trails when the first tag is noindex, keeping topic navigation", async () => {
    const tag = article.tags[0];
    const metadata = await tagMetadata({ params: Promise.resolve({ tag }) });
    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    const html = renderToStaticMarkup(await ArticlePage({ params: Promise.resolve({ slug: article.slug }) }));
    expect(html).toContain('href="/category/business">Business</a>');
    expect(html).toContain(`"name":"Business","item":"${SITE}/category/business"`);
    expect(html).not.toContain("/tag/" + encodeURIComponent(tag));
    expect(html).toContain(tag);
    expect(html).toContain('href="/tags">Browse topics');
  });

  it("keeps published articles discoverable and retains verified exercise dates", async () => {
    const body = await (await sitemap()).text();
    expect(body).toContain(`<url><loc>${url}</loc></url>`);
    expect(body).not.toContain("/series");
    for (const language of ["en", "ar"] as const) {
      expect(body).toContain(`<loc>${reviewLanguages[language]}</loc><lastmod>${reviewDate}</lastmod>`);
    }
  });

  it("preserves the same publication instant in both feeds", async () => {
    const json = await (await jsonFeed()).json();
    expect(json.items[0]).toMatchObject({ url, date_published: "2023-10-31T06:30:00.000Z" });
    expect(json.items[0]).not.toHaveProperty("date_modified");
    const rss = await (await rssFeed()).text();
    expect(rss).toContain("<link>" + url + "</link>");
    expect(rss).toContain("<pubDate>Tue, 31 Oct 2023 06:30:00 GMT</pubDate>");
  });
});
