// An article's figure as a thing in space instead of a picture on paper: standing or
// hovering over a turntable, for the scenes that walk around it.
import { engrave, motifFor, type Motif } from "@/lib/engraving";
import { CORNER, mesh } from "./mesh";

export interface Sculpture {
  /** See lib/scene/mesh.ts. The lowest point is at zero, or a little above it when it hovers. */
  vertices: Float32Array;
  indices: Uint32Array;
  /** The size of the drum it turns in. */
  radius: number;
  height: number;
  /** How far the reader looks down on it, in radians. */
  above: number;
}

/** The sculpture for a seed, or null for the four figures that are only lines on paper. */
export function sculpt(seed: string, motif: Motif = motifFor(null, seed), detail = 1): Sculpture | null {
  const { surfaces, turned } = engrave(seed, { motif, aspect: 0.9, focus: 0.5, detail, upright: true });
  if (!surfaces.length || !turned) return null;
  const { vertices, indices } = mesh(surfaces);
  const { yaw, pitch, roll } = turned;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  let low = Infinity, high = -Infinity, radius = 0;
  for (let i = 0; i < vertices.length; i += CORNER) {
    for (const o of [i, i + 3]) {
      const x = vertices[o] * cy + vertices[o + 2] * sy, y = vertices[o + 1], z = vertices[o + 2] * cy - vertices[o] * sy;
      vertices[o] = x * cr - y * sr;
      vertices[o + 1] = x * sr + y * cr;
      vertices[o + 2] = z;
    }
    low = Math.min(low, vertices[i + 1]);
    high = Math.max(high, vertices[i + 1]);
    radius = Math.max(radius, Math.hypot(vertices[i], vertices[i + 2]));
  }
  // What was drawn leaning floats. What stood up straight stands.
  const lift = Math.abs(roll) > 0.02 ? 0.07 : 0.004;
  for (let i = 1; i < vertices.length; i += CORNER) vertices[i] += lift - low;
  return { vertices, indices, radius, height: high - low + lift, above: Math.min(0.5, Math.max(0.2, Math.abs(pitch))) };
}
