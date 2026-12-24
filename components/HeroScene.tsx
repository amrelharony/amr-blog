"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { prefersReducedMotion } from "@/lib/reveal";
import type { Scene } from "@/lib/scene/hero";
import { watchContext } from "@/lib/scene/gl";
import { onTheme } from "@/lib/scene/theme";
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
    const play = () => import("@/lib/scene/hero")
      .then(({ createScene }) => {
        if (cancelled) return;
        scene?.destroy();
        scene = createScene(canvas, anchor, prefersReducedMotion());
        if (!scene) fallBack();
      })
      .catch(() => {
        if (!cancelled) fallBack();
      });
    const offContext = watchContext(canvas, {
      lost() {
        scene?.destroy();
        scene = null;
      },
      back: play,
      gone: fallBack,
    });
    const offTheme = onTheme(() => scene?.refresh());

    play();
    return () => {
      cancelled = true;
      offTheme();
      offContext();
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
