"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Motif } from "@/lib/engraving";
import Engraving from "./Engraving";

/** Draws the figures that lib/illustrate.ts chose for an article, in the places it marked in the text. */
export default function Vignettes({ slug }: { slug: string }) {
  const [places, setPlaces] = useState<HTMLElement[]>([]);
  useEffect(() => {
    setPlaces([...document.querySelectorAll<HTMLElement>(".lb-content > .fb-vignette")]);
  }, []);
  return places.map((place) => createPortal(
    <Engraving className="fb-vignette-plate" seed={`${slug} ${place.dataset.figure}`} motif={place.dataset.figure as Motif} bare />,
    place,
    place.dataset.figure,
  ));
}
