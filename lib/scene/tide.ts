// The sea of lines at the foot of the page. One ink comes in from the left and the other
// from the right. Where they meet they share the paper, and the messages that run along the
// lines change ink as they cross. The pointer lifts the water, and a tap sends a ring over it.
import { program } from "./gl";
import { unit } from "./camera";
import { stage, type Stage } from "./stage";
import { EYE, HORIZON, SHRINK, TIDE_FRAGMENT, TIDE_VERTEX } from "./tide-shaders";

const DEEP = 14, ROWS = 96;

export function createTide(canvas: HTMLCanvasElement, still: boolean): Stage | null {
  let finger: [number, number] | null = null;
  let lift = 0;
  let aspect = 1;
  let next = 0;
  const touch = [0, 2];
  const drops = new Float32Array(12).fill(-1);

  /** The place on calm water behind a point of the picture. */
  const place = (at: { x: number; y: number }): [number, number] => {
    const w = Math.min(1 + DEEP * SHRINK, EYE / Math.max(0.05, HORIZON - at.y));
    return [at.x * aspect * w, Math.max(0, (w - 1) / SHRINK)];
  };

  return stage(canvas, still, (gl) => {
    const sea = program(gl, TIDE_VERTEX, TIDE_FRAGMENT);
    const empty = gl.createVertexArray();
    if (!sea) return null;
    return {
      draw(view) {
        aspect = view.aspect;
        const ease = 1 - Math.exp(-view.elapsed * 5);
        lift += ((finger ? 1 : 0) - lift) * ease;
        if (finger) for (const k of [0, 1]) touch[k] += (finger[k] - touch[k]) * Math.min(1, ease * 1.6);
        for (let i = 2; i < drops.length; i += 3) if (drops[i] >= 0) drops[i] = drops[i] > 5 ? -1 : drops[i] + view.elapsed;
        const come = view.still ? 1 : 1 - (1 - Math.min(1, view.time / 2.2)) ** 3;
        const columns = Math.round(Math.min(260, Math.max(90, view.width / 6)));

        view.film.begin();
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        // Paper without ink still hides the lines behind it, so nothing is blended.
        gl.disable(gl.BLEND);
        gl.useProgram(sea.handle);
        gl.bindVertexArray(empty);
        const { at } = sea;
        gl.uniform2i(at.grid, columns, ROWS);
        gl.uniform1f(at.aspect, view.aspect);
        gl.uniform1f(at.deep, DEEP);
        gl.uniform1f(at.rise, 0.25 + 0.75 * come);
        gl.uniform1f(at.open, come);
        gl.uniform1f(at.time, view.time + 20);
        gl.uniform1f(at.middle, Math.min(2.6, 0.8 + view.aspect * 0.4));
        gl.uniform3f(at.finger, touch[0], touch[1], lift);
        gl.uniform3fv(at.drops, drops);
        gl.uniform3fv(at.inks, view.inks);
        gl.uniform1f(at.light, view.light ? 1 : 0);
        gl.uniform3fv(at.lamp, unit([-0.55 + view.aim.x * 0.9, 0.8, -0.35 - view.aim.y * 0.4]));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (2 * columns + 4) * ROWS);
        gl.bindVertexArray(null);
        return !view.still;
      },
      hover(point) {
        finger = point && place(point);
      },
      press(point) {
        drops.set([...place(point), 0], next * 3);
        next = (next + 1) % 4;
      },
      destroy() {
        gl.deleteVertexArray(empty);
        gl.deleteProgram(sea.handle);
      },
    };
  });
}
