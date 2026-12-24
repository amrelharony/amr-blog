// What the data scenes share: a canvas that keeps its size, sees the pointer, follows the
// theme and draws only while something moves. Each scene is an `Act` on this stage.
import { Film } from "./film";
import { inksOf, onLightPaper, retire } from "./gl";
import { Pace } from "./pace";
import type { Camera, V3 } from "./camera";
import { onTilt } from "./tilt";

/** What an act needs to know to draw one frame. */
export interface View {
  film: Film;
  aspect: number;
  /** Size on the page, in CSS pixels. */
  width: number;
  height: number;
  /** Device pixels per CSS pixel. */
  scale: number;
  inks: Float32Array;
  light: boolean;
  /** Seconds since the scene first showed, and since the last frame. */
  time: number;
  elapsed: number;
  /** The pointer over the window, or the lean of a phone, eased: -1 to 1, rightwards and upwards. */
  aim: { x: number; y: number };
  /** The reader asked for less motion, or the device can't keep up: skip to where things end. */
  still: boolean;
}

export interface Act {
  /** Calls `film.begin()` and draws a frame. Returns whether anything is still moving. */
  draw(view: View): boolean;
  /** The pointer rests on this point of the picture (-1 to 1 each way), or has left it. */
  hover?(at: { x: number; y: number } | null): void;
  /** Dragged by so many CSS pixels. */
  drag?(dx: number, dy: number): void;
  /** Let go of after a drag. */
  release?(): void;
  /** Clicked or tapped. */
  press?(at: { x: number; y: number }, touch: boolean): void;
  destroy(): void;
}

export interface Stage {
  /** Asks for a fresh frame, after new data or another theme. */
  refresh(): void;
  destroy(): void;
}

/** Moves a label to a point of the scene. `inside` keeps the whole of its text in the picture. */
export function pin(label: HTMLElement | null | undefined, camera: Camera, at: V3, view: View, inside = false) {
  if (!label) return;
  const point = camera.project(at);
  let x = ((point.x + 1) / 2) * view.width;
  if (inside) {
    const half = ((label.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2 + 8;
    x = Math.max(half, Math.min(view.width - half, x));
  }
  label.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - point.y) / 2) * view.height).toFixed(1)}px)`;
}

/**
 * Starts a scene on `canvas`, or returns null where the browser can't run it. `night`
 * scenes sit on dark paper of their own, whatever the theme.
 */
export function stage(canvas: HTMLCanvasElement, still: boolean, open: (gl: WebGL2RenderingContext) => Act | null, night = false): Stage | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  const film = Film.create(gl);
  const act = film && open(gl);
  if (!film || !act) {
    film?.destroy();
    retire(canvas, gl);
    return null;
  }

  const pace = new Pace();
  const aim = { x: 0, y: 0 };
  const view: View = {
    film, aspect: 1, width: 0, height: 0, scale: 1, inks: new Float32Array(6), light: false,
    time: 0, elapsed: 0, aim: { x: 0, y: 0 }, still,
  };
  let visible = false;
  let frame = 0;
  let last = 0;

  function measure() {
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    if (!view.width || !view.height) return;
    // Very large pictures are drawn a little softer rather than slower.
    view.scale = Math.min(
      Math.min(window.devicePixelRatio || 1, 2) * pace.quality,
      Math.sqrt(4_200_000 / (view.width * view.height)),
    );
    view.aspect = view.width / view.height;
    const width = Math.max(2, Math.round(view.width * view.scale));
    const height = Math.max(2, Math.round(view.height * view.scale));
    if (film!.resize(width, height)) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function draw(): boolean {
    if (!view.width || !view.height || gl.isContextLost()) return false;
    const moving = act!.draw(view);
    film!.end(view.light);
    canvas.dataset.drawn = "";
    return moving;
  }

  function loop(now: number) {
    frame = 0;
    const passed = now - last;
    // Fast screens get every second frame. More would only drain the battery.
    if (passed < 10) {
      frame = requestAnimationFrame(loop);
      return;
    }
    // Behind an open dialog it stands still, dimmed and blurred as it is there.
    if (last && document.querySelector("dialog[open]")) {
      last = now;
      frame = requestAnimationFrame(loop);
      return;
    }
    const first = !last;
    last = now;
    view.elapsed = view.still || first ? 0 : Math.min(passed, 50) / 1000;
    view.time += view.elapsed;
    const ease = 1 - Math.exp(-view.elapsed * 4);
    view.aim.x += (aim.x - view.aim.x) * ease;
    view.aim.y += (aim.y - view.aim.y) * ease;
    const moving = draw() || (!view.still && Math.hypot(aim.x - view.aim.x, aim.y - view.aim.y) > 0.004);
    const verdict = first ? "fine" : pace.check(passed, view.time > 3);
    if (verdict !== "fine") {
      // A device that can't keep up gets a sharp picture that changes only when touched.
      if (verdict === "rest") view.still = true;
      measure();
      draw();
    }
    if (visible && moving && !view.still) frame = requestAnimationFrame(loop);
    else last = 0;
  }
  function wake() {
    if (!frame && visible) frame = requestAnimationFrame(loop);
  }

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  const refresh = () => {
    view.inks = inksOf(canvas);
    view.light = !night && onLightPaper();
    measure();
    // Resizing clears the canvas, so draw before the browser paints it.
    if (canvas.dataset.drawn !== undefined) {
      view.elapsed = 0;
      draw();
    }
    wake();
  };
  const sizer = new ResizeObserver(refresh);

  const place = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((e.clientY - box.top) / box.height) * 2 };
  };
  const onWindow = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    aim.x = (e.clientX / window.innerWidth) * 2 - 1;
    aim.y = 1 - (e.clientY / window.innerHeight) * 2;
    if (!view.still) wake();
  };
  let held: { x: number; y: number; far: number } | null = null;
  const onMove = (e: PointerEvent) => {
    if (held && act.drag) {
      const dx = e.clientX - held.x, dy = e.clientY - held.y;
      held = { x: e.clientX, y: e.clientY, far: held.far + Math.hypot(dx, dy) };
      act.drag(dx, dy);
    } else if (e.pointerType !== "touch") act.hover?.(place(e));
    wake();
  };
  const onDown = (e: PointerEvent) => {
    if (e.button) return;
    held = { x: e.clientX, y: e.clientY, far: 0 };
    canvas.setPointerCapture(e.pointerId);
  };
  const onUp = (e: PointerEvent) => {
    // A press that wandered was a drag, not a click.
    if (held && held.far < 8) act.press?.(place(e), e.pointerType === "touch");
    if (held) act.release?.();
    held = null;
    wake();
  };
  const onLeave = (e: PointerEvent) => {
    if (held) act.release?.();
    held = null;
    if (e.pointerType !== "touch") act.hover?.(null);
    wake();
  };

  refresh();
  if (!still) window.addEventListener("pointermove", onWindow, { passive: true });
  const offTilt = still ? () => {} : onTilt((x, y) => {
    aim.x = x;
    aim.y = -y;
    if (!view.still) wake();
  });
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onLeave);
  canvas.addEventListener("pointerleave", onLeave);
  sizer.observe(canvas);
  watcher.observe(canvas);

  return {
    refresh,
    destroy() {
      visible = false;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      window.removeEventListener("pointermove", onWindow);
      offTilt();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onLeave);
      canvas.removeEventListener("pointerleave", onLeave);
      act.destroy();
      film.destroy();
      retire(canvas, gl);
    },
  };
}
