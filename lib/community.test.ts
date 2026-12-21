import { describe, expect, it, vi } from "vitest";
import { SITE, author, blog, community, podcast, publisher, website } from "./community";
import { episodesFromFeed } from "./podcast";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { reviewLanguages } from "./review-capacity";

vi.mock("@/lib/queries/articles", () => ({
  getAllPublishedForSitemap: async () => [
    { slug: "open-banking", created_at: "2026-01-01", series_name: "Payments & API" },
    { slug: "legacy-systems", created_at: "2025-01-01", series_name: "Payments & API" },
  ],
}));

describe("Community search identity", () => {
  it("connects author, publisher, show and articles across production URLs", () => {
    expect(author["@id"]).toBe("https://amrelharony.com/#person");
    expect(community.url).toBe("https://fintechbilinguals.amrelharony.com/");
    expect(podcast.url).toBe(SITE + "/podcast");
    expect(podcast.creator).toEqual(blog.author);
    expect(publisher.founder).toEqual({ "@id": author["@id"] });
    expect(blog.isPartOf).toEqual({ "@id": website["@id"] });
    expect(podcast.publisher).toEqual(blog.publisher);
    for (const item of [website, publisher, blog, podcast]) {
      expect(item["@id"]).toMatch(/^https:\/\/fintechbilinguals\.amrelharony\.com\/#/);
    }
  });

  it("lists canonical content once and excludes search", async () => {
    const rows = await sitemap();
    const urls = rows.map(row => row.url);
    for (const url of [reviewLanguages.en, reviewLanguages.ar]) {
      expect(rows.find(entry => entry.url === url)?.alternates?.languages).toEqual(reviewLanguages);
    }
    expect(robots().sitemap).toBe(SITE + "/sitemap.xml");
    for (const path of ["/podcast", "/archive/2025", "/p/open-banking", "/series/Payments%20%26%20API"]) {
      expect(urls).toContain(SITE + path);
    }
    expect(urls).not.toContain(SITE + "/search");
    expect(new Set(urls).size).toBe(urls.length);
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
