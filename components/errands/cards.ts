import type { Errand } from "@/lib/companion/errands";
import { targetOf } from "@/lib/companion/visitor";
import { closest, inView, type Group, type Way } from "./way";

/** The cards of the lists, and the one at the end of an article. */
const LISTED = ".lb-card-v2, .lb-hero, .lb-search-hit, .lb-related-card", NEXT = ".lb-read-next-card", CARDS = `${LISTED}, ${NEXT}`;
/** The pointer runs along an edge if it stays this close to it, over so many pixels and for so long. */
const NEAR = 14, RUN = 200, RUNS = 300;
/** With his hands on the next article he waits this long for a press. */
const PATIENCE = 12_000;
/** Someone has stood at the very end of a page for this long. */
const ENDED = 2000;
/** How close the pointer comes before he waves over the edge of a card, and how far the page has to move to frighten him. */
const CLOSE = 150, MOVED = 100;

/** What he is at with a card, and the card. */
let at: { card: Element; errand: Errand; y: number } | null = null;
const holds = (card: Element, errand: Errand | null) => {
  if (!errand) return null;
  const mine = at = { card, errand, y: scrollY };
  void errand.done.then(() => { if (at === mine) at = null; });
  return errand;
};

/** The picture of the card is the door. He stands outside of the card, or at its far edge where the picture is as wide. */
function door(card: Element, way: Way): Errand | null {
  const plate = card.querySelector(":scope > .fb-plate");
  if (!plate || !matchMedia("(hover: hover)").matches || !inView(plate)) return null;
  const outer = card.getBoundingClientRect(), inner = plate.getBoundingClientRect();
  // Only the edge that is not next to the words can open.
  const side = inner.right > outer.right - 4 ? undefined : inner.left < outer.left + 4 ? -1 : 1;
  return way.send("door", plate, { every: 40, once: card, soft: true, side });
}
/** The next article. If he can't come yet he does a little later, as long as the pointer rests there. */
function next(card: Element, way: Way, tries = 7): Errand | null {
  const errand = holds(card, way.send("push", card, { every: 40, direct: true }));
  if (errand) way.later(PATIENCE, () => errand.over());
  else if (tries) way.later(1200, () => { if (!at && card.matches(":hover")) next(card, way, tries - 1); });
  return errand;
}
/**
 * A section was opened, and he pushes the lines apart. He needs a moment to get there, so until then it is only as high as
 * he will find it (lift in public/amr-live/jobs/cards.js). Without him it opens as always.
 */
function open(section: Element | null, way: Way): Errand | null {
  if (!(section instanceof HTMLDetailsElement) || !section.open || !section.closest("main")) return null;
  const errand = way.send("lift", section, { direct: true, every: 10 }), bar = section.querySelector("summary");
  if (!errand || !bar) return errand;
  const shown = { height: `${bar.getBoundingClientRect().bottom - section.getBoundingClientRect().top + 87}px`, boxSizing: "border-box", overflow: "clip", maskImage: "linear-gradient(#000 calc(100% - 30px), transparent calc(100% - 6px))" };
  const held = section.animate([shown, shown], { duration: 1500 });
  void errand.done.then(() => held.cancel());
  return errand;
}
/** Where there is no page he looks under the one picture that is left. He has just come there, so it may take some tries. */
function lost(way: Way, tries = 20): Errand | null {
  const plate = document.querySelector("main .fb-plate-lost");
  if (!plate) return null;
  const errand = way.send("corner", plate, { soft: true, once: plate });
  if (!errand && tries) way.later(900, () => lost(way, tries - 1));
  return errand;
}

/** He opens, walks on, looks over, pushes and lifts what the page is made of. */
export const cards: Group = {
  watch(way) {
    document.addEventListener("pointerover", (event) => {
      const card = closest(event.target, CARDS);
      if (at && at.errand.name !== "over" && at.card !== card) at.errand.over();
      if (card && event.pointerType === "mouse") way.soon(card.matches(NEXT) ? "push" : "door");
      else if (closest(event.target, "main summary")) way.soon("lift");
    }, way.on);
    // The page opens by itself. He only takes the credit for it.
    document.addEventListener("click", (event) => {
      if (at?.card.contains(event.target as Node) && !event.button && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) at.errand.tell({ pressed: true }, true);
    }, way.on);

    // The pointer runs along the upper edge of a card, and he balances after it.
    let run: { card: Element; from: number; last: number; since: number } | null = null, rope: Errand | null = null;
    const edgeAt = (x: number, y: number) => {
      const card = document.elementFromPoint(x, y)?.closest(CARDS) ?? document.elementFromPoint(x, y + NEAR)?.closest(CARDS);
      return card && Math.abs(card.getBoundingClientRect().top - y) <= NEAR ? card : null;
    };
    document.addEventListener("pointermove", ({ pointerType, buttons, clientX: x, clientY: y }) => {
      if (at?.errand.name === "over") {
        const box = at.card.getBoundingClientRect();
        if (Math.abs(y - box.top) < CLOSE && x > box.left && x < box.right) at.errand.tell({ near: true });
      }
      if (pointerType !== "mouse") return;
      const card = buttons ? null : edgeAt(x, y);
      if (rope) {
        if (card === run?.card) rope.tell({ to: x });
        else { rope.over(); rope = run = null; }
        return;
      }
      if (!card) { run = null; return; }
      // Whoever turns round begins again.
      if (run?.card !== card || (x - run.last) * (run.last - run.from) < 0) run = { card, from: x, last: x, since: performance.now() };
      run.last = x;
      if (Math.abs(x - run.from) > RUN / 3) way.soon("rope");
      if (Math.abs(x - run.from) < RUN || performance.now() - run.since < RUNS) return;
      rope = way.send("rope", card, { every: 70, soft: true, side: x < run.from ? 1 : -1, state: { to: x, quick: true } });
      const mine = rope;
      if (mine) void mine.done.then(() => { if (rope === mine) rope = run = null; });
      else run = null;
    }, way.on);

    // The page has come to a rest. In turns he holds on to an edge above his corner, as he always did, or looks over the
    // one of a card (tryPeek in public/amr-sprite.js asks).
    document.addEventListener("amr:edge", (event) => {
      const edges = [...document.querySelectorAll(`main :is(${CARDS})`)].filter((card) => {
        const { top, height } = card.getBoundingClientRect();
        return top > 130 && top < innerHeight - 120 && height > 90;
      });
      for (const card of edges) {
        if (!holds(card, way.send("over", card, { soft: true, every: 70 }))) continue;
        event.preventDefault();
        return;
      }
    }, { signal: way.on.signal });
    const fright = () => { if (at?.errand.name === "over") at.errand.over(true); };
    document.addEventListener("pointerdown", fright, way.on);

    let end = 0;
    window.addEventListener("scroll", () => {
      if (at && Math.abs(scrollY - at.y) > MOVED) fright();
      if (rope) { rope.over(); rope = run = null; }
      if (at && at.errand.name !== "over") at.errand.over();
      shut();
      // At the very end of a page, once in a visit, he looks whether there is more under it. An article ends in its own way.
      window.clearTimeout(end);
      const last = () => scrollY > innerHeight && scrollY + innerHeight > document.documentElement.scrollHeight - 60;
      if (!last() || location.pathname.startsWith("/p/")) return;
      way.soon("corner");
      end = way.later(ENDED, () => {
        if (!last()) return;
        const sheets = [...document.querySelectorAll(`main :is(${CARDS}, .fb-plate)`)].filter((sheet) => { const { bottom, height, width } = sheet.getBoundingClientRect(); return bottom < innerHeight - 8 && bottom > 160 && height > 110 && width > 170; });
        for (const sheet of sheets.reverse()) if (way.send("corner", sheet, { every: Infinity, key: "corner-end", soft: true })) return;
      });
    }, way.on);

    // Any section of the page that opens. If it is closed again, or read on, he lets go at once.
    const shut = () => { const errand = way.errand(); if (errand?.name === "lift") errand.drop(); };
    document.addEventListener("toggle", (event) => {
      if (event.target instanceof HTMLDetailsElement && !event.target.open && event.target.closest("main")) shut();
      else open(event.target as Element, way);
    }, way.capture);
    // He may have come to a missing page before this was here.
    lost(way);
  },
  answers: {
    // The pointer, or the middle of a phone, rests on a card.
    looking(signal, way) {
      const card = targetOf(signal);
      if (!card) return null;
      if (!card.matches(NEXT)) return card.matches(LISTED) ? holds(card, door(card, way)) : null;
      return next(card, way);
    },
    lost: (_, way) => lost(way),
    "podcast-exercise": (_, way) => open(document.querySelector("#data-quality"), way),
  },
};
