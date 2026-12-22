// The review case, stacked up: every case is a block as tall as the minutes it takes, so
// the two days' volumes compare the way their hours do.
import { Blocks, hit, type Block } from "./blocks";
import { around, frame, unit, type Camera, type V3 } from "./camera";
import { pin, stage, type Stage } from "./stage";

const ACROSS = 10;
const MINUTE = 0.27;
const SIZE = 0.8;

export interface CaseloadOptions {
  still: boolean;
  /** Cases a day, minutes for every first check, and minutes more for an exception. */
  cases: number;
  first: number;
  more: number;
  /** Exceptions on each day. */
  exceptions: number[];
  /** Arabic readers start on the right. */
  rtl: boolean;
  labels: { days: HTMLElement[]; tip: HTMLElement | null };
  /** The pointer is on an ordinary case (0), an exception (1), or neither (-1). */
  onHover: (kind: -1 | 0 | 1) => void;
}

/** Falls from above and bounces twice. */
const drop = (t: number) => {
  if (t <= 0) return 1;
  if (t < 0.45) return 1 - (t / 0.45) ** 2;
  if (t < 0.78) return 0.10 * (1 - ((t - 0.615) / 0.165) ** 2);
  if (t < 1) return 0.022 * (1 - ((t - 0.89) / 0.11) ** 2);
  return 0;
};

export function createCaseload(canvas: HTMLCanvasElement, { still, cases, first, more, exceptions, rtl, labels, onHover }: CaseloadOptions): Stage | null {
  const rows = Math.ceil(cases / ACROSS);
  const apart = (ACROSS + 2.4) / 2;
  const middleOf = (day: number) => (day * 2 - (exceptions.length - 1)) * apart * (rtl ? -1 : 1);
  const spots = exceptions.flatMap((count, day) => Array.from({ length: cases }, (_, i) => {
    // The cases that need investigation stand together at the back.
    const x = middleOf(day) + ((i % ACROSS) - (ACROSS - 1) / 2) * (rtl ? -1 : 1);
    return { day, order: i, x, z: Math.floor(i / ACROSS) - (rows - 1) / 2, hard: i < count };
  }));
  const hard = spots.filter((s) => s.hard);
  const tall = (first + more) * MINUTE;
  const side = apart * (exceptions.length - 1) + ACROSS / 2, deep = rows / 2;
  const subject: V3[] = [-1, 1].flatMap((x) => [
    [x * side, 0, deep], [x * side, 0, -deep], [x * side, tall, -deep], [x * side, tall * 0.4, deep],
  ] as V3[]);
  const glow = spots.map(() => 0);

  let picked = -1;
  let turn = 0, turned = 0;
  let camera: Camera | null = null;
  let solid: Block[] = [];

  return stage(canvas, still, (gl) => {
    const renderer = Blocks.create(gl, spots.length + hard.length);
    if (!renderer) return null;
    const pick = (point: { x: number; y: number } | null) => {
      const next = point && camera ? hit(camera.eye, camera.ray(point.x, point.y), solid) : -1;
      if (next === picked) return;
      picked = next;
      onHover(next < 0 ? -1 : spots[next].hard ? 1 : 0);
    };
    return {
      draw(view) {
        const ease = view.still ? 1 : 1 - Math.exp(-view.elapsed * 9);
        turned += (turn - turned) * ease;
        let moving = Math.abs(turn - turned) > 0.001;
        const blocks: Block[] = [];
        spots.forEach((s, i) => {
          const aim = i === picked ? 1 : 0;
          glow[i] += (aim - glow[i]) * ease;
          moving ||= Math.abs(aim - glow[i]) > 0.01;
          const t = view.still ? 1 : Math.min(1, Math.max(0, (view.time - 0.1 - s.order * 0.006) / 0.5));
          moving ||= t < 1;
          blocks.push({ at: [s.x, 0, s.z], size: [SIZE, Math.max(0.01, first * MINUTE * (1 - (1 - t) ** 3)), SIZE], ink: 0, glow: glow[i] });
        });
        // Then the investigations land on top, one case after another.
        hard.forEach((s) => {
          const t = view.still ? 1 : (view.time - 0.75 - s.order * 0.045) / 0.8;
          moving ||= t < 1;
          if (t <= 0) return;
          const at: V3 = [s.x, first * MINUTE + 0.05 + drop(t) * 7, s.z];
          blocks.push({ at, size: [SIZE, more * MINUTE - 0.05, SIZE], ink: 1, glow: glow[s.day * cases + s.order] });
        });
        solid = spots.map((s) => ({ at: [s.x, 0, s.z], size: [1, (s.hard ? first + more : first) * MINUTE, 1], ink: 0 }));

        // From far away, so that neither day looks bigger for being nearer.
        const middle: V3 = [0, tall * 0.3, 0];
        camera = frame(around(middle, 80, (rtl ? 0.2 : -0.2) + turned + view.aim.x * 0.05, 0.5 - view.aim.y * 0.05), middle, view.aspect, subject, {
          top: 0.06, bottom: 46 / view.height, left: 0.03, right: 0.03,
        });
        renderer.draw(view, camera, blocks, {
          sun: unit([-0.8 + view.aim.x * 0.9, 1.25, 0.75]), middle, radius: Math.hypot(side, deep) + 1,
          // A storey is a minute.
          ground: [0, 0, side * 1.5, deep + 6], rule: 15, storey: MINUTE,
        });
        labels.days.forEach((label, day) => pin(label, camera!, [middleOf(day), 0, deep + 0.5], view, true));
        if (picked >= 0) pin(labels.tip, camera, [spots[picked].x, solid[picked].size[1], spots[picked].z], view, true);
        return !view.still && moving;
      },
      hover: pick,
      drag(dx) {
        turn = Math.min(0.9, Math.max(-0.9, turn - dx * 0.006));
      },
      press: pick,
      destroy: () => renderer.destroy(),
    };
  });
}
