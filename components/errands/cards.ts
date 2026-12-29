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
/** A pointer that has been on a card for so many milliseconds may stay there. */
const STAYS = 200;
/** Whoever scrolls is looked after this often, and what is this many windows away will soon be here. */
const LOOKS = 300, SOON = 1.4;

/** What he is at with a card, and the card. */
let at: { card: Element; errand: Errand; y: number } | null = null;
const holds = (card: Element, errand: Errand | null) => {
  if (!errand) return null;
  const mine = at = { card, errand, y: scrollY };
  void errand.done.then(() => { if (at === mine) at = null; });
  return errand;
};

/**
 * The picture of the card is the door. He stands outside of the card, or at its far edge where the picture is as wide.
 * If he can't come yet he tries it again for a while, as long as the pointer rests there.
 */
function door(card: Element, way: Way, tries = 4): Errand | null {
  const plate = card.querySelector(":scope > .fb-plate");
  if (!plate || !matchMedia("(hover: hover)").matches || !inView(plate)) return null;
  const outer = card.getBoundingClientRect(), inner = plate.getBoundingClientRect();
  // Only the edge that is not next to the words can open.
  const side = inner.right > outer.right - 4 ? undefined : inner.left < outer.left + 4 ? -1 : 1;
  const errand = holds(card, way.send("door", plate, { every: 40, once: card, soft: true, side }));
  if (!errand && tries) way.later(900, () => { if (!at && card.matches(":hover")) door(card, way, tries - 1); });
  return errand;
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
  // Whoever goes on in it with the keyboard, or presses something there, sees all of it at once.
  const read = (event: Event) => { if (!bar.contains(event.target as Node)) { held.cancel(); errand.drop(); } };
  for (const type of ["focusin", "pointerdown"]) section.addEventListener(type, read, { passive: true });
  void errand.done.then(() => {
    held.cancel();
    for (const type of ["focusin", "pointerdown"]) section.removeEventListener(type, read);
  });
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
      // Many cards are only crossed on the way to something else.
      if (card && event.pointerType === "mouse") way.later(STAYS, () => { if (card.matches(":hover")) way.soon(card.matches(NEXT) ? "push" : "door"); });
      else if (closest(event.target, "main summary")) way.soon("lift");
    }, way.on);
    // The page opens by itself. He only takes the credit for it.
    document.addEventListener("click", (event) => {
      if (at?.card.contains(event.target as Node) && !event.button && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) at.errand.tell({ pressed: true }, true);
    }, way.on);

    // The pointer runs along the upper edge of a card, and he balances after it.
    let run: { card: Element; from: number; last: number; since: number; asked?: boolean } | null = null, rope: Errand | null = null;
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
      if (Math.abs(x - run.from) > RUN / 8) way.soon("rope");
      if (Math.abs(x - run.from) < RUN || performance.now() - run.since < RUNS || run.asked) return;
      run.asked = true;
      balance(run);
    }, way.on);
    // His pictures may still be on their way, so he is asked for a few times while the pointer is there.
    const balance = (mine: NonNullable<typeof run>, tries = 5) => {
      if (rope || run !== mine) return;
      const errand = rope = way.send("rope", mine.card, { every: 70, soft: true, side: mine.last < mine.from ? 1 : -1, state: { to: mine.last, quick: true } });
      if (errand) void errand.done.then(() => { if (rope === errand) rope = run = null; });
      else if (tries) way.later(200, () => balance(mine, tries - 1));
      else run = null;
    };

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

    // The page rests soon, and then he looks over a card. Beside the text of a section there is only room for him in a wide window.
    let look = 0;
    window.addEventListener("scroll", () => {
      look ||= way.later(LOOKS, () => {
        look = 0;
        const near = (selector: string) => [...document.querySelectorAll(selector)].some((one) => { const { top, bottom } = one.getBoundingClientRect(); return bottom > 0 && top < innerHeight * SOON; });
        if (innerWidth >= 760 && near("main summary")) way.soon("lift");
        else if (way.turns.free("over", 70) && !location.pathname.startsWith("/p/") && near(`main :is(${LISTED})`)) way.soon("over");
      });
    }, way.on);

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
    // The event for it comes after the section was seen as a whole, and this comes before that.
    const opened = new MutationObserver((changes) => {
      for (const { target } of changes) if (target instanceof HTMLDetailsElement && target.closest("main")) { if (target.open) open(target, way); else shut(); }
    });
    opened.observe(document.body, { subtree: true, attributeFilter: ["open"] });
    way.on.signal.addEventListener("abort", () => opened.disconnect());
    // He may have come to a missing page before this was here.
    lost(way);
  },
  answers: {
    // The pointer, or the middle of a phone, rests on a card.
    looking(signal, way) {
      const card = targetOf(signal);
      if (!card) return null;
      if (!card.matches(NEXT)) return card.matches(LISTED) ? door(card, way) : null;
      return next(card, way);
    },
    lost: (_, way) => lost(way),
    // He was sent to it when it opened, just before this is told.
    "podcast-exercise": (_, way) => way.errand()?.name === "lift" ? way.errand() : null,
  },
};
