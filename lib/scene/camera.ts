// A camera that frames whatever it is given, for the scenes that hold data: the archive
// city, the topic globe, the podcast's soundscape and the review case.

export type V3 = [number, number, number];

export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

export interface Camera {
  eye: V3;
  /** World to clip space, column by column as WebGL wants it. */
  matrix: Float32Array;
  /** Half the picture's height divided by how much of the world it shows, one unit away. */
  zoom: number;
  /** Where a point lands: -1 to 1 across and up, and its distance from the camera. */
  project(p: V3): { x: number; y: number; depth: number };
  /** The direction in which the camera sees a point of the picture. */
  ray(x: number, y: number): V3;
}

/** Room to leave around the subject, as shares of the picture. */
export interface Margin { top: number; right: number; bottom: number; left: number }

/** The three directions of a camera looking from `eye` to `at`: right, up and forward. */
function axes(eye: V3, at: V3): [V3, V3, V3] {
  const forward = unit(minus(at, eye));
  const right = unit(cross(forward, [0, 1, 0]));
  return [right, cross(right, forward), forward];
}

/**
 * Looks from `eye` to `at`, and zooms and shifts the lens until `subject` just fills
 * the picture. Scenes stay framed at every screen shape without a size of their own.
 */
export function frame(eye: V3, at: V3, aspect: number, subject: V3[], margin: Margin): Camera {
  const [right, up, forward] = axes(eye, at);
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity, far = 1;
  for (const p of subject) {
    const v = minus(p, eye);
    const depth = Math.max(0.01, dot(v, forward));
    const x = dot(v, right) / depth, y = dot(v, up) / depth;
    west = Math.min(west, x);
    east = Math.max(east, x);
    south = Math.min(south, y);
    north = Math.max(north, y);
    far = Math.max(far, depth);
  }
  const zoom = Math.min(
    (2 * (1 - margin.left - margin.right) * aspect) / (east - west || 1),
    (2 * (1 - margin.top - margin.bottom)) / (north - south || 1),
  );
  const zx = zoom / aspect;
  // The lens shift puts the middle of the subject in the middle of the room it has.
  const sx = margin.left - margin.right - ((west + east) / 2) * zx;
  const sy = margin.bottom - margin.top - ((south + north) / 2) * zoom;

  far *= 3;
  const near = 0.05;
  const a = (far + near) / (far - near), b = (-2 * far * near) / (far - near);
  const rows = [
    [...right.map((r, i) => r * zx + forward[i] * sx), -dot(right, eye) * zx - dot(forward, eye) * sx],
    [...up.map((u, i) => u * zoom + forward[i] * sy), -dot(up, eye) * zoom - dot(forward, eye) * sy],
    [...forward.map((f) => f * a), -dot(forward, eye) * a + b],
    [...forward, -dot(forward, eye)],
  ];
  const matrix = new Float32Array(16);
  rows.forEach((row, i) => row.forEach((value, j) => { matrix[j * 4 + i] = value; }));
  return {
    eye,
    matrix,
    zoom,
    project(p) {
      const v = minus(p, eye);
      const depth = dot(v, forward);
      return { x: (dot(v, right) / depth) * zx + sx, y: (dot(v, up) / depth) * zoom + sy, depth };
    },
    ray(x, y) {
      const u = (x - sx) / zx, v = (y - sy) / zoom;
      return unit([0, 1, 2].map((i) => forward[i] + right[i] * u + up[i] * v) as V3);
    },
  };
}

/** A point `distance` from `at`, turned by `yaw` around it and raised by `pitch`. */
export function around(at: V3, distance: number, yaw: number, pitch: number): V3 {
  return [
    at[0] + distance * Math.sin(yaw) * Math.cos(pitch),
    at[1] + distance * Math.sin(pitch),
    at[2] + distance * Math.cos(yaw) * Math.cos(pitch),
  ];
}

/** The view from a sun in direction `from`, wide enough to hold a ball around `at`. */
export function sunlight(from: V3, at: V3, radius: number): Float32Array {
  const [right, up, forward] = axes([at[0] + from[0], at[1] + from[1], at[2] + from[2]], at);
  const matrix = new Float32Array(16);
  [right, up, forward].forEach((axis, i) => {
    axis.forEach((value, j) => { matrix[j * 4 + i] = value / radius; });
    matrix[12 + i] = -dot(axis, at) / radius;
  });
  matrix[15] = 1;
  return matrix;
}
