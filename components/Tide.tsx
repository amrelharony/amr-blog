"use client";
import { useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import { useScene } from "./useScene";

/** The two inks meeting at the foot of every page (lib/scene/tide.ts). */
export default function Tide() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const path = usePathname();
  const start = useCallback(async (element: HTMLCanvasElement, still: boolean) => {
    const { createTide } = await import("@/lib/scene/tide");
    return createTide(element, still);
  }, []);
  const { failed } = useScene(canvas, start);
  if (failed || path.startsWith("/admin")) return null;
  return (
    <div className="fb-tide" aria-hidden="true">
      <canvas ref={canvas} className="fb-scene" />
    </div>
  );
}
