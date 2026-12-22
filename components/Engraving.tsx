"use client";
import { useEffect, useRef } from "react";
import { engrave, motifFor, type Motif } from "@/lib/engraving";
import { prefersReducedMotion } from "@/lib/reveal";

// Plates redraw when the site theme or the reader's sepia setting changes. Both
// are classes on <html>, so one observer serves every plate on the page.
const redraws = new Set<() => void>();
let themeObserver: MutationObserver | undefined;
function onThemeClass(redraw: () => void) {
  redraws.add(redraw);
  themeObserver ??= new MutationObserver(() => redraws.forEach((fn) => fn()));
  if (redraws.size === 1) {
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }
  return () => {
    redraws.delete(redraw);
    if (redraws.size === 0) themeObserver?.disconnect();
  };
}

/**
 * A decorative banknote-style plate for one article, category or series
 * (lib/engraving.ts). It draws only when it comes near the viewport and turns
 * slowly while the link around it is hovered or focused.
 */
export default function Engraving({ seed, category, motif, focus, className = "" }: {
  seed: string;
  category?: string | null;
  /** Overrides the category's own figure. */
  motif?: Motif;
  focus?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const figure = motif ?? motifFor(category, seed);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let near = false;
    let phase = 0;
    let speed = 0;
    let turning = false;
    let frame = 0;
    let last = 0;

    const draw = () => {
      if (!near) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(width * scale);
      const h = Math.round(height * scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      } else {
        ctx.clearRect(0, 0, w, h);
      }
      const css = getComputedStyle(canvas);
      const inks = [css.getPropertyValue("--ink-tech"), css.getPropertyValue("--ink-business")];
      // Small plates get fewer lines, or the hairlines would close up into a tint.
      const density = Math.min(1, Math.max(0.55, height / 190));
      ctx.lineWidth = Math.max(1, 0.62 * scale);
      ctx.lineJoin = "round";
      for (const { ink, alpha, points } of engrave(seed, { motif: figure, aspect: w / h, phase, density, focus })) {
        ctx.strokeStyle = inks[ink];
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i] * h, points[i + 1] * h);
        ctx.stroke();
      }
      canvas.dataset.drawn = "";
    };

    const turn = (now: number) => {
      frame = 0;
      // 30 frames a second is plenty for a slow turn, and half the work.
      if (now - last >= 32) {
        const elapsed = Math.min(now - last, 64) / 1000;
        last = now;
        speed += ((turning ? 0.55 : 0) - speed) * Math.min(1, elapsed * 4);
        phase += speed * elapsed;
        draw();
      }
      if (near && (turning || speed > 0.01)) frame = requestAnimationFrame(turn);
    };
    const start = () => {
      if (prefersReducedMotion()) return;
      turning = true;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(turn);
      }
    };
    const stop = () => { turning = false; };

    const visible = new IntersectionObserver(([entry]) => {
      const was = near;
      near = entry.isIntersecting;
      if (near && !was) draw();
    }, { rootMargin: "300px" });
    const resized = new ResizeObserver(draw);
    visible.observe(canvas);
    resized.observe(canvas);
    const offTheme = onThemeClass(draw);

    const host = canvas.closest("a");
    host?.addEventListener("pointerenter", start);
    host?.addEventListener("pointerleave", stop);
    host?.addEventListener("focus", start);
    host?.addEventListener("blur", stop);
    return () => {
      cancelAnimationFrame(frame);
      visible.disconnect();
      resized.disconnect();
      offTheme();
      host?.removeEventListener("pointerenter", start);
      host?.removeEventListener("pointerleave", stop);
      host?.removeEventListener("focus", start);
      host?.removeEventListener("blur", stop);
    };
  }, [seed, figure, focus]);

  return (
    <span className={`fb-plate ${className}`} aria-hidden="true">
      <canvas ref={ref} />
    </span>
  );
}
