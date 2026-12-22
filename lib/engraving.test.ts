import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { EMBLEMS, type EmblemName } from "./emblems";
import { engrave, motifFor, MOTIFS } from "./engraving";
import { engravingSvg } from "./engraving-flat";
import { FIGURE_COUNT, figureIndex } from "./figure-order";

const ALL = [...MOTIFS, ...(Object.keys(EMBLEMS) as EmblemName[])];
const look = { width: 400, height: 200, inks: ["#00aa00", "#aa0000"], ground: "#10282e", light: false, lineWidth: 1 } as const;

describe("engravings", () => {
  it("draws the same plate for the same seed, and a different one for another", () => {
    for (const motif of ALL) {
      const plate = (seed: string) => engravingSvg(engrave(seed, { motif, aspect: 2, detail: 0.15 }), look);
      expect(plate("open-banking"), motif).toBe(plate("open-banking"));
      expect(plate("open-banking"), motif).not.toBe(plate("legacy-systems"));
    }
  });

  it("uses both inks, and only points a plate can show, at every plate shape", () => {
    for (const motif of ALL) for (const aspect of [0.8, 1, 3.6]) {
      const { strokes, surfaces } = engrave("open-banking", { motif, aspect, density: 0.55 });
      const inks = surfaces.length ? surfaces.map((s) => s.ink) : strokes.map((s) => s.ink);
      expect(new Set(inks), motif).toEqual(new Set([0, 1]));
      expect(strokes.every((s) => s.alpha > 0 && s.alpha <= 1), motif).toBe(true);
      for (const { points } of [...strokes, ...surfaces]) {
        // The reader is 2.6 from the paper, so nothing may come nearer than that.
        for (let i = 0; i < points.length; i += 3) {
          if (!(Number.isFinite(points[i]) && Number.isFinite(points[i + 1]) && points[i + 2] < 2.2)) {
            throw new Error(`${motif} at ${aspect}: ${points.slice(i, i + 3)}`);
          }
        }
      }
    }
  });
});

describe("which figure a page shows", () => {
  it("gives each category its own figure, whatever the page", () => {
    expect(new Set(CATEGORIES.map((c) => motifFor(c.label, "x"))).size).toBe(CATEGORIES.length);
    expect(motifFor("Leadership", "x")).toBe(motifFor("leadership", "y"));
  });

  it("keeps the emblems of the site's own pages away from articles", () => {
    for (const name of Object.keys(EMBLEMS)) expect(MOTIFS).not.toContain(name);
  });

  it("has as many figures as the spacing table counts on", () => {
    expect(MOTIFS).toHaveLength(FIGURE_COUNT);
  });

  // The newest articles when the table was solved, with the figures the solver gave them.
  // If this fails, articles have changed figures and neighbours may match again.
  it("keeps the figures that neighbouring articles were given", () => {
    const feed = {
      "how-national-semiconductor-became-the-animals-of-silicon-valley": 6,
      "why-forced-professionalism-is-killing-your-authority": 32,
      "why-no-single-country-can-own-the-semiconductor-industry": 29,
      "is-your-work-bestie-ruining-your-career-how-to-fix-it": 41,
      "how-apples-iphone-overtook-samsung-as-the-top-smartphone": 19,
      "is-openclaw-dead-what-enterprise-ai-agents-mean-for-your-job": 38,
      "nintendos-billion-dollar-gamble-the-switch-2-strategy": 16,
      "why-your-professional-mask-is-killing-your-career": 30,
      "the-end-of-static-media-how-ai-is-making-content-disposable": 9,
      "why-gps-is-dead-for-enterprise-tech-and-whats-replacing-it": 25,
      "stop-presenting-flat-data-the-3d-spatial-computing-revolution-is-here": 10,
      "google-genie-3-is-a-toy-but-it-will-change-how-we-build-everything": 28,
    };
    expect(Object.fromEntries(Object.keys(feed).map((slug) => [slug, figureIndex(slug)]))).toEqual(feed);
  });
});
