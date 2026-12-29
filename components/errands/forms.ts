import type { Errand } from "@/lib/companion/errands";
import { closest, inView, type Group, type Way } from "./way";

const NEWSLETTER = ".lb-newsletter-form", FILTERS = ".lb-cat-chip, .lb-tag-chip, .blog-filter-btn", SEARCH = "input[type=search], .lb-search-bar";
/** From this many letters on it is a word that he sweeps away. */
const WORD = 3;
/** So many milliseconds after a press the page shows what it did. */
const SHOWN = 60;
/** Whoever scrolls is looked after this often. And if he was busy, on his way home for instance, he is asked again so often. */
const LOOKS = 300, AGAIN = 250, TRIES = 3;

/** Where the words of a field begin, from its left edge, and how long they are, in pixels. */
function extent(field: HTMLInputElement, words: string) {
  const look = getComputedStyle(field), pen = document.createElement("canvas").getContext("2d"), from = parseFloat(look.paddingLeft) + parseFloat(look.borderLeftWidth);
  if (pen) pen.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
  const wide = (pen?.measureText(words).width ?? 0) + (parseFloat(look.letterSpacing) || 0) * words.length;
  return { from, wide: Math.min(wide, field.clientWidth - from - parseFloat(look.paddingRight)) };
}

/** The ground of a field with everything that shines through it. */
function ground(field: Element) {
  const layers: string[] = [];
  for (let e: Element | null = field; e; e = e.parentElement) {
    const colour = getComputedStyle(e).backgroundColor, clear = Number(/^(?:rgba\(.*,|color\(.*\/)\s*([\d.]+)\)$/.exec(colour)?.[1] ?? 1);
    if (clear === 1) return `${layers.map((one) => `linear-gradient(${one},${one}),`).join("")}${colour}`;
    if (clear) layers.push(colour);
  }
  return "none";
}

/** Lays the words that were in a field over it, every letter for itself, on a ground that hides what an empty field says. */
function layOver(field: HTMLInputElement, words: string, from: number, wide: number, signal: AbortSignal) {
  const box = field.getBoundingClientRect(), look = getComputedStyle(field), old = document.createElement("span"), room = box.width - from - parseFloat(look.paddingRight);
  old.setAttribute("aria-hidden", "true");
  old.dataset.amrMagic = "";
  old.style.cssText = `position:absolute;left:${box.left + scrollX}px;top:${box.top + scrollY}px;z-index:988;pointer-events:none;white-space:pre;font:${look.fontWeight} ${look.fontSize} ${look.fontFamily};letter-spacing:${look.letterSpacing};line-height:${box.height}px;color:${look.color}`;
  const under = document.createElement("span"), line = document.createElement("span");
  under.style.cssText = `position:absolute;left:${from - 3}px;top:3px;width:${Math.max(wide, room) + 3}px;height:${box.height - 6}px`;
  line.style.cssText = `position:absolute;left:${from}px;top:0`;
  old.append(under, line);
  document.body.append(old);
  // The field changes its colour while the focus comes or goes, and the ground goes along.
  const follow = () => {
    if (!old.isConnected) return;
    under.style.background = ground(field);
    if (field.getAnimations().length) requestAnimationFrame(follow);
  };
  follow();
  field.addEventListener("transitionrun", follow, { signal });
  const letters = [...words].map((letter) => {
    const one = document.createElement("i");
    one.style.cssText = "display:inline-block;font-style:normal";
    one.textContent = letter;
    line.append(one);
    return one;
  });
  // What the field had no room for was not seen before either.
  const ends = letters.map((one) => one.offsetLeft + one.offsetWidth);
  letters.forEach((one, i) => { if (ends[i] > room + 2) one.remove(); });
  return old;
}

/** He shows where something is missing, until it is typed there. */
function missing(field: HTMLInputElement, way: Way): Errand | null {
  if (!inView(field)) return null;
  const errand = way.send("missing", field, { direct: true, every: 10 });
  if (!errand) return null;
  const typed = new AbortController();
  field.addEventListener("input", () => errand.over(true), { signal: typed.signal, once: true });
  void errand.done.then(() => typed.abort());
  return errand;
}

/** He posts the letter, stamps the comment, finds what is missing, paints the tick, sweeps the field and rings the bell. */
export const forms: Group = {
  watch(way) {
    // The pictures are there before they are needed: he answers at once, or not at all.
    const near = (event: Event) => {
      if (closest(event.target, ".lb-newsletter-freq")) way.soon("tick");
      else if (closest(event.target, NEWSLETTER)) way.soon("letter", "missing");
      else if (closest(event.target, ".lb-comment-form, .lb-comment-reply-form")) way.soon("stamp");
      else if (closest(event.target, ".lb-reactions")) way.soon("striker");
      else if (closest(event.target, ".lb-search-wrap")) way.soon("broom", ...(document.querySelector(FILTERS) ? ["tick" as const] : []));
      else if (closest(event.target, FILTERS)) way.soon("tick");
    };
    for (const type of ["pointerover", "focusin"]) document.addEventListener(type, near, way.on);
    // A finger is not over a button before it presses it, and a pointer is not over the reactions for long.
    let look = 0;
    window.addEventListener("scroll", () => {
      look ||= way.later(LOOKS, () => {
        look = 0;
        const reactions = document.querySelector(".lb-reactions"), newsletter = document.querySelector(NEWSLETTER);
        if (reactions && inView(reactions, .5)) way.soon("striker");
        if (newsletter && inView(newsletter, .5) && matchMedia("(hover: none)").matches) way.soon("tick", "missing");
      });
    }, way.on);

    // The browser stops a form before it is sent and tells the field. If it has to be scrolled to first, or his pictures are
    // still on their way, he comes after that, unless something is typed by then.
    document.addEventListener("invalid", (event) => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement) || !field.closest("main, .lb-wrap")) return;
      way.soon("missing");
      const { value } = field;
      const go = (tries: number) => {
        if (field.isConnected && !field.validity.valid && field.value === value && !missing(field, way) && tries) way.later(600, () => go(tries - 1));
      };
      go(TRIES);
    }, way.capture);

    // Something was chosen. Turning it off again, or going back to all of them, is no choice.
    const chosen = (box: Element) => box instanceof HTMLInputElement ? box.checked : box.getAttribute("aria-pressed") === "true";
    const tick = (box: Element, tries = TRIES) => {
      if (!box.isConnected || !chosen(box) || way.send("tick", box, { direct: true, every: 15 })) return;
      if (tries) way.later(AGAIN, () => { if (!way.errand()) tick(box, tries - 1); });
    };
    document.addEventListener("change", (event) => {
      const box = event.target;
      if (box instanceof HTMLInputElement && /^(radio|checkbox)$/.test(box.type) && box.checked && box.closest("main, .lb-wrap")) tick(box);
    }, way.on);
    document.addEventListener("click", (event) => {
      const chip = closest(event.target, FILTERS);
      if (chip?.hasAttribute("aria-pressed") && chip.textContent?.trim() !== "All")
        way.later(SHOWN, () => tick(chip));
    }, way.on);

    // The words of a search field are gone with one press. The field is asked before, because then they are not there any more.
    let before = "";
    const swept = (field: HTMLInputElement, words: string) => {
      if (words.trim().length < WORD || field.value || !inView(field)) return;
      const { from, wide } = extent(field, words), typed = new AbortController(), old = layOver(field, words, from, wide, typed.signal);
      // The magnifier in front of the words belongs to the field, so all of it moves.
      const mine = way.send("broom", field.closest(".lb-search-wrap") ?? field, { direct: true, every: 20, state: { old, from, wide, many: wide > 90 } });
      if (!mine) { typed.abort(); old.remove(); return; }
      field.addEventListener("input", () => { old.remove(); mine.over(true); }, { signal: typed.signal, once: true });
      void mine.done.then(() => { typed.abort(); old.remove(); });
    };
    for (const type of ["beforeinput", "pointerdown"]) document.addEventListener(type, (event) => {
      if (closest(event.target, SEARCH)) before = (event.target as HTMLInputElement).value;
    }, way.capture);
    document.addEventListener("input", (event) => {
      const field = closest(event.target, SEARCH) as HTMLInputElement | null;
      if (!field) return;
      if (field.value) way.soon("broom");
      else swept(field, before);
      before = field.value;
    }, way.on);
    // The button is gone together with the words.
    let cleared: HTMLInputElement | null = null;
    document.addEventListener("click", (event) => {
      cleared = closest(event.target, ".lb-search-clear")?.parentElement?.querySelector<HTMLInputElement>(SEARCH) ?? null;
      if (cleared) before = cleared.value;
    }, way.capture);
    document.addEventListener("click", () => { if (cleared) swept(cleared, before); }, way.on);
  },
  answers: {
    subscribed(_, way) {
      const form = way.pressed(NEWSLETTER, 30_000) ?? document.querySelector(NEWSLETTER);
      return way.send("letter", form?.querySelector("button"), { direct: true });
    },
    // The new comment gets the stamp, or the button if that is where the visitor still is.
    commented({ id }, way) {
      const state = way.turns.since("stamp") < 30 ? { n: 8 } : {}, comment = id ? document.querySelector(`[data-cid="${CSS.escape(id)}"]`) : null;
      for (const place of [comment, document.querySelector(".lb-comment-submit")]) {
        const errand = place && inView(place, .8) ? way.send("stamp", place, { direct: true, state }) : null;
        if (errand) return errand;
      }
      return null;
    },
    refused({ field }, way) {
      const address = field === "email" ? document.querySelector<HTMLInputElement>(NEWSLETTER + " input[type=email]") : null;
      return address && missing(address, way);
    },
    reacted({ key }, way) {
      return way.send("striker", document.querySelector(`.lb-rx-btn[data-rx="${CSS.escape(key)}"]`), { direct: true, every: 40 });
    },
  },
};
