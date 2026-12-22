// Figures on a turntable: the one at the top of an article, or a ring of them that stops
// at each in turn. They are engraved from the foot up when they first show, turn slowly,
// and spin when they are dragged.
import { motifFor, type Motif } from "@/lib/engraving";
import { around, frame, sunlight, unit, type V3 } from "./camera";
import { DEPTH_FRAGMENT } from "./block-shaders";
import { FIGURE_FRAGMENT, FIGURE_VERTEX, TABLE_FRAGMENT, TABLE_VERTEX } from "./exhibit-shaders";
import { program, type Program } from "./gl";
import { CORNER } from "./mesh";
import { sculpt, type Sculpture } from "./sculpture";
import { Shades } from "./shades";
import { stage, type Stage } from "./stage";

const DISTANCE = 4.2;
/** Radians a second when nobody touches it. */
const IDLE = 0.16;

/** Seconds a ring stands still at each figure. */
const PAUSE = 3.4;

/** Solids that stand in for the four figures that are only lines on paper. */
const STAND_IN: Partial<Record<Motif, Motif>> = { rosette: "bloom", orbits: "gyro", ribbon: "mobius", lattice: "weave" };

/** Returns null where the browser can't run it, and for figures that are only lines on paper. */
export function createExhibit(canvas: HTMLCanvasElement, still: boolean, seed: string, motif?: Motif): Turntable | null {
  const figure = sculpt(seed, motif);
  return figure && turntable(canvas, still, figure, 8 + (seed.length % 5) * 2);
}

export interface Turntable extends Stage {
  /** A small push, for turning in time with something. */
  nudge(): void;
}

export interface Ring extends Turntable {
  /** Brings a figure to the front and leaves it there until told otherwise. */
  hold(index: number | null): void;
}

/**
 * The figures of several articles in a ring. `onFront` hears which one has come to the
 * front, and `onPress` that the one in front was clicked.
 */
export function createRing(canvas: HTMLCanvasElement, still: boolean, seeds: string[], onFront: (index: number) => void, onPress: () => void): Ring | null {
  const figures = seeds.map((seed) => {
    const motif = motifFor(null, seed);
    return sculpt(seed, STAND_IN[motif] ?? motif, 0.6)!;
  });
  const size = 0.56, across = Math.max(0.6, (size * 0.82) / Math.sin(Math.PI / figures.length));
  const total = figures.reduce((sum, f) => sum + f.vertices.length, 0);
  const vertices = new Float32Array(total), indices: number[] = [];
  let at = 0, height = 0;
  figures.forEach((f, i) => {
    const scale = Math.min(size / f.radius, 0.92 / f.height), angle = (i / figures.length) * Math.PI * 2;
    const c = Math.cos(angle), s = Math.sin(angle), first = at / CORNER;
    height = Math.max(height, f.height * scale);
    for (const index of f.indices) indices.push(first + index);
    for (let v = 0; v < f.vertices.length; v += CORNER, at += CORNER) {
      const [x, y, z, nx, ny, nz, ...rule] = f.vertices.subarray(v, v + CORNER);
      const out = z * scale + across;
      vertices.set([c * x * scale + s * out, y * scale, c * out - s * x * scale, c * nx + s * nz, ny, c * nz - s * nx, ...rule], at);
    }
  });
  const sculpture = { vertices, indices: new Uint32Array(indices), radius: across + size, height, above: 0.27 };
  return turntable(canvas, still, sculpture, 12, { count: figures.length, onFront, onPress });
}

interface Stops { count: number; onFront(index: number): void; onPress(): void }

function turntable(canvas: HTMLCanvasElement, still: boolean, figure: Sculpture, petals: number, stops?: Stops): Ring | null {
  const { radius, height } = figure;
  const disc = radius * 1.22;
  // A ring is seen from close by, so that the figure in front is much the largest.
  const distance = stops ? 2.75 : DISTANCE, rim = stops ? 0.86 : 1.1;
  const drum: V3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    drum.push([disc * rim * Math.cos(a), 0, disc * rim * Math.sin(a)], [radius * 0.94 * Math.cos(a), height, radius * 0.94 * Math.sin(a)]);
  }

  // It swings round to face the reader the way the plate shows it, and carries on slowly.
  let turn = still ? 0 : stops ? 0.6 : -1.5, speed = still || stops ? 0 : 2.6;
  let held = false;
  let dragged = 0;
  let page = 0;
  // Which figure a ring stops at, how long it has stood there, and whether it was told to.
  const step = (Math.PI * 2) / (stops?.count ?? 1);
  let stop = 0, stood = 0, kept = false, front = -1;

  const scene = stage(canvas, still, (gl) => {
    const ink = program(gl, FIGURE_VERTEX, FIGURE_FRAGMENT);
    const depth = program(gl, FIGURE_VERTEX, DEPTH_FRAGMENT);
    const table = program(gl, TABLE_VERTEX, TABLE_FRAGMENT);
    if (!ink || !depth || !table) return null;
    const shades = new Shades(gl);
    const empty = gl.createVertexArray();
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, figure.vertices, gl.STATIC_DRAW);
    for (const at of [0, 1, 2]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 3, gl.FLOAT, false, CORNER * 4, at * 12);
    }
    const order = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const all = () => gl.drawElements(gl.TRIANGLES, figure.indices.length, gl.UNSIGNED_INT, 0);

    return {
      draw(view) {
        // Scrolling past it turns it as well.
        const scrolled = window.scrollY;
        if (!view.still && page && !stops) turn += (scrolled - page) * 0.0022;
        page = scrolled || 0.01;
        if (stops) {
          if (!held) {
            stood += view.elapsed;
            if (stood > PAUSE && !kept) [stop, stood] = [stop + 1, 0];
            const away = -stop * step - turn;
            // A spring that just doesn't swing back.
            speed = view.still ? 0 : speed + (away * 26 - speed * 9.5) * Math.min(view.elapsed, 0.033);
            turn = view.still ? -stop * step : turn + speed * view.elapsed;
          }
          const count = stops.count, now = ((Math.round(-turn / step) % count) + count) % count;
          if (now !== front) stops.onFront((front = now));
        } else if (!held) {
          speed += (IDLE - speed) * (1 - Math.exp(-view.elapsed * 1.6));
          turn += speed * view.elapsed;
        }
        const cut = view.still ? 1 : 1 - Math.pow(1 - Math.min(1, Math.max(0, view.time - 0.1) / 2.4), 2);

        const middle: V3 = [0, height * 0.42, 0];
        const camera = frame(around(middle, distance, view.aim.x * 0.16, figure.above - view.aim.y * 0.07), middle, view.aspect, drum, {
          top: 0.05, bottom: 0.06, left: 0.04, right: 0.04,
        });
        const sun = unit([-0.62 + view.aim.x * 1.1, 1.05 + view.aim.y * 0.35, 0.78]);
        const cast = sunlight(sun, middle, Math.hypot(disc, height) * 1.05);
        const spin = [Math.cos(turn), Math.sin(turn)] as const;

        shades.begin();
        gl.bindVertexArray(array);
        gl.useProgram(depth.handle);
        gl.uniformMatrix4fv(depth.at.view, false, cast);
        gl.uniform2f(depth.at.turn, ...spin);
        gl.uniform1f(depth.at.flip, 1);
        all();

        view.film.begin();
        const start = ({ handle, at }: Program) => {
          gl.useProgram(handle);
          gl.uniformMatrix4fv(at.view, false, camera.matrix);
          gl.uniformMatrix4fv(at.sun, false, cast);
          gl.uniform3fv(at.inks, view.inks);
          gl.uniform2f(at.turn, ...spin);
          gl.uniform1f(at.light, view.light ? 1 : 0);
          gl.uniform1f(at.gap, 2.7 * view.scale);
          gl.uniform1f(at.cut, cut);
          shades.use(at.shades);
          return at;
        };
        const at = start(ink);
        gl.uniform3f(at.lamp, ...sun);
        gl.uniform1f(at.tall, height);
        // Its mirror image in the table: upside down, seen from below.
        gl.uniform3f(at.eye, camera.eye[0], -camera.eye[1], camera.eye[2]);
        gl.uniform1f(at.flip, -1);
        gl.uniform1f(at.mirror, 1);
        all();

        const on = start(table);
        gl.uniform2f(on.ground, Math.max(disc * 2.2, disc * 1.5 * view.aspect), disc * 2.6);
        gl.uniform1f(on.disc, disc);
        gl.uniform1f(on.petals, petals);
        gl.uniform1f(on.quiet, stops ? 1 : 0);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(empty);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(ink.handle);
        gl.uniform3f(at.eye, ...camera.eye);
        gl.uniform1f(at.flip, 1);
        gl.uniform1f(at.mirror, 0);
        gl.bindVertexArray(array);
        all();
        gl.bindVertexArray(null);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return !view.still;
      },
      drag(dx) {
        held = true;
        turn += dx * 0.011;
        speed = speed * 0.6 + dx * 0.011 * 60 * 0.4;
        dragged = performance.now();
      },
      release() {
        held = false;
        if (stops) {
          // It runs on a little, to the figure it would have come to.
          speed = Math.max(-7, Math.min(7, speed));
          stop = Math.round(-(turn + speed * 0.22) / step);
          stood = 0;
          return;
        }
        // Held still before letting go: it stays where it was put.
        speed = performance.now() - dragged > 90 ? 0 : Math.max(-9, Math.min(9, speed));
      },
      press: stops && (() => stops.onPress()),
      destroy() {
        for (const p of [ink, depth, table]) gl.deleteProgram(p.handle);
        for (const b of [corners, order]) gl.deleteBuffer(b);
        for (const a of [array, empty]) gl.deleteVertexArray(a);
        shades.destroy();
      },
    };
  });
  return scene && {
    ...scene,
    nudge() {
      if (!still && !held) speed = Math.min(1.1, speed + 0.22);
    },
    hold(index) {
      kept = index !== null;
      stood = 0;
      if (index === null || !stops) return;
      // The short way round.
      const ahead = (((index - stop) % stops.count) + stops.count) % stops.count;
      stop += ahead > stops.count / 2 ? ahead - stops.count : ahead;
      scene.refresh();
    },
  };
}
