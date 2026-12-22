"use client";
import { useCallback, useEffect, useRef } from "react";
import { isSolid, motifFor, type Motif } from "@/lib/engraving";
import type { Stage } from "@/lib/scene/stage";
import type { Dots } from "@/lib/scene/stipple";
import Engraving from "./Engraving";
import { useScene } from "./useScene";

type Start = (canvas: HTMLCanvasElement, still: boolean) => Promise<Stage | null>;

/** A scene on top of a plate. It leaves the page where the browser can't run it. */
function Living({ start }: { start: Start }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { failed } = useScene(canvas, start);
  return failed ? null : <canvas ref={canvas} className="fb-scene fb-turntable" />;
}

/**
 * The large picture at the top of an article, topic or series. It starts as the plate,
 * which may have travelled here from the article's card, and becomes the same figure on
 * a turntable that readers can spin (lib/scene/exhibit.ts). Figures made of lines alone,
 * and browsers without WebGL2, keep the plate.
 */
export function Exhibit({ seed, motif, travels, className }: { seed: string; motif?: Motif; travels?: boolean; className?: string }) {
  const start = useCallback<Start>(async (canvas, still) => {
    const { createExhibit } = await import("@/lib/scene/exhibit");
    return createExhibit(canvas, still, seed, motif);
  }, [seed, motif]);
  return (
    <Engraving className={className} seed={seed} motif={motif} travels={travels} follows>
      {isSolid(motif ?? motifFor(null, seed)) && <Living key={seed} start={start} />}
    </Engraving>
  );
}

const EMBLEM_OF: Record<string, Motif> = { fintech: "coins", leadership: "pawns", business: "chart", tech: "chip" };

/**
 * An emblem made of ink dots. They blow away and come back each time `sent` grows, and
 * the share of them given by `loose` never settles.
 */
export function DotFigure({ seed, motif, loose, sent = 0, className }: { seed: string; motif: Motif; loose?: number; sent?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const start = useCallback(async (element: HTMLCanvasElement, still: boolean) => {
    const { createStipple } = await import("@/lib/scene/stipple");
    return createStipple(element, still, seed, motif, loose);
  }, [seed, motif, loose]);
  const { scene, failed } = useScene<Dots>(canvas, start);
  useEffect(() => {
    if (sent) scene.current?.scatter();
  }, [scene, sent]);
  return (
    <Engraving className={className} seed={seed} motif={motif} focus={0.5}>
      {!failed && <canvas ref={canvas} className="fb-scene fb-turntable" />}
    </Engraving>
  );
}

/** A category's picture: its plate at first, then thousands of dots that gather into its emblem (lib/scene/stipple.ts). */
export function CategoryFigure({ slug, label }: { slug: string; label: string }) {
  const motif = EMBLEM_OF[slug];
  const start = useCallback<Start>(async (canvas, still) => {
    const { createStipple } = await import("@/lib/scene/stipple");
    return createStipple(canvas, still, slug, motif);
  }, [slug, motif]);
  return (
    <Engraving seed={slug} category={label} motif={motif} follows>
      {motif && <Living key={slug} start={start} />}
    </Engraving>
  );
}
