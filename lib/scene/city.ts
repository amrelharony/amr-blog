// The archive as a city: a block for every year, a tower for every month, a lit window
// for every article.
import type { MonthGroup } from "@/lib/archive";
import { Blocks, hit, type Block } from "./blocks";
import { around, frame, unit, type Camera, type V3 } from "./camera";
import { pin, stage, type Act, type Stage } from "./stage";

const WIDE = 0.68;
const AVENUE = 1.3;
/** Windows on one storey: three on each of four sides. */
const STOREY = 12;

export interface CityOptions {
  still: boolean;
  months: MonthGroup[];
  /** Twelve labels for the months, one for each year from the newest, and the one that follows the pointer. */
  labels: { months: HTMLElement[]; years: HTMLElement[]; tip: HTMLElement | null };
  /** The pointer moved to another tower, or off them (-1). */
  onHover: (index: number) => void;
  /** The tower under the pointer was clicked. */
  onOpen: () => void;
}

export interface City extends Stage {
  /** Lights up one year, or none. */
  highlight(year: number | null): void;
}

export function createCity(canvas: HTMLCanvasElement, { still, months, labels, onHover, onOpen }: CityOptions): City | null {
  const years = [...new Set(months.map((m) => m.year))].sort((a, b) => b - a);
  const floors = months.map((m) => Math.ceil(m.count / STOREY));
  const top = Math.max(...floors);
  // A single quiet year gets higher storeys, so that it still has a skyline.
  const storey = Math.min(0.3, Math.max(0.107, (years.length > 1 ? 4.5 : 2.4) / top));
  const depth = ((years.length - 1) / 2) * AVENUE;
  // The newest year stands in front.
  const spots = months.map((m): V3 => [m.month - 5.5, 0, depth - years.indexOf(m.year) * AVENUE]);
  const glow = months.map(() => 0);
  const front = depth + WIDE / 2, side = 5.5 + WIDE / 2;
  const subject: V3[] = [
    [-side, 0, front], [side, 0, front], [-side, 0, -front], [side, 0, -front],
    ...months.map((_, i): V3 => [spots[i][0], floors[i] * storey, spots[i][2]]),
  ];

  let picked = -1;
  let year: number | null = null;
  let turn = 0, turned = 0;
  let camera: Camera | null = null;
  let blocks: Block[] = [];
  let dim = 0;

  const result = stage(canvas, still, (gl): Act | null => {
    const renderer = Blocks.create(gl, months.length);
    if (!renderer) return null;
    const at = (point: { x: number; y: number } | null) => (point && camera ? hit(camera.eye, camera.ray(point.x, point.y), blocks) : -1);
    const pick = (index: number) => {
      if (index === picked) return;
      picked = index;
      canvas.style.cursor = index < 0 ? "" : "pointer";
      onHover(index);
    };
    return {
      draw(view) {
        const ease = view.still ? 1 : 1 - Math.exp(-view.elapsed * 9);
        turned += (turn - turned) * ease;
        // Narrow screens look at the city more from its corner and from higher up.
        const narrow = Math.min(1, Math.max(0, 2 - view.aspect));
        const yaw = -0.44 - narrow * 0.3 + turned + view.aim.x * 0.05;
        let growing = false;
        blocks = months.map((m, i) => {
          // Towers rise in the order the months were lived.
          const t = view.still ? 1 : Math.min(1, Math.max(0, (view.time - 0.15 - (i / months.length) * 1.1) / 0.9));
          growing ||= t < 1;
          const rise = 1 - Math.pow(1 - t, 3) * Math.cos(t * 5);
          const lit = i === picked ? 1 : m.year === year ? 0.62 : 0;
          glow[i] += (lit - glow[i]) * ease;
          return { at: spots[i], size: [WIDE, Math.max(0.02, floors[i] * storey * rise), WIDE], ink: m.tech * 2 > m.count ? 0 : 1, glow: glow[i], windows: [m.tech, m.count] };
        });
        const quiet = picked >= 0 || year !== null ? 0.5 : 0;
        dim += (quiet - dim) * ease;

        const middle: V3 = [0, (top * storey) / 3, 0];
        camera = frame(around(middle, 21, yaw, (years.length > 1 ? 0.44 : 0.3) + narrow * 0.22 - view.aim.y * 0.05), middle, view.aspect, subject, {
          top: 62 / view.height, bottom: 30 / view.height, left: (years.length > 1 ? 46 : 12) / view.width, right: 14 / view.width,
        });
        renderer.draw(view, camera, blocks, {
          sun: unit([-0.75 + view.aim.x * 0.9, 1.15 + view.aim.y * 0.3, 0.8]),
          middle, radius: Math.hypot(side, front, top * storey * 0.75),
          ground: [0, 0, side * 1.9, front + 5],
          rule: 1 / storey, storey, dim,
        });

        labels.months.forEach((label, i) => pin(label, camera!, [i - 5.5, 0, front + 0.42], view));
        labels.years.forEach((label, i) => pin(label, camera!, [-side - 0.3, 0, depth - i * AVENUE], view));
        if (picked >= 0) pin(labels.tip, camera, [spots[picked][0], blocks[picked].size[1], spots[picked][2]], view, true);
        return !view.still && (growing || Math.abs(turn - turned) > 0.001 || Math.abs(quiet - dim) > 0.01
          || glow.some((g, i) => Math.abs(g - (i === picked ? 1 : months[i].year === year ? 0.62 : 0)) > 0.01));
      },
      hover: (point) => pick(at(point)),
      drag(dx) {
        turn = Math.min(1.1, Math.max(-0.75, turn - dx * 0.006));
      },
      press(point, touch) {
        // The city turns a little under a pointer at rest, so a click opens the tower that is lit.
        if (touch || picked < 0) pick(at(point));
        // A finger can't hover, so a tap only names the tower, and its label opens it.
        if (!touch && picked >= 0) onOpen();
      },
      destroy: () => renderer.destroy(),
    };
  });
  return result && {
    ...result,
    highlight(next) {
      year = next;
      result.refresh();
    },
  };
}
