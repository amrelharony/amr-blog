// A category's figure in stipple, the engraver's other technique: tens of thousands of
// ink dots that drift, gather into the figure, part around the pointer and close again.
// Going from one category to the next, the dots leave the last figure for the new one.
import { seeded, type Motif } from "@/lib/engraving";
import { DEPTH_FRAGMENT } from "./block-shaders";
import { around, frame, unit, type Camera, type V3 } from "./camera";
import { FIGURE_VERTEX } from "./exhibit-shaders";
import { program } from "./gl";
import { CORNER } from "./mesh";
import { sculpt, type Sculpture } from "./sculpture";
import { stage, type Stage } from "./stage";
import { DOT_FRAGMENT, DOT_VERTEX, MOVE_FRAGMENT, MOVE_VERTEX } from "./stipple-shaders";

const DISTANCE = 4;
const IDLE = 0.2;
/** Share of the dots that lie on the ground, in rings around the figure. */
const GROUND = 0.16;

/** The figure the dots last formed, so that the next page can start from it. */
let last: { seed: string; motif: Motif } | null = null;

/**
 * Spreads dots evenly over a figure's surfaces: x, y, z, a number of its own, normal and ink for each.
 * `ground` is the share of them that lies around it.
 */
export function scatter({ vertices, indices, radius }: Sculpture, count: number, seed: string, ground = GROUND): { homes: Float32Array; looks: Float32Array; area: number } {
  const random = seeded(seed);
  const homes = new Float32Array(count * 4), looks = new Float32Array(count * 4);
  const areas = new Float64Array(indices.length / 3);
  let total = 0;
  for (let f = 0; f < areas.length; f++) {
    const [a, b, c] = [indices[f * 3] * CORNER, indices[f * 3 + 1] * CORNER, indices[f * 3 + 2] * CORNER];
    const u = [0, 1, 2].map((k) => vertices[b + k] - vertices[a + k]), v = [0, 1, 2].map((k) => vertices[c + k] - vertices[a + k]);
    total += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    areas[f] = total;
  }
  const standing = Math.round(count * (1 - ground));
  let f = 0;
  for (let i = 0; i < standing; i++) {
    // Evenly spaced along the summed areas, with a little chance: no clumps, no gaps.
    const at = ((i + random()) / standing) * total;
    while (f < areas.length - 1 && areas[f] < at) f++;
    let s = random(), t = random();
    if (s + t > 1) [s, t] = [1 - s, 1 - t];
    const [a, b, c] = [indices[f * 3] * CORNER, indices[f * 3 + 1] * CORNER, indices[f * 3 + 2] * CORNER];
    const mix = (k: number) => vertices[a + k] * (1 - s - t) + vertices[b + k] * s + vertices[c + k] * t;
    homes.set([mix(0), mix(1), mix(2), random()], i * 4);
    const n = unit([mix(3), mix(4), mix(5)]);
    looks.set([n[0], n[1], n[2], vertices[a + 8]], i * 4);
  }
  for (let i = standing; i < count; i++) {
    const ring = 0.25 + Math.floor(random() * 15) * 0.085, a = random() * Math.PI * 2;
    const r = radius * (ring + 0.03 * Math.sin(a * 12) * Math.min(1, ring));
    homes.set([r * Math.cos(a), 0, r * Math.sin(a), random()], i * 4);
    looks.set([0, 1, 0, ring > 1.35 ? 3 : 2], i * 4);
  }
  return { homes, looks, area: total / 2 };
}

export interface Dots extends Stage {
  /** Blows the dots away. They come back by themselves. */
  scatter(): void;
}

/** `loose` is the share of the dots, 0 to 1, that drift about and never find their place. */
export function createStipple(canvas: HTMLCanvasElement, still: boolean, seed: string, motif: Motif, loose = 0): Dots | null {
  const figure = sculpt(seed, motif);
  if (!figure) return null;
  const { radius, height } = figure;
  const reach = Math.max(radius, height * 0.6);
  // Phones have fewer pixels to fill, and less to fill them with.
  const count = matchMedia("(pointer: coarse)").matches || canvas.clientWidth < 420 ? 30_000 : 46_000;
  const { homes, looks, area } = scatter(figure, count, seed);
  // Dots of full size would cover this share of the figure, whatever its area and their number.
  const across = 2 * Math.sqrt((0.62 * area) / (count * (1 - GROUND) * Math.PI));

  // Where the dots come from: the figure on the last page, or a loose cloud.
  const places = new Float32Array(count * 3), random = seeded(seed + " start");
  const before = !still && last && last.motif !== motif ? sculpt(last.seed, last.motif) : null;
  if (before) {
    const from = scatter(before, count, last!.seed).homes;
    // Neighbours shouldn't stay neighbours, or the old figure would only bend into the new one.
    const step = 7919;
    for (let i = 0; i < count; i++) {
      const j = ((i * step) % count) * 4;
      places.set([from[j], from[j + 1], from[j + 2]], i * 3);
    }
  } else for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2, r = reach * (0.5 + 1.5 * Math.sqrt(random()));
    places.set([r * Math.cos(a), height * random() ** 1.4 * 1.1, r * Math.sin(a)], i * 3);
  }
  last = { seed, motif };

  const drum: V3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    drum.push([radius * 1.3 * Math.cos(a), 0, radius * 1.3 * Math.sin(a)], [radius * 0.96 * Math.cos(a), height, radius * 0.96 * Math.sin(a)]);
  }

  let turn = still ? 0 : -0.7, speed = IDLE;
  let held = false;
  /** How far a finger has turned the figure since the last frame. */
  let pulled = 0;
  let camera: Camera | null = null;
  let finger: { x: number; y: number } | null = null;
  let push = 0;
  let gust = 0;

  const scene = stage(canvas, still, (gl) => {
    const move = program(gl, MOVE_VERTEX, MOVE_FRAGMENT, ["nextPlace", "nextSpeed"]);
    const dot = program(gl, DOT_VERTEX, DOT_FRAGMENT);
    const solid = program(gl, FIGURE_VERTEX, DEPTH_FRAGMENT);
    if (!move || !dot || !solid) return null;
    // The figure itself is never seen. It only hides the dots on its far side.
    const body = gl.createVertexArray();
    gl.bindVertexArray(body);
    const corners = gl.createBuffer(), order = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, figure.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, CORNER * 4, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const fixed = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fixed);
    const facts = new Float32Array(count * 8);
    for (let i = 0; i < count; i++) {
      facts.set(homes.subarray(i * 4, i * 4 + 4), i * 8);
      facts.set(looks.subarray(i * 4, i * 4 + 4), i * 8 + 4);
    }
    gl.bufferData(gl.ARRAY_BUFFER, facts, gl.STATIC_DRAW);
    const start = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) start.set(places.subarray(i * 3, i * 3 + 3), i * 6);
    // The dots are read from one buffer and written to the other, turn about.
    const sides = [0, 1].map(() => {
      const buffer = gl.createBuffer(), array = gl.createVertexArray(), feedback = gl.createTransformFeedback();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, start, gl.DYNAMIC_COPY);
      for (const at of [0, 1]) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, at * 12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, fixed);
      for (const at of [2, 3]) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, (at - 2) * 16);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffer);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      return { buffer, array, feedback };
    });

    return {
      draw(view) {
        const from = turn - pulled;
        pulled = 0;
        if (!held) {
          speed += (IDLE - speed) * (1 - Math.exp(-view.elapsed * 1.6));
          turn += speed * view.elapsed;
        }
        const middle: V3 = [0, height * 0.42, 0];
        camera = frame(around(middle, DISTANCE, view.aim.x * 0.2, figure.above - view.aim.y * 0.08), middle, view.aspect, drum, {
          top: 0.06, bottom: 0.07, left: 0.05, right: 0.05,
        });
        const spin = [Math.cos(turn), Math.sin(turn)] as const;
        push += ((finger ? 1 : 0) - push) * (1 - Math.exp(-view.elapsed * 7));

        if (view.elapsed > 0) {
          gl.useProgram(move.handle);
          gl.uniform2f(move.at.turn, ...spin);
          gl.uniform1f(move.at.time, view.time);
          gl.uniform1f(move.at.reach, reach);
          gl.uniform3f(move.at.eye, ...camera.eye);
          gl.uniform3f(move.at.ray, ...(finger ? camera.ray(finger.x, finger.y) : camera.ray(9, 9)));
          gl.uniform1f(move.at.push, push);
          gl.uniform1f(move.at.gust, gust);
          gl.uniform1f(move.at.loose, loose);
          gust = Math.max(0, gust - view.elapsed / 1.1);
          gl.uniform1f(move.at.spin, (turn - from) / view.elapsed);
          gl.enable(gl.RASTERIZER_DISCARD);
          // Small steps, so that a slow frame doesn't throw the dots about.
          const steps = Math.max(1, Math.round(view.elapsed * 90));
          for (let i = 0; i < steps; i++) {
            gl.uniform1f(move.at.elapsed, view.elapsed / steps);
            gl.uniform1f(move.at.since, view.time - view.elapsed * (1 - (i + 1) / steps));
            gl.bindVertexArray(sides[0].array);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, sides[1].feedback);
            gl.beginTransformFeedback(gl.POINTS);
            gl.drawArrays(gl.POINTS, 0, count);
            gl.endTransformFeedback();
            sides.reverse();
          }
          gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
          gl.disable(gl.RASTERIZER_DISCARD);
        }

        view.film.begin();
        const { at } = dot;
        gl.useProgram(dot.handle);
        gl.bindVertexArray(sides[0].array);
        gl.uniformMatrix4fv(at.view, false, camera.matrix);
        gl.uniform2f(at.turn, ...spin);
        gl.uniform3f(at.eye, ...camera.eye);
        gl.uniform3f(at.lamp, ...unit([-0.62 + view.aim.x * 1.1, 1.0 + view.aim.y * 0.35, 0.78]));
        gl.uniform3fv(at.inks, view.inks);
        gl.uniform1f(at.light, view.light ? 1 : 0);
        gl.uniform1f(at.still, view.still ? 1 : 0);
        gl.uniform1f(at.reach, reach);
        gl.uniform1f(at.tall, height);
        gl.uniform1f(at.size, (across * camera.zoom * view.height * view.scale) / 2);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        // First the mirror image in the ground, then the figure itself.
        for (const flip of [-1, 1]) {
          gl.disable(gl.BLEND);
          gl.colorMask(false, false, false, false);
          gl.depthMask(true);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.useProgram(solid.handle);
          gl.uniformMatrix4fv(solid.at.view, false, camera.matrix);
          gl.uniform2f(solid.at.turn, ...spin);
          gl.uniform1f(solid.at.flip, flip);
          gl.bindVertexArray(body);
          gl.drawElements(gl.TRIANGLES, figure.indices.length, gl.UNSIGNED_INT, 0);
          gl.colorMask(true, true, true, true);
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.useProgram(dot.handle);
          gl.uniform1f(at.flip, flip);
          gl.bindVertexArray(sides[0].array);
          gl.drawArrays(gl.POINTS, 0, count);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
        return !view.still;
      },
      hover(at) {
        finger = at;
      },
      drag(dx) {
        held = true;
        turn += dx * 0.011;
        pulled += dx * 0.011;
        speed = speed * 0.6 + dx * 0.4;
      },
      release() {
        held = false;
        speed = Math.max(-7, Math.min(7, speed));
      },
      destroy() {
        gl.deleteProgram(move.handle);
        gl.deleteProgram(dot.handle);
        gl.deleteProgram(solid.handle);
        for (const b of [fixed, corners, order]) gl.deleteBuffer(b);
        gl.deleteVertexArray(body);
        for (const { buffer, array, feedback } of sides) {
          gl.deleteBuffer(buffer);
          gl.deleteVertexArray(array);
          gl.deleteTransformFeedback(feedback);
        }
      },
    };
  });
  return scene && {
    ...scene,
    scatter() {
      gust = 1;
      scene.refresh();
    },
  };
}
