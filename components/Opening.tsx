"use client";
import { useEffect, useRef } from "react";
import { HURRIED, SEEN } from "@/lib/intro/gate";
import { finish, isOpening, land, LANDING, onOpening, take } from "@/lib/intro/show";

/** How long the scene may take to arrive, in milliseconds from the click that led here. */
const SCENE = 2600;
/** From this share of the way home on, a tap opens what is under it. In a hurry it is the whole way, so that the tap that hurried it opens nothing. */
const THERE = 0.7;
/** The way home of the 3D scene (`ease` in lib/intro/poses.ts), for the title that goes along. */
const EASING = "cubic-bezier(.62, .02, .38, .98)";

/**
 * The title of an opening. It is there with the first paint, engraved in the two inks by
 * app/opening.css alone, and goes to the place of the real title once the scene does.
 * The sheet it lies on takes the taps, so that a tap that ends the opening opens nothing.
 */
export default function Opening() {
  const sheet = useRef<HTMLDivElement>(null), title = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!isOpening()) {
      // Whoever has seen the page already doesn't need it opened later in this visit.
      try { sessionStorage.setItem(SEEN, "1"); } catch {}
      return;
    }
    take(Math.max(0, SCENE - performance.now()));

    const off = onOpening((act, hurried) => {
      if (act === "land") setTimeout(() => { if (sheet.current) sheet.current.style.pointerEvents = "none"; }, hurried ? HURRIED : LANDING * THERE);
      const heading = document.querySelector("h1"), second = heading?.querySelector("em");
      if (act !== "land" || hurried || !title.current || !heading || !second) return;
      const [one, two] = [...title.current.children] as HTMLElement[], origin = title.current.getBoundingClientRect();
      const size = (of: Element) => parseFloat(getComputedStyle(of).fontSize);
      // In a small, wide window the title of the page is larger than this one, which has to fit into a line.
      const larger = size(heading) / size(title.current);
      const place = (word: HTMLElement) => {
        const box = word.getBoundingClientRect(), { paddingLeft, paddingTop } = getComputedStyle(word);
        // The word's box is larger than its line, so that no letter is cut off (opening.css).
        return [box.left + parseFloat(paddingLeft) - origin.left, box.top + parseFloat(paddingTop) - origin.top];
      };
      const goal = (home: Element) => {
        const box = home.getBoundingClientRect();
        return [box.left - origin.left, box.top - origin.top];
      };
      const [ax, ay] = place(one), [bx, by] = place(two), [hx, hy] = goal(heading), [sx, sy] = goal(second);
      const x = hx - ax * larger, y = hy - ay * larger, dx = (sx - x) / larger - bx, dy = (sy - y) / larger - by;
      title.current.animate({ transform: ["translate(0, 0) scale(1)", `translate(${x}px, ${y}px) scale(${larger})`] }, { duration: LANDING, easing: EASING, fill: "forwards" });
      // The second word first moves down a line, out of the way of the first.
      two.animate({
        transform: ["none", `translate(0, ${dy}px)`, `translate(${dx}px, ${dy}px)`],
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
    <div ref={sheet} className="fb-opening" aria-hidden="true">
      <p ref={title}><span data-word="Fintech"><b>Fintech</b></span> <em data-word="Bilinguals"><b>Bilinguals</b></em></p>
    </div>
  );
}
