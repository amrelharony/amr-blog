// His head turns for real. Thirteen drawn heads (heads.webp) lie on a plane: how far he looks to the side, from
// -1 to 1, and from -1, up, to 1, down. The one that looks straight ahead is put together in live.js and lies in
// the middle. Every head has the same knots on it (heads.json), so in between he has a face between those around
// that point, and one picture gives way to the next on the same face.

const ROWS = [
  [['up', -1], ['up-half', -.55], ['up-front', 0], ['up-right', 1]],
  [['left', -1], ['left-half', -.55], ['', 0], ['right-half', .35], ['right', 1]],
  [['down', -1], ['down-half', -.55], ['down-front', 0], ['down-right-half', .55], ['down-right', 1]]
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

// What he says and feels while his head is turned or lowered (faces.webp, faces.json): the middle of a face, laid over the head.
// Every one of these hangs on the knots of the head it was made for, so it goes along with every head on that side.
let felt = null, sought;
export const faces = () => felt;
/** Loads them, once. Until then a turned head smiles, and he looks straight ahead when he speaks. */
export function openFaces(image, arrived) {
  return sought ??= (async () => {
    const at = file => new URL(file, import.meta.url).href;
    const [data, picture] = await Promise.all([fetch(at('faces.json')).then(answer => answer.ok ? answer.json() : Promise.reject(Error('faces'))), image(at('faces.webp')), openHeads(image, () => {})]);
    if (!read) throw Error('heads');
    for (const set of Object.values(data.sets)) {
      const { at: [left, top], uv } = read.heads[set.base], [x, y, w, h] = set.box;
      // Where each knot is in the box, and the triangles that reach into it.
      set.uv = Float32Array.from(uv, (v, i) => v - (i % 2 ? top + y : left + x));
      set.order = [];
      for (let i = 0; i < read.order.length; i += 3) {
        const three = read.order.slice(i, i + 3), us = three.map(k => set.uv[k * 2]), vs = three.map(k => set.uv[k * 2 + 1]);
        if (Math.max(...us) > 0 && Math.min(...us) < w && Math.max(...vs) > 0 && Math.min(...vs) < h + 14) set.order.push(...three);
      }
    }
    felt = { ...data, picture };
    arrived();
    return true;
  })().catch(() => { sought = undefined; return false; });
}
const SPOKEN = { m: 'm', f: 'f', ee: 'ee', s: 'ee', oo: 'oo', sh: 'oo', oh: 'oh', r: 'oh', ah: 'ah', aa: 'ah', rest: 'closed' };
/** Which of them a mouth takes while it speaks. */
export const spoken = lip => SPOKEN[lip] ?? 'eh';
/** Which of them shows what his eyes, brows and mouth show from the front. '' is the broad smile of the head itself. */
export function feeling(eyes, brows, mouth) {
  if (mouth === 'laugh' || eyes === 'laugh') return 'laugh';
  if (/^(?:closed|sleepy|lid-3|squeeze)$/.test(eyes)) return 'shut';
  if (mouth === 'shock' || eyes === 'wow' || brows === 'surprise') return 'surprised';
  if (mouth === 'oh' || mouth === 'ah') return mouth;
  if (/^(?:worry|sad|tired)$/.test(brows) || eyes === 'worry' || mouth === 'sigh' || mouth === 'sad') return 'worried';
  if (brows.startsWith('doubt') || mouth === 'think') return 'doubtful';
  if (/^(?:determined|frown|down)$/.test(brows)) return 'stern';
  if (/^(?:proud|cheeky|half-left|half-right)$/.test(mouth)) return 'proud';
  return mouth === 'rest' ? 'plain' : mouth === 'smile' ? 'closed' : '';
}
// A head that looks down has fewer of them. These come closest.
export const LOW = { oo: 'oh', f: 'm', plain: 'closed', proud: 'closed', doubtful: 'm', stern: 'm', worried: 'm', laugh: 'ah' };
/** The set that a head takes them from, and what that set calls it: [set, name], or null for a head that looks up at us. */
export function worn(head, name) {
  if (!felt || !name || !head || head === 'up-front') return null;
  if (head.startsWith('down')) return [head === 'down-front' ? 'f' : head.includes('right') ? 'e' : 'd', LOW[name] ?? name];
  const set = head.includes('right') ? 'r' : head.startsWith('up') && Object.hasOwn(felt.sets.u.faces, name) && name !== 'plain' ? 'u' : 'l';
  return Object.hasOwn(felt.sets[set].faces, name) ? [set, name] : null;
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
