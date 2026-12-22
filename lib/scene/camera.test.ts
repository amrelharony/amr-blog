import { describe, expect, it } from "vitest";
import { hit, type Block } from "./blocks";
import { around, frame, minus, sunlight, unit, type V3 } from "./camera";

const corners: V3[] = [-1, 1].flatMap((x) => [0, 2].flatMap((y) => [-3, 3].map((z): V3 => [x, y, z])));
const margin = { top: 0.1, right: 0.05, bottom: 0.2, left: 0.05 };

describe("the camera of the data scenes", () => {
  it("fits its subject into the room it has, at every screen shape and angle", () => {
    for (const aspect of [0.7, 1.6, 7]) for (const yaw of [-1, 0, 0.6]) {
      const camera = frame(around([0, 1, 0], 9, yaw, 0.4), [0, 1, 0], aspect, corners, margin);
      const points = corners.map(camera.project);
      const [left, right] = [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))];
      const [low, high] = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))];
      expect(left).toBeGreaterThanOrEqual(-0.9001);
      expect(right).toBeLessThanOrEqual(0.9001);
      expect(low).toBeGreaterThanOrEqual(-0.6001);
      expect(high).toBeLessThanOrEqual(0.8001);
      // One direction is used in full.
      expect(Math.max((right - left) / 1.8, (high - low) / 1.4)).toBeCloseTo(1, 4);
    }
  });

  it("draws a point where it says the point is, and looks back along the same line", () => {
    const camera = frame(around([0, 0, 0], 6, 0.5, 0.3), [0, 0, 0], 1.5, corners, margin);
    const p: V3 = [0.4, 1.2, -0.7];
    const m = camera.matrix;
    const [x, y, , w] = [0, 1, 2, 3].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
    const at = camera.project(p);
    expect(x / w).toBeCloseTo(at.x, 4);
    expect(y / w).toBeCloseTo(at.y, 4);
    unit(minus(p, camera.eye)).forEach((k, i) => expect(camera.ray(at.x, at.y)[i]).toBeCloseTo(k, 6));
  });

  it("finds the block in front under the pointer", () => {
    const block = (x: number, z: number, high: number): Block => ({ at: [x, 0, z], size: [1, high, 1], ink: 0 });
    const blocks = [block(0, -2, 5), block(0, 2, 1), block(3, 0, 1)];
    const camera = frame(around([0, 1, 0], 12, 0, 0.3), [0, 1, 0], 1.5, corners, margin);
    const look = (p: V3) => {
      const { x, y } = camera.project(p);
      return hit(camera.eye, camera.ray(x, y), blocks);
    };
    expect(look([0, 0.5, 2.5])).toBe(1);
    expect(look([0, 4.5, -1.5])).toBe(0);
    expect(look([3, 1, 0])).toBe(2);
    expect(look([-4, 0, 0])).toBe(-1);
  });

  it("keeps everything around the middle inside the sun's view", () => {
    const m = sunlight(unit([-0.7, 1.1, 0.8]), [0, 1, 0], 4);
    for (const p of [[3.9, 1, 0], [0, 4.9, 0], [0, 1, -3.9]]) for (const i of [0, 1, 2]) {
      expect(Math.abs(m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i])).toBeLessThan(1);
    }
  });
});
