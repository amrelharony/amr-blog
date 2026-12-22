"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import type { Ring } from "@/lib/scene/exhibit";
import Engraving from "./Engraving";
import { useScene } from "./useScene";

/**
 * The articles of the list below it as a ring of figures that stops at each one
 * (lib/scene/exhibit.ts). It marks the one in front in the list, and comes round to the
 * one that the reader points at there. The list itself has the links, so this is only a
 * picture to screen readers and keyboards.
 */
export default function TrendingRing({ slugs }: { slugs: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const all = slugs.join(" ");
  const start = useCallback(async (element: HTMLCanvasElement, still: boolean) => {
    const { createRing } = await import("@/lib/scene/exhibit");
    const items = () => element.closest("section")?.querySelectorAll<HTMLElement>("li > a") ?? [];
    let front = 0;
    return createRing(element, still, all.split(" "), (index) => {
      front = index;
      items().forEach((item, i) => item.toggleAttribute("data-front", i === index));
    }, () => router.push(`/p/${all.split(" ")[front]}`));
  }, [all, router]);
  const { scene, failed } = useScene<Ring>(canvas, start);

  useEffect(() => {
    const list = canvas.current?.closest("section")?.querySelector("ol");
    if (!list) return;
    const point = (e: Event) => {
      const item = (e.target as Element).closest("li");
      scene.current?.hold(item && e.type !== "pointerleave" && e.type !== "focusout" ? [...list.children].indexOf(item) : null);
    };
    const on = ["pointerover", "pointerleave", "focusin", "focusout"];
    for (const type of on) list.addEventListener(type, point);
    return () => {
      for (const type of on) list.removeEventListener(type, point);
    };
  }, [scene]);

  return (
    <Engraving seed={slugs[0]}>
      {!failed && <canvas ref={canvas} className="fb-scene fb-turntable" />}
    </Engraving>
  );
}
