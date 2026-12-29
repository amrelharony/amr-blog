"use client";
import { useEffect, useRef } from "react";
import { finish, isOpening, land, LANDING, onOpening, take } from "@/lib/intro/show";

/** How long the scene may take to arrive, counted from the click that led here, and at least from now on. */
const SCENE = 2600, LEAST = 900;
/** The way home of the 3D scene (`ease` in lib/intro/poses.ts), for the title that goes along. */
const EASING = "cubic-bezier(.62, .02, .38, .98)";

/**
 * The title of an opening. It is there with the first paint, engraved in the two inks by
 * app/opening.css alone, and goes to the place of the real title once the scene does.
 * The sheet it lies on takes the taps, so that a tap that ends the opening opens nothing.
 */
export default function Opening() {
  const title = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!isOpening()) return;
    take(Math.max(LEAST, SCENE - performance.now()));

    const off = onOpening((act, hurried) => {
      const heading = document.querySelector("h1"), second = heading?.querySelector("em");
      if (act !== "land" || hurried || !title.current || !heading || !second) return;
      const [one, two] = [...title.current.children] as HTMLElement[];
      const path = (word: HTMLElement, home: Element) => {
        const from = word.getBoundingClientRect(), to = home.getBoundingClientRect();
        // The word's box is larger than its line, so that no letter is cut off (opening.css).
        const { paddingLeft, paddingTop } = getComputedStyle(word);
        return [to.left - from.left - parseFloat(paddingLeft), to.top - from.top - parseFloat(paddingTop)];
      };
      const [x, y] = path(one, heading), [ex, ey] = path(two, second);
      title.current.animate({ transform: ["none", `translate(${x}px, ${y}px)`] }, { duration: LANDING, easing: EASING, fill: "forwards" });
      // The second word first moves down a line, out of the way of the first.
      two.animate({
        transform: ["none", `translate(0, ${ey - y}px)`, `translate(${ex - x}px, ${ey - y}px)`],
        offset: [0, 0.36, 1],
        easing: ["cubic-bezier(.4, 0, .4, 1)", EASING, "linear"],
      }, { duration: LANDING, fill: "forwards" });
    });

    const abort = new AbortController();
    const hurry = () => land(true);
    for (const type of ["pointerdown", "wheel", "touchmove", "keydown", "scroll", "resize"]) {
      window.addEventListener(type, hurry, { passive: true, signal: abort.signal });
    }
    document.addEventListener("visibilitychange", finish, { signal: abort.signal });
    const offOver = onOpening((act) => { if (act === "over") abort.abort(); });
    return () => {
      off();
      offOver();
      abort.abort();
      // Another page has been opened. (React also cleans up and starts again while developing.)
      setTimeout(() => { if (!document.querySelector(".fb-opening")) finish(); });
    };
  }, []);

  return (
    <div className="fb-opening" aria-hidden="true">
      <p ref={title}><span data-word="Fintech"><b>Fintech</b></span> <em data-word="Bilinguals"><b>Bilinguals</b></em></p>
    </div>
  );
}
