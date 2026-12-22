import { describe, expect, it } from "vitest";
import { EMBLEMS, type EmblemName } from "@/lib/emblems";
import { isSolid, MOTIFS, type Motif } from "@/lib/engraving";
import { CORNER } from "./mesh";
import { sculpt } from "./sculpture";
import { scatter } from "./stipple";

const ALL: Motif[] = [...MOTIFS, ...(Object.keys(EMBLEMS) as EmblemName[])];
const solid = ALL.filter(isSolid);

describe("figures as sculptures", () => {
  it("makes one of every figure but the flat line patterns, which keep their plate", () => {
    expect(MOTIFS.filter((m) => !isSolid(m))).toEqual(["rosette", "orbits", "ribbon", "lattice"]);
    for (const motif of ALL) expect(!!sculpt("open-banking", motif, 0.3), motif).toBe(isSolid(motif));
  });

  it("stands or hovers just above the ground, inside the drum it says it needs", () => {
    for (const motif of solid) {
      const { vertices, indices, radius, height, above } = sculpt("open-banking", motif, 0.3)!;
      let low = Infinity, high = -Infinity;
      for (let i = 0; i < vertices.length; i += CORNER) {
        low = Math.min(low, vertices[i + 1]);
        high = Math.max(high, vertices[i + 1]);
        expect(Math.hypot(vertices[i], vertices[i + 2])).toBeLessThanOrEqual(radius + 1e-4);
      }
      expect(low, motif).toBeGreaterThan(0);
      expect(low, motif).toBeLessThan(0.1);
      expect(high, motif).toBeCloseTo(height, 4);
      expect(above, motif).toBeGreaterThan(0);
      expect(Math.max(...indices.slice(0, 3000)), motif).toBeLessThan(vertices.length / CORNER);
    }
  });
});

describe("figures as ink dots", () => {
  it("lays every dot on the figure or on the rings around it, in both inks", () => {
    for (const motif of ["coins", "pawns", "chart", "chip"] as const) {
      const figure = sculpt(motif, motif, 0.5)!;
      const count = 4000, { homes, looks, area } = scatter(figure, count, motif);
      expect(area, motif).toBeGreaterThan(0);
      let standing = 0;
      for (let i = 0; i < count * 4; i += 4) {
        expect([...homes.subarray(i, i + 4), ...looks.subarray(i, i + 4)].every(Number.isFinite)).toBe(true);
        expect(Math.hypot(looks[i], looks[i + 1], looks[i + 2])).toBeCloseTo(1, 3);
        if (looks[i + 3] > 1) expect(homes[i + 1]).toBe(0);
        else {
          standing++;
          expect(Math.hypot(homes[i], homes[i + 2])).toBeLessThanOrEqual(figure.radius + 1e-4);
          expect(homes[i + 1]).toBeLessThanOrEqual(figure.height + 1e-4);
        }
      }
      expect(standing / count, motif).toBeCloseTo(0.84, 2);
      const inks = new Set(looks.filter((_, i) => i % 4 === 3));
      expect(inks, motif).toEqual(new Set([0, 1, 2, 3]));
    }
  });
});
