"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { prefersReducedMotion } from "@/lib/reveal";
import { watchContext } from "@/lib/scene/gl";
import type { Stage } from "@/lib/scene/stage";
import { onTheme } from "@/lib/scene/theme";

/**
 * Starts a 3D scene when its canvas comes near the screen, so its code and its work wait
 * until someone can see it. `start` has to be the same function between renders.
 * Returns the running scene, and whether this browser can't show it.
 */
export function useScene<S extends Stage>(canvas: RefObject<HTMLCanvasElement | null>, start: (canvas: HTMLCanvasElement, still: boolean) => Promise<S | null>) {
  const scene = useRef<S | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let gone = false;
    const stop = () => {
      scene.current?.destroy();
      scene.current = null;
    };
    const fail = () => {
      if (gone) return;
      stop();
      setFailed(true);
    };
    // Counts the starts, so that one that a lost context overtook is not kept.
    let turn = 0;
    const play = () => {
      const mine = ++turn;
      start(element, prefersReducedMotion()).then((made) => {
        if (gone || mine !== turn) made?.destroy();
        else if (made) scene.current = made;
        else fail();
      }, () => { if (mine === turn) fail(); });
    };
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      play();
    }, { rootMargin: "300px" });
    near.observe(element);
    const offContext = watchContext(element, { lost() { turn++; stop(); }, back: play, gone: fail });
    const offTheme = onTheme(() => scene.current?.refresh());
    return () => {
      gone = true;
      near.disconnect();
      offTheme();
      offContext();
      stop();
    };
  }, [canvas, start]);

  return { scene, failed };
}
