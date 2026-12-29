// The homepage scene: two braided strands standing in engraved water.
//
// The strands are technology and business, in the site's two inks. The water is a
// real wave simulation on the GPU, so the pointer and the strands themselves leave
// ripples, and it carries a planar reflection of the ring. See lib/scene/shaders.ts
// for how light becomes line width.
//
// On the first visit it begins with an opening (lib/intro): the same scene in the middle of
// the window, whose strands and water come together and then go to their place on the page.
import type { Box, Pose } from "@/lib/intro/poses";
import { Film } from "./film";
import { COVER, inksOf, onLightPaper, program, release, retire, target, type Program, type Target } from "./gl";
import { Pace } from "./pace";
import {
  GROUND_FRAGMENT, GROUND_VERTEX, RING_FRAGMENT, RING_VERTEX, RIPPLE_FRAGMENT, SEA_FRAGMENT, SEA_VERTEX,
} from "./shaders";
import { onTilt } from "./tilt";

const RING = { along: 440, around: 36 };
const SEA = { across: 220, deep: 190 };
const POOL = 4.2;
const POOL_CELLS = 224;
const LIFT = 1.04;
/** World height the anchor box stands for: from the waterline to just above the ring. */
const TALL = 2.72;
const EYE = 6.6, HIGH = 0.62;

export interface Scene {
  /** Re-reads the layout, the inks and the theme. */
  refresh(): void;
  destroy(): void;
}

/** What only one opening shows, drawn into the same picture. */
export interface Extra {
  /**
   * `bind` hands a program the camera, the inks and the strands as they are now. `height` is
   * that of the picture in pixels, and `mirrored` says that it is the one the water reflects.
   */
  draw(pose: Pose, bind: (p: Program) => void, height: number, mirrored: boolean): void;
  destroy(): void;
}
/** A way for the scene to begin. See lib/intro/play.ts. */
export interface Opening {
  /** The pose `passed` seconds after the last picture, and whether the scene is now as it stays. */
  next(passed: number): { pose: Pose; done: boolean };
  /** Where the ring stands for it, given its place on the page. */
  stand(pose: Pose, home: Box): Box;
  extra?(gl: WebGL2RenderingContext): Extra | null;
}

interface Mesh { array: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }

function mesh(gl: WebGL2RenderingContext, across: number, deep: number): Mesh {
  const points = new Float32Array((across + 1) * (deep + 1) * 2);
  const index = new Uint32Array(across * deep * 6);
  let p = 0;
  for (let j = 0; j <= deep; j++) for (let i = 0; i <= across; i++) {
    points[p++] = i / across;
    points[p++] = j / deep;
  }
  p = 0;
  for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i;
    const b = a + across + 1;
    index.set([a, a + 1, b, b, a + 1, b + 1], p);
    p += 6;
  }
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { array, buffers: [vertices, elements], count: index.length };
}

/**
 * Starts the scene on `canvas`. `anchor` is an empty box the page lays out: the ring
 * stands on its bottom edge and fills its height, at every screen size.
 * Returns null where the browser can't run it.
 */
export function createScene(canvas: HTMLCanvasElement, anchor: HTMLElement, still: boolean, opening: Opening | null = null): Scene | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  // Rippling water needs float targets. Without them it still swells and reflects.
  const floats = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));

  // Shaders that can come apart, for as long as this scene lives.
  const parts = opening ? "#define OPENING\n" : "";
  const built = {
    ring: program(gl, parts + RING_VERTEX, parts + RING_FRAGMENT),
    sea: program(gl, parts + SEA_VERTEX, parts + SEA_FRAGMENT),
    ground: program(gl, GROUND_VERTEX, GROUND_FRAGMENT),
    ripple: program(gl, COVER, RIPPLE_FRAGMENT),
  };
  const maybe = Film.create(gl);
  if (!maybe || Object.values(built).some((p) => !p)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  const film = maybe;
  const programs = built as Record<keyof typeof built, Program>;
  const ring = mesh(gl, RING.along, RING.around);
  const sea = mesh(gl, SEA.across, SEA.deep);
  const empty = gl.createVertexArray();

  let pool: [Target, Target] = [
    target(gl, floats ? POOL_CELLS : 1, floats ? POOL_CELLS : 1, floats),
    target(gl, floats ? POOL_CELLS : 1, floats ? POOL_CELLS : 1, floats),
  ];
  let mirror: Target | null = null;
  let mirrorDepth: WebGLRenderbuffer | null = null;

  let pace = new Pace();
  let scale = 1;
  let inks: Float32Array = new Float32Array(6);
  let light = 0;
  let lens = [1, 1, 0, 0];
  let focal = 1;

  let pose: Pose | null = opening && opening.next(0).pose;
  let extra = opening?.extra?.(gl) ?? null;
  /** How fast the strands come out of the water, which is how much they stir it. */
  let stir = 0;

  let time = 6;
  let reveal = still ? 1 : 0;
  let visible = false;
  let frame = 0;
  let last = 0;
  let pending = 0;
  let dive = 0;
  const aim = { x: 0, y: 0 };
  const eased = { x: 0, y: 0, dive: 0 };
  const touch = { x: 0, z: 0, strength: 0 };

  function discard() {
    gl.deleteRenderbuffer(mirrorDepth);
    release(gl, mirror);
  }

  /** Places the ring on the anchor by shifting the lens, not by turning the camera. */
  function aimLens(box: DOMRect) {
    let stand: Box = anchor.getBoundingClientRect();
    if (opening && pose) stand = opening.stand(pose, stand);
    if (!stand.height) return false;
    const away = pose?.away ?? EYE;
    focal = (stand.height / TALL) * away;
    const water = stand.top + stand.height - box.top;
    const horizon = water - (focal * (pose?.high ?? HIGH)) / away;
    lens = [
      (2 * focal) / box.width, (2 * focal) / box.height,
      ((stand.left + stand.width / 2 - box.left) / box.width) * 2 - 1, 1 - (horizon / box.height) * 2,
    ];
    return true;
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height || !aimLens(box)) return;
    // Very large windows are drawn a little softer rather than slower.
    const wanted = Math.min(window.devicePixelRatio || 1, 2) * pace.quality;
    scale = Math.min(wanted, Math.sqrt(4_200_000 / (box.width * box.height)));
    const width = Math.max(2, Math.round(box.width * scale));
    const height = Math.max(2, Math.round(box.height * scale));

    if (!film.resize(width, height)) return;
    canvas.width = width;
    canvas.height = height;
    discard();
    mirror = target(gl, Math.max(1, Math.round(width / 2.5)), Math.max(1, Math.round(height / 2.5)));
    mirrorDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, mirrorDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, mirror.width, mirror.height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth);
  }

  function readInks() {
    inks = inksOf(canvas);
    light = onLightPaper() ? 1 : 0;
  }

  const turned = () => [
    -0.1 + eased.y * 0.1 + (pose?.pitch ?? 0), 0.5 + eased.x * 0.34 + Math.sin(time * 0.11) * 0.12 + (pose?.yaw ?? 0),
  ] as const;

  /** Where the strands break the surface now, so each one can trouble the water. */
  function piercings(): number[][] {
    const [pitch, yaw] = turned();
    const found: number[][] = [];
    // Once it stands, only the lower half of the ring can reach the water.
    const half = pose ? Math.PI : Math.PI / 2, steps = pose ? 144 : 72;
    const curl = Math.max(1e-3, pose?.curl ?? 1), apart = pose?.apart ?? 0.265;
    for (const side of [0, Math.PI]) {
      let before = 0;
      for (let i = 0; i <= steps; i++) {
        // The strand's middle, as in shaders.ts, counted from the bottom of the ring.
        const f = (i / steps) * 2 * half - half;
        const wind = 3 * f * (pose?.twist ?? 1) + Math.PI / 2 + side + time * 0.16;
        const r = apart * Math.cos(wind), sin = Math.sin(curl * f), cos = Math.cos(curl * f);
        const x = sin / curl + r * sin, y = (1 - cos) / curl - 1 - r * cos, z = apart * Math.sin(wind);
        const up = Math.cos(pitch) * y - Math.sin(pitch) * z;
        const out = Math.sin(pitch) * y + Math.cos(pitch) * z;
        const height = up + (pose?.lift ?? LIFT);
        if (i && height > 0 !== before > 0) {
          found.push([Math.cos(yaw) * x + Math.sin(yaw) * out, Math.cos(yaw) * out - Math.sin(yaw) * x]);
        }
        before = height;
      }
    }
    return found.slice(0, 5);
  }

  function bind(p: Program, view: readonly number[]) {
    gl.useProgram(p.handle);
    gl.uniform3f(p.at.eye, view[0], view[1], view[2]);
    gl.uniform4f(p.at.lens, lens[0], lens[1], lens[2], lens[3]);
    gl.uniform3fv(p.at.inks, inks);
    gl.uniform1f(p.at.time, time);
    gl.uniform1f(p.at.light, light);
    gl.uniform1f(p.at.reveal, reveal);
    gl.uniform1f(p.at.gap, 4.6 * scale);
  }
  /** Tells a program how the ring is turned, and in an opening how far it has come together. */
  function shape(p: Program) {
    gl.uniform2f(p.at.pose, ...turned());
    gl.uniform1f(p.at.lift, pose?.lift ?? LIFT);
    if (!parts) return;
    gl.uniform4f(p.at.form, pose?.curl ?? 1, pose?.twist ?? 1, pose?.apart ?? 0.265, pose?.grow ?? 1);
    gl.uniform1f(p.at.print, pose?.print ?? 1);
    gl.uniform4f(p.at.tides, pose?.front ?? -14, pose?.crest ?? 0, pose?.share ?? 0, pose?.ground ?? 1);
  }
  function sample(p: Program, name: string, unit: number, texture: WebGLTexture) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(p.at[name], unit);
  }
  function into(t: Target | null) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.frame : null);
    gl.viewport(0, 0, t ? t.width : canvas.width, t ? t.height : canvas.height);
  }

  function ripple(steps: number) {
    if (!floats) return;
    const p = programs.ripple;
    gl.useProgram(p.handle);
    gl.bindVertexArray(empty);
    gl.disable(gl.DEPTH_TEST);
    const points = piercings();
    for (let step = 0; step < steps; step++) {
      const drops = new Float32Array(24);
      points.forEach(([x, z], i) => {
        const pulse = Math.sin(time * 4.2 + i * 1.7) * (0.0017 + stir);
        drops.set([x / (2 * POOL) + 0.5, z / (2 * POOL) + 0.5, 0.02, pulse], i * 4);
      });
      if (touch.strength > 0.0005) {
        drops.set([touch.x / (2 * POOL) + 0.5, touch.z / (2 * POOL) + 0.5, 0.022, -touch.strength], 20);
        touch.strength *= 0.7;
      }
      gl.uniform4fv(p.at.drops, drops);
      sample(p, "ripples", 0, pool[0].texture);
      into(pool[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      pool = [pool[1], pool[0]];
    }
  }

  function drawRing(view: number[], lamp: number[], mirrored: boolean) {
    const p = programs.ring;
    if (pose?.print === 0) return;
    bind(p, view);
    shape(p);
    gl.uniform1f(p.at.flip, mirrored ? -1 : 1);
    gl.uniform1f(p.at.mirror, mirrored ? 1 : 0);
    gl.uniform3f(p.at.lamp, lamp[0], lamp[1], lamp[2]);
    gl.bindVertexArray(ring.array);
    gl.drawElementsInstanced(gl.TRIANGLES, ring.count, gl.UNSIGNED_INT, 0, 2);
  }

  function drawExtra(view: number[], lamp: number[], mirrored: boolean) {
    if (!extra || !pose) return;
    gl.bindVertexArray(empty);
    extra.draw(pose, (p) => {
      bind(p, view);
      shape(p);
      gl.uniform3f(p.at.lamp, lamp[0], lamp[1], lamp[2]);
      gl.uniform1f(p.at.flip, mirrored ? -1 : 1);
    }, mirrored && mirror ? mirror.height : canvas.height, mirrored);
  }

  /** The next moment of the opening, and its end. */
  function open(passed: number) {
    if (!opening || !pose) return;
    const { pose: next, done } = opening.next(passed);
    stir = passed ? Math.min(0.012, (Math.abs(next.lift - pose.lift) / passed) * 0.008) : 0;
    pose = next;
    if (done) {
      extra?.destroy();
      opening = pose = extra = null;
      stir = 0;
      // An opening is more to draw than what stays, so it doesn't say how sharp that can be.
      const { quality } = pace;
      pace = new Pace();
      if (quality < 1) return resize();
    }
    aimLens(canvas.getBoundingClientRect());
  }

  function draw() {
    if (!mirror || gl.isContextLost()) return;
    const near = eased.dive * eased.dive * (3 - 2 * eased.dive);
    const view = [eased.x * 0.22, (pose?.high ?? HIGH) + near * 0.34 - eased.y * 0.05, (pose?.away ?? EYE) - near * 3.1];
    const lamp = [-1.7 + eased.x * 3.2, 3.1 - eased.y * 1.3, 3.0];

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    into(mirror);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawRing(view, lamp, true);
    drawExtra(view, lamp, true);

    film.begin();
    drawRing(view, lamp, false);

    bind(programs.sea, view);
    shape(programs.sea);
    if (pose) gl.uniform1f(programs.sea.at.reveal, pose.sea);
    gl.uniform3f(programs.sea.at.lamp, lamp[0], lamp[1], lamp[2]);
    gl.uniform2f(programs.sea.at.screen, canvas.width, canvas.height);
    sample(programs.sea, "ripples", 0, pool[0].texture);
    sample(programs.sea, "reflection", 1, mirror.texture);
    gl.bindVertexArray(sea.array);
    gl.drawElements(gl.TRIANGLES, sea.count, gl.UNSIGNED_INT, 0);

    bind(programs.ground, view);
    if (pose) gl.uniform1f(programs.ground.at.reveal, pose.ground);
    gl.bindVertexArray(empty);
    // It is all paper, so it hides nothing.
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);
    drawExtra(view, lamp, false);

    film.end(light === 1);
    canvas.dataset.drawn = "";
  }

  /** Settles for a still picture where a lower resolution isn't enough. */
  function keepUp(passed: number) {
    const verdict = pace.check(passed, reveal === 1 && !opening);
    if (verdict === "fine") return;
    if (verdict === "rest") {
      visible = false;
      watcher.disconnect();
    }
    // Resizing clears the canvas, so draw before the browser paints it.
    resize();
    draw();
  }

  function loop(now: number) {
    const passed = now - last;
    // Fast screens get every second frame. More would only drain the battery.
    if (passed < 10) {
      frame = requestAnimationFrame(loop);
      return;
    }
    // Behind an open dialog it lies dimmed and blurred, where nobody sees it move.
    if (document.querySelector("dialog[open]")) {
      last = now;
      frame = requestAnimationFrame(loop);
      return;
    }
    last = now;
    const elapsed = Math.min(passed, 50) / 1000;
    time += elapsed;
    // An opening keeps to the clock on slow devices too, and shows fewer pictures of itself.
    if (opening) {
      reveal = 1;
      open(Math.min(passed, 250) / 1000);
    } else reveal = Math.min(1, reveal + elapsed / 2.2);
    const ease = (rate: number) => 1 - Math.exp(-elapsed * rate);
    eased.x += (aim.x - eased.x) * ease(2.6);
    eased.y += (aim.y - eased.y) * ease(2.6);
    eased.dive += (dive - eased.dive) * ease(9);
    pending = Math.min(pending + elapsed * 60, 3);
    const steps = Math.floor(pending);
    pending -= steps;
    ripple(steps);
    draw();
    keepUp(passed);
    frame = visible ? requestAnimationFrame(loop) : 0;
  }

  const onPointer = (e: PointerEvent) => {
    aim.x = (e.clientX / window.innerWidth) * 2 - 1;
    aim.y = (e.clientY / window.innerHeight) * 2 - 1;
    // Follow the pointer's ray down to the water.
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 2 - 1 - lens[2];
    const y = 1 - ((e.clientY - box.top) / box.height) * 2 - lens[3];
    if (y > -0.01 || e.clientY > box.bottom) return;
    const depth = (-(pose?.high ?? HIGH) * lens[1]) / y;
    const at = { x: (x / lens[0]) * depth + eased.x * 0.22, z: (pose?.away ?? EYE) - depth };
    const moved = Math.hypot(at.x - touch.x, at.z - touch.z);
    touch.strength = Math.min(0.02, touch.strength + moved * 0.03);
    touch.x = at.x;
    touch.z = at.z;
  };
  const onScroll = () => {
    dive = Math.min(1, Math.max(0, window.scrollY / Math.max(1, canvas.clientHeight)));
  };

  let offTilt = () => {};
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !still;
    if (visible && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  });
  const refresh = () => {
    readInks();
    // An opening may have been ended since the last picture, which is what gives the canvas its place back.
    open(0);
    resize();
    draw();
  };
  const sizer = new ResizeObserver(refresh);

  refresh();
  if (still) {
    // Let the water settle into a shape worth a single frame.
    ripple(240);
    draw();
  } else {
    onScroll();
    window.addEventListener("pointermove", onPointer, { passive: true });
    offTilt = onTilt((x, y) => {
      aim.x = x;
      aim.y = y;
    });
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  sizer.observe(canvas);
  sizer.observe(anchor);
  watcher.observe(canvas);

  return {
    refresh,
    destroy() {
      visible = false;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      offTilt();
      window.removeEventListener("scroll", onScroll);
      discard();
      extra?.destroy();
      release(gl, ...pool);
      for (const m of [ring, sea]) {
        gl.deleteVertexArray(m.array);
        m.buffers.forEach((b) => gl.deleteBuffer(b));
      }
      gl.deleteVertexArray(empty);
      Object.values(programs).forEach((p) => gl.deleteProgram(p.handle));
      film.destroy();
      retire(canvas, gl);
    },
  };
}
