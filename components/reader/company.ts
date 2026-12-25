// How someone goes through an article, second by second, told to Amr.
import { tell } from "@/lib/companion/signals";
import { termsIn } from "@/lib/reader/terms";

/** Seconds at a reading pace before he sits down beside the text. */
const SETTLED = 10;
/** Screens a second. Faster than this is looking for something, not reading. */
const SKIMMING = 0.45;
/** Seconds on one paragraph before he asks, and how much longer than its reading time that has to be. */
const PATIENCE = 60, LONG = 2.5;

export function keepCompany(slug: string) {
  let y = scrollY, calm = 0, reading = false, section: Element | null = null;
  let lowest = scrollY, back = -Infinity, clock = 0;
  let place: Element | null = null, there = 0, asked = false, alive = 0;
  const sign = () => { alive = 0; };
  const names = ["pointermove", "keydown", "touchstart", "scroll"];
  names.forEach((name) => addEventListener(name, sign, { passive: true }));
  const sit = (on: boolean) => {
    if (reading === on) return;
    reading = on;
    tell({ type: "reading", on });
  };
  return {
    /** Once a second, with the share of the text that went by. */
    look(share: number) {
      clock++;
      alive++;
      const moved = scrollY - y;
      y = scrollY;
      const inside = share > 0 && share < 1 && !document.querySelector("dialog[open]");
      calm = inside && Math.abs(moved) < innerHeight * SKIMMING ? calm + 1 : 0;
      if (calm >= SETTLED) sit(true);
      else if (!calm) sit(false);

      // A section begins where its heading comes up to the middle of the screen.
      const heading = [...document.querySelectorAll(".lb-content h2")].findLast((element) => element.getBoundingClientRect().top < innerHeight * 0.55) ?? null;
      if (heading !== section) {
        section = heading;
        if (reading && moved > 0) tell({ type: "section" });
      }
      lowest = Math.max(lowest, scrollY);
      if (reading && lowest - scrollY > innerHeight * 0.5 && clock - back > 90) {
        back = clock;
        tell({ type: "rereading" });
      }
      if (lowest - scrollY > innerHeight * 0.5) lowest = scrollY;

      const now = document.querySelector(".lb-content [data-now]:not(h2, h3)");
      if (now !== place || !inside) {
        place = now;
        there = 0;
      } else if (now && alive < 30 && !asked) {
        const text = now.textContent ?? "";
        const words = text.split(/\s+/).length;
        if (++there > Math.max(PATIENCE, words / 200 * 60 * LONG)) {
          asked = true;
          tell({ type: "stuck", slug, text, terms: termsIn(text).map(({ name }) => name) });
        }
      }
    },
    leave() {
      names.forEach((name) => removeEventListener(name, sign));
      sit(false);
    },
  };
}
