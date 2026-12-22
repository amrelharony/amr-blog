// Figures that stand for a page or a state of the site, where a pictogram used to be.
// They are drawn like the article figures in lib/figures.ts, but articles never get one.
import { add, turned, turnX, turnZ, type Kit, type V3 } from "./figures";

const TAU = Math.PI * 2;
/** Rounds a circle's sine or cosine towards a square. */
const square = (x: number, by: number) => Math.sign(x) * Math.abs(x) ** by;

/** A pillow with rounded corners, `w` by `h` by `d` from its middle. */
function pillow(k: Kit, ink: 0 | 1, c: V3, w: number, h: number, d: number) {
  k.sheet(ink, 72, 28, (u, v) => {
    // Most of the lines go to the two faces, and a few to the thin side between them.
    const s = v * 2 - 1, far = Math.abs(s);
    const a = u * TAU, b = (Math.sign(s) * (far < 0.2 ? far * 5 : 1 + (far - 0.2) * 1.25) * Math.PI) / 4;
    const r = (Math.cos(b) ** 5 + Math.abs(Math.sin(b)) ** 5) ** -0.2;
    const out = r * Math.max(0, Math.cos(b));
    return [c[0] + w * out * square(Math.cos(a), 0.5), c[1] + h * out * square(Math.sin(a), 0.5), c[2] + d * r * Math.sin(b)];
  });
}

export const EMBLEMS = {
  /** Search */
  lens(k) {
    k.pose({ size: 0.42, yaw: -0.42, pitch: 0.3 });
    k.ground();
    const c: V3 = [-0.24, 0.24, 0];
    k.tube(1, (t) => [c[0] + 0.62 * Math.cos(t * TAU), c[1] + 0.62 * Math.sin(t * TAU), 0], 0.085, { rows: 90, cols: 16, loop: true });
    k.sheet(0, 64, 18, (u, v) => {
      const a = u * TAU, r = 0.58 * v;
      return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), 0.2 * (1 - v * v)];
    });
    const on = (s: number): V3 => [c[0] + s * Math.SQRT1_2, c[1] - s * Math.SQRT1_2, 0];
    k.tube(1, (t) => on(0.66 + t * 0.2), 0.06, { rows: 6, cols: 14 });
    k.tube(0, (t) => on(0.84 + t * 0.92), (t) => 0.115 * Math.min(1, 6 * t + 0.6, 6 * (1 - t)) ** 0.5, { rows: 40, cols: 18 });
  },

  /** Tech */
  chip(k) {
    k.pose({ size: 0.42, yaw: -0.5, pitch: 0.5 });
    k.ground();
    pillow(k, 0, [0, 0.06, 0], 0.72, 0.16, 0.72);
    // The core, raised in the middle.
    k.box(1, [0, 0.26, 0], [0.62, 0.1, 0.62]);
    for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) k.box(0, [x, 0.33, z], [0.2, 0.07, 0.2]);
    for (let side = 0; side < 4; side++) for (let i = -3; i <= 3; i++) {
      const a = (side * Math.PI) / 2, out = (x: number, y: number): V3 => {
        const along = i * 0.185;
        return [x * Math.cos(a) - along * Math.sin(a), y, x * Math.sin(a) + along * Math.cos(a)];
      };
      k.rod(1, out(0.68, 0.06), out(0.95, 0.06), 0.038);
      k.rod(1, out(0.95, 0.08), out(0.95, -0.2), 0.038);
      k.rod(1, out(0.93, -0.18), out(1.12, -0.18), 0.038);
    }
  },

  /** Library */
  shelf(k) {
    k.pose({ size: 0.43, yaw: 0.5, pitch: 0.24 });
    k.ground();
    const wide = Math.max(1.2, k.reach * 0.8);
    k.box(0, [0, -0.72, 0], [wide * 2, 0.1, 0.86]);
    let x = -wide + 0.12, last = 0;
    while (x < wide - 0.2) {
      const w = k.pick(0.13, 0.27), h = k.pick(0.95, 1.42), ink = (last = last ? 0 : 1) as 0 | 1;
      // Now and then a book leans on the one before it.
      const lean = k.random() < 0.16 ? 0.2 : 0;
      const put = (p: V3): V3 => add(turnZ(p, lean), [x + w / 2 + lean * h * 0.95, -0.67, 0]);
      k.box(ink, [0, h / 2, 0], [w, h, 0.66], put);
      for (const at of [0.16, 0.8]) k.box(ink ? 0 : 1, [0, h * at, 0.335], [w * 1.02, 0.05, 0.02], put);
      x += w + 0.025 + lean * h * 0.98;
    }
  },

  /** Short notes */
  talk(k) {
    k.pose({ size: 0.44, yaw: -0.38, pitch: 0.16 });
    k.ground();
    pillow(k, 0, [0.42, 0.34, -0.34], 0.72, 0.46, 0.13);
    k.tube(0, (t) => [0.78 + 0.16 * t, 0.02 - 0.42 * t, -0.34], (t) => 0.17 * (1 - t), { rows: 16, cols: 14 });
    pillow(k, 1, [-0.32, -0.2, 0.18], 0.78, 0.5, 0.15);
    k.tube(1, (t) => [-0.72 - 0.18 * t, -0.56 - 0.42 * t, 0.18], (t) => 0.19 * (1 - t), { rows: 16, cols: 14 });
    for (const x of [-0.7, -0.32, 0.06]) k.ball(0, [x, -0.2, 0.36], 0.095, 24);
  },

  /** Newsletter */
  letter(k) {
    k.pose({ size: 0.45, yaw: 0.42, pitch: 0.26, roll: -0.1 });
    k.ground();
    const w = 0.86, h = 0.56;
    k.face(0, [-w, -h, -0.07], [w, -h, -0.07], [w, h, -0.07], [-w, h, -0.07]);
    // The flap stands open behind the letter.
    k.face(0, [-w, h, -0.07], [w, h, -0.07], [0.12, h + 0.56, -0.24], [-0.12, h + 0.56, -0.24]);
    k.box(1, [0, 0.36, 0], [w * 1.72, h * 1.7, 0.03]);
    for (let i = 0; i < 3; i++) k.box(0, [i === 2 ? -0.2 : 0, 0.68 - i * 0.15, 0.025], [i === 2 ? 0.7 : 1.1, 0.045, 0.02]);
    k.face(0, [-w, -h, 0.09], [-w, h, 0.09], [0, -0.06, 0.13], [0, -0.06, 0.13]);
    k.face(0, [w, -h, 0.09], [w, h, 0.09], [0, -0.06, 0.13], [0, -0.06, 0.13]);
    k.face(0, [-w, -h, 0.10], [w, -h, 0.10], [0.08, 0.05, 0.16], [-0.08, 0.05, 0.16]);
    for (const x of [-w, w]) k.face(0, [x, -h, -0.07], [x, -h, 0.09], [x, h, 0.09], [x, h, -0.07]);
  },

  /** No connection */
  plug(k) {
    k.pose({ size: 0.4, yaw: 0.34, pitch: 0.24, roll: 0.42 });
    k.ground();
    const far = k.reach + 0.6;
    const along = (profile: [number, number][], ink: 0 | 1) => {
      const at = turned(profile);
      k.sheet(ink, 48, 30, (u, v) => {
        const [r, x] = at(v), a = u * TAU;
        return [x, r * Math.cos(a), r * Math.sin(a)];
      });
    };
    along([[-0.95, 0.07], [-0.86, 0.15], [-0.74, 0.17], [-0.62, 0.3], [-0.3, 0.34], [-0.2, 0.34], [-0.2, 0]], 0);
    for (const z of [-0.14, 0.14]) k.rod(1, [-0.2, 0, z], [0.1, 0, z], 0.045);
    along([[0.34, 0], [0.34, 0.36], [0.46, 0.38], [0.8, 0.34], [0.94, 0.18], [1.04, 0.15], [1.14, 0.07]], 1);
    k.tube(0, (t) => [-0.9 - far * t, 0.3 * Math.sin(t * 6) * t, 0], 0.065, { rows: 60, cols: 12 });
    k.tube(1, (t) => [1.1 + far * t, -0.3 * Math.sin(t * 6) * t, 0], 0.065, { rows: 60, cols: 12 });
  },

  /** Something broke */
  snapped(k) {
    k.pose({ size: 0.36, yaw: 0.2, pitch: 0.3, roll: -0.5 });
    k.ground();
    const link = (x: number, tip: number, from: number, to: number, ink: 0 | 1, turn = 0) => k.tube(ink, (t) => {
      const a = from + (to - from) * t, c = Math.cos(a), s = Math.sin(a);
      return add(turnZ(turnX([0.66 * square(c, 0.8), 0.42 * s, 0], tip), turn), [x, 0, 0]);
    }, 0.125, { rows: 80, cols: 16, loop: to - from === TAU, twist: 2 });
    const count = Math.ceil(k.reach / 0.86);
    for (const side of [-1, 1]) {
      for (let i = 1; i <= count; i++) link(side * (0.02 + 0.86 * i), i % 2 ? 0.85 : -0.7, 0, TAU, i % 2 ? 0 : 1);
      // The two halves of the link between them, pulled apart.
      link(side * 0.08, -0.7, side > 0 ? -1.3 : Math.PI - 1.3, side > 0 ? 1.3 : Math.PI + 1.3, 1, side * 0.16);
    }
  },

  /** Nothing here yet */
  carton(k) {
    k.pose({ size: 0.44, yaw: 0.62, pitch: 0.5, y: 0.54 });
    k.ground();
    const s = 0.58, low = -0.52, top = 0.3;
    k.face(1, [-s, low, -s], [s, low, -s], [s, low, s], [-s, low, s]);
    for (let i = 0; i < 4; i++) {
      const spin = ([x, y, z]: V3): V3 => {
        const a = (i * TAU) / 4;
        return [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
      };
      k.face(0, spin([-s, low, s]), spin([s, low, s]), spin([s, top, s]), spin([-s, top, s]));
      k.face(1, spin([-s, top, s]), spin([s, top, s]), spin([s * 0.94, top - 0.06, s + 0.36]), spin([-s * 0.94, top - 0.06, s + 0.36]));
    }
  },
} satisfies Record<string, (k: Kit) => void>;

export type EmblemName = keyof typeof EMBLEMS;
