// Banknote-style engravings, generated from a seed (an article slug, a category, a
// series name). The same seed always gives the same plate, so the feed card, the
// article header and the share image of one article match without storing any artwork.
// Pure math, no DOM: lib/scene/relief.ts lights it on the page, and
// lib/engraving-flat.ts draws it for share images and older browsers.
//
// This file holds the four figures made of lines alone. The solids are in lib/figures.ts,
// and lib/figure-order.ts decides which article gets which.
//
// Two inks are always interwoven, one for each language the site speaks:
// ink 0 is technology (teal) and ink 1 is business (copper).

import { EMBLEMS, type EmblemName } from "./emblems";
import { figureIndex, hash } from "./figure-order";
import { FIGURES, Kit, type FigureName } from "./figures";

type LineFigure = "rosette" | "orbits" | "ribbon" | "lattice";
/** What a plate shows: one of the four flat line figures, a solid from lib/figures.ts, or an emblem from lib/emblems.ts. */
export type Motif = LineFigure | FigureName | EmblemName;
export type Ink = 0 | 1;

/**
 * A polyline as [x0, y0, z0, x1, y1, z1, …]. The plate is 1 unit high and `aspect`
 * wide, and z is the height of the ink above the paper in the same unit.
 */
export interface Stroke {
  ink: Ink;
  alpha: number;
  points: Float32Array;
}

/**
 * A curved face as a grid of (rows + 1) × (cols + 1) points in the same space as a
 * stroke. Engraved lines run along the rows, `rulings` of them side by side, and
 * `crossings` more run across them in deep shade.
 */
export interface Surface {
  ink: Ink;
  rows: number;
  cols: number;
  points: Float32Array;
  rulings: number;
  crossings: number;
}

export interface Plate {
  strokes: Stroke[];
  surfaces: Surface[];
  /** Whether solids cast a shadow on the paper behind them. */
  shadow: boolean;
  /** How an `upright` solid would have been turned. */
  turned?: { yaw: number; pitch: number; roll: number };
}

export interface EngravingOptions {
  motif: Motif;
  /** Plate width divided by its height. */
  aspect: number;
  /** 0–1. Fewer, more widely spaced lines for small plates. */
  density?: number;
  /** Horizontal centre of the figure, 0–1. Seeded when omitted. Also centres a rosette vertically. */
  focus?: number;
  /** 0–1. Fewer facets on solids, for drawing without a graphics card. */
  detail?: number;
  /** Solids only: y up, centred on zero and not turned, for scenes that walk around them. */
  upright?: boolean;
  /** Solids only: the figure alone, all of it inside the plate and without the paper's own lines. */
  bare?: boolean;
}

const TAU = Math.PI * 2;
/** The figures that articles choose from. */
export const MOTIFS = ["rosette", "orbits", "ribbon", "lattice", ...(Object.keys(FIGURES) as FigureName[])] as const;
const CATEGORY_MOTIF: Record<string, Motif> = {
  fintech: "rosette",
  leadership: "orbits",
  business: "ribbon",
  tech: "lattice",
};

/** FNV-1a, folded into a mulberry32 stream of numbers in [0, 1). */
export function seeded(seed: string): () => number {
  let h = hash(seed) | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Category pages have figures of their own. Everything else, articles included, goes by its slug or name. */
export function motifFor(category: string | null | undefined, seed: string): Motif {
  return CATEGORY_MOTIF[(category || "").toLowerCase()] ?? MOTIFS[figureIndex(seed)];
}

/** Whether the figure is a thing in space that can be walked around, not lines on paper. */
export function isSolid(motif: Motif): boolean {
  return motif in FIGURES || motif in EMBLEMS;
}

function trace(steps: number, at: (t: number) => [number, number, number]): Float32Array {
  const points = new Float32Array((steps + 1) * 3);
  for (let i = 0; i <= steps; i++) points.set(at(i / steps), i * 3);
  return points;
}

/** One braided ring: `lines` copies of a wave around a circle, each shifted a little. */
function ring(
  out: Stroke[], ink: 0 | 1, alpha: number, lines: number,
  cx: number, cy: number, radius: number, depth: number, lobes: number, turn: number, beat: number,
  height: (r: number) => number,
) {
  const steps = Math.min(720, Math.max(180, lobes * 14));
  for (let j = 0; j < lines; j++) {
    const shift = (j / lines) * TAU;
    out.push({ ink, alpha, points: trace(steps, (t) => {
      const a = t * TAU;
      const swell = beat ? 0.72 + 0.28 * Math.cos(a * beat + turn) : 1;
      const wave = lobes * a + shift + turn;
      const r = radius + depth * swell * Math.cos(wave);
      // A quarter turn behind the wave, so each line passes over one neighbour and under the next.
      return [cx + r * Math.cos(a), cy + r * Math.sin(a), height(r) + 0.012 * Math.sin(wave)];
    }) });
  }
}

/** The figure without its ground, sized to fit the plate. */
function alone({ strokes, surfaces, shadow }: Plate, aspect: number): Plate {
  const low = [Infinity, Infinity], high = [-Infinity, -Infinity];
  for (const { points } of surfaces) for (let i = 0; i < points.length; i++) {
    const axis = i % 3;
    if (axis === 2) continue;
    // What is nearer to the reader looks larger, and sits further from the middle.
    const middle = axis ? 0.5 : aspect / 2, at = middle + (points[i] - middle) * (2.6 / (2.6 - points[i - axis + 2]));
    low[axis] = Math.min(low[axis], at);
    high[axis] = Math.max(high[axis], at);
  }
  const size = Math.min((0.8 * aspect) / (high[0] - low[0]), 0.8 / (high[1] - low[1]));
  const fit = <T extends { points: Float32Array }>(part: T): T => ({ ...part, points: part.points.map((v, i) =>
    i % 3 === 2 ? v * size : (i % 3 ? 0.5 : aspect / 2) + (v - (low[i % 3] + high[i % 3]) / 2) * size) });
  // The ground is the only ink this far down.
  return { shadow, surfaces: surfaces.map(fit), strokes: strokes.filter((s) => s.points[2] > -0.45).map(fit) };
}

export function engrave(seed: string, options: EngravingOptions): Plate {
  const { motif, aspect, density = 1, detail = 1 } = options;
  const random = seeded(seed);
  const pick = (min: number, max: number) => min + random() * (max - min);
  const whole = (min: number, max: number) => Math.floor(pick(min, max + 1));
  const count = (n: number) => Math.max(4, Math.round(n * density));
  // Draw the seeded centre even when `focus` overrides it, so both plates of one
  // article go on to use the same numbers.
  const drift = pick(0.36, 0.64);
  const cx = aspect * (options.focus ?? drift);
  const recipe = { ...FIGURES, ...EMBLEMS }[motif as FigureName | EmblemName];
  if (recipe) {
    // Solids stay near the middle, where they can fill the plate.
    const kit = new Kit(random, aspect, options.focus === undefined ? aspect * (0.5 + (drift - 0.5) * 0.5) : cx, detail, options.upright);
    recipe(kit);
    return options.bare ? alone(kit, aspect) : kit;
  }
  const out: Stroke[] = [];

  if (motif === "rosette") {
    const lift = pick(0.42, 0.58);
    const cy = options.focus === undefined ? lift : 0.5;
    const lobes = whole(5, 12);
    const start = pick(0, TAU);
    // Rings widen outwards until they leave the plate, like the ground of a note.
    const reach = Math.hypot(Math.max(cx, aspect - cx), 0.6);
    let radius = pick(0.12, 0.19);
    let ink: 0 | 1 = random() < 0.5 ? 0 : 1;
    // Struck like a coin: highest in the middle, level with the paper at the rim.
    const dome = (r: number) => 0.17 * Math.exp(-r * r * 5);
    ring(out, ink === 0 ? 1 : 0, 0.85, count(6), cx, cy, radius * 0.46, radius * 0.4, whole(3, 6), start, 0, dome);
    for (let k = 0; radius < reach && k < 8; k++) {
      const depth = radius * pick(0.2, 0.36);
      const scalloped = random() < 0.5;
      ring(
        out, ink, Math.max(0.16, 0.9 - k * 0.15), count(k < 2 ? 9 : 11), cx, cy, radius + depth, depth,
        lobes * (k < 2 ? 2 : 3) + k, start, scalloped ? lobes : 0, dome,
      );
      radius += depth * pick(1.75, 2.15);
      ink = ink === 0 ? 1 : 0;
    }
  } else if (motif === "orbits") {
    // Two people, two rings, and the ground they share.
    // Wide plates move them apart and add outer rings, so the ground still fills.
    const wide = Math.min(1.9, Math.max(1, aspect / 1.9));
    const gap = pick(0.24, 0.34) * wide;
    const cy = pick(0.46, 0.54);
    const tilt = pick(-0.5, 0.5);
    const lobes = whole(5, 9);
    // Each figure rises from its own centre, and they meet as equals in between.
    const hill = (r: number) => 0.2 * Math.exp(-r * r * 7);
    ([0, 1] as const).forEach((ink) => {
      const side = ink === 0 ? -1 : 1;
      const x = cx + side * gap * Math.cos(tilt);
      const y = cy + side * gap * Math.sin(tilt);
      const start = pick(0, TAU);
      for (let k = 0; k < Math.round(4 * wide); k++) {
        const radius = 0.09 + k * 0.155;
        ring(out, ink, Math.max(0.2, 0.92 - k * 0.2), count(6 + Math.min(k, 4)), x, y, radius, 0.055 + k * 0.012, lobes * (k + 1) + 2, start + k, 0, hill);
      }
    });
  } else if (motif === "ribbon") {
    // Two currents crossing the plate, thinning to a node and opening again.
    const bends = pick(0.75, 1.35);
    const start = pick(0, TAU);
    const knots = pick(1.4, 2.4);
    const rise = pick(-0.16, 0.16);
    ([0, 1] as const).forEach((ink) => {
      const lines = count(34);
      for (let j = 0; j < lines; j++) {
        const u = (j / (lines - 1)) * 2 - 1;
        out.push({ ink, alpha: 0.42 + 0.5 * (1 - Math.abs(u)), points: trace(170, (t) => {
          // Run past both edges, so tilting the plate never shows an end.
          const x = t * 1.2 - 0.1;
          const a = x * bends * aspect * 1.9 + start + ink * Math.PI;
          const spread = 0.05 + 0.2 * (0.5 + 0.5 * Math.cos(x * knots * TAU + ink * 1.7));
          const twist = a * 0.6 + u * 1.3;
          const y = 0.5 + rise * (x - 0.5) * 2 + 0.24 * Math.sin(a) + u * spread * Math.cos(twist);
          return [x * aspect, y, 0.09 + 0.05 * Math.cos(a) + u * spread * Math.sin(twist)];
        }) });
      }
    });
  } else {
    // Lissajous nets: a woven mesh with the regularity of a wafer.
    const [a, b] = ([[3, 4], [5, 4], [5, 6], [3, 5], [7, 6]] as const)[whole(0, 4)];
    const start = pick(0.2, 1.2);
    const spread = pick(0.42, 0.62);
    // A net has no centre to look at, so it always runs edge to edge.
    const width = aspect * pick(0.52, 0.6);
    ([0, 1] as const).forEach((ink) => {
      const lines = count(15);
      for (let j = 0; j < lines; j++) {
        const u = j / lines;
        const scale = 1.02 - u * 0.2;
        out.push({ ink, alpha: 0.78 - 0.4 * u, points: trace(420, (t) => {
          const s = t * TAU;
          const delta = start + ink * 0.8 + u * spread;
          return [
            aspect / 2 + width * scale * Math.sin((ink ? b : a) * s + delta),
            0.5 + 0.56 * scale * Math.sin((ink ? a : b) * s),
            // Over and under, like thread in a cloth.
            0.07 + 0.06 * Math.sin((a + b) * s + ink * Math.PI),
          ];
        }) });
      }
    });
  }
  return { strokes: out, surfaces: [], shadow: true };
}
