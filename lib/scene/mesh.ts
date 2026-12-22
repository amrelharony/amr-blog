// Turns the engraver's surfaces (lib/engraving.ts) into triangles.
import type { Surface } from "@/lib/engraving";

/** Numbers per corner: point, normal, ruling, crossing and ink. */
export const CORNER = 9;

/** One mesh of all the surfaces, with a corner for every point of their grids. */
export function mesh(surfaces: Surface[]) {
  const corners = surfaces.reduce((n, s) => n + (s.rows + 1) * (s.cols + 1), 0);
  const faces = surfaces.reduce((n, s) => n + s.rows * s.cols, 0);
  const vertices = new Float32Array(corners * CORNER);
  const indices = new Uint32Array(faces * 6);
  let base = 0, v = 0, f = 0;
  for (const { ink, rows, cols, points, rulings, crossings } of surfaces) {
    const row = cols + 1;
    const point = (i: number, j: number) => (i * row + j) * 3;
    // The first and last columns of a closed loop are the same points.
    const near = (a: number, b: number) => Math.abs(points[a] - points[b]) + Math.abs(points[a + 1] - points[b + 1]) + Math.abs(points[a + 2] - points[b + 2]) < 1e-5;
    const loopV = cols > 2 && near(point(rows >> 1, 0), point(rows >> 1, cols)) && near(point(0, 0), point(0, cols));
    const loopU = rows > 2 && near(point(0, cols >> 1), point(rows, cols >> 1)) && near(point(0, 0), point(rows, 0));
    const normal = (i: number, j: number) => {
      const up = point(i < rows ? i + 1 : loopU ? 1 : i, j), down = point(i > 0 ? i - 1 : loopU ? rows - 1 : i, j);
      const right = point(i, j < cols ? j + 1 : loopV ? 1 : j), left = point(i, j > 0 ? j - 1 : loopV ? cols - 1 : j);
      const ax = points[up] - points[down], ay = points[up + 1] - points[down + 1], az = points[up + 2] - points[down + 2];
      const bx = points[right] - points[left], by = points[right + 1] - points[left + 1], bz = points[right + 2] - points[left + 2];
      const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      return [n, Math.hypot(...n)] as const;
    };
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      let [n, size] = normal(i, j);
      // At a pole a whole row or column shares one point, so borrow the normal beside it.
      if (size < 1e-9) [n, size] = normal(i, j < cols ? j + 1 : j - 1);
      if (size < 1e-9) [n, size] = normal(i < rows ? i + 1 : i - 1, j);
      const p = point(i, j);
      size ||= 1;
      vertices.set([
        points[p], points[p + 1], points[p + 2], n[0] / size, n[1] / size, n[2] / size,
        (j / cols) * rulings, (i / rows) * crossings, ink,
      ], v);
      v += CORNER;
      if (i < rows && j < cols) {
        const a = base + i * row + j;
        indices.set([a, a + row, a + 1, a + 1, a + row, a + row + 1], f);
        f += 6;
      }
    }
    base += (rows + 1) * row;
  }
  return { vertices, indices };
}
