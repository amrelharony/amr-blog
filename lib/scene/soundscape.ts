// Two people talking, as a landscape of sound: the host's voice in front in one ink and
// the guest's behind it in the other. They take turns to lead, and the pointer lifts both.
import { Blocks, type Block } from "./blocks";
import { around, frame, unit, type Camera, type V3 } from "./camera";
import { stage, type Stage } from "./stage";

const LANES = 8;
const MOST = 76;

/** How loud one voice is at a point of the field. */
function voice(who: 0 | 1, x: number, lane: number, time: number): number {
  const lead = 0.5 + 0.5 * Math.sin(x * 0.17 - time * 0.62 + who * Math.PI);
  const grain = Math.abs(Math.sin(x * 1.93 + who * 2.1 - time * 2.3 + lane * 0.6) * 0.6 + Math.sin(x * 0.71 + who + time * 1.7 - lane * 0.9) * 0.4);
  const ridge = Math.exp(-((lane - 1.5) ** 2) * 0.42);
  return (0.10 + 0.90 * lead * lead) * (0.2 + 0.8 * grain) * ridge;
}

export function createSoundscape(canvas: HTMLCanvasElement, still: boolean): Stage | null {
  let camera: Camera | null = null;
  let finger: V3 | null = null;
  let lift = 0;
  const touch: V3 = [0, 0, 0];
  return stage(canvas, still, (gl) => {
    const renderer = Blocks.create(gl, MOST * LANES);
    if (!renderer) return null;
    return {
      draw(view) {
        // Thin strips look along the field and wide ones hold more talk, so the bars stay large.
        const pitch = view.aspect > 5 ? 0.22 : 0.42;
        const across = Math.round(Math.min(MOST, Math.max(18, view.aspect * (9.8 * Math.sin(pitch) + 3.9) * 1.1)));
        const ease = 1 - Math.exp(-view.elapsed * 6);
        lift += ((finger ? 1 : 0) - lift) * ease;
        if (finger) for (const k of [0, 2]) touch[k] += (finger[k] - touch[k]) * Math.min(1, ease * 2);
        const grow = view.still ? 1 : Math.min(1, view.time / 1.4);
        const time = view.time + 4;
        const blocks: Block[] = [];
        for (let i = 0; i < across; i++) for (let j = 0; j < LANES; j++) {
          const who = j < LANES / 2 ? 1 : 0;
          const x = i - (across - 1) / 2, z = (j - (LANES - 1) / 2) * 1.05 + (who ? -0.5 : 0.5);
          const near = Math.exp(-((x - touch[0]) ** 2 + (z - touch[2]) ** 2) * 0.05) * lift;
          const loud = voice(who, i, who ? LANES / 2 - 1 - j : j - LANES / 2, time) + 0.42 * near;
          // It starts from the middle, like someone clearing their throat.
          const open = Math.min(1, Math.max(0, grow * 2.4 - Math.abs(x) / across * 2.6));
          blocks.push({ at: [x, 0, z], size: [0.6, 0.1 + 4.6 * loud * open, 0.6], ink: who, glow: Math.min(1, loud * 0.75 + near * 0.4) });
        }
        const wide = across / 2, deep = 4.9;
        const middle: V3 = [0, 1, 0];
        camera = frame(around(middle, 30, view.aim.x * 0.10, pitch - view.aim.y * 0.05), middle, view.aspect, [
          // The ends run out of the picture. Only their middle has to fit.
          [-wide * 0.94, 0, deep], [wide * 0.94, 0, deep], [0, 0, -deep], [0, 3.9, 0],
        ], { top: 0.03, bottom: 0.05, left: 0, right: 0 });
        renderer.draw(view, camera, blocks, {
          sun: unit([-0.7 + view.aim.x * 0.8, 1.1, 0.7]), middle, radius: wide + 2,
          ground: [0, 0, wide * 1.6, 14], rule: 16,
        });
        return !view.still;
      },
      hover(point) {
        if (!point || !camera) {
          finger = null;
          return;
        }
        // Follow the pointer's line of sight down to the ground.
        const ray = camera.ray(point.x, point.y);
        const far = -camera.eye[1] / Math.min(-0.02, ray[1]);
        finger = [camera.eye[0] + ray[0] * far, 0, camera.eye[2] + ray[2] * far];
      },
      destroy: () => renderer.destroy(),
    };
  }, true);
}
