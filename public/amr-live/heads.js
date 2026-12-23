// His head turns for real. Twelve drawn heads (heads.webp) lie on a plane: how far he looks to the side, from
// -1 to 1, and from -1, up, to 1, down. The one that looks straight ahead is put together in live.js and lies in
// the middle. Every head has the same knots on it (heads.json), so in between he has a face between those around
// that point, and one picture gives way to the next on the same face.

const ROWS = [
  [['up', -1], ['up-half', -.55], ['up-front', 0], ['up-right', 1]],
  [['left', -1], ['left-half', -.55], ['', 0], ['right-half', .35], ['right', 1]],
  [['down', -1], ['down-half', -.55], ['down-front', 0], ['down-right', 1]]
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Which heads he is between, and how much of each. '' looks straight ahead. */
export function around(x, y) {
  x = clamp(x, -1, 1); y = clamp(y, -1, 1);
  const found = [];
  for (const [row, much] of [[ROWS[y < 0 ? 0 : 2], Math.abs(y)], [ROWS[1], 1 - Math.abs(y)]]) {
    if (much < .001) continue;
    const next = Math.max(1, row.findIndex(([, at]) => at >= x)), [[left, a], [right, b]] = [row[next - 1], row[next]], share = clamp((x - a) / (b - a), 0, 1);
    if (share < .999) found.push([left, much * (1 - share)]);
    if (share > .001) found.push([right, much * share]);
  }
  return found;
}

/** The knots of his upper lids, and the ones of the lower lids that they meet when he blinks. */
export const LID = [...Array.from({ length: 7 }, (_, i) => [49 + i, 47 - i]), ...Array.from({ length: 7 }, (_, i) => [65 + i, 63 - i])];
/** His irises go down with them. */
const IRIS = [313, 314, 315, 316, 317, 318];

let read = null, asked;
export const heads = () => read;
/** Loads them, once. `image` is how live.js gets a picture. */
export function openHeads(image, arrived) {
  return asked ??= (async () => {
    const at = file => new URL(file, import.meta.url).href;
    const [data, picture] = await Promise.all([fetch(at('heads.json')).then(answer => answer.ok ? answer.json() : Promise.reject(Error('heads'))), image(at('heads.webp'))]);
    read = { ...data, picture, front: Float32Array.from(data.front) };
    for (const head of Object.values(data.heads)) head.knots = Float32Array.from(head.knots);
    arrived();
    return true;
  })().catch(() => { asked = undefined; return false; });
}

/** Where every knot lies on a face between these heads. */
export function shape(among, out) {
  out.fill(0);
  for (const [name, share] of among) {
    const knots = name ? read.heads[name].knots : read.front;
    for (let i = 0; i < out.length; i++) out[i] += knots[i] * share;
  }
  return out;
}
/** Closes the eyes of a drawn head: its lids come down over them. */
export function shut(knots, much) {
  if (much < .01) return;
  const line = [LID.slice(0, 7), LID.slice(7)].map(lids => lids.reduce((sum, [, low]) => sum + knots[low * 2 + 1] / 7, 0));
  IRIS.forEach(i => { const eye = Math.abs(knots[i * 2 + 1] - line[0]) + Math.abs(knots[i * 2] - knots[44 * 2]) < Math.abs(knots[i * 2 + 1] - line[1]) + Math.abs(knots[i * 2] - knots[60 * 2]) ? 0 : 1; knots[i * 2 + 1] += (line[eye] - knots[i * 2 + 1]) * much; });
  for (const [up, low] of LID) for (const k of [0, 1]) knots[up * 2 + k] += (knots[low * 2 + k] - knots[up * 2 + k]) * much * .96;
}
/** Holds a place of his own face on to the triangle of knots that it lies in: [three knots, and how much of each]. */
export function hold(x, y) {
  const { order, front } = read;
  let best = null, least = Infinity;
  for (let i = 0; i < order.length; i += 3) {
    const [a, b, c] = [order[i] * 2, order[i + 1] * 2, order[i + 2] * 2], ax = front[a], ay = front[a + 1], bx = front[b] - ax, by = front[b + 1] - ay, cx = front[c] - ax, cy = front[c + 1] - ay;
    const all = bx * cy - cx * by;
    if (Math.abs(all) < 1e-6) continue;
    const v = ((x - ax) * cy - cx * (y - ay)) / all, w = (bx * (y - ay) - (x - ax) * by) / all, out = Math.max(0, -v, -w, v + w - 1);
    if (out < least) {
      least = out;
      // Outside of all of them it goes with the nearest.
      const p = clamp(v, 0, 1), q = clamp(w, 0, 1 - p);
      best = [a, b, c, 1 - p - q, p, q];
      if (!out) break;
    }
  }
  return best;
}
