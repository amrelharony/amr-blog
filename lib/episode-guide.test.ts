import { expect, it } from "vitest";
import { episodeGuide, guestId } from "./episode-guide";

it("pairs each guest with a distinct Spotify episode and a public outcome number", () => {
  expect(new Set(episodeGuide.map(e => e.url)).size).toBe(episodeGuide.length);
  expect(new Set(episodeGuide.map(e => e.guest)).size).toBe(episodeGuide.length);
  for (const guide of episodeGuide) {
    expect(guide.url).toMatch(/^https:\/\/open\.spotify\.com\/episode\/[a-zA-Z0-9]+$/);
  }
  expect(guestId("Bishoy Sawiris")).toBe("episode-14");
  expect(guestId("Mariam Borai")).toBe("episode-9");
});
