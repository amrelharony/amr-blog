import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { engrave, engravingSvg, motifFor, type Motif } from "./engraving";

const motifs: Motif[] = ["rosette", "orbits", "ribbon", "lattice"];

describe("engravings", () => {
  it("draws the same plate for the same seed, and a different one for another", () => {
    for (const motif of motifs) {
      const plate = (seed: string) => engravingSvg(engrave(seed, { motif, aspect: 2 }), 400, 200, ["#0a0", "#a00"]);
      expect(plate("open-banking")).toBe(plate("open-banking"));
      expect(plate("open-banking")).not.toBe(plate("legacy-systems"));
    }
  });

  it("uses both inks and only finite points at every plate shape", () => {
    for (const motif of motifs) for (const aspect of [0.8, 1, 3.6]) {
      const strokes = engrave("open-banking", { motif, aspect, density: 0.55, phase: 40 });
      expect(new Set(strokes.map((s) => s.ink))).toEqual(new Set([0, 1]));
      expect(strokes.every((s) => s.alpha > 0 && s.alpha <= 1 && s.points.every(Number.isFinite))).toBe(true);
    }
  });

  it("gives each category its own figure, and uncategorized pieces a stable one", () => {
    expect(new Set(CATEGORIES.map((c) => motifFor(c.label, "x"))).size).toBe(CATEGORIES.length);
    expect(motifFor(null, "x")).toBe(motifFor(undefined, "x"));
    expect(motifs).toContain(motifFor("Unlisted", "x"));
  });
});
