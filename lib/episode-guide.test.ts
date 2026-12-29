import { expect, it } from "vitest";
import { episodeGuide, guideFor, episodeId, guideHref } from "./episode-guide";
import { searchGuides } from "./guide-search";
import { episodesFromFeed } from "./podcast";

it("preserves each feed identity, fragment and search destination", () => {
  for (const key of ["guid","number","url"] as const) {
    expect(new Set(episodeGuide.map(e => e[key])).size).toBe(episodeGuide.length);
  }
  for (const guide of episodeGuide) {
    expect(guide.url).toMatch(/^https:\/\/open\.spotify\.com\/episode\/[a-zA-Z0-9]+$/);
    expect(guide.duration).toMatch(/^\d\d:\d\d:\d\d$/);
    expect(guideFor({ guid: guide.guid, url: "unimportant" })).toBe(guide);
    expect(searchGuides(guide.guest)[0].href).toBe(guideHref(guide.number));
  }
  expect(episodeId(32)).toBe("episode-32");
  expect(guideHref(32)).toBe("/podcast#episode-32");
  expect(guideHref(14)).toBe("/podcast/bishoy-sawiris");
  expect(guideHref(9)).toBe("/podcast#episode-9");
});

it("does not mistake a returning guest for the earlier conversation", () => {
  const old = episodeGuide[0];
  const feed = episodesFromFeed('<rss version="2.0"><channel><title>Fintech Bilinguals</title><item><guid>new-id</guid><title>Fintech Bilinguals with '+old.guest+'</title><link>'+old.url+'</link><pubDate>2026-12-27</pubDate></item></channel></rss>');
  expect(feed[0].guid).toBe("new-id");
  expect(guideFor(feed[0])).toBeUndefined();
});

it.each([
  ["Bishoy Sawiris", "/podcast/bishoy-sawiris"],
  ["Hesham Abboud", "/podcast#episode-31"],
  ["BISHOY, SAWIRIS!", "/podcast/bishoy-sawiris"],
  ["review capacity", "/review-capacity"],
  ["payment disputes", "/review-capacity"],
  ["مراجعة المدفوعات", "/ar/review-capacity"],
  ["مُرَاجَعَة المَدْفُوعَات", "/ar/review-capacity"],
  ["٦٠ حالة", "/ar/review-capacity"],
])("finds %s first", (q, href) => expect(searchGuides(q)[0]?.href).toBe(href));

it("leaves the archive alone for empty, unrelated and specific article queries", () => {
  for (const text of ["", "abcdyyzz", "How National Semiconductor Became the Animals of Silicon Valley"]) {
    expect(searchGuides(text)).toEqual([]);
  }
});
