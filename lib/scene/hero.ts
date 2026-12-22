// The homepage scene: two braided strands standing in engraved water.
//
// The strands are technology and business, in the site's two inks. The water is a
// real wave simulation on the GPU, so the pointer and the strands themselves leave
// ripples, and it carries a planar reflection of the ring. See lib/scene/shaders.ts
// for how light becomes line width.
import { COVER, program, release, rgb, target, type Program, type Target } from "./gl";
import {
  FINISH_FRAGMENT, GLOW_FRAGMENT, GROUND_FRAGMENT, GROUND_VERTEX, RING_FRAGMENT, RING_VERTEX,
  RIPPLE_FRAGMENT, SEA_FRAGMENT, SEA_VERTEX,
} from "./shaders";

const RING = { along: 440, around: 36 };
const SEA = { across: 220, deep: 190 };
const POOL = 4.2;
const POOL_CELLS = 224;
const LIFT = 1.04;
/** World height the anchor box stands for: from the waterline to just above the ring. */
const TALL = 2.72;
const EYE = 6.6;

export interface Scene {
  /** Re-reads the layout, the inks and the theme. */
  refresh(): void;
  destroy(): void;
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
export function createScene(canvas: HTMLCanvasElement, anchor: HTMLElement, still: boolean): Scene | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  // Rippling water needs float targets. Without them it still swells and reflects.
  const floats = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));

  const built = {
    ring: program(gl, RING_VERTEX, RING_FRAGMENT),
    sea: program(gl, SEA_VERTEX, SEA_FRAGMENT),
    ground: program(gl, GROUND_VERTEX, GROUND_FRAGMENT),
    ripple: program(gl, COVER, RIPPLE_FRAGMENT),
    glow: program(gl, COVER, GLOW_FRAGMENT),
    finish: program(gl, COVER, FINISH_FRAGMENT),
  };
  if (Object.values(built).some((p) => !p)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  const programs = built as Record<keyof typeof built, Program>;
  const ring = mesh(gl, RING.along, RING.around);
  const sea = mesh(gl, SEA.across, SEA.deep);
  const empty = gl.createVertexArray();

  let pool: [Target, Target] = [
    target(gl, floats ? POOL_CELLS : 1, floats ? POOL_CELLS : 1, floats),
    target(gl, floats ? POOL_CELLS : 1, floats ? POOL_CELLS : 1, floats),
  ];
  let sharp: { frame: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  let mirror: Target | null = null;
  let mirrorDepth: WebGLRenderbuffer | null = null;
  let flat: Target | null = null;
  let glow: Target[] = [];

  let quality = 1;
  // Average milliseconds per frame, the same before the last drop in quality, and whether
  // the browser rather than the device sets the speed.
  let pace = 16, before = 0, paced = false;
  let scale = 1;
  let inks = new Float32Array(6);
  let light = 0;
  let lens = [1, 1, 0, 0];
  let focal = 1;

  let time = 6;
  let reveal = still ? 1 : 0;
  let visible = false;
  let frame = 0;
  let last = 0;
  let pending = 0;
  let slow = 0;
  let dive = 0;
  const aim = { x: 0, y: 0 };
  const eased = { x: 0, y: 0, dive: 0 };
  const touch = { x: 0, z: 0, strength: 0 };

  function discard() {
    if (sharp) {
      gl.deleteFramebuffer(sharp.frame);
      gl.deleteRenderbuffer(sharp.color);
      gl.deleteRenderbuffer(sharp.depth);
    }
    gl.deleteRenderbuffer(mirrorDepth);
    release(gl, mirror, flat, ...glow);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const stand = anchor.getBoundingClientRect();
    if (!box.width || !box.height || !stand.height) return;
    // Very large windows are drawn a little softer rather than slower.
    const wanted = Math.min(window.devicePixelRatio || 1, 2) * quality;
    scale = Math.min(wanted, Math.sqrt(4_200_000 / (box.width * box.height)));
    const width = Math.max(2, Math.round(box.width * scale));
    const height = Math.max(2, Math.round(box.height * scale));

    // Place the ring on the anchor by shifting the lens, not by turning the camera.
    focal = (stand.height / TALL) * EYE;
    const water = stand.bottom - box.top;
    const horizon = water - (focal * 0.62) / EYE;
    lens = [
      (2 * focal) / box.width, (2 * focal) / box.height,
      ((stand.left + stand.width / 2 - box.left) / box.width) * 2 - 1, 1 - (horizon / box.height) * 2,
    ];

    if (canvas.width === width && canvas.height === height && sharp) return;
    canvas.width = width;
    canvas.height = height;
    discard();
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const buffer = (format: number, w: number, h: number, count: number) => {
      const made = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, made);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, format, w, h);
      return made;
    };
    sharp = {
      frame: gl.createFramebuffer(),
      color: buffer(gl.RGBA8, width, height, samples),
      depth: buffer(gl.DEPTH_COMPONENT24, width, height, samples),
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, sharp.frame);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, sharp.color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, sharp.depth);
    const half = (n: number, by: number) => Math.max(1, Math.round(n / by));
    mirror = target(gl, half(width, 2.5), half(height, 2.5));
    mirrorDepth = buffer(gl.DEPTH_COMPONENT24, mirror.width, mirror.height, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth);
    flat = target(gl, width, height);
    glow = [4, 4, 10, 10].map((by) => target(gl, half(width, by), half(height, by)));
  }

  function readInks() {
    const css = getComputedStyle(canvas);
    inks = new Float32Array([...rgb(css.getPropertyValue("--ink-tech")), ...rgb(css.getPropertyValue("--ink-business"))]);
    light = document.documentElement.classList.contains("light-mode") || document.documentElement.classList.contains("lb-sepia") ? 1 : 0;
  }

  const pose = () => [-0.1 + eased.y * 0.1, 0.5 + eased.x * 0.34 + Math.sin(time * 0.11) * 0.12] as const;

  /** Where the strands break the surface now, so each one can trouble the water. */
  function piercings(): number[][] {
    const [pitch, yaw] = pose();
    const found: number[][] = [];
    for (const side of [0, Math.PI]) {
      let before = 0;
      for (let i = 0; i <= 72; i++) {
        // Only the lower half of the ring can reach the water.
        const s = Math.PI + (i / 72) * Math.PI;
        const wind = 3 * s + side + time * 0.16;
        const r = 1 + 0.265 * Math.cos(wind);
        const x = r * Math.cos(s), y = r * Math.sin(s), z = 0.265 * Math.sin(wind);
        const up = Math.cos(pitch) * y - Math.sin(pitch) * z;
        const out = Math.sin(pitch) * y + Math.cos(pitch) * z;
        const height = up + LIFT;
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
        const pulse = Math.sin(time * 4.2 + i * 1.7) * 0.0017;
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
    bind(p, view);
    const [pitch, yaw] = pose();
    gl.uniform2f(p.at.pose, pitch, yaw);
    gl.uniform1f(p.at.lift, LIFT);
    gl.uniform1f(p.at.flip, mirrored ? -1 : 1);
    gl.uniform1f(p.at.mirror, mirrored ? 1 : 0);
    gl.uniform3f(p.at.lamp, lamp[0], lamp[1], lamp[2]);
    gl.bindVertexArray(ring.array);
    gl.drawElementsInstanced(gl.TRIANGLES, ring.count, gl.UNSIGNED_INT, 0, 2);
  }

  function draw() {
    if (!sharp || !mirror || !flat || gl.isContextLost()) return;
    const near = eased.dive * eased.dive * (3 - 2 * eased.dive);
    const view = [eased.x * 0.22, 0.62 + near * 0.34 - eased.y * 0.05, EYE - near * 3.1];
    const lamp = [-1.7 + eased.x * 3.2, 3.1 - eased.y * 1.3, 3.0];

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    into(mirror);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawRing(view, lamp, true);

    gl.bindFramebuffer(gl.FRAMEBUFFER, sharp.frame);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawRing(view, lamp, false);

    bind(programs.sea, view);
    gl.uniform3f(programs.sea.at.lamp, lamp[0], lamp[1], lamp[2]);
    gl.uniform2f(programs.sea.at.screen, canvas.width, canvas.height);
    sample(programs.sea, "ripples", 0, pool[0].texture);
    sample(programs.sea, "reflection", 1, mirror.texture);
    gl.bindVertexArray(sea.array);
    gl.drawElements(gl.TRIANGLES, sea.count, gl.UNSIGNED_INT, 0);

    bind(programs.ground, view);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sharp.frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.frame);
    gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    // Bright lines glow on dark paper. On light paper, ink doesn't.
    gl.disable(gl.DEPTH_TEST);
    if (!light) {
      const p = programs.glow;
      gl.useProgram(p.handle);
      let from = flat;
      glow.forEach((to, i) => {
        sample(p, "image", 0, from.texture);
        gl.uniform2f(p.at.cell, 1.5 / to.width, 1.5 / to.height);
        gl.uniform1f(p.at.threshold, i === 0 ? 0.62 : -1);
        into(to);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        from = to;
      });
    }
    const p = programs.finish;
    gl.useProgram(p.handle);
    sample(p, "image", 0, flat.texture);
    sample(p, "near", 1, glow[1].texture);
    sample(p, "wide", 2, glow[3].texture);
    gl.uniform1f(p.at.glow, light ? 0 : 1);
    into(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.drawn = "";
  }

  /** Trades resolution for speed, and settles for a still picture where that isn't enough. */
  function keepUp(passed: number) {
    if (passed < 400) pace += (passed - pace) * 0.05;
    slow = passed > 24 && passed < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow <= 45) return;
    if (reveal === 1 && pace > (paced || quality <= 0.5 ? 50 : 90)) {
      quality = 1;
      visible = false;
      watcher.disconnect();
    } else if (!paced && before && pace > before * 0.88) {
      // Fewer pixels didn't help: the browser itself is holding frames back, as phones
      // do to save power. Sharp and steady is better than blurred and steady.
      paced = true;
      quality += 0.17;
    } else if (!paced && quality > 0.5) {
      before = pace;
      quality -= 0.17;
    } else return;
    slow = 0;
    resize();
    if (!visible) draw();
  }

  function loop(now: number) {
    const passed = now - last;
    // Fast screens get every second frame. More would only drain the battery.
    if (passed < 10) {
      frame = requestAnimationFrame(loop);
      return;
    }
    last = now;
    const elapsed = Math.min(passed, 50) / 1000;
    time += elapsed;
    reveal = Math.min(1, reveal + elapsed / 2.2);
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
    const depth = (-0.62 * lens[1]) / y;
    const at = { x: (x / lens[0]) * depth + eased.x * 0.22, z: EYE - depth };
    const moved = Math.hypot(at.x - touch.x, at.z - touch.z);
    touch.strength = Math.min(0.02, touch.strength + moved * 0.03);
    touch.x = at.x;
    touch.z = at.z;
  };
  const onScroll = () => {
    dive = Math.min(1, Math.max(0, window.scrollY / Math.max(1, canvas.clientHeight)));
  };

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !still;
    if (visible && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  });
  const refresh = () => {
    readInks();
    resize();
    if (still || !frame) draw();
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
      window.removeEventListener("scroll", onScroll);
      discard();
      release(gl, ...pool);
      for (const m of [ring, sea]) {
        gl.deleteVertexArray(m.array);
        m.buffers.forEach((b) => gl.deleteBuffer(b));
      }
      gl.deleteVertexArray(empty);
      Object.values(programs).forEach((p) => gl.deleteProgram(p.handle));
    },
  };
}
