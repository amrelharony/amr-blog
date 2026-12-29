import type { Errand } from "@/lib/companion/errands";
import { closest, inView, type Group, type Way } from "./way";

const MORE = ".lb-feed-sentinel .lb-load-more, .blog-load-more", FORMS = ".lb-comment-form, .lb-comment-reply-form", NEWSLETTER = ".lb-newsletter-form";
/** These say other words for as long as something is on its way. */
const SENDS = `.lb-comment-submit, ${NEWSLETTER} button, ${MORE}`;
/** They cannot be pressed before something is written. */
const EMPTY = ".lb-comment-submit:disabled, .lb-comment-reply-actions .primary:disabled";
/** The ring that turns while a search is running, and where it can be asked for one. */
const RING = ".lb-search-spinner", SEARCHES = ".lb-search-wrap, .lb-search-page, .lb-local-search";
/** The way out of something that failed. */
const AGAIN = ".lb-empty .lb-load-more, .lb-empty-actions button, .fb-offline ~ p .lb-nav-back";
/** What is there sooner than this needs no crank, and a search no ring on his finger. */
const LONG = 400, SEARCHING = 700;
/** He looks at what has failed for a moment, and then he fetches his wrench. If he is busy he asks again so often. */
const SEEN = 500, TRIES = 8;

/** Calls `then` as soon as `done` is true. It looks when something on the page has changed. */
function until(way: Way, done: () => boolean, then: () => void) {
  const look = () => {
    if (!done()) return;
    watch.disconnect();
    then();
  };
  const watch = new MutationObserver(look);
  watch.observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: ["disabled"] });
  way.on.signal.addEventListener("abort", () => watch.disconnect(), { once: true });
  look();
}

/** Pressing it while he mends it is taken for an answer: he gives it the last tap. */
function mend(way: Way, button: Element, options: Parameters<Way["send"]>[2]): Errand | null {
  const errand = way.send("mend", button, options);
  if (!errand) return null;
  const pressed = new AbortController();
  button.addEventListener("click", () => errand.tell({ pressed: true }, true), { signal: pressed.signal });
  void errand.done.then(() => pressed.abort());
  return errand;
}
/** He mends a button. His pictures may still be on their way, so he asks for them and tries it a few times. */
function mendsSoon(way: Way, button: Element, options: Parameters<Way["send"]>[2], tries = TRIES) {
  way.soon("mend");
  way.later(tries === TRIES ? SEEN : SEEN * 2, () => {
    // Whoever pressed it again meanwhile, or went on, does not need him any more.
    if (!button.isConnected || !inView(button) || button.matches(":disabled")) return;
    if (!mend(way, button, options) && tries) mendsSoon(way, button, options, tries - 1);
  });
}
/** He mends the button that says Try again, if one can be seen. `fresh` means only one that he was not asked for before. */
function mends(way: Way, fresh = false) {
  const button = [...document.querySelectorAll(AGAIN)].find((element) => inView(element));
  if (!button || fresh && seen.has(button)) return;
  seen.add(button);
  // A search answers what was typed. The other pages were not asked for, so there he waits until nobody is busy.
  mendsSoon(way, button, { direct: !!button.closest(".lb-search-page"), soft: true, once: button });
}
const seen = new WeakSet<Element>();

/** While something takes its time he turns the crank, hauls or spins the ring. What does not move yet he shows, and what broke he mends. */
export const waits: Group = {
  watch(way) {
    // Something is sent. The button tells by its words how long that lasts, and only from the press on.
    document.addEventListener("click", (event) => {
      const button = closest(event.target, SENDS);
      if (!(button instanceof HTMLButtonElement) || button.disabled) return;
      const said = button.textContent, busy = () => button.isConnected && button.disabled && button.textContent !== said;
      // buttons.ts lets him jump on it when it is the turn of that. Both ask before one of them moves it on.
      const hauls = button.matches(".blog-load-more") || button.matches(MORE) && way.turns.turn("more", ["stomp", "haul"]) === "haul";
      way.later(0, () => {
        if (!busy()) return;
        let errand = hauls ? way.send("haul", button, { direct: true, every: 4 }) : null;
        if (errand && button.matches(".lb-load-more")) way.turns.move("more");
        const late = errand ? 0 : way.later(LONG, () => {
          if (busy() && !["stomp", "haul"].includes(way.errand()?.name ?? "")) errand = way.send("crank", button, { direct: true, every: 5 });
        });
        until(way, () => !busy(), () => {
          window.clearTimeout(late);
          errand?.tell({ over: true, failed: !!button.closest(".lb-comment-form, .lb-newsletter")?.querySelector("[role=alert]") });
        });
      });
    }, way.capture);

    // A button that is disabled sends no click, but its place tells that it was pressed.
    document.addEventListener("pointerup", (event) => {
      const around = event.button ? null : closest(event.target, FORMS), button = around && document.elementsFromPoint(event.clientX, event.clientY).find((element) => element.matches(EMPTY));
      const field = button?.closest(FORMS)?.querySelector("textarea");
      // The keyboard of a phone leaves him no room, and whoever writes knows where.
      if (!button || !field || field.value.trim() || visualViewport && visualViewport.height < innerHeight * .8) return;
      // He pushes toward the side on which the field is, because he points up to it afterwards.
      const [a, b] = [button, field].map((element) => element.getBoundingClientRect()), side = b.left + b.width / 2 > a.left + a.width / 2 + 40 ? -1 : 1;
      const go = (more: { side?: 1 | -1 }) => way.send("stuck", button, { direct: true, every: 30, state: { field }, ...more });
      const errand = go({ side }) ?? go({});
      if (!errand) return;
      const typed = new AbortController();
      field.addEventListener("input", () => errand.over(true), { signal: typed.signal, once: true });
      void errand.done.then(() => typed.abort());
    }, way.capture);

    // A search is running. He comes if it takes long, and if it fails he mends the button that asks again.
    let late = 0, watching = false, spin: Errand | null = null;
    const ring = () => document.querySelector(RING);
    const searches = () => {
      window.clearTimeout(late);
      // With every letter it starts again, so that he is not in the way of someone who types.
      late = way.later(SEARCHING, function come() {
        const place = ring()?.closest(".lb-search-wrap, .lb-search-results");
        if (place && inView(ring()!)) spin = way.send("spin", place, { direct: true, every: 10 });
        // His pictures may still be on their way, and it still turns.
        if (place && !spin) late = way.later(250, come);
      });
      way.later(60, () => {
        if (watching || !ring()) return;
        watching = true;
        until(way, () => !ring(), () => {
          watching = false;
          window.clearTimeout(late);
          spin?.over();
          spin = null;
          mends(way);
        });
      });
    };
    document.addEventListener("input", (event) => {
      if (!closest(event.target, ".lb-search-bar")) return;
      way.soon("spin");
      searches();
    }, way.on);
    document.addEventListener("click", (event) => { if (closest(event.target, SEARCHES)) searches(); }, way.on);
    // A page may open with a search in its address, or with nothing but the news that it broke.
    way.later(SEEN, () => { if (ring()) { way.soon("spin"); searches(); } else mends(way); });
    // Without a connection he holds the cable. When it is back, the page that is not there can be asked for again.
    window.addEventListener("online", () => { way.later(3000, () => mends(way)); }, way.on);

    // The pictures are there before they are needed. A finger is not over a button before it presses it.
    const near = (event: Event) => {
      if (closest(event.target, FORMS)) way.soon("stuck", "crank");
      else if (closest(event.target, NEWSLETTER)) way.soon("crank");
      else if (closest(event.target, MORE)) soonMore();
    };
    const soonMore = () => way.soon(way.turns.turn("more", ["stomp", "haul"]));
    for (const type of ["pointerover", "focusin"]) document.addEventListener(type, near, way.on);
    let settles = 0;
    window.addEventListener("scroll", () => {
      window.clearTimeout(settles);
      settles = way.later(200, () => {
        const more = document.querySelector(MORE), submit = document.querySelector(EMPTY);
        if (more && inView(more)) soonMore();
        if (submit && inView(submit)) way.soon("stuck");
        // What failed may lie under the edge of the window until now.
        mends(way, true);
      });
    }, way.on);
  },
  answers: {
    // The next page may open with a search or an error as well. He greets as always.
    arrived(_, way) {
      way.later(SEEN, () => mends(way));
      return null;
    },
    // What was sent did not arrive. The button itself is the way to try it again, and he sees to it that it works.
    refused(_, way) {
      const button = way.pressed(SENDS, 60_000);
      if (!button || !inView(button) || !way.turns.free("refused", 20, true)) return null;
      const options = { direct: true, key: "refused" }, errand = mend(way, button, options);
      if (!errand) mendsSoon(way, button, options);
      return errand;
    },
  },
};
