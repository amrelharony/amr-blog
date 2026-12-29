import type { Errand } from "@/lib/companion/errands";
import { closest, type Group } from "./way";

/** A press is this new when the menu opens for it, so nobody opened it with a key. */
const PRESSED = 1200;
/** The pointer goes from one word of the menu to the next within this time, and is slower over three of them than that. */
const NEXT = 1600, SLOW = 600;
/** A chip has its new state by then, and he goes for it before he would paint a tick on it (forms.ts). */
const CHOSEN = 40;
const CHIPS = ".lb-tag-chip[aria-pressed], .lb-cat-chip[aria-pressed], .blog-filter-btn[aria-pressed]";
/** Two Tabs that belong together, and how long after the last one he turns off his light. */
const TOGETHER = 4000, LIT = 4000;
/** What he lights is never himself, and nothing in a window that lies over the page. */
const DARK = ".amr-launcher, .amr-bubble, .amr-chat, dialog, [role=dialog]";
/** The pointer rests on a word for so long, and a word on a phone stands still. */
const RESTS = 600, STANDS = 2000;
/** Words that he plucks in one article. */
const MANY = 3;
/** His pictures may still be on their way, or he is on his way home. Then he is asked again after so long, so often. */
const AGAIN = 300, TRIES = 5;

/** He pulls down the menu, climbs along it, carries the chips of a filter, lights the way for the keyboard and plucks at words. */
export const menus: Group = {
  watch(way) {
    blind(way);
    bars(way);
    carry(way);
    torch(way);
    pluck(way);
  },
  answers: {
    // A finger is not over a chip before it presses it.
    arrived(_, way) {
      if (document.querySelector(`.lb-search-page :is(${CHIPS})`)) way.soon("carry");
      return null;
    },
  },
};

type Way = Parameters<NonNullable<Group["watch"]>>[0];

/** The menu More opens and closes as always. He only comes to hold it, and rolls up a copy of it. */
function blind(way: Way) {
  let menu: HTMLElement | null = null, pressed = -Infinity, pull: Errand | null = null;
  const seen = new MutationObserver(() => {
    if (!menu) return;
    if (menu.hidden) { pull?.over(true); pull = null; return; }
    if (performance.now() - pressed > PRESSED) return;
    // He is only sent when it is on the screen, so that nobody waits for that.
    const open = menu;
    requestAnimationFrame(() => come(open, TRIES, 0));
  });
  way.on.signal.addEventListener("abort", () => seen.disconnect());
  const come = (open: HTMLElement, tries: number, ms = AGAIN) => way.later(ms, () => {
    if (pull || open.hidden || !open.isConnected) return;
    pull = way.send("blind", open, { direct: true, every: 30 });
    if (!pull && tries) come(open, tries - 1);
  });
  const watch = (event: Event) => {
    const button = closest(event.target, ".fb-menu-toggle");
    if (!button) return;
    way.soon("blind");
    if (event.type === "pointerdown") pressed = performance.now();
    const next = document.getElementById(button.getAttribute("aria-controls") ?? "");
    if (!next || next === menu) return;
    seen.disconnect();
    menu = next;
    seen.observe(next, { attributes: true, attributeFilter: ["hidden"] });
  };
  for (const type of ["pointerover", "pointerdown"]) document.addEventListener(type, watch, way.capture);
}

/** The pointer goes slowly along the words of the menu, and he climbs after it. */
function bars(way: Way) {
  let words: { word: Element; at: number }[] = [], climb: Errand | null = null, over: Element | null = null;
  const place = (word: Element) => word.getBoundingClientRect().left;
  const done = () => { words = []; climb?.over(); climb = null; };
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const word = closest(event.target, ".fb-links a, .fb-menu-toggle");
    if (word === over) return;
    over = word;
    if (!word) { if (!closest(event.target, ".fb-nav")) done(); return; }
    const at = performance.now(), last = words.at(-1), before = words.at(-2);
    // Too late, or in the other direction: it begins again.
    if (last && at - last.at > NEXT || last && before && place(word) > place(last.word) !== place(last.word) > place(before.word)) { words = last && at - last.at <= NEXT ? [last] : []; climb?.over(); climb = null; }
    words.push({ word, at });
    if (words.length === 2) way.soon("bars");
    if (climb || words.length < 3 || at - words[0].at < SLOW || event.buttons || document.querySelector(".fb-menu-toggle[aria-expanded=true]")) return;
    // He begins at the first of the words, and goes on until he is under the pointer.
    const right = place(word) > place(words[0].word), mine = way.send("bars", words[0].word, { soft: true, every: 70, side: right ? -1 : 1, state: { to: event.clientX } });
    if (!mine) return;
    climb = mine;
    void mine.done.then(() => { if (climb === mine) climb = null; });
  }, way.on);
  document.addEventListener("pointermove", (event) => {
    if (climb && over) climb.tell({ to: event.clientX });
  }, way.on);
  document.addEventListener("pointerdown", done, way.on);
}

/** A chip was chosen that narrows a list, and he carries a copy of it over. */
function carry(way: Way) {
  let load: Errand | null = null;
  for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (event) => {
    if (closest(event.target, `${CHIPS}, .lb-search-page`)) way.soon("carry");
  }, way.on);
  document.addEventListener("click", (event) => {
    const chip = closest(event.target, CHIPS);
    // The first of a row is all of them, and that is nothing to carry.
    if (!chip || !chip.matches(".lb-tag-chip") && chip === chip.parentElement?.firstElementChild) return;
    way.soon("carry");
    way.later(CHOSEN, () => {
      // Another word was chosen meanwhile. He puts the first one down.
      if (load) { load.over(true); return; }
      if (chip.getAttribute("aria-pressed") !== "true") return;
      const mine = way.send("carry", chip, { direct: true, every: 30 });
      if (!mine) return;
      // One answer to one choice is enough.
      way.turns.took("tick", true);
      load = mine;
      void mine.done.then(() => { if (load === mine) load = null; });
    });
  }, way.on);
}

/** Someone goes through the page with the Tab key, and he lights what has the focus. */
function torch(way: Way) {
  let tabs = 0, last = -Infinity, off = 0, light: Errand | null = null;
  const out = () => { tabs = 0; window.clearTimeout(off); light?.over(); light = null; };
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") { if (!/^(Shift|Control|Alt|Meta)$/.test(event.key)) out(); return; }
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const now = performance.now();
    tabs = now - last < TOGETHER ? tabs + 1 : 1;
    last = now;
    way.soon("torch");
  }, way.capture);
  document.addEventListener("focusin", (event) => {
    if (tabs < 2 || performance.now() - last > 200 || !(event.target instanceof HTMLElement)) return;
    const target = event.target, host = document.querySelector(".amr-launcher");
    if (!host || !target.matches(":focus-visible") || target.closest(DARK) || under(target, host)) { light?.over(); light = null; return; }
    window.clearTimeout(off);
    off = way.later(LIT, out);
    if (light) { light.tell({ at: target }); return; }
    // While he says something he does not go, because his words would be gone.
    if (way.errand() || document.querySelector(".amr-bubble")) return;
    const mine = way.send("torch", host, { direct: true, every: 12, state: { at: target } });
    if (!mine) return;
    light = mine;
    void mine.done.then(() => { if (light === mine) light = null; });
  }, way.on);
  // The browser reports a pointer that has not moved when the page moves under it.
  document.addEventListener("pointermove", (event) => { if (event.movementX || event.movementY) out(); }, way.on);
  for (const type of ["pointerdown", "wheel", "touchmove"]) document.addEventListener(type, out, way.on);
}
/** Whether it lies where he stands with his torch. */
function under(target: Element, host: Element) {
  const a = target.getBoundingClientRect(), b = host.getBoundingClientRect();
  return a.right > b.left - 45 && a.left < b.right + 10 && a.bottom > b.top - 8 && a.top < b.bottom;
}

/** The pointer rests on a word that can be explained. Pressing it opens the explanation as always. */
function pluck(way: Way) {
  let over: Element | null = null, rest = 0, string: Errand | null = null, path = "", count = 0;
  /** `there` tells whether the word is still looked at. */
  const go = (word: Element, there: () => boolean, tries = TRIES) => {
    if (path !== location.pathname) { path = location.pathname; count = 0; }
    if (count >= MANY || !word.isConnected || !there() || !getSelection()?.isCollapsed || document.querySelector(".rd-floating, dialog[open], .rd-page [aria-label='Pause']")) return;
    string = way.send("pluck", word, { soft: true, once: word });
    if (string) count++;
    else if (tries) rest = way.later(AGAIN, () => go(word, there, tries - 1));
  };
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const word = closest(event.target, ".lb-content .rd-term");
    if (word === over) return;
    over = word;
    window.clearTimeout(rest);
    // If he has not touched the line yet he leaves it alone.
    string?.over(); string = null;
    if (!word) return;
    way.soon("pluck");
    rest = way.later(RESTS, () => { if (!event.buttons) go(word, () => over === word); });
  }, way.on);
  document.addEventListener("pointerdown", () => { window.clearTimeout(rest); string?.over(); string = null; }, way.on);

  // No pointer rests on a phone. There it is the first word that stands still in the middle of the screen, once.
  let still = 0;
  window.addEventListener("scroll", () => {
    if (matchMedia("(hover: hover)").matches || !location.pathname.startsWith("/p/") || path === location.pathname) return;
    window.clearTimeout(still);
    still = way.later(STANDS, () => {
      // While someone reads on he is hidden there, and nothing is loaded for him.
      if (document.body.hasAttribute("data-reading")) return;
      const middle = (one: Element) => { const { top } = one.getBoundingClientRect(); return top > innerHeight * .3 && top < innerHeight * .7; };
      const word = [...document.querySelectorAll(".lb-content .rd-term")].find(middle);
      if (!word) return;
      way.soon("pluck");
      way.later(700, () => go(word, () => middle(word)));
    });
  }, way.on);
}
