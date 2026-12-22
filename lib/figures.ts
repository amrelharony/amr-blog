// The solid figures engraved on article plates: knots, gears, coins, chessmen…
// Each is a recipe that places a few surfaces in space, with its proportions and
// its viewpoint drawn from the article's seed. Pure math, no DOM.
import type { Ink, Stroke, Surface } from "./engraving";

export type V3 = [number, number, number];
type Path = (t: number) => V3;

const TAU = Math.PI * 2;
const other = (ink: Ink): Ink => (ink ? 0 : 1);
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const turnX = ([x, y, z]: V3, a: number): V3 => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const turnY = ([x, y, z]: V3, a: number): V3 => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
export const turnZ = ([x, y, z]: V3, a: number): V3 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];

/** Straight lines between points, or curves with rounded corners when `round` is given. */
function through(points: V3[], round = 0): Path {
  const at = (t: number): V3 => {
    const s = Math.min(1, Math.max(0, t)) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(s));
    return add(points[i], add(points[i + 1], points[i], -1), s - i);
  };
  if (!round) return at;
  const spread = round / (points.length - 1);
  return (t) => {
    let sum: V3 = [0, 0, 0];
    for (let k = -3; k <= 3; k++) sum = add(sum, at(t + (k / 3) * spread), 1 / 7);
    return sum;
  };
}

interface Pose { size?: number; yaw?: number; pitch?: number; roll?: number; x?: number; y?: number; lift?: number }

/**
 * What a recipe works with. Figures are written in their own space: about one unit
 * from the centre to the edge, y up, z towards the reader.
 */
export class Kit {
  readonly strokes: Stroke[] = [];
  readonly surfaces: Surface[] = [];
  /** Whether the figure floats in front of the paper. Scenes that fill the plate don't. */
  shadow = true;
  /** Half the plate's width in the figure's own units, with room to tilt. Set by `pose`. */
  reach = 1;
  /** How `pose` would have turned a figure that is drawn `upright` instead. */
  turned = { yaw: 0, pitch: 0, roll: 0 };
  private place: (p: V3) => V3 = (p) => p;

  constructor(
    readonly random: () => number,
    readonly aspect: number,
    readonly centre: number,
    /** Scales the number of facets. Drawing without a graphics card uses fewer. */
    private detail: number,
    /** Leaves the figure as it is modelled, for scenes that turn it themselves: y up, centred on zero, no ground. */
    private upright = false,
  ) {}

  pick(min: number, max: number) { return min + this.random() * (max - min); }
  whole(min: number, max: number) { return Math.floor(this.pick(min, max + 1)); }
  ink(): Ink { return this.random() < 0.5 ? 0 : 1; }
  /** A number of the given size, leaning either way. */
  either(min: number, max: number) { return this.pick(min, max) * (this.random() < 0.5 ? -1 : 1); }

  pose({ size = 0.4, yaw = 0, pitch = 0, roll = 0, x = this.centre, y = 0.5, lift = 0 }: Pose) {
    // On wide plates a figure comes closer, and may run past the top and bottom.
    const s = size * (1 + 0.24 * Math.min(1, Math.max(0, (this.aspect - 1) / 2)));
    this.reach = ((this.aspect / 2 + Math.abs(x - this.aspect / 2)) / s) * 1.3;
    this.turned = { yaw, pitch, roll };
    if (this.upright) {
      this.place = (p) => [p[0] * s, p[1] * s, p[2] * s];
      return;
    }
    this.place = (p) => {
      const q = turnZ(turnX(turnY(p, yaw), pitch), roll);
      return [x + q[0] * s, y - q[1] * s, q[2] * s + lift];
    };
  }

  /** A surface over u and v in 0–1. Its engraved lines follow u. `loop` joins v to itself. */
  sheet(ink: Ink, rows: number, cols: number, at: (u: number, v: number) => V3, loop = false) {
    // Without a depth buffer, long faces have to be cut up to be sorted by distance.
    const cut = (b: V3) => (this.detail < 1 ? Math.max(1, Math.ceil(Math.hypot(...add(this.place(b), this.place(at(0, 0)), -1)) / 0.14)) : 1);
    const m = rows > 1 ? Math.max(3, Math.round(rows * this.detail)) : cut(at(1, 0));
    const n = cols > 1 ? Math.max(loop ? 6 : 2, Math.round(cols * this.detail)) : cut(at(0, 1));
    const points = new Float32Array((m + 1) * (n + 1) * 3);
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
      points.set(this.place(at(i / m, j / n)), (i * (n + 1) + j) * 3);
    }
    const length = (from: number, step: number, count: number) => {
      let sum = 0;
      for (let k = 0; k < count; k++) {
        const a = (from + k * step) * 3, b = a + step * 3;
        sum += Math.hypot(points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]);
      }
      return sum;
    };
    const across = Math.max(length(0, 1, n), length((m >> 1) * (n + 1), 1, n), length(m * (n + 1), 1, n));
    const along = Math.max(length(0, n + 1, m), length(n >> 1, n + 1, m));
    // Whole eighths around a loop, so thinning the lines out never leaves a seam.
    const rulings = loop ? Math.max(1, Math.round(across / 0.09)) * 8 : Math.max(2, Math.round(across / 0.0113));
    this.surfaces.push({ ink, rows: m, cols: n, points, rulings, crossings: Math.max(2, Math.round(along / 0.0113)) });
  }

  /** A flat four-cornered face. */
  face(ink: Ink, a: V3, b: V3, c: V3, d: V3) {
    this.sheet(ink, 1, 1, (u, v) => add(add(add([0, 0, 0], a, (1 - u) * (1 - v)), b, u * (1 - v)), add(add([0, 0, 0], c, u * v), d, (1 - u) * v)));
  }

  /** A box around `c`, moved by `bend` when given. */
  box(ink: Ink, c: V3, [w, h, d]: V3, bend: (p: V3) => V3 = (p) => p) {
    const p = (x: number, y: number, z: number) => bend([c[0] + (x * w) / 2, c[1] + (y * h) / 2, c[2] + (z * d) / 2]);
    this.face(ink, p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
    this.face(ink, p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1));
    this.face(ink, p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
    this.face(ink, p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));
    this.face(ink, p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));
    this.face(ink, p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
  }

  /** A pipe along a path. `loop` closes the path, `twist` winds the lines around it. */
  tube(ink: Ink, path: Path, radius: number | ((t: number) => number), { rows = 120, cols = 14, loop = false, twist = 0 } = {}) {
    const m = rows > 1 ? Math.max(3, Math.round(rows * this.detail)) : 1;
    const e = 0.002;
    const ahead = (t: number) => unit(add(path(loop ? (t + e) % 1 : Math.min(1, t + e)), path(loop ? (t - e + 1) % 1 : Math.max(0, t - e)), -1));
    // Carry one side vector along the path without letting it spin.
    const sides: V3[] = [];
    let side = unit(cross(ahead(0), Math.abs(ahead(0)[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    for (let i = 0; i <= m; i++) {
      const f = ahead(i / m);
      side = unit(add(side, f, -(side[0] * f[0] + side[1] * f[1] + side[2] * f[2])));
      sides.push(side);
    }
    // Closed paths come back turned by some angle. Share it out along the way.
    let slip = 0;
    if (loop) {
      const up = cross(ahead(0), sides[0]);
      const end = sides[m];
      slip = Math.atan2(end[0] * up[0] + end[1] * up[1] + end[2] * up[2], end[0] * sides[0][0] + end[1] * sides[0][1] + end[2] * sides[0][2]);
    }
    const thick = typeof radius === "number" ? () => radius : radius;
    // `sheet` asks for a whole ring at one u before it moves on, so work each out once.
    let ring: { u: number; c: V3; r: number; side: V3; up: V3 } | undefined;
    this.sheet(ink, rows, cols, (u, v) => {
      if (ring?.u !== u) {
        const s = sides[Math.min(m, Math.round(u * m))];
        ring = { u, c: path(u), r: thick(u), side: s, up: cross(ahead(u), s) };
      }
      const a = v * TAU + u * (twist * TAU - slip);
      return add(add(ring.c, ring.side, ring.r * Math.cos(a)), ring.up, ring.r * Math.sin(a));
    }, true);
  }
  rod(ink: Ink, a: V3, b: V3, radius: number) { this.tube(ink, through([a, b]), radius, { rows: 1, cols: 10 }); }

  /** A ring, tipped about x and then z. */
  hoop(ink: Ink, radius: number, thick: number, tipX = 0, tipZ = 0, c: V3 = [0, 0, 0], twist = 0) {
    this.tube(ink, (t) => add(c, turnZ(turnX([radius * Math.cos(t * TAU), 0, radius * Math.sin(t * TAU)], tipX), tipZ)), thick, { rows: 72, cols: 12, loop: true, twist });
  }

  /** A turned solid about the y axis, from `profile(t)` = [radius, height]. `upright` runs the lines up it. */
  lathe(ink: Ink, profile: (t: number, angle: number) => [number, number], { c = [0, 0, 0] as V3, rows = 24, around = 48, upright = false, from = 0, to = 1 } = {}) {
    const at = (t: number, s: number): V3 => {
      const a = (from + (to - from) * s) * TAU;
      const [r, y] = profile(t, a);
      return add(c, [r * Math.cos(a), y, r * Math.sin(a)]);
    };
    if (upright) this.sheet(ink, rows, around, at, to - from === 1);
    else this.sheet(ink, around, rows, (u, v) => at(v, u));
  }
  ball(ink: Ink, c: V3, r: number, around = 36) {
    this.lathe(ink, (t) => [r * Math.sin(t * Math.PI), r * Math.cos(t * Math.PI)], { c, rows: around / 2, around });
  }

  line(ink: Ink, alpha: number, steps: number, at: Path) {
    const points = new Float32Array((steps + 1) * 3);
    for (let i = 0; i <= steps; i++) points.set(this.place(at(i / steps)), i * 3);
    this.strokes.push({ ink, alpha, points });
  }

  /** Fine lines on the paper far behind the figure, like the ground of a note. */
  ground() {
    const { aspect, centre } = this;
    const kind = this.whole(0, 3), ink = this.ink(), start = this.pick(0, TAU), waves = this.whole(5, 11);
    if (this.upright) return;
    const draw = (alpha: number, steps: number, at: (t: number) => [number, number], tone = ink) => {
      const points = new Float32Array((steps + 1) * 3);
      for (let i = 0; i <= steps; i++) points.set([...at(i / steps), -0.5], i * 3);
      this.strokes.push({ ink: tone, alpha, points });
    };
    if (kind === 0) {
      const far = Math.hypot(aspect * 0.75, 0.75) + Math.abs(centre - aspect / 2);
      for (let r = 0.1, k = 0; r < far; r += 0.042, k++) {
        draw(0.3, 220, (t) => {
          const wave = r + 0.03 * Math.cos(t * TAU * waves * 2 + (k % 2) * Math.PI + start);
          return [centre + wave * Math.cos(t * TAU), 0.5 + wave * Math.sin(t * TAU)];
        });
      }
    } else if (kind === 1) {
      for (let k = 0; k < 34; k++) {
        const y = -0.2 + (1.4 * k) / 33;
        draw(0.32, 120, (t) => {
          const x = (t * 1.5 - 0.25) * aspect;
          return [x, y + 0.045 * Math.sin(x * 5 + start + k * 0.32) + 0.02 * Math.sin(x * 11 - k * 0.5)];
        });
      }
    } else if (kind === 2) {
      const rays = 120;
      for (let k = 0; k < rays; k++) {
        const a = (k / rays) * TAU;
        draw(0.28, 60, (t) => {
          const r = 0.03 + t * aspect * 1.2;
          const bend = a + 0.09 * Math.sin(r * 9 + start);
          return [centre + r * Math.cos(bend), 0.5 + r * Math.sin(bend)];
        });
      }
    } else {
      for (const lean of [-1, 1]) for (let k = 0; k < Math.round(20 * (aspect + 1)); k++) {
        const x0 = -0.8 + k * 0.075;
        draw(0.24, 60, (t) => {
          const y = t * 1.5 - 0.25;
          return [x0 + lean * (y - 0.5) * 0.7 + 0.025 * Math.sin(y * waves * 2.4 + k * 0.4), y];
        }, lean < 0 ? ink : other(ink));
      }
    }
  }
}

/** Radius by height for the turned figures, as [height, radius] pairs. */
export function turned(pairs: [number, number][]): (t: number) => [number, number] {
  const path = through(pairs.map(([y, r]) => [r, y, 0]), 0.45);
  return (t) => {
    const [r, y] = path(t);
    return [Math.max(0, r), y];
  };
}
const PAWN = turned([[-1, 0], [-1, 0.46], [-0.86, 0.47], [-0.78, 0.36], [-0.62, 0.3], [-0.3, 0.18], [0.08, 0.14], [0.14, 0.27], [0.2, 0.26], [0.24, 0.16], [0.36, 0.27], [0.52, 0.3], [0.68, 0.24], [0.8, 0.02], [0.8, 0]]);
const KING = turned([[-1, 0], [-1, 0.5], [-0.84, 0.52], [-0.74, 0.4], [-0.58, 0.32], [-0.2, 0.2], [0.3, 0.16], [0.36, 0.32], [0.43, 0.31], [0.47, 0.19], [0.74, 0.3], [0.92, 0.35], [0.98, 0.22], [1.08, 0.09], [1.2, 0.08], [1.24, 0]]);

export const FIGURES = {
  globe(k) {
    const ink = k.ink();
    k.pose({ yaw: k.pick(0, TAU), pitch: k.pick(0.2, 0.5), roll: k.either(0.2, 0.55) });
    k.ground();
    k.ball(ink, [0, 0, 0], 0.78, 64);
    const rings = k.whole(1, 3);
    for (let i = 0; i < rings; i++) {
      const tip = k.either(0.1, 0.8), r = 1.02 + i * 0.16, a = k.pick(0, TAU);
      k.hoop(other(ink), r, 0.024, tip);
      k.ball(other(ink), turnX([r * Math.cos(a), 0, r * Math.sin(a)], tip), k.pick(0.08, 0.14), 24);
    }
  },

  knot(k) {
    const [p, q] = ([[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [4, 3]] as const)[k.whole(0, 5)];
    const ink = k.ink();
    k.pose({ yaw: k.either(0.1, 0.6), pitch: k.either(0.1, 0.6), roll: k.pick(0, TAU) });
    k.ground();
    const strand = (shift: number): Path => (t) => {
      const a = t * TAU, r = 0.74 * (1 + 0.4 * Math.cos(q * a + shift));
      return [r * Math.cos(p * a), r * Math.sin(p * a), 0.34 * Math.sin(q * a + shift)];
    };
    k.tube(ink, strand(0), p > 2 ? 0.105 : 0.15, { rows: 260, loop: true, twist: 3 });
    k.tube(other(ink), strand(Math.PI / p), p > 2 ? 0.04 : 0.055, { rows: 260, cols: 8, loop: true });
  },

  chain(k) {
    const ink = k.ink();
    k.pose({ size: k.pick(0.3, 0.38), yaw: k.either(0, 0.3), pitch: 0.3, roll: k.either(0.05, 0.4) });
    k.ground();
    const count = Math.ceil(k.reach / 1.06);
    for (let i = -count; i <= count; i++) {
      const tip = i % 2 ? 0.9 : -0.67;
      k.tube(i % 2 ? ink : other(ink), (t) => {
        const c = Math.cos(t * TAU), s = Math.sin(t * TAU);
        return turnX([i * 1.06 + 0.82 * Math.sign(c) * Math.abs(c) ** 0.8, 0.48 * s, 0], tip);
      }, 0.145, { rows: 90, loop: true, twist: 2 });
    }
  },

  helix(k) {
    const ink = k.ink(), wind = k.pick(1.7, 2.4), gap = k.pick(2, 2.7);
    k.pose({ size: k.pick(0.36, 0.46), pitch: k.either(0.1, 0.4), roll: k.either(0.1, 0.5) });
    k.ground();
    const at = (x: number, shift: number): V3 => [x, 0.66 * Math.cos(x * wind + shift), 0.66 * Math.sin(x * wind + shift)];
    for (const side of [0, 1] as const) {
      k.tube(side ? ink : other(ink), (t) => at((t * 2 - 1) * k.reach, side * gap), 0.12, { rows: 60 + Math.round(k.reach * 50), twist: 3 });
    }
    for (let x = -k.reach; x < k.reach; x += 0.27) {
      const a = at(x, 0), b = at(x, gap), mid = add(a, add(b, a, -1), 0.5);
      k.rod(other(ink), a, mid, 0.036);
      k.rod(ink, mid, b, 0.036);
    }
  },

  mobius(k) {
    const ink = k.ink(), half = [1, 3, 5][k.whole(0, 2)], start = k.pick(0, TAU);
    k.pose({ size: 0.42, yaw: start, pitch: k.pick(0.45, 0.95), roll: k.either(0, 0.4) });
    k.ground();
    const at = (a: number, w: number): V3 => {
      const r = 0.8 + w * Math.cos((half * a) / 2);
      return [r * Math.cos(a), w * Math.sin((half * a) / 2), r * Math.sin(a)];
    };
    k.sheet(ink, 200, 14, (u, v) => at(u * TAU, (v - 0.5) * 0.8));
    k.tube(other(ink), (t) => at(t * 2 * TAU, 0.41), 0.035, { rows: 300, cols: 8, loop: true });
  },

  ridges(k) {
    k.shadow = false;
    const ink = k.ink();
    k.pose({ size: 0.42, yaw: k.either(0, 0.25), pitch: k.pick(0.5, 0.75), y: 0.62 });
    const wide = k.reach * 1.15;
    const peaks = Array.from({ length: Math.round(wide * 5) }, () => [k.pick(-wide, wide), k.pick(-1.3, 0.9), k.pick(0.3, 1.05), k.pick(5, 16)]);
    const height = (x: number, z: number) => {
      let y = 0.05 * Math.sin(x * 9 + z * 3) * Math.sin(z * 7);
      for (const [px, pz, h, sharp] of peaks) {
        const far = (x - px) ** 2 + (z - pz) ** 2;
        if (far < 1.4) y += h * Math.exp(-sharp * far ** 0.8);
      }
      return Math.min(1.3, y) - 0.45;
    };
    const slab = (tone: Ink, near: number, far: number) =>
      k.sheet(tone, 30 + Math.round(wide * 34), 28, (u, v) => {
        const x = (u * 2 - 1) * wide, z = near + (far - near) * v;
        return [x, height(x, z), z];
      });
    slab(ink, 1.5, 0);
    slab(other(ink), 0, -1.6);
  },

  skyline(k) {
    k.shadow = false;
    const yaw = k.either(0.4, 0.8), rise = k.pick(-0.3, 0.3);
    k.pose({ size: 0.36, yaw, pitch: k.pick(0.4, 0.65), y: 0.66 });
    const half = Math.ceil((k.reach * 1.25) / 0.46);
    for (let i = -half; i <= half; i++) for (let j = -3; j <= 3; j++) {
      const [x, z] = [i * 0.46, j * 0.46];
      const near = turnY([x, 0, z], yaw);
      if (Math.abs(near[2]) > 1.45 || Math.abs(near[0]) > k.reach) continue;
      const h = 0.15 + k.random() ** 2 * 1.5 * (1 + rise * Math.max(-1, Math.min(1, near[0]))) * (near[2] > 0.7 ? 0.5 : 1);
      k.box(k.ink(), [x, h / 2 - 0.55, z], [0.36, h, 0.36]);
    }
  },

  coins(k) {
    const ink = k.ink();
    k.pose({ size: 0.4, yaw: k.pick(0, 1), pitch: k.pick(0.35, 0.6), roll: k.either(0, 0.12), y: 0.5 });
    k.ground();
    const half = Math.max(1, Math.round((k.reach - 0.4) / 0.98));
    for (let i = -half; i <= half; i++) {
      const tone = (i + half) % 2 ? ink : other(ink), z = i % 2 ? 0.35 : -0.35;
      const x = turnY([i * 0.94, 0, z], 0);
      const count = k.whole(3, 10);
      for (let j = 0; j <= count; j++) {
        const c: V3 = [x[0] + k.pick(-0.04, 0.04), -0.95 + j * 0.17, x[2] + k.pick(-0.04, 0.04)];
        k.lathe(tone, turned([[0, 0.4], [0.02, 0.44], [0.13, 0.44], [0.15, 0.4]]), { c, rows: 5, around: 40, upright: true });
        if (j === count) {
          k.lathe(tone, (t) => [0.4 * (1 - t), 0.15 - 0.025 * smooth(0.14, 0.2, t)], { c, rows: 12, around: 40 });
          k.lathe(other(tone), (t) => [0.2 * (1 - t), 0.14], { c, rows: 2, around: 6 });
        }
      }
    }
  },

  shell(k) {
    const ink = k.ink(), turns = k.pick(2.3, 3), grow = k.pick(0.16, 0.2);
    k.pose({ size: 0.5, yaw: k.either(0.2, 0.6), pitch: k.either(0.1, 0.5), roll: k.pick(0, TAU) });
    k.ground();
    const r = (t: number) => 0.68 * Math.exp((t - 1) * turns * TAU * grow);
    const at = (t: number, out: number): V3 => {
      const a = t * turns * TAU;
      return [r(t) * out * Math.cos(a), r(t) * out * Math.sin(a), (1 - r(t) / 0.68) * 0.5];
    };
    k.tube(ink, (t) => at(t, 1), (t) => r(t) * 0.46 * (1 + 0.05 * Math.sin(t * turns * 70)), { rows: 340, cols: 26 });
    k.tube(other(ink), (t) => at(t, 1.5), (t) => r(t) * 0.05 + 0.004, { rows: 260, cols: 8 });
  },

  funnel(k) {
    const ink = k.ink(), deep = k.pick(0.13, 0.2);
    k.pose({ size: 0.42, yaw: 0, pitch: k.pick(0.6, 0.85), roll: k.either(0, 0.2), y: 0.42 });
    const fall = (r: number) => 0.35 - Math.min(1.15, deep / r ** 1.1);
    const edge = Math.min(k.reach * 1.1, 3.6);
    k.lathe(ink, (t) => {
      const r = 0.1 + (edge - 0.1) * t ** 1.8;
      return [r, fall(r)];
    }, { rows: 50, around: 120 });
    for (let i = 0; i < 3; i++) {
      const r = 0.42 + i * 0.36, a = k.pick(0, TAU), size = k.pick(0.09, 0.16);
      k.hoop(other(ink), r, 0.016, 0, 0, [0, fall(r) + 0.02, 0]);
      k.ball(other(ink), [r * Math.cos(a), fall(r) + size, r * Math.sin(a)], size, 28);
    }
  },

  gyro(k) {
    const ink = k.ink();
    k.pose({ yaw: k.pick(0, TAU), pitch: k.either(0.2, 0.6), roll: k.either(0, 0.5) });
    k.ground();
    k.ball(ink, [0, 0, 0], 0.3, 40);
    for (let i = 0; i < 4; i++) {
      const r = 0.5 + i * 0.185, tipX = k.pick(0.3, 1.4) + i * 0.8, tipZ = k.either(0.2, 1.2);
      // Flat bands, wide enough to show both their faces.
      const tone = i % 2 ? ink : other(ink);
      k.sheet(tone, 80, 6, (u, v) => turnZ(turnX([r * Math.cos(u * TAU), (v - 0.5) * 0.2, r * Math.sin(u * TAU)], tipX), tipZ));
      k.hoop(tone, r, 0.026, tipX, tipZ);
    }
  },

  saddle(k) {
    const ink = k.ink(), lobes = k.whole(2, 4);
    k.pose({ size: 0.42, yaw: k.pick(0, TAU), pitch: k.pick(0.45, 0.8), roll: k.either(0, 0.3) });
    k.ground();
    for (const [tone, lift, reach] of [[ink, 0.3, 0.98], [other(ink), -0.3, 0.98]] as const) {
      k.lathe(tone, (t, a) => {
        const r = t * reach;
        return [r, lift + 0.42 * r * r * Math.cos(lobes * a)];
      }, { rows: 22, around: 110 });
    }
  },

  bloom(k) {
    const ink = k.ink(), petals = k.whole(6, 9);
    k.pose({ size: 0.45, yaw: k.pick(0, 1), pitch: k.pick(0.7, 1.05), roll: k.either(0, 0.3), y: 0.55 });
    k.ground();
    for (let layer = 0; layer < 4; layer++) {
      const rise = 0.12 + layer * 0.33, long = 1.12 - layer * 0.17;
      for (let i = 0; i < petals; i++) {
        const turn = ((i + (layer % 2) / 2) / petals) * TAU;
        k.sheet(layer % 2 ? ink : other(ink), 20, 10, (u, v) => {
          const w = (v * 2 - 1) * 0.36 * long * Math.sin(Math.PI * u ** 0.8) ** 0.75;
          const climb = rise + u * u * 0.45;
          const r = u * long * Math.cos(climb);
          return turnY([r, u * long * Math.sin(climb) + Math.abs(w) ** 1.5 * 0.7 - 0.2, w], turn);
        });
      }
    }
    k.ball(ink, [0, 0.05, 0], 0.14, 24);
  },

  cubes(k) {
    const steps = k.whole(3, 5), ink = k.ink();
    k.pose({ size: 0.42, yaw: k.random() < 0.5 ? Math.PI / 4 : -Math.PI / 4, pitch: 0.615, roll: k.either(0, 0.1) });
    k.ground();
    const s = 1.5 / steps;
    for (let x = 0; x < steps; x++) for (let z = 0; z < steps; z++) for (let y = 0; y < steps - Math.max(x, z) - k.random() * 0.9; y++) {
      k.box((x + y + z) % 2 ? ink : other(ink), [(x + 0.5) * s - 0.75, (y + 0.5) * s - 0.75, (z + 0.5) * s - 0.75], [s * 0.94, s * 0.94, s * 0.94]);
    }
  },

  wormhole(k) {
    const ink = k.ink(), tight = k.pick(0.16, 0.28);
    k.pose({ size: 0.4, yaw: k.either(0.35, 0.75), pitch: k.either(0.05, 0.35), roll: k.either(0, 0.4) });
    k.ground();
    for (const side of [-1, 1]) {
      k.tube(side < 0 ? ink : other(ink), (t) => [side * t * 1.25, 0, 0], (t) => tight + 0.95 * t ** 2.6, { rows: 44, cols: 60, twist: 0.35 });
    }
    k.hoop(ink, tight * 1.14, 0.035, 0, Math.PI / 2);
  },

  drape(k) {
    k.shadow = false;
    const ink = k.ink(), start = k.pick(0, TAU), folds = k.pick(2.4, 3.8);
    k.pose({ size: 0.44, yaw: k.either(0, 0.3), roll: k.either(0.05, 0.3) });
    const fold = (x: number, y: number) =>
      0.2 * Math.sin(folds * x + 0.7 * Math.sin(1.6 * y + start) + start) + 0.09 * Math.sin(folds * 2.3 * x - 0.8 * y);
    const cols = Math.round(40 + k.reach * 46);
    k.sheet(ink, 26, cols, (u, v) => {
      const x = (v * 2 - 1) * k.reach, y = 1.6 - u * 3.2;
      return [x, y, fold(x, y) - 0.35];
    });
    k.sheet(other(ink), 22, cols, (u, v) => {
      const x = (v * 2 - 1) * k.reach;
      const y = 0.25 + 0.32 * Math.sin(x * 1.1 + start) - u * 2;
      return [x, y, fold(x + 1.1, y * 0.8) + 0.3 + 0.12 * Math.exp(-u * 14)];
    });
  },

  peel(k) {
    const ink = k.ink(), turns = k.whole(4, 7), wide = k.pick(0.45, 0.62);
    k.pose({ yaw: k.pick(0, TAU), pitch: k.either(0.2, 0.6), roll: k.either(0.1, 0.6) });
    k.ground();
    k.sheet(ink, 90 * turns, 6, (u, v) => {
      const polar = Math.min(Math.PI, Math.max(0, u * Math.PI * 1.04 - 0.06 + (v - 0.5) * (Math.PI / turns) * wide));
      const a = u * turns * TAU;
      return [Math.sin(polar) * Math.cos(a), Math.cos(polar), Math.sin(polar) * Math.sin(a)];
    });
    k.ball(other(ink), [0, 0, 0], 0.56, 48);
  },

  pipes(k) {
    k.pose({ size: 0.42, yaw: k.either(0.1, 0.35), pitch: k.either(0.1, 0.35) });
    k.ground();
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * 0.27;
      let x = -k.reach, y = k.whole(-3, 3) * 0.36;
      const points: V3[] = [[x, y, z]];
      while (x < k.reach) {
        x += k.whole(1, 3) * 0.36;
        points.push([x, y, z]);
        y = Math.max(-1.1, Math.min(1.1, y + k.either(0.3, 1.1)));
        points.push([x, y, z]);
      }
      points.push([x + 0.4, y, z]);
      const long = points.length - 1;
      k.tube(i % 2 ? 1 : 0, through(points, 0.28), k.pick(0.075, 0.115), { rows: long * 14, cols: 12 });
    }
  },

  spheres(k) {
    k.pose({ size: 0.42, yaw: k.either(0, 0.3), pitch: k.either(0, 0.3) });
    k.ground();
    const set: [V3, number][] = [];
    for (let i = 0; i < 260 && set.length < 26; i++) {
      const r = k.pick(0.09, i < 30 ? 0.52 : 0.26);
      const c: V3 = [k.pick(-1, 1) * k.reach * 0.86, k.pick(-1, 1) * 1.05, k.pick(-0.45, 0.45)];
      if (set.every(([d, s]) => Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) > r + s + 0.03)) set.push([c, r]);
    }
    set.forEach(([c, r], i) => k.ball(i % 2 ? 1 : 0, c, r, r > 0.25 ? 44 : 26));
  },

  stair(k) {
    const ink = k.ink(), steps = 22, turn = k.either(0.3, 0.4);
    k.pose({ size: 0.42, yaw: k.pick(0, TAU), pitch: k.pick(0.3, 0.55), roll: k.either(0, 0.12) });
    k.ground();
    k.rod(ink, [0, -1.35, 0], [0, 1.45, 0], 0.11);
    const at = (i: number): V3 => turnY([0.9, -1.2 + i * 0.115, 0], i * turn);
    for (let i = 0; i < steps; i++) {
      k.box(ink, [0.5, -1.2 + i * 0.115, 0], [0.86, 0.05, 0.3], (p) => turnY([p[0], p[1], p[2] * (0.4 + p[0])], i * turn));
      k.rod(other(ink), at(i), add(at(i), [0, 0.42, 0]), 0.018);
    }
    k.tube(other(ink), (t) => add(at(t * (steps - 1)), [0, 0.42, 0]), 0.034, { rows: 160, cols: 8 });
  },

  gears(k) {
    const ink = k.ink();
    k.pose({ size: 0.38, yaw: k.either(0.3, 0.6), pitch: k.either(0.2, 0.45), roll: k.pick(0, TAU) });
    k.ground();
    const gear = (tone: Ink, c: V3, teeth: number, phase: number) => {
      const r = teeth * 0.046, deep = 0.13;
      const edge = (a: number) => r + 0.05 * Math.max(-1, Math.min(1, 2.4 * Math.cos(teeth * a + phase)));
      const at = (a: number, s: number, z: number): V3 => [c[0] + s * Math.cos(a), c[1] + s * Math.sin(a), c[2] + z];
      const n = teeth * 10;
      k.sheet(tone, 1, n, (u, v) => at(v * TAU, edge(v * TAU), (u * 2 - 1) * deep), true);
      for (const z of [deep, -deep]) {
        k.sheet(tone, n, 8, (u, v) => at(u * TAU, r * 0.68 + (edge(u * TAU) - r * 0.68) * v, z));
        k.sheet(tone, 48, 4, (u, v) => at(u * TAU, r * (0.16 + 0.16 * v), z));
      }
      for (const s of [0.68, 0.32, 0.16]) k.sheet(tone, 1, 48, (u, v) => at(v * TAU, r * s, (u * 2 - 1) * deep), true);
      const spokes = teeth > 11 ? 5 : 3;
      for (let i = 0; i < spokes; i++) {
        k.box(tone, [r * 0.5, 0, 0], [r * 0.44, r * 0.16, deep * 1.2], (p) => add(c, turnZ(p, (i / spokes) * TAU + phase)));
      }
    };
    const big = k.whole(13, 16), small = k.whole(8, 11), third = k.whole(7, 10), lean = k.pick(0.3, 0.9);
    const first: V3 = [-0.24, 0.08, 0];
    // Meshed: a tooth of one gear meets a gap of the next along the line between them.
    const beside = (teeth: number, angle: number) => {
      const far = (big + teeth) * 0.046 + 0.012;
      const c = add(first, [far * Math.cos(angle), far * Math.sin(angle), 0]);
      return [c, Math.PI - teeth * (angle + Math.PI)] as const;
    };
    gear(ink, first, big, -big * lean);
    const [b, turnB] = beside(small, lean);
    gear(other(ink), b, small, turnB);
    const angle = lean - Math.round(((lean + 1.35) / TAU) * big) * (TAU / big);
    const [c, turnC] = beside(third, angle);
    gear(other(ink), c, third, turnC);
  },

  colonnade(k) {
    k.shadow = false;
    const ink = k.ink(), flutes = 14;
    k.pose({ size: 0.35, yaw: k.either(0.25, 0.55), pitch: k.pick(0.12, 0.28) });
    k.ground();
    const half = Math.ceil(k.reach / 0.62), long = half * 1.24 + 0.8;
    for (let i = 0; i < 3; i++) k.box(other(ink), [0, -1.18 + i * 0.1, 0], [long + 0.4 - i * 0.14, 0.1, 1.5 - i * 0.16]);
    for (const z of [-0.42, 0.42]) for (let i = -half; i <= half; i++) {
      const c: V3 = [i * 0.62, 0, z];
      k.lathe(ink, (t, a) => [(0.17 - 0.03 * t) * (1 + 0.07 * Math.cos(flutes * a)), -0.86 + 1.46 * t], { c, rows: 6, around: 84, upright: true });
      k.box(other(ink), add(c, [0, 0.66, 0]), [0.42, 0.12, 0.42]);
    }
    k.box(ink, [0, 0.84, 0], [long, 0.24, 1.26]);
    k.box(other(ink), [0, 1.0, 0], [long + 0.2, 0.08, 1.44]);
  },

  crystal(k) {
    k.pose({ size: 0.56, yaw: k.pick(0, TAU), pitch: k.pick(0.15, 0.5), roll: k.either(0, 0.3), y: 0.56 });
    k.ground();
    const count = k.whole(7, 11);
    for (let i = 0; i < count; i++) {
      const tone: Ink = i % 2 ? 1 : 0, lean = i ? k.pick(0.35, 1.15) : 0, turn = (i * 2.4) % TAU;
      const long = i ? k.pick(0.7, 1.25) : 1.5, r = i ? k.pick(0.13, 0.23) : 0.27, tip = r * k.pick(1.4, 2.2);
      const at = (a: number, y: number, s: number) => add(turnY(turnZ([s * Math.cos(a), y, s * Math.sin(a)], -lean), turn), [0, -0.5, 0]);
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * TAU, b = ((f + 1) / 6) * TAU;
        k.face(tone, at(a, 0, r * 0.8), at(a, long - tip, r), at(b, long - tip, r), at(b, 0, r * 0.8));
        k.face(tone, at(a, long - tip, r), at(a, long, 0.004), at(b, long, 0.004), at(b, long - tip, r));
      }
    }
  },

  turbine(k) {
    const ink = k.ink(), blades = k.whole(9, 15), sweep = k.either(0.5, 1);
    k.pose({ size: 0.42, yaw: k.either(0.25, 0.65), pitch: k.either(0.1, 0.4), roll: k.pick(0, 1) });
    k.ground();
    for (let i = 0; i < blades; i++) {
      k.sheet(ink, 22, 8, (u, v) => {
        const r = 0.2 + u * 0.78, turn = 1.15 - 0.75 * u, w = (v - 0.5) * (0.24 + 0.22 * u);
        return turnZ([r, w * Math.cos(turn), w * Math.sin(turn)], (i / blades) * TAU + sweep * u * u * 0.8);
      });
    }
    const nose = turned([[-0.25, 0.24], [0, 0.26], [0.2, 0.22], [0.38, 0.1], [0.44, 0]]);
    k.sheet(other(ink), 40, 16, (u, v) => {
      const [r, y] = nose(v);
      return [r * Math.cos(u * TAU), r * Math.sin(u * TAU), y];
    });
    k.hoop(other(ink), 1.04, 0.055, Math.PI / 2, 0, [0, 0, 0], 4);
  },

  cards(k) {
    const count = k.whole(3, 5), first = k.ink(), w = 0.82, h = 0.52, corner = 0.11, fan = k.pick(0.2, 0.34);
    k.pose({ size: 0.44, yaw: k.either(0.25, 0.55), pitch: k.either(0.2, 0.5), roll: k.either(0.05, 0.4) });
    k.ground();
    for (let i = 0; i < count; i++) {
      const ink = i % 2 ? first : other(first), turn = (i - (count - 1) / 2) * fan, z = (i - (count - 1) / 2) * 0.3;
      const at = (x: number, y: number, up: number): V3 => add(turnZ([x, y + 0.45, up], -turn), [0, -0.45, z]);
      const inset = (y: number) => corner - Math.sqrt(Math.max(0, corner ** 2 - Math.max(0, Math.abs(y) - h + corner) ** 2));
      k.sheet(ink, 1, 40, (u, v) => {
        const y = (v * 2 - 1) * h;
        return at((u * 2 - 1) * (w - inset(y)), y, 0);
      });
      k.tube(ink, (t) => {
        const a = t * TAU, c = Math.cos(a), s = Math.sin(a), y = Math.max(-h + corner, Math.min(h - corner, s * 2));
        return at(Math.max(-w + corner, Math.min(w - corner, c * 2)) + corner * c, y + corner * s, 0);
      }, 0.02, { rows: 120, cols: 8, loop: true });
      k.box(other(ink), [0, 0, 0], [1, 1, 1], ([x, y, up]) => at(-0.45 + x * 0.24, 0.08 + y * 0.18, up * 0.05 + 0.02));
      k.box(other(ink), [0, 0, 0], [1, 1, 1], ([x, y, up]) => at(-0.05 + x * 1.05, -0.3 + y * 0.05, up * 0.03 + 0.01));
    }
  },

  tower(k) {
    const ink = k.ink(), floors = 19, turn = k.either(0.06, 0.13), sides = k.whole(3, 6);
    k.pose({ size: 0.42, yaw: k.pick(0, TAU), pitch: k.pick(0.3, 0.55), roll: k.either(0, 0.15) });
    k.ground();
    for (let i = 0; i < floors; i++) {
      const y = -1.3 + i * 0.145, r = (0.74 - 0.018 * i) * (sides === 3 ? 1.2 : 1), a0 = i * turn, tone = i % 2 ? ink : other(ink);
      const at = (n: number, up: number, s = r): V3 => turnY([s * Math.cos((n / sides) * TAU), y + up, s * Math.sin((n / sides) * TAU)], a0);
      for (let n = 0; n < sides; n++) {
        k.face(tone, at(n, 0), at(n + 1, 0), at(n + 1, 0.11), at(n, 0.11));
        k.face(tone, at(n, 0.11), at(n + 1, 0.11), at(n + 1, 0.11, 0.01), at(n, 0.11, 0.01));
      }
    }
  },

  rods(k) {
    const ink = k.ink(), count = k.whole(16, 24), wind = k.pick(1.7, 2.3), h = 0.95;
    k.pose({ size: 0.42, yaw: k.pick(0, 1), pitch: k.either(0.25, 0.6), roll: k.either(0.1, 0.7) });
    k.ground();
    for (let i = 0; i < count; i++) for (const way of [-1, 1]) {
      const a = (i / count) * TAU;
      const end = (y: number): V3 => [0.82 * Math.cos(a + (way * wind * y) / 2), y * h, 0.82 * Math.sin(a + (way * wind * y) / 2)];
      k.rod(way < 0 ? ink : other(ink), end(-1), end(1), 0.026);
    }
    for (const y of [-h, h]) k.hoop(y < 0 ? ink : other(ink), 0.82, 0.05, 0, 0, [0, y, 0], 4);
    k.hoop(ink, 0.82 * Math.cos(wind / 2) + 0.05, 0.035);
  },

  spring(k) {
    const ink = k.ink(), wind = k.pick(5.5, 8), arch = k.either(0.1, 0.32);
    k.pose({ size: 0.4, yaw: k.either(0, 0.35), pitch: k.either(0.1, 0.4), roll: k.either(0.05, 0.5) });
    k.ground();
    const spine = (x: number): V3 => [x, arch * (1 - x * x * 0.5) * (Math.abs(x) < 2 ? 1 : 0) - (Math.abs(x) < 2 ? 0 : arch), 0];
    const at = (x: number, r: number): V3 => add(spine(x), [0, r * Math.cos(x * wind), r * Math.sin(x * wind)]);
    k.tube(ink, (t) => at((t * 2 - 1) * k.reach, 0.68), 0.115, { rows: Math.round(k.reach * wind * 9), cols: 12 });
    k.tube(other(ink), (t) => spine((t * 2 - 1) * k.reach), 0.2, { rows: 80, cols: 18, twist: 5 });
  },

  chart(k) {
    const ink = k.ink();
    k.pose({ size: 0.42, yaw: k.either(0.2, 0.5), pitch: k.pick(0.35, 0.6), y: 0.56 });
    k.ground();
    const wide = k.reach * 1.1, steps = Math.round(wide * 4);
    for (let i = 0; i < 3; i++) {
      const tone = i % 2 ? ink : other(ink), z = 0.85 - i * 0.8, up = i * 0.3;
      const line = through(Array.from({ length: steps + 1 }, (_, n): V3 =>
        [(n / steps * 2 - 1) * wide, -0.5 + up + (n / steps - 0.5) * 0.5 + k.pick(-0.36, 0.4), 0]), 0.12);
      const rows = steps * 9;
      k.sheet(tone, rows, 6, (u, v) => add(line(u), [0, 0, z - v * 0.34]));
      k.sheet(tone, 6, rows, (u, v) => {
        const [x, y] = line(v);
        return [x, y + (-1.3 - y) * u, z];
      });
    }
  },

  weave(k) {
    k.shadow = false;
    const ink = k.ink(), step = k.pick(0.4, 0.52), deep = 0.11;
    k.pose({ size: 0.4, yaw: k.either(0.1, 0.45), pitch: k.either(0.25, 0.6), roll: k.either(0.2, 0.7) });
    const wide = k.reach * 1.25, tall = 2.3;
    const strip = (tone: Ink, long: number, at: (s: number, w: number) => V3) =>
      k.sheet(tone, Math.round((long / step) * 14), 8, (u, v) => at((u * 2 - 1) * long, (v - 0.5) * step * 0.8));
    for (let i = -Math.ceil(tall / step); i <= tall / step; i++) {
      strip(ink, wide, (s, w) => [s, i * step + w, deep * Math.cos((s / step) * Math.PI) * (i % 2 ? -1 : 1) + 0.05 * Math.cos((w / step) * 3)]);
    }
    for (let i = -Math.ceil(wide / step); i <= wide / step; i++) {
      strip(other(ink), tall, (s, w) => [i * step + w, s, -deep * Math.cos((s / step) * Math.PI) * (i % 2 ? -1 : 1) + 0.05 * Math.cos((w / step) * 3)]);
    }
  },

  dominoes(k) {
    const ink = k.ink(), way = k.random() < 0.5 ? -1 : 1, front = k.pick(-0.7, 0.7);
    k.pose({ size: 0.44, yaw: k.either(0.35, 0.7), pitch: k.pick(0.25, 0.45), y: 0.48 });
    k.ground();
    const half = Math.ceil((k.reach * 1.3) / 0.36);
    for (let i = -half; i <= half; i++) {
      const x = i * 0.36, fall = 1.12 * (1 - smooth(front - 0.7, front + 0.7, x * way));
      const curve = 0.25 * Math.sin(x * 0.9);
      k.box(i % 3 ? ink : other(ink), [0, 0.6, 0], [0.12, 1.2, 0.62], (p) => add(turnZ(p, -fall * way), [x, -0.75, curve]));
    }
  },

  vault(k) {
    const ink = k.ink(), spokes = k.whole(3, 6), bolts = k.whole(8, 14);
    k.pose({ size: 0.42, yaw: k.either(0.3, 0.65), pitch: k.either(0.1, 0.35) });
    k.ground();
    const door = turned([[-0.32, 0.98], [-0.05, 0.98], [0, 0.94], [0.02, 0.82], [-0.04, 0.78], [-0.04, 0.6], [0.05, 0.56], [0.07, 0.3], [0.07, 0]]);
    k.sheet(ink, 96, 40, (u, v) => {
      const [r, y] = door(v);
      return [r * Math.cos(u * TAU), r * Math.sin(u * TAU), y];
    });
    for (let i = 0; i < bolts; i++) {
      const a = (i / bolts) * TAU, c: V3 = [0.69 * Math.cos(a), 0.69 * Math.sin(a), -0.02];
      k.ball(other(ink), c, 0.07, 20);
    }
    const hub: V3 = [0, 0, 0.36];
    k.rod(other(ink), [0, 0, 0], [0, 0, 0.42], 0.09);
    k.ball(other(ink), [0, 0, 0.42], 0.12, 24);
    k.hoop(other(ink), 0.42, 0.045, Math.PI / 2, 0, hub, 3);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU + 0.4;
      k.rod(other(ink), hub, add(hub, [0.56 * Math.cos(a), 0.56 * Math.sin(a), 0]), 0.032);
    }
  },

  pawns(k) {
    const ink = k.ink(), gap = 0.92;
    k.pose({ size: 0.4, yaw: k.either(0.1, 0.5), pitch: k.pick(0.22, 0.45), y: 0.54 });
    k.ground();
    const half = Math.ceil(k.reach / gap);
    for (let row = 0; row < 2; row++) for (let i = -half; i <= half; i++) {
      if (!row && !i) continue;
      k.lathe(ink, PAWN, { c: [(i + row / 2) * gap, -0.12, 0.2 - row * 0.85], rows: 44, around: 40 });
    }
    k.lathe(other(ink), KING, { c: [0, -0.1, 0.35], rows: 56, around: 48 });
    k.rod(other(ink), [0, 1.1, 0.35], [0, 1.38, 0.35], 0.03);
    k.rod(other(ink), [-0.1, 1.27, 0.35], [0.1, 1.27, 0.35], 0.03);
  },

  hourglass(k) {
    const ink = k.ink();
    k.pose({ size: 0.42, yaw: k.pick(0, 1), pitch: k.pick(0.15, 0.4), roll: k.either(0.15, 0.7) });
    k.ground();
    k.lathe(ink, turned([[-0.92, 0.42], [-0.72, 0.56], [-0.42, 0.52], [-0.16, 0.2], [0, 0.07], [0.16, 0.2], [0.42, 0.52], [0.72, 0.56], [0.92, 0.42]]), { rows: 50, around: 56 });
    for (const s of [-1, 1]) {
      k.lathe(other(ink), turned([[0.9 * s, 0], [0.9 * s, 0.66], [0.94 * s, 0.72], [1.02 * s, 0.72], [1.06 * s, 0.66], [1.06 * s, 0]]), { rows: 30, around: 56 });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.5, x = 0.63 * Math.cos(a), z = 0.63 * Math.sin(a);
      k.tube(other(ink), (t) => [x, t * 1.84 - 0.92, z], (t) => 0.035 + 0.025 * Math.cos(t * TAU * 4) ** 2, { rows: 40, cols: 10 });
    }
  },

  bridge(k) {
    const ink = k.ink(), span = k.pick(1.35, 1.7);
    k.pose({ size: 0.42, yaw: k.either(0.3, 0.6), pitch: k.pick(0.18, 0.34), roll: k.either(0, 0.06), y: 0.56 });
    k.ground();
    const wide = k.reach * 1.35, half = Math.ceil(wide / span / 2);
    k.box(other(ink), [0, -0.42, 0], [wide * 2, 0.09, 0.62]);
    for (let n = -half; n <= half; n++) {
      const x = (n * 2 + 1) * (span / 2);
      for (const z of [-0.36, 0.36]) k.box(ink, [x, 0.05, z], [0.13, 2.1, 0.13]);
      for (const y of [0.98, 0.42, -0.62]) k.box(ink, [x, y, 0], [0.1, 0.12, 0.7]);
    }
    for (const z of [-0.36, 0.36]) {
      const sag = (x: number) => {
        const s = ((((x + span / 2) % span) + span) % span) / span * 2 - 1;
        return -0.18 + 1.2 * s * s;
      };
      k.tube(other(ink), (t) => [(t * 2 - 1) * wide, sag((t * 2 - 1) * wide), z], 0.03, { rows: Math.round(wide * 40), cols: 8 });
      for (let x = -wide; x < wide; x += span / 11) k.rod(other(ink), [x, -0.4, z], [x, sag(x), z], 0.008);
    }
  },

  climb(k) {
    const ink = k.ink(), way = k.random() < 0.5 ? -1 : 1;
    k.pose({ size: 0.42, yaw: way * k.pick(0.35, 0.65), pitch: k.pick(0.35, 0.55), y: 0.52 });
    k.ground();
    const wide = k.reach * 1.2, step = 0.34, half = Math.ceil(wide / step), climb = 0.95 / Math.min(half, 5);
    const top = (i: number) => Math.max(-0.95, Math.min(0.62, -0.1 + i * climb));
    for (let i = -half; i <= half; i++) {
      const h = top(i) + 1.6;
      k.box(i % 2 ? ink : other(ink), [i * step * way, h / 2 - 1.6, 0], [step, h, 0.95]);
    }
    const on = k.whole(1, 3);
    k.ball(other(ink), [on * step * way, top(on) + 0.26, 0.1], 0.26, 44);
  },

  balloon(k) {
    const ink = k.ink(), gores = k.whole(5, 9) * 2;
    k.pose({ size: 0.46, yaw: k.pick(0, 1), pitch: k.either(0.08, 0.3), roll: k.either(0, 0.2), y: 0.42 });
    k.ground();
    const skin = turned([[1, 0], [0.99, 0.25], [0.86, 0.55], [0.6, 0.78], [0.25, 0.86], [-0.1, 0.78], [-0.45, 0.54], [-0.72, 0.3], [-0.86, 0.2]]);
    for (let i = 0; i < gores; i++) {
      k.lathe(i % 2 ? ink : other(ink), (t, a) => {
        const [r, y] = skin(t);
        const s = a / TAU * gores - i;
        return [r * (1 + 0.07 * Math.sin(Math.PI * s)), y];
      }, { rows: 34, around: 8, from: i / gores, to: (i + 1) / gores });
    }
    k.hoop(ink, 0.19, 0.022, 0, 0, [0, -0.87, 0]);
    k.box(other(ink), [0, -1.24, 0], [0.24, 0.18, 0.24]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(ink, [x * 0.13, -0.87, z * 0.13], [x * 0.11, -1.16, z * 0.11], 0.008);
  },

  cradle(k) {
    const ink = k.ink(), balls = 5, r = 0.235, swing = k.pick(0.6, 0.95), way = k.random() < 0.5 ? -1 : 1;
    k.pose({ size: 0.44, yaw: k.either(0.3, 0.6), pitch: k.pick(0.2, 0.36), y: 0.5 });
    k.ground();
    for (let i = 0; i < balls; i++) {
      const x = (i - 2) * r * 2 * way, a = i === balls - 1 ? swing * way : 0;
      const c = add([x, 0.86, 0], turnZ([0, -1.3, 0], a));
      k.ball(i % 2 ? ink : other(ink), c, r * 0.985, 44);
      for (const z of [-0.5, 0.5]) k.rod(ink, [x, 0.86, z], add(c, [0, r * 0.9, 0]), 0.009);
    }
    for (const z of [-0.5, 0.5]) {
      k.tube(other(ink), through([[-1, -0.9, z], [-1, 0.86, z], [1, 0.86, z], [1, -0.9, z]], 0.12), 0.04, { rows: 90, cols: 10 });
    }
    k.box(ink, [0, -0.96, 0], [2.3, 0.12, 1.3]);
  },

  target(k) {
    // Rings of a target, raised towards the middle, with an arrow in it.
    const ink = k.ink(), rings = k.whole(4, 6), lean = k.either(0.35, 0.65);
    k.pose({ size: 0.43, yaw: lean, pitch: k.either(0.15, 0.45), roll: k.either(0, 0.5) });
    k.ground();
    for (let i = 0; i < rings; i++) {
      const r = 1 - i / rings, z = i * 0.09 - 0.25;
      const tier = turned([[z - 0.09, r], [z, r], [z, r - 1 / rings], [z, r - 1 / rings]]);
      k.sheet(i % 2 ? ink : other(ink), 80, 16, (u, v) => {
        const [s, y] = tier(v);
        return [s * Math.cos(u * TAU), s * Math.sin(u * TAU), y];
      });
    }
    const tip: V3 = [0, 0, (rings - 1) * 0.09 - 0.25], tail: V3 = [0.72 * -Math.sign(lean), 0.5, 0.7];
    k.rod(ink, tip, tail, 0.04);
    for (let i = 0; i < 3; i++) {
      const side = turnZ([0.2, 0, 0], (i / 3) * TAU);
      const on = (t: number) => add(tip, add(tail, tip, -1), t);
      k.face(other(ink), on(0.72), on(1), add(on(1.08), side), add(on(0.82), side));
    }
  },
} satisfies Record<string, (k: Kit) => void>;

export type FigureName = keyof typeof FIGURES;
