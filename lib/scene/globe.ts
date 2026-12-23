// The site's topics as a planet. Each topic raises the land around it, topics that share
// articles sit on the same continent, and threads join them.
import type { TopicMap } from "@/lib/archive";
import { around, dot, frame, minus, unit, type Camera, type V3 } from "./camera";
import { program, type Program } from "./gl";
import { LAND_FRAGMENT, LAND_VERTEX, PIN_FRAGMENT, PIN_VERTEX, THREAD_FRAGMENT, THREAD_VERTEX } from "./globe-shaders";
import { stage, type Act, type Stage } from "./stage";

const LAND = { down: 150, around: 240 };
const BALL = { down: 14, around: 20 };
const STEPS = 28;
const DISTANCE = 5;

export interface GlobeOptions {
  still: boolean;
  map: TopicMap;
  /** One label for each topic, in the same order. */
  labels: HTMLElement[];
  /** The topic under the pointer, or -1. */
  onHover?: (index: number) => void;
  onOpen: (index: number) => void;
}

interface Solid { array: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }

/** A ball's grid of points from pole to pole, with whatever `write` adds to each. */
function grid(down: number, round: number, size: number, write: (out: Float32Array, o: number, p: V3, v: number, u: number) => void) {
  const vertices = new Float32Array((down + 1) * (round + 1) * size);
  const indices = new Uint32Array(down * round * 6);
  let o = 0, f = 0;
  for (let i = 0; i <= down; i++) for (let j = 0; j <= round; j++) {
    const a = (i / down) * Math.PI, b = (j / round) * Math.PI * 2;
    write(vertices, o, [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], i / down, j / round);
    o += size;
    if (i < down && j < round) {
      const k = i * (round + 1) + j;
      indices.set([k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2], f);
      f += 6;
    }
  }
  return { vertices, indices };
}

/** The land: hills under the topics, as high as they are popular, in the ink they lean to. */
function terrain(map: TopicMap) {
  const most = map.topics[0]?.count ?? 1;
  const hills = map.topics.map((t) => ({ at: unit(t.at), high: 0.03 + 0.11 * Math.sqrt(t.count / most), business: 1 - t.tech }));
  const survey = (p: V3) => {
    let high = 0, ink = 0, sum = 1e-4;
    for (const h of hills) {
      const near = dot(p, h.at);
      if (near < 0.93) continue;
      const w = Math.exp((near - 1) * 95);
      high = Math.max(high, 0) + h.high * w * (1 - Math.max(high, 0) * 3);
      ink += h.business * w;
      sum += w;
    }
    // A little texture, so the coast doesn't look drawn with a compass.
    high += 0.007 * Math.sin(p[0] * 23 + p[1] * 11) * Math.sin(p[2] * 19 - p[1] * 17) * Math.min(1, high * 30);
    return { high: Math.max(0, high), ink: ink / sum };
  };
  const lift = (p: V3, high: number): V3 => [p[0] * (1 + high), p[1] * (1 + high), p[2] * (1 + high)];
  const { vertices, indices } = grid(LAND.down, LAND.around, 10, (out, o, p, v, u) => {
    const { high, ink } = survey(p);
    const here = lift(p, high);
    // The slope, from two points a little to the side.
    const side: V3 = unit(Math.abs(p[1]) > 0.99 ? [1, 0, 0] : [p[2], 0, -p[0]]);
    const up: V3 = [p[1] * side[2] - p[2] * side[1], p[2] * side[0] - p[0] * side[2], p[0] * side[1] - p[1] * side[0]];
    const step = (d: V3) => {
      const q = unit([p[0] + d[0] * 0.012, p[1] + d[1] * 0.012, p[2] + d[2] * 0.012]);
      return minus(lift(q, survey(q).high), here);
    };
    const a = step(side), b = step(up);
    const n = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
    const out_ = dot(n, p) < 0 ? -1 : 1;
    out.set([...here, n[0] * out_, n[1] * out_, n[2] * out_, v * 256, u * 512, ink, high], o);
  });
  return { vertices, indices, seats: hills.map((h) => lift(h.at, survey(h.at).high)) };
}

export function createGlobe(canvas: HTMLCanvasElement, { still, map, labels, onHover, onOpen }: GlobeOptions): Stage | null {
  const { topics, links } = map;
  const most = topics[0]?.count ?? 1;
  const sizes = topics.map((t) => 0.017 + 0.032 * Math.sqrt(t.count / most));
  const glow = topics.map(() => 0);
  const friends = topics.map((_, i) => new Set(links.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : []))));

  let picked = -1;
  // Start over the largest continent.
  let yaw = topics.length ? Math.atan2(topics[0].at[0], topics[0].at[2]) - 0.3 : 0;
  let pitch = topics.length ? Math.max(-0.5, Math.min(0.6, Math.asin(topics[0].at[1]) * 0.7)) : 0.2;
  let spin = 0, tip = 0;
  let idle = 0;
  let dim = 0;
  let spots: { x: number; y: number; front: boolean }[] = [];
  let camera: Camera | null = null;
  let size = { width: 1, height: 1 };
  const boxes: { w: number; h: number }[] = [];

  return stage(canvas, still, (gl): Act | null => {
    const land = program(gl, LAND_VERTEX, LAND_FRAGMENT), pin = program(gl, PIN_VERTEX, PIN_FRAGMENT), thread = program(gl, THREAD_VERTEX, THREAD_FRAGMENT);
    if (!land || !pin || !thread) return null;

    const upload = (data: Float32Array, indices: Uint32Array | null, stride: number, sizes: number[]): Solid => {
      const array = gl.createVertexArray();
      gl.bindVertexArray(array);
      const buffers = [gl.createBuffer()];
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      let offset = 0;
      sizes.forEach((n, at) => {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride * 4, offset * 4);
        offset += n;
      });
      if (indices) {
        buffers.push(gl.createBuffer());
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      }
      return { array, buffers, count: indices?.length ?? 0 };
    };
    /** Adds numbers that change from one copy of a shape to the next. */
    const instance = (solid: Solid, data: Float32Array, at: number, sizes: number[]) => {
      const buffer = gl.createBuffer();
      solid.buffers.push(buffer);
      gl.bindVertexArray(solid.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      const stride = sizes.reduce((a, b) => a + b, 0);
      let offset = 0;
      sizes.forEach((n, i) => {
        gl.enableVertexAttribArray(at + i);
        gl.vertexAttribPointer(at + i, n, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(at + i, 1);
        offset += n;
      });
      return buffer;
    };

    const shape = terrain(map);
    const ground = upload(shape.vertices, shape.indices, 10, [3, 3, 4]);
    const ballShape = grid(BALL.down, BALL.around, 3, (out, o, p) => out.set(p, o));
    const ball = upload(ballShape.vertices, ballShape.indices, 3, [3]);
    // Pins stand on their hilltops.
    const seats = shape.seats.map((p, i): V3 => {
      const up = unit(p);
      return [p[0] + up[0] * sizes[i] * 0.8, p[1] + up[1] * sizes[i] * 0.8, p[2] + up[2] * sizes[i] * 0.8];
    });
    const pins = new Float32Array(topics.length * 6);
    topics.forEach((t, i) => pins.set([...seats[i], sizes[i], 1 - t.tech, 0], i * 6));
    const pinStore = instance(ball, pins, 2, [4, 2]);
    const strip: Solid = { array: gl.createVertexArray(), buffers: [], count: (STEPS + 1) * 2 };
    const threads = new Float32Array(links.length * 10);
    const strongest = links[0]?.[2] ?? 1;
    links.forEach(([a, b, n], i) => threads.set([...seats[a], ...seats[b], 1 - topics[a].tech, 1 - topics[b].tech, Math.sqrt(n / strongest), 0], i * 10));
    const threadStore = instance(strip, threads, 0, [3, 3, 4]);
    gl.bindVertexArray(null);

    const nearest = (point: { x: number; y: number }) => {
      let found = -1, best = 26;
      spots.forEach((s, i) => {
        if (!s.front) return;
        const far = Math.hypot((s.x - point.x) * size.width, (s.y - point.y) * size.height) / 2;
        if (far < best) {
          best = far;
          found = i;
        }
      });
      return found;
    };
    const pick = (index: number) => {
      if (index !== picked) onHover?.(index);
      picked = index;
      canvas.style.cursor = index < 0 ? "" : "pointer";
    };

    /** Shows the labels that fit, most used topics first, on the side that faces the reader. */
    function write(eye: V3) {
      const taken: { l: number; r: number; t: number; b: number }[] = [];
      const order = topics.map((_, i) => i);
      if (picked >= 0) order.sort((a, b) => Number(b === picked) - Number(a === picked) || Number(friends[picked].has(b)) - Number(friends[picked].has(a)) || a - b);
      for (const i of order) {
        const label = labels[i];
        if (!label) continue;
        boxes[i] ??= { w: label.firstElementChild!.clientWidth, h: label.firstElementChild!.clientHeight };
        const { w, h } = boxes[i];
        const facing = dot(unit(seats[i]), unit(minus(eye, seats[i])));
        const x = ((spots[i].x + 1) / 2) * size.width, y = ((1 - spots[i].y) / 2) * size.height;
        const above = y - (sizes[i] * size.height) / 2.6 - 3;
        const box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: above - h, b: above + 1 };
        const wanted = picked < 0 || i === picked || friends[picked].has(i);
        const free = !taken.some((o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t);
        const shown = spots[i].front && facing > 0.18 && wanted && (free || i === picked) && box.l > 0 && box.r < size.width;
        if (shown) taken.push(box);
        label.style.transform = `translate(${x.toFixed(1)}px, ${above.toFixed(1)}px)`;
        label.style.opacity = shown ? String(Math.min(1, (facing - 0.18) * 4).toFixed(2)) : "0";
        label.style.visibility = shown ? "" : "hidden";
        label.toggleAttribute("data-on", i === picked);
      }
    }

    return {
      draw(view) {
        size = { width: view.width, height: view.height };
        const ease = view.still ? 1 : 1 - Math.exp(-view.elapsed * 8);
        idle += view.elapsed;
        // It turns by itself until someone takes hold of it or reads a topic.
        const cruise = picked < 0 && idle > 1.6 ? 0.055 : 0;
        spin += (cruise - spin) * (1 - Math.exp(-view.elapsed * 2.2));
        tip *= Math.exp(-view.elapsed * 2.2);
        yaw += spin * view.elapsed;
        pitch = Math.max(-0.95, Math.min(0.95, pitch + tip * view.elapsed));

        const eye = around([0, 0, 0], DISTANCE, yaw, pitch);
        // The outline of a ball seen from here, with the room its labels need.
        const right: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
        const up: V3 = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
        const rim = [right, up].flatMap((d) => [-1, 1].map((s): V3 => [d[0] * s * 1.13, d[1] * s * 1.13, d[2] * s * 1.13]));
        const seen = camera = frame(eye, [0, 0, 0], view.aspect, rim, { top: 0.07, bottom: 0.035, left: 0.02, right: 0.02 });
        spots = seats.map((p) => {
          const at = seen.project(p);
          return { x: at.x, y: at.y, front: dot(unit(p), unit(minus(eye, p))) > 0.02 };
        });

        const quiet = picked >= 0 ? 0.72 : 0;
        dim += (quiet - dim) * ease;
        topics.forEach((_, i) => {
          const aim = i === picked ? 1 : picked >= 0 && friends[picked].has(i) ? 0.75 : 0;
          glow[i] += (aim - glow[i]) * ease;
          pins[i * 6 + 5] = glow[i];
        });
        links.forEach(([a, b], i) => {
          threads[i * 10 + 9] = a === picked || b === picked ? Math.max(glow[a], glow[b]) : 0;
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, pinStore);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pins);
        gl.bindBuffer(gl.ARRAY_BUFFER, threadStore);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, threads);

        const reveal = view.still ? 1 : Math.min(1, view.time / 1.5);
        const from = unit([-0.75 + view.aim.x * 1.1, 0.75 + view.aim.y * 0.7, 0.9]);
        const ahead = unit(eye);
        // The lamp stays with the reader while the globe turns.
        const lamp = unit([0, 1, 2].map((k) => right[k] * from[0] + up[k] * from[1] + ahead[k] * from[2]) as V3);
        view.film.begin();
        const start = ({ handle, at }: Program) => {
          gl.useProgram(handle);
          gl.uniformMatrix4fv(at.view, false, seen.matrix);
          gl.uniform3fv(at.inks, view.inks);
          gl.uniform1f(at.light, view.light ? 1 : 0);
          gl.uniform3f(at.eye, ...eye);
          gl.uniform3f(at.lamp, ...lamp);
          gl.uniform1f(at.gap, 3.3 * view.scale);
          gl.uniform1f(at.dim, dim);
          gl.uniform1f(at.reveal, reveal);
          return at;
        };
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        start(land);
        gl.bindVertexArray(ground.array);
        gl.drawElements(gl.TRIANGLES, ground.count, gl.UNSIGNED_INT, 0);

        const shown = view.still ? 1 : Math.min(1, Math.max(0, (view.time - 0.8) / 1.2));
        gl.bindVertexArray(ball.array);
        start(pin);
        gl.drawElementsInstanced(gl.TRIANGLES, ball.count, gl.UNSIGNED_INT, 0, Math.ceil(topics.length * shown));

        const at = start(thread);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform2f(at.screen, view.film.width / 2, view.film.height / 2);
        gl.uniform1f(at.width, 1.15 * view.scale);
        gl.uniform1f(at.steps, STEPS);
        gl.uniform1f(at.time, view.time);
        gl.uniform1f(at.reveal, shown);
        gl.bindVertexArray(strip.array);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strip.count, links.length);
        gl.depthMask(true);
        gl.bindVertexArray(null);
        write(eye);
        return !view.still;
      },
      hover: (point) => pick(point && camera ? nearest(point) : -1),
      drag(dx, dy) {
        const by = 2.4 / Math.max(1, size.height);
        yaw -= dx * by;
        pitch = Math.max(-0.95, Math.min(0.95, pitch + dy * by));
        // Let go while moving and it keeps rolling for a while.
        spin = -dx * by * 38;
        tip = dy * by * 38;
        idle = 0;
      },
      press(point, touch) {
        const index = nearest(point);
        if (touch) pick(index === picked ? -1 : index);
        else if (index >= 0) onOpen(index);
      },
      destroy() {
        for (const solid of [ground, ball, strip]) {
          gl.deleteVertexArray(solid.array);
          solid.buffers.forEach((b) => gl.deleteBuffer(b));
        }
        for (const p of [land, pin, thread]) gl.deleteProgram(p.handle);
      },
    };
  });
}
