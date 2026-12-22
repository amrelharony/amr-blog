import { describe, expect, it, vi } from "vitest";
import { SITE, author, articles, community, podcast, publisher, website } from "./community";
import { episodesFromFeed } from "./podcast";
import { GET as sitemap, revalidate } from "@/app/sitemap.xml/route";
import robots from "@/app/robots";
import { reviewDate, reviewLanguages } from "./review-capacity";

vi.mock("@/lib/queries/articles", () => ({
  getAllPublishedForSitemap: async () => [
    { slug: "open-banking", created_at: "2026-01-01", series_name: "Payments & API" },
    { slug: "legacy-systems", created_at: "2025-01-01", series_name: "Payments & API" },
    { slug: "writer's-guide", created_at: "2025-01-02", series_name: "The AI Architect's Playbook" },
  ],
}));

describe("Community search identity", () => {
  it("connects author, publisher, show and articles across production URLs", () => {
    expect(author["@id"]).toBe("https://amrelharony.com/#person");
    expect(community.url).toBe("https://fintechbilinguals.amrelharony.com/");
    expect(podcast.url).toBe(SITE + "/podcast");
    expect(podcast.creator).toEqual(articles.author);
    expect(publisher.founder).toEqual({ "@id": author["@id"] });
    expect(articles.isPartOf).toEqual({ "@id": website["@id"] });
    expect(podcast.publisher).toEqual(articles.publisher);
    for (const item of [website, publisher, articles, podcast]) {
      expect(item["@id"]).toMatch(/^https:\/\/fintechbilinguals\.amrelharony\.com\/#/);
    }
  });

  it("lists canonical content once and excludes search", async () => {
    const response = await sitemap();
    expect(response.headers.get("content-type")).toBe("application/xml");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
    expect(revalidate).toBe(3600);
    const body = await response.text();
    const urls = Array.from(body.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
    expect(robots().sitemap).toBe(SITE + "/sitemap.xml");
    expect(robots()).not.toHaveProperty("host");
    for (const path of ["/podcast", "/archive/2025", "/p/open-banking", "/series/Payments%20%26%20API"]) {
      expect(urls).toContain(SITE + path);
    }
    expect(urls).not.toContain(SITE + "/search");
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("renders escaped XML URLs and places translated links after verified dates", async () => {
    const body = await (await sitemap()).text();
    expect(body.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n')).toBe(true);
    expect(body).toMatch(/<\/urlset>$/);
    expect(body).not.toMatch(/<priority>|<changefreq>/);
    expect(body).toContain(`<url><loc>${SITE}/series/The%20AI%20Architect&apos;s%20Playbook</loc></url>`);
    expect(body).toContain(`<url><loc>${SITE}/p/writer&apos;s-guide</loc></url>`);
    expect(body.match(/<lastmod>/g)).toHaveLength(2);
    expect(body.match(/<xhtml:link /g)).toHaveLength(6);
    for (const url of [reviewLanguages.en, reviewLanguages.ar]) {
      expect(body).toContain(
        `<url><loc>${url}</loc><lastmod>${reviewDate}</lastmod>` +
        `<xhtml:link rel="alternate" hreflang="en" href="${reviewLanguages.en}" />` +
        `<xhtml:link rel="alternate" hreflang="ar" href="${reviewLanguages.ar}" />` +
        `<xhtml:link rel="alternate" hreflang="x-default" href="${reviewLanguages["x-default"]}" /></url>`,
      );
    }
  });

  it("accepts only dated episodes from the show's Spotify feed", () => {
    const link = "https://podcasters.spotify.com/pod/show/amrelharony/episodes/test";
    const item = "<item><title>Test guest</title><link>" + link + "</link><pubDate>Wed, 09 Dec 2026 19:00:00 GMT</pubDate></item>";
    const xml = "<rss><channel><title>Fintech Bilinguals</title>" + item.repeat(2)
      + item.replace(link, "https://example.org/elsewhere") + item.replace("Wed, 09 Dec 2026", "?") + "</channel></rss>";
    expect(episodesFromFeed(xml)).toEqual([{ date: "2026-12-09", title: "Test guest", url: link }]);
    expect(episodesFromFeed("unavailable")).toEqual([]);
  });
});
