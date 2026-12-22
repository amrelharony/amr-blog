"use client";
import { ViewTransition, useLayoutEffect, useRef, type ReactNode } from "react";
import { engrave, motifFor, type Motif } from "@/lib/engraving";
import { drawEngraving } from "@/lib/engraving-flat";
import { relief } from "@/lib/scene/relief";
import { onTheme } from "@/lib/scene/theme";

/** Small plates get fewer lines, or the hairlines would close up into a tint. */
const densityFor = (height: number) => Math.min(1, Math.max(0.55, height / 190));

/** The same engraving on a plain canvas, for browsers without WebGL2. */
function drawFlat(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, seed: string, motif: Motif, focus?: number, bare?: boolean) {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const width = (canvas.width = Math.round(canvas.clientWidth * scale));
  const height = (canvas.height = Math.round(canvas.clientHeight * scale));
  if (!width || !height) return;
  const css = getComputedStyle(canvas);
  const root = document.documentElement.classList;
  drawEngraving(ctx, engrave(seed, { motif, aspect: width / height, density: densityFor(canvas.clientHeight), focus, detail: 0.5, bare }), {
    width,
    height,
    inks: [css.getPropertyValue("--ink-tech").trim(), css.getPropertyValue("--ink-business").trim()],
    ground: css.getPropertyValue("--plate").match(/#[\da-f]{6}/i)?.[0] ?? "#10282e",
    light: root.contains("light-mode") || root.contains("lb-sepia"),
    lineWidth: Math.max(1, 0.62 * scale),
  });
  canvas.dataset.drawn = "";
}

/**
 * A decorative banknote-style plate for one article, category or series
 * (lib/engraving.ts), lit in relief by lib/scene/relief.ts. The plate lifts towards
 * the reader while the link around it is hovered or focused.
 */
export default function Engraving({ seed, category, motif, focus, travels, follows, bare, className = "", children }: {
  seed: string;
  category?: string | null;
  /** Overrides the category's own figure. */
  motif?: Motif;
  focus?: number;
  /**
   * Carries the plate over to the page the reader opens, where the same seed travels
   * too. A page may hold only one travelling plate per seed.
   */
  travels?: boolean;
  /** Turns with the page's scroll and with the pointer wherever it is, for the one large plate on a page. */
  follows?: boolean;
  /** The figure alone on the page, engraved before the reader's eyes when they get to it. Solids only. */
  bare?: boolean;
  className?: string;
  /** A scene that takes over from the plate once it has drawn. */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const figure = motif ?? motifFor(category, seed);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const renderer = relief();
    if (!renderer) {
      const draw = () => drawFlat(canvas, ctx, seed, figure, focus, bare);
      const sizer = new ResizeObserver(draw);
      sizer.observe(canvas);
      const offTheme = onTheme(draw);
      return () => {
        sizer.disconnect();
        offTheme();
      };
    }

    const plate = renderer.mount(canvas, ctx, (aspect, height) =>
      engrave(seed, { motif: figure, aspect, density: densityFor(height), focus, bare }), { follows, bare });
    const offTheme = onTheme(plate.redraw);
    const host = canvas.closest("a") ?? canvas;
    const up = () => plate.lift(true);
    const down = () => plate.lift(false);
    host.addEventListener("pointerenter", up);
    host.addEventListener("pointerleave", down);
    host.addEventListener("focus", up);
    host.addEventListener("blur", down);
    return () => {
      plate.destroy();
      offTheme();
      host.removeEventListener("pointerenter", up);
      host.removeEventListener("pointerleave", down);
      host.removeEventListener("focus", up);
      host.removeEventListener("blur", down);
    };
  }, [seed, figure, focus, follows, bare]);

  const plate = (
    <span className={`fb-plate ${className}`} aria-hidden="true">
      <canvas ref={ref} />
      {children}
    </span>
  );
  if (!travels) return plate;
  return <ViewTransition name={`plate-${seed}`} share="fb-plate-travel" default="none">{plate}</ViewTransition>;
}
