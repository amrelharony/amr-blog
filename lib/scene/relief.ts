// Raised, lit engravings for the article plates.
//
// Every plate on the page shares one hidden WebGL canvas, since browsers allow only
// a handful of contexts, and copies its picture out into its own 2D canvas. The ink
// stands above the paper: strands pass over and under each other, cast shadows, and
// catch the light along their length the way engine-turned metal does. The pointer
// is the lamp for all plates in view. On touch screens, scrolling moves it.
import type { Stroke } from "@/lib/engraving";
import { prefersReducedMotion } from "@/lib/reveal";
import { program, rgb, type Program } from "./gl";

const VERTEX = `
layout(location = 0) in vec4 from; // x, y, z and ink: 1 + alpha for technology, 3 + alpha for business
layout(location = 1) in vec4 to;
uniform vec2 plate;  // width in plate heights, height in device pixels
uniform vec2 tilt;
uniform vec3 lamp;   // in plate units
uniform float width; // in device pixels
uniform int pass;    // 0 shadow, 1 mask, 2 ink
out vec3 at;
out vec3 run;
out float strength;
out float across;
flat out int ink;
const float DISTANCE = 2.6;
vec3 lean(vec3 p) {
  p -= vec3(plate.x * 0.5, 0.5, 0.0);
  p.y = -p.y;
  float c = cos(tilt.x), s = sin(tilt.x);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  c = cos(tilt.y); s = sin(tilt.y);
  return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
}
vec2 flatten(vec3 p) { return p.xy * DISTANCE / (DISTANCE - p.z); }
void main() {
  int end = gl_VertexID & 1;
  float edge = float(gl_VertexID >> 1) * 2.0 - 1.0;
  float code = floor(from.w);
  // A stroke's last point carries no ink, which leaves a gap before the next stroke.
  if (from.w == 0.0 || to.w == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  ink = code > 2.0 ? 1 : 0;
  strength = from.w - code;
  vec3 a = from.xyz, b = to.xyz;
  if (pass == 0) {
    // Ink further above the paper throws its shadow further from the lamp.
    vec2 away = normalize(vec2(plate.x * 0.5, 0.5) - lamp.xy + 1e-4) * 0.42;
    a = vec3(a.xy + away * a.z, 0.0);
    b = vec3(b.xy + away * b.z, 0.0);
  }
  vec3 la = lean(a), lb = lean(b);
  vec2 pa = flatten(la), pb = flatten(lb);
  vec2 along = pb - pa;
  along = along / max(length(along), 1e-6);
  vec3 l = end == 0 ? la : lb;
  vec2 p = end == 0 ? pa : pb;
  // Nearer ink is wider. The mask is wider still: it clears a gap around the upper strand.
  float half_ = 0.5 * width * (pass == 0 ? 2.6 : pass == 1 ? 2.7 : 0.8 + 2.2 * max(l.z, 0.0));
  half_ = max(half_, 0.5);
  p += vec2(-along.y, along.x) * edge * half_ / plate.y + along * float(end * 2 - 1) * 0.3 / plate.y;
  at = l;
  run = normalize(lb - la);
  across = edge;
  // The mask sits just below its own strand, so a strand never hides itself or its neighbours.
  float depth = l.z - (pass == 1 ? 0.042 : 0.0);
  gl_Position = vec4(p.x * 2.0 / plate.x, p.y * 2.0, -depth * 1.4, 1.0);
}`;

const FRAGMENT = `
in vec3 at;
in vec3 run;
in float strength;
in float across;
flat in int ink;
uniform vec3 lamp, inks[2];
uniform vec2 plate;
uniform float light;
uniform int pass;
out vec4 result;
void main() {
  if (pass == 0) {
    float soft = (1.0 - across * across) * strength * mix(0.34, 0.11, light);
    result = vec4(mix(vec3(0.0), vec3(0.09, 0.16, 0.16), light) * soft, soft);
    return;
  }
  if (pass == 1) { result = vec4(0.0); return; }
  vec3 source = vec3(lamp.x - plate.x * 0.5, 0.5 - lamp.y, lamp.z);
  vec3 l = source - at;
  float reach = 1.0 / (1.0 + dot(l, l) * 0.3);
  l = normalize(l);
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  // Light on a thread depends on its direction, not on a surface normal.
  float t = dot(run, l), g = dot(run, h);
  float lit = sqrt(max(1.0 - t * t, 0.0)) * reach;
  float sheen = pow(sqrt(max(1.0 - g * g, 0.0)), 130.0) * reach;
  vec3 base = inks[ink], other = inks[1 - ink];
  // Colour-shifting ink: the edge of the sheen leans towards the other ink.
  vec3 shifted = mix(base, other, smoothstep(0.05, 0.4, sheen) * (1.0 - smoothstep(0.4, 0.9, sheen)) * 0.45);
  vec3 dark = shifted * (0.62 + 0.55 * lit) + mix(vec3(1.0), base, 0.5) * sheen * 0.62;
  vec3 paper = mix(shifted * (0.96 - 0.3 * lit), mix(base, vec3(1.0, 0.93, 0.80), 0.55), smoothstep(0.35, 0.95, sheen) * 0.42);
  vec3 color = mix(dark, paper, light);
  float cover = clamp(strength * mix(0.74 + 0.4 * lit + sheen, 0.92 + 0.2 * lit, light), 0.0, 1.0);
  result = vec4(color * cover, cover);
}`;

interface Plate {
  canvas: HTMLCanvasElement;
  out: CanvasRenderingContext2D;
  /** Rebuilds the strokes for the plate's current shape. */
  strokes: (aspect: number, height: number) => Stroke[];
  buffer: WebGLBuffer | null;
  points: number;
  width: number;
  height: number;
  visible: boolean;
  lifted: boolean;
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
  private slow = 0;
  /** On devices that can't keep up, only the plate under the pointer moves. */
  private lean = false;
  private pointer: { x: number; y: number } | null = null;
  private moving = !prefersReducedMotion();
  private watcher: IntersectionObserver;
  private sizer: ResizeObserver;

  static create(): Relief | null {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true });
    const built = gl && program(gl, VERTEX, FRAGMENT);
    return gl && built ? new Relief(canvas, gl, built) : null;
  }

  private constructor(private canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext, private built: Program) {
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
      const again = program(gl, VERTEX, FRAGMENT);
      if (!again) return;
      this.built = again;
      for (const plate of this.plates) {
        plate.buffer = null;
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
  }

  mount(canvas: HTMLCanvasElement, out: CanvasRenderingContext2D, strokes: Plate["strokes"]): ReliefPlate {
    const plate: Plate = {
      canvas, out, strokes, buffer: null, points: 0, width: 0, height: 0,
      visible: false, lifted: false, tilt: { x: 0, y: 0 }, dirty: true,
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
        this.gl.deleteBuffer(plate.buffer);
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
    this.last = now;
    // Read every position first and draw afterwards, so the browser lays out once.
    const due = [...this.plates].filter((p) => p.dirty && p.visible).map((p) => [p, p.canvas.getBoundingClientRect()] as const);
    let more = false;
    for (const [plate, box] of due) {
      plate.dirty = this.draw(plate, box);
      more ||= plate.dirty;
    }
    if (more) this.frame = requestAnimationFrame(this.tick);
  };

  private load(plate: Plate, width: number, height: number) {
    const { gl } = this;
    const strokes = plate.strokes(width / height, plate.canvas.clientHeight);
    const total = strokes.reduce((n, s) => n + s.points.length / 3 + 1, 0);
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
    plate.buffer ??= gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, plate.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    plate.points = total;
    plate.width = width;
    plate.height = height;
  }

  /** Draws one plate. Returns whether it is still settling and wants another frame. */
  private draw(plate: Plate, box: DOMRect): boolean {
    const { gl, built } = this;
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
    const from = this.pointer ?? { x: window.innerWidth * 0.3, y: window.innerHeight * 0.38 };
    const x = (from.x - box.left) / box.height;
    const y = (from.y - box.top) / box.height;
    const aspect = width / height;
    const aim = plate.lifted && this.moving
      ? { x: (y - 0.5) * 0.42, y: (x / aspect - 0.5) * 0.5 }
      : { x: Math.max(-0.16, Math.min(0.16, ((box.top + box.height / 2) / window.innerHeight - 0.5) * 0.32)), y: 0 };
    if (this.moving && canvas.dataset.drawn !== undefined) {
      tilt.x += (aim.x - tilt.x) * 0.14;
      tilt.y += (aim.y - tilt.y) * 0.14;
    } else {
      tilt.x = aim.x;
      tilt.y = aim.y;
    }

    const css = getComputedStyle(canvas);
    const root = document.documentElement.classList;
    gl.viewport(0, 0, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(built.handle);
    gl.uniform2f(built.at.plate, aspect, height);
    gl.uniform2f(built.at.tilt, tilt.x, tilt.y);
    gl.uniform3f(built.at.lamp, x, y, 0.62);
    gl.uniform1f(built.at.width, 0.95 * scale);
    gl.uniform1f(built.at.light, root.contains("light-mode") || root.contains("lb-sepia") ? 1 : 0);
    gl.uniform3fv(built.at.inks, [...rgb(css.getPropertyValue("--ink-tech")), ...rgb(css.getPropertyValue("--ink-business"))]);
    gl.bindBuffer(gl.ARRAY_BUFFER, plate.buffer);
    for (const at of [0, 1]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 16, at * 16);
      gl.vertexAttribDivisor(at, 1);
    }
    const pass = (n: number) => {
      gl.uniform1i(built.at.pass, n);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plate.points - 1);
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    pass(0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.colorMask(false, false, false, false);
    pass(1);
    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    pass(2);
    gl.depthMask(true);

    out.clearRect(0, 0, width, height);
    out.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height);
    canvas.dataset.drawn = "";
    return this.moving && Math.hypot(aim.x - tilt.x, aim.y - tilt.y) > 0.002;
  }
}
