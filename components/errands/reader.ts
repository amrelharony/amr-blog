import type { Errand } from "@/lib/companion/errands";
import { closest, inView, type Group } from "./way";

/** He marks a line himself only this often, and only if it is worth the way. */
const MARKS = 40, WORDS = 5;
/** What he draws over the text goes when the text has moved this far, in pixels. */
const MOVED = 60;
/** His pictures may still be on their way. Then he is asked again after so long, so often. */
const AGAIN = 200, TRIES = 3;

/** The thread of the contents, the reading settings, and the marker in an article. */
export const reader: Group = {
  watch(way) {
    // A line of the contents beside the text, farther down than the one he is at: he slides down there with the page.
    let late = 0;
    document.addEventListener("click", (event) => {
      const link = closest(event.target, ".rd-rail .rd-contents a"), all = [...(link?.closest("ol")?.querySelectorAll("a") ?? [])];
      // The keyboard has no `detail`, and with these keys the link opens a page of its own.
      if (!link || !event.detail || event.metaKey || event.ctrlKey || event.shiftKey) return;
      // React has not heard of the press yet, or only just, so this is still the last one.
      const from = all.find((other) => other.hasAttribute("aria-current")) ?? all[0], now = way.errand();
      // He is still on his way to another line, which nobody waits for any more.
      if (now?.name === "pole") now.drop();
      window.clearTimeout(late);
      const slide = (tries: number) => {
        if (from.isConnected && !way.send("pole", from, { direct: true, side: 1, every: 6, state: { to: link } }) && tries) late = way.later(AGAIN, () => { if (!way.errand()) slide(tries - 1); });
      };
      if (all.indexOf(link as HTMLAnchorElement) > all.indexOf(from)) slide(TRIES);
    }, way.on);

    // The settings are rarely opened, so the pictures come when a hand is near the button that needs them.
    for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (event) => {
      if (closest(event.target, ".rd-rail .rd-contents")) way.soon("pole");
      else if (closest(event.target, ".rd-size")) way.soon("pump");
      else if (closest(event.target, ".rd-speeds")) way.soon("slider");
      // A hand is not over the switch itself for long before it presses it.
      else if (closest(event.target, ".rd-rail .rd-panel")) way.soon("curtain", "curtain-off");
    }, way.on);
    // A finger is not near anything before it presses.
    document.addEventListener("click", (event) => {
      if (closest(event.target, ".rd-aa") && matchMedia("(hover: none)").matches) way.later(300, () => way.soon("pump", "slider"));
    }, way.on);
  },
  answers: {
    // The speed of the voice, in the settings. In the player he would stand on the bar that is needed next.
    paced({ faster }, way) {
      const to = way.pressed(".rd-speeds .rd-choices button"), from = to?.parentElement?.querySelector("[aria-pressed=true]");
      if (!to || !from || from === to || !shown(from) || !shown(to)) return null;
      // One after the other, and he does not keep the last one waiting.
      const now = way.errand();
      if (now?.name === "slider") now.drop();
      return way.send("slider", from, { direct: true, side: faster ? -1 : 1, state: { to } });
    },
    // The press counts at once, and he pumps up the letter on the button. Another press is another round.
    sized({ larger }, way) {
      const button = way.pressed(".rd-size button"), now = way.errand();
      if (!larger) { if (now?.name === "pump") now.drop(); return null; }
      if (now?.name === "pump") { now.tell({ more: 1 }); return now; }
      if (!button || !shown(button)) return null;
      // On its left he would stand on the row of dots that shows the size, so that is only for a narrow window.
      return way.send("pump", button, { direct: true, side: 1 }) ?? way.send("pump", button, { direct: true, side: -1 });
    },
    // Where the contents are beside the text there is room to see it. On a phone the settings cover the text.
    focused({ on }, way) {
      const content = document.querySelector(".rd-column > .lb-content");
      if (!content || !way.pressed(".rd-rail .rd-switch")) return null;
      const now = way.errand();
      if (now?.name.startsWith("curtain")) { now.drop(); return null; }
      return untilMoved(way.send(on ? "curtain" : "curtain-off", content, { direct: true }), way.on.signal);
    },
    selecting(_, way) {
      if (matchMedia("(min-width: 1100px) and (hover: hover)").matches) way.soon("marker");
      return null;
    },
    // The colour was pressed. With a note he would stand in front of the field for it.
    highlighted(_, way) {
      if (!way.pressed(".rd-color") || document.querySelector(".rd-player [aria-label=Pause]")) return null;
      const marks = [...document.querySelectorAll<HTMLElement>(".lb-content mark.rd-mark[data-id^=local_]")];
      const made = (mark: HTMLElement) => Number(mark.dataset.id!.split("_")[1]), last = Math.max(...marks.map(made));
      const mine = marks.filter((mark) => made(mark) === last);
      if (!mine.length || mine.map((mark) => mark.textContent).join("").trim().split(/\s+/).length < WORDS) return null;
      return way.send("marker", mine[0], { direct: true, every: MARKS });
    },
  },
};

/** The panel can be scrolled, and what is under its edge is not to be worked at. */
function shown(element: Element): boolean {
  const panel = element.closest(".rd-panel")?.getBoundingClientRect(), box = element.getBoundingClientRect();
  return inView(element) && (!panel || box.top >= panel.top && box.bottom <= panel.bottom + 1);
}
/** Someone reads on, and he does not hold the text up. */
function untilMoved(errand: Errand | null, signal: AbortSignal): Errand | null {
  if (!errand) return null;
  const from = scrollY, stop = new AbortController();
  addEventListener("scroll", () => { if (Math.abs(scrollY - from) > MOVED) { errand.drop(); stop.abort(); } }, { passive: true, signal: AbortSignal.any?.([signal, stop.signal]) ?? stop.signal });
  void errand.done.then(() => stop.abort());
  return errand;
}
