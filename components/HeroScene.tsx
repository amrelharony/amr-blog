"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { prefersReducedMotion } from "@/lib/reveal";
import type { Scene } from "@/lib/scene/hero";
import Engraving from "./Engraving";

/**
 * The full-width 3D scene behind the homepage title (lib/scene/hero.ts). The ring
 * stands on the bottom edge of the element with the id `stand`, which the page lays
 * out. The scene's code loads after the page is readable. Browsers without WebGL2
 * get a flat rosette on the stand instead.
 */
export default function HeroScene({ stand, className }: { stand: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [flat, setFlat] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const anchor = document.getElementById(stand);
    if (!canvas || !anchor) return;
    let scene: Scene | null = null;
    let cancelled = false;
    const fallBack = () => {
      scene?.destroy();
      scene = null;
      setFlat(anchor);
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      fallBack();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const theme = new MutationObserver(() => scene?.refresh());
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    import("@/lib/scene/hero")
      .then(({ createScene }) => {
        if (cancelled) return;
        scene = createScene(canvas, anchor, prefersReducedMotion());
        if (!scene) fallBack();
      })
      .catch(() => {
        if (!cancelled) fallBack();
      });
    return () => {
      cancelled = true;
      theme.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene?.destroy();
    };
  }, [stand]);

  if (flat) return createPortal(<Engraving className="fb-stand-flat" seed="fintech-bilinguals" motif="rosette" focus={0.5} />, flat);
  return (
    <div className={className} aria-hidden="true">
      <canvas ref={ref} className="fb-scene" />
    </div>
  );
}
