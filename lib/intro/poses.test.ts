import { describe, expect, it } from "vitest";
import { OPENINGS } from "./gate";
import { ARRIVE, DEPART, HOME, middle, poseAt, standAt, type Pose } from "./poses";

const KEYS = Object.keys(HOME) as (keyof Pose)[];

describe.each(OPENINGS)("the opening %s", (name) => {
  for (const upright of [false, true]) {
    const at = (t: number) => poseAt(name, t, upright);

    it(`ends as the scene stands on the page${upright ? ", on a phone too" : ""}`, () => {
      for (const t of [ARRIVE, ARRIVE + 1]) for (const key of KEYS) expect(at(t)[key], key).toBeCloseTo(HOME[key], 6);
      expect(at(DEPART).land).toBe(0);
    });

    it(`moves without a jump${upright ? ", on a phone too" : ""}`, () => {
      const step = 1 / 120;
      for (let t = 0; t < ARRIVE; t += step) {
        const now = at(t), next = at(t + step);
        for (const key of KEYS) {
          // The waves leave the picture for good once they have no height.
          if (key === "front" && now.crest === 0) continue;
          expect(Number.isFinite(now[key])).toBe(true);
          expect(Math.abs(next[key] - now[key]), `${key} at ${t.toFixed(2)}`).toBeLessThan(0.09);
        }
        expect(next.land).toBeGreaterThanOrEqual(now.land - 1e-9);
      }
    });
  }
});

describe("the place of the ring", () => {
  const home = { left: 900, top: 160, width: 300, height: 340 };

  it("is the page's at the end, whatever the size of the window", () => {
    for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [320, 568]]) {
      const stand = standAt(HOME, middle(w, h), home);
      expect(stand.top + stand.height).toBeCloseTo(home.top + home.height, 6);
      expect(stand.left + stand.width / 2).toBeCloseTo(home.left + home.width / 2, 6);
      expect(stand.height).toBeCloseTo(home.height, 6);
    }
  });

  it("leaves room for the title before that", () => {
    for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [820, 1180]]) {
      const stand = middle(w, h);
      expect(stand.left).toBeGreaterThanOrEqual(0);
      expect(stand.left + stand.width).toBeLessThanOrEqual(w);
      expect(stand.top).toBeGreaterThan(0);
      expect(stand.top + stand.height).toBeLessThan(h * 0.7);
    }
  });
});
