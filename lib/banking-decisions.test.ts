import { describe, expect, it } from "vitest";
import { decisions, pilot } from "./banking-decisions";
import { guideHref, pilotSlugs } from "./episode-guide";
import { reviews, reviewOf } from "./reviewed-articles";

describe("The three banking journeys", () => {
  it.each(decisions)("connects $id to the published episode, exercise and sources", d => {
    const slug = pilotSlugs.get(d.number)!;
    const match = pilot(slug)!;
    expect(guideHref(d.number)).toBe("/podcast/" + slug);
    expect(match.decision.slug).toBe(d.slug);
    const [h, m, s] = match.guide.duration.split(":").map(Number);
    let last = -1;
    expect(d.cues).toHaveLength(3);
    for (const [time] of d.cues) {
      const [mm, ss] = time.split(":").map(Number);
      expect(mm * 60 + ss).toBeGreaterThan(last);
      expect(mm * 60 + ss).toBeLessThan(h * 3600 + m * 60 + s);
      last = mm * 60 + ss;
    }
    const review = reviews.find(r => r.number === d.number)!;
    expect(review.fingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(new URL(review.url).protocol).toBe("https:");
    expect(reviewOf({ slug: d.slug, content: "New edition by the author" })).toBeUndefined();
  });

  it("does not manufacture a pilot for a different guest", () => {
    expect(pilot("unknown")).toBeNull();
    expect(new Set(reviews.map(r => r.fingerprint)).size).toBe(decisions.length);
  });
});
