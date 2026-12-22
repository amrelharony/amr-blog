// Engravings without a graphics card: as SVG for the share images, and on a 2D canvas
// for browsers that lack WebGL2. Solids are cut into facets and painted from the back
// to the front, with the same light and the same ruled shading as on the page.
import type { Plate } from "./engraving";

interface Look {
  width: number;
  height: number;
  inks: readonly [string, string];
  /** The colour behind the figure, as hex. Facets are filled with it to hide what is behind them. */
  ground: string;
  light: boolean;
  lineWidth: number;
}
interface Shape { points: number[]; fill?: string; stroke?: string; width?: number; alpha?: number }

const DISTANCE = 2.6;
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.trim().slice(i, i + 2), 16));

function shapes({ strokes, surfaces }: Plate, { width, height, inks, ground, light, lineWidth }: Look): Shape[] {
  const aspect = width / height;
  const flat = (x: number, y: number, z: number) => {
    const near = surfaces.length ? DISTANCE / (DISTANCE - z) : 1;
    return [(aspect / 2 + (x - aspect / 2) * near) * height, (0.5 + (y - 0.5) * near) * height] as const;
  };
  const out: Shape[] = strokes.map(({ ink, alpha, points }) => {
    const path: number[] = [];
    for (let i = 0; i < points.length; i += 3) path.push(...flat(points[i], points[i + 1], points[i + 2]));
    return { points: path, stroke: inks[ink], width: lineWidth, alpha };
  });

  const paper = channels(ground), tones = inks.map(channels);
  const facets: { depth: number; shapes: Shape[] }[] = [];
  for (const { ink, rows, cols, points, rulings } of surfaces) {
    const step = 2;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = (i * (cols + 1) + j) * 3, b = a + 3, d = a + (cols + 1) * 3, c = d + 3;
      const corners = [a, b, c, d].map((k) => flat(points[k], points[k + 1], points[k + 2]));
      if (corners.every(([x]) => x < 0) || corners.every(([x]) => x > width)
        || corners.every(([, y]) => y < 0) || corners.every(([, y]) => y > height)) continue;
      const [ux, uy, uz] = [0, 1, 2].map((k) => points[c + k] - points[a + k]);
      const [vx, vy, vz] = [0, 1, 2].map((k) => points[d + k] - points[b + k]);
      let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const size = Math.hypot(...n);
      if (!size) continue;
      n = n.map((k) => k / size * (n[2] < 0 ? -1 : 1));
      const z = (points[a + 2] + points[b + 2] + points[c + 2] + points[d + 2]) / 4;
      // A lamp to the upper left, in front of the plate.
      const lit = Math.max(0, n[0] * -0.42 + n[1] * -0.5 + n[2] * 0.76);
      const sheen = lit ** 24;
      const deep = Math.min(1, Math.max(0, (z + 0.55) / 0.7));
      const bright = Math.min(1, (0.1 + 0.78 * lit) * (0.55 + 0.45 * deep) + 0.35 * sheen);
      const body = light ? 0.07 + 0.12 * (1 - bright) : 0.08 + 0.17 * bright;
      const fill = `#${paper.map((p, k) => Math.round(p + (tones[ink][k] - p) * body).toString(16).padStart(2, "0")).join("")}`;
      const tone = light ? 1 - 0.86 * bright : bright;
      const facet: Shape[] = [{ points: corners.flat(), fill, stroke: fill, width: 0.6 }];
      for (let k = Math.ceil(((j / cols) * rulings) / step) * step; k < ((j + 1) / cols) * rulings; k += step) {
        const v = (k / rulings) * cols - j;
        const [p, q] = [[corners[0], corners[1]], [corners[3], corners[2]]].map(([s, e]) => [s[0] + (e[0] - s[0]) * v, s[1] + (e[1] - s[1]) * v]);
        facet.push({ points: [...p, ...q], stroke: inks[ink], width: lineWidth * (0.35 + 1.5 * tone) });
      }
      facets.push({ depth: z, shapes: facet });
    }
  }
  facets.sort((a, b) => a.depth - b.depth);
  return out.concat(...facets.map((f) => f.shapes));
}

export function engravingSvg(plate: Plate, look: Look): string {
  const body = shapes(plate, look).map(({ points, fill, stroke, width = 1, alpha }) => {
    let d = "";
    for (let i = 0; i < points.length; i += 2) d += `${i ? "L" : "M"}${points[i].toFixed(1)} ${points[i + 1].toFixed(1)}`;
    return `<path d="${d}${fill ? "Z" : ""}"${fill ? ` fill="${fill}"` : ""} stroke="${stroke}" stroke-width="${width.toFixed(2)}"${alpha === undefined ? "" : ` stroke-opacity="${alpha.toFixed(2)}"`}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${look.width}" height="${look.height}" viewBox="0 0 ${look.width} ${look.height}" fill="none" stroke-linecap="round">${body.join("")}</svg>`;
}

export function drawEngraving(ctx: CanvasRenderingContext2D, plate: Plate, look: Look) {
  ctx.lineJoin = ctx.lineCap = "round";
  for (const { points, fill, stroke, width = 1, alpha = 1 } of shapes(plate, look)) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.globalAlpha = alpha;
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke!;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
