// Raised, lit engravings for the article plates.
//
// Every plate on the page shares one hidden WebGL canvas, since browsers allow only
// a handful of contexts, and copies its picture out into its own 2D canvas. Lines of
// ink stand above the paper, pass over and under each other and catch the light the
// way engine-turned metal does. Solid figures are shaded with ruled lines. Both cast
// shadows. The pointer is the lamp for all plates in view. On touch screens, scrolling
// and leaning the device move it, and scrolling also turns the figures.
import type { Plate as Engraved } from "@/lib/engraving";
import { prefersReducedMotion } from "@/lib/reveal";
import { inksOf, onLightPaper, program, type Program } from "./gl";
import { mesh } from "./mesh";
import { LINE_FRAGMENT, LINE_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX } from "./plate-shaders";
import { onTilt } from "./tilt";

/** Layers of the soft shadow behind a solid. Without a ground to hide them, more are needed. */
const LAYERS = 6, BARE_LAYERS = 14;

interface Batch { array: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }
interface Programs { lines: Program; solid: Program }

function build(gl: WebGL2RenderingContext): Programs | null {
  const lines = program(gl, LINE_VERTEX, LINE_FRAGMENT);
  const solid = program(gl, SOLID_VERTEX, SOLID_FRAGMENT);
  return lines && solid && { lines, solid };
}

interface Plate {
  canvas: HTMLCanvasElement;
  out: CanvasRenderingContext2D;
  /** Rebuilds the engraving for the plate's current shape. */
  engrave: (aspect: number, height: number) => Engraved;
  lines: Batch | null;
  solid: Batch | null;
  shadow: boolean;
  width: number;
  height: number;
  visible: boolean;
  /** Turns with the scroll and the pointer, wherever that is. */
  follows: boolean;
  lifted: boolean;
  bare: boolean;
  /** How much of it is engraved, 0 to 1. */
  grown: number;
  tilt: { x: number; y: number };
  dirty: boolean;
}

export interface ReliefPlate {
  redraw(): void;
  lift(up: boolean): void;
  destroy(): void;
}

let shared: Relief | null | undefined;

/** The page's one relief renderer, or null where WebGL2 is missing or has failed. */
export function relief(): Relief | null {
  if (shared === undefined) shared = Relief.create();
  return shared;
}

class Relief {
  private plates = new Set<Plate>();
  private byCanvas = new WeakMap<Element, Plate>();
  private frame = 0;
  private last = 0;
  /** Seconds since the last frame. */
  private passed = 0;
  private slow = 0;
  /** On devices that can't keep up, only the plate under the pointer moves. */
  private lean = false;
  private pointer: { x: number; y: number } | null = null;
  /** How the device leans, where there is no pointer. */
  private held = { x: 0, y: 0 };
  /** Fingers scroll, so the page has to keep up with them: plates take turns being lit. */
  private fingers = false;
  private turn = 0;
  private moving = !prefersReducedMotion();
  private watcher: IntersectionObserver;
  private sizer: ResizeObserver;

  static create(): Relief | null {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true });
    const built = gl && build(gl);
    return gl && built ? new Relief(canvas, gl, built) : null;
  }

  private constructor(private canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext, private built: Programs) {
    canvas.width = canvas.height = 2;
    this.watcher = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const plate = this.byCanvas.get(e.target);
        if (!plate) continue;
        plate.visible = e.isIntersecting;
        if (plate.visible) this.touch(plate);
      }
    }, { rootMargin: "240px" });
    this.sizer = new ResizeObserver((entries) => {
      for (const e of entries) {
        const plate = this.byCanvas.get(e.target);
        if (plate) this.touch(plate);
      }
    });
    // Phones drop contexts from tabs in the background. The plates keep their last
    // picture meanwhile, and are drawn again once the context is back.
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => {
      const again = build(gl);
      if (!again) return;
      this.built = again;
      for (const plate of this.plates) {
        plate.lines = plate.solid = null;
        plate.width = 0;
        plate.dirty = true;
      }
      this.wake();
    });
    if (!this.moving) return;
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      this.pointer = { x: e.clientX, y: e.clientY };
      this.stir();
    }, { passive: true });
    window.addEventListener("scroll", () => this.stir(), { passive: true });
    this.fingers = matchMedia("(hover: none)").matches;
    onTilt((x, y) => {
      this.held = { x, y };
      this.stir();
    });
  }

  mount(canvas: HTMLCanvasElement, out: CanvasRenderingContext2D, engrave: Plate["engrave"], { follows = false, bare = false } = {}): ReliefPlate {
    const plate: Plate = {
      canvas, out, engrave, lines: null, solid: null, shadow: true, width: 0, height: 0,
      visible: false, follows, lifted: false, bare, grown: bare && this.moving ? 0 : 1, tilt: { x: 0, y: 0 }, dirty: true,
    };
    this.plates.add(plate);
    this.byCanvas.set(canvas, plate);
    this.watcher.observe(canvas);
    this.sizer.observe(canvas);
    // Already on screen: draw before the first paint, so a page transition has a picture to carry.
    const box = canvas.getBoundingClientRect();
    if (box.bottom > 0 && box.top < window.innerHeight) {
      plate.visible = true;
      this.draw(plate, box);
    }
    return {
      redraw: () => this.touch(plate),
      lift: (up) => {
        plate.lifted = up;
        this.touch(plate);
      },
      destroy: () => {
        this.plates.delete(plate);
        this.byCanvas.delete(canvas);
        this.watcher.unobserve(canvas);
        this.sizer.unobserve(canvas);
        this.discard(plate);
      },
    };
  }

  private touch(plate: Plate) {
    plate.dirty = true;
    this.wake();
  }
  /** The lamp moved, so every plate in view has to be lit again. */
  private stir() {
    for (const plate of this.plates) if (plate.visible && (!this.lean || plate.lifted)) plate.dirty = true;
    this.wake();
  }
  private wake() {
    if (this.frame) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.gl.isContextLost()) return;
    if (this.last && now - this.last > 30) this.slow++;
    else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 30) this.lean = true;
    this.passed = this.last ? Math.min(now - this.last, 50) / 1000 : 0.016;
    this.last = now;
    // Read every position first and draw afterwards, so the browser lays out once.
    // A plate whose scene has taken over is out of sight.
    const due = [...this.plates].filter((p) => p.dirty && p.visible && !(p.canvas.nextElementSibling as HTMLElement | null)?.matches("[data-drawn]")).map((p) => [p, p.canvas.getBoundingClientRect()] as const)
      // One that only needs new light can wait until it is really on the screen.
      .filter(([p, box]) => p.canvas.dataset.drawn === undefined || (box.bottom > -20 && box.top < window.innerHeight + 20));
    let more = false;
    due.forEach(([plate, box], i) => {
      if (this.fingers && due.length > 1 && plate.canvas.dataset.drawn !== undefined && (i + this.turn) % 2) more = true;
      else {
        plate.dirty = this.draw(plate, box);
        more ||= plate.dirty;
      }
    });
    this.turn++;
    if (more) this.frame = requestAnimationFrame(this.tick);
  };

  private discard(plate: Plate) {
    for (const batch of [plate.lines, plate.solid]) {
      if (!batch) continue;
      this.gl.deleteVertexArray(batch.array);
      batch.buffers.forEach((b) => this.gl.deleteBuffer(b));
    }
    plate.lines = plate.solid = null;
  }

  private batch(count: number, data: Float32Array, stride: number, sizes: number[], step: number): Batch {
    const { gl } = this;
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let offset = 0;
    sizes.forEach((size, at) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(at, step);
      offset += size * 4;
    });
    return { array, buffers: [buffer], count };
  }

  private load(plate: Plate, width: number, height: number) {
    const { gl } = this;
    const { strokes, surfaces, shadow } = plate.engrave(width / height, plate.canvas.clientHeight);
    this.discard(plate);
    const total = strokes.reduce((n, s) => n + s.points.length / 3 + 1, 0);
    if (total) {
      const data = new Float32Array(total * 4);
      let i = 0;
      for (const { ink, alpha, points } of strokes) {
        for (let p = 0; p < points.length; p += 3) {
          data[i++] = points[p];
          data[i++] = points[p + 1];
          data[i++] = points[p + 2];
          data[i++] = ink * 2 + 1 + Math.min(alpha, 0.99);
        }
        i += 4;
      }
      // One instance per segment, which reads its own point and the next.
      plate.lines = this.batch(total - 1, data, 16, [4, 4], 1);
    }
    if (surfaces.length) {
      const { vertices, indices } = mesh(surfaces);
      plate.solid = this.batch(indices.length, vertices, 36, [3, 3, 3], 0);
      const order = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      plate.solid.buffers.push(order);
    }
    gl.bindVertexArray(null);
    plate.shadow = shadow;
    plate.width = width;
    plate.height = height;
  }

  /** Draws one plate. Returns whether it is still settling and wants another frame. */
  private draw(plate: Plate, box: DOMRect): boolean {
    const { gl } = this;
    const { canvas, out, tilt } = plate;
    // Always at least two device pixels per CSS pixel: hairlines need them.
    const scale = Math.max(2, Math.min(window.devicePixelRatio || 1, 2.5));
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (!width || !height || gl.isContextLost()) return false;
    if (plate.width !== width || plate.height !== height) this.load(plate, width, height);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (this.canvas.width < width || this.canvas.height < height) {
      this.canvas.width = Math.max(this.canvas.width, width);
      this.canvas.height = Math.max(this.canvas.height, height);
    }

    // Without a pointer the lamp hangs over the window, so scrolling sweeps the light.
    const from = this.pointer ?? { x: window.innerWidth * (0.3 + this.held.x * 0.7), y: window.innerHeight * (0.38 + this.held.y * 0.5) };
    const x = (from.x - box.left) / box.height;
    const y = (from.y - box.top) / box.height;
    const aspect = width / height;
    // Solids turn further. Wide plates can't, or their edges would show.
    const swing = plate.solid && aspect < 1.6 ? 1.7 : 1;
    const aim = plate.lifted && this.moving
      ? { x: (y - 0.5) * 0.42 * swing, y: (x / aspect - 0.5) * 0.5 * swing }
      : plate.follows && this.moving ? {
        // It turns away as the reader scrolls past, and towards the pointer.
        x: Math.max(-0.3, Math.min(0.3, ((box.top + box.height / 2) / window.innerHeight - 0.4) * 0.7)),
        y: this.pointer ? (this.pointer.x / window.innerWidth - 0.5) * 0.44 : Math.max(-0.22, Math.min(0.22, (box.top / window.innerHeight - 0.2) * 0.6)),
      } : {
        x: Math.max(-0.16, Math.min(0.16, ((box.top + box.height / 2) / window.innerHeight - 0.5) * 0.32)),
        // Nothing can hover on a touch screen, so there the figures turn as they pass.
        y: this.fingers && this.moving ? Math.max(-0.27, Math.min(0.27, ((box.top + box.height / 2) / window.innerHeight - 0.5) * 0.7 + this.held.x * 0.2)) : 0,
      };
    if (this.moving && canvas.dataset.drawn !== undefined) {
      tilt.x += (aim.x - tilt.x) * 0.14;
      tilt.y += (aim.y - tilt.y) * 0.14;
    } else {
      tilt.x = aim.x;
      tilt.y = aim.y;
    }

    // It waits for the reader to get to it.
    const growing = plate.grown < 1 && box.bottom > 0 && box.top + box.height * 0.4 < window.innerHeight;
    if (this.lean) plate.grown = 1;
    else if (growing) plate.grown = Math.min(1, plate.grown + this.passed / 1.7);

    const inks = inksOf(canvas);
    const light = onLightPaper() ? 1 : 0;
    const { lines, solid } = plate;
    const start = ({ handle, at }: Program, batch: Batch) => {
      gl.useProgram(handle);
      gl.bindVertexArray(batch.array);
      gl.uniform2f(at.plate, aspect, height);
      gl.uniform2f(at.tilt, tilt.x, tilt.y);
      gl.uniform3f(at.lamp, x, y, 0.62);
      gl.uniform1f(at.light, light);
      // Quick at first, careful at the end.
      gl.uniform1f(at.grown, 1 - (1 - plate.grown) ** 2);
      gl.uniform3fv(at.inks, inks);
      return at;
    };
    const drawSolid = (at: Program["at"], pass: number, copies = 1) => {
      gl.uniform1i(at.pass, pass);
      gl.drawElementsInstanced(gl.TRIANGLES, solid!.count, gl.UNSIGNED_INT, 0, copies);
    };
    /** Fills in depth alone, so that whatever is drawn next is hidden behind it. */
    const depthOnly = (draw: () => void) => {
      gl.colorMask(false, false, false, false);
      gl.depthMask(true);
      draw();
      gl.colorMask(true, true, true, true);
      gl.depthMask(false);
    };

    gl.viewport(0, 0, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    if (solid) {
      const at = start(this.built.solid, solid);
      gl.uniform1f(at.gap, 2.1 * scale);
      const layers = plate.bare ? BARE_LAYERS : LAYERS;
      gl.uniform1f(at.layers, layers);
      // Each layer of shadow lies just above the last, so it darkens a spot only once.
      gl.depthFunc(gl.LESS);
      if (plate.shadow) drawSolid(at, 0, layers);
      gl.depthFunc(gl.LEQUAL);
      depthOnly(() => drawSolid(at, 1));
    }
    gl.depthFunc(gl.LEQUAL);
    if (lines) {
      const at = start(this.built.lines, lines);
      gl.uniform1f(at.width, 0.95 * scale);
      const pass = (n: number) => {
        gl.uniform1i(at.pass, n);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines.count);
      };
      if (!solid) {
        gl.disable(gl.DEPTH_TEST);
        pass(0);
        gl.enable(gl.DEPTH_TEST);
        depthOnly(() => pass(1));
      }
      gl.depthMask(false);
      pass(2);
    }
    if (solid) drawSolid(start(this.built.solid, solid), 2);
    gl.depthMask(true);
    gl.bindVertexArray(null);

    out.clearRect(0, 0, width, height);
    out.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height);
    canvas.dataset.drawn = "";
    return growing || (this.moving && Math.hypot(aim.x - tilt.x, aim.y - tilt.y) > 0.002);
  }
}
