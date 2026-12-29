import type { Errand } from "@/lib/companion/errands";
import { closest, inView, type Group, type Way } from "./way";

const CARD = ".lb-article-footer", SAVE = ".lb-bookmark-btn", SHARE = "a.lb-share-icon", LISTEN = ".rd-start .rd-primary, .rd-tools button[aria-label^=Listen]";
/** A link that takes a file along. In the window of a PDF only the first of its two links does. */
const FILE = "a[download], a[href$='.pdf'], a[href$='.epub'], a[href$='.zip'], .lb-pdf-actions a", PDF = ".lb-pdf-actions a:first-child";
/** The button that saves the library as a file. */
const EXPORT = ".lb-library-btn";

// ── The ribbon on an article that was saved. It hangs for as long as that is so.
const saved = (card: Element) => !!card.querySelector(SAVE + ".active");
/** Its place is a little to the right of the button, 8 pixels from the end of it to the middle of the ribbon. */
function settle(card: HTMLElement) {
  const button = card.querySelector(SAVE);
  if (button) card.style.setProperty("--ribbon", `${((button.getBoundingClientRect().right + 7 - card.getBoundingClientRect().left) / card.clientWidth * 100).toFixed(2)}%`);
}
function hang(card: HTMLElement | null, swings = false) {
  if (!card || !saved(card)) return;
  keep(card);
  if ("ribbon" in card.dataset) return;
  settle(card);
  card.dataset.ribbon = "";
  if (swings) card.animate([{ scale: "1 0" }, { scale: "1 1.12", offset: 0.6 }, { scale: "1 1" }], { duration: 420, easing: "ease-out", pseudoElement: "::after" });
}
/** The article was taken out again, and the ribbon falls off. */
function drop(card: HTMLElement | null) {
  if (!card || !("ribbon" in card.dataset) || saved(card)) return;
  const gone = () => { delete card.dataset.ribbon; };
  card.animate([{ translate: "0 0", rotate: "0deg" }, { translate: "6px 70px", rotate: "24deg", opacity: 0 }], { duration: 480, easing: "ease-in", pseudoElement: "::after" }).finished.then(gone, gone);
}

const watched = new WeakSet<Element>();
/** From now on it belongs to the button, also while he is not on the page. */
function keep(card: HTMLElement) {
  if (watched.has(card)) return;
  watched.add(card);
  new MutationObserver(() => drop(card)).observe(card, { subtree: true, attributeFilter: ["class"] });
  new ResizeObserver(() => settle(card)).observe(card);
}

// ── The windows of the page that can be closed. He folds a picture of them.
const WINDOWS = "#rd-panel, .rd-quote[open] .rd-quote-sheet, .cp-panel, .lb-coll-mgr > div";
/** What closes them besides the cross and a press beside them: the button that opened them. */
const OPENERS = ".rd-tools button[aria-expanded=true], " + SAVE;
const LOOKS = ["display", "box-sizing", "position", "top", "right", "bottom", "left", "z-index", "width", "height", "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "border-top", "border-right", "border-bottom", "border-left", "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
  "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis", "align-items", "align-self", "justify-content", "place-items", "column-gap", "row-gap", "grid-template-columns", "grid-column-start", "grid-column-end",
  "background-color", "background-image", "box-shadow", "color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-align", "text-transform", "text-decoration-line", "white-space", "text-overflow",
  "opacity", "visibility", "vertical-align", "transform", "list-style-type", "accent-color", "fill", "stroke", "stroke-width"];
/** So many elements of a window are in the picture of it at most. */
const MOST = 180;
/**
 * A picture of a window: what is seen of it, with its colours and words and nothing that can be pressed. It is made in the
 * moment in which someone closes it, so it leaves out what is scrolled away, and reads only what it needs.
 */
function pictureOf(panel: HTMLElement): HTMLElement {
  const frame = panel.getBoundingClientRect();
  let left = MOST;
  const copy = (from: Element): Element => {
    left--;
    const look = getComputedStyle(from), whole = from instanceof SVGElement || /^(?:IMG|INPUT|SELECT|TEXTAREA)$/.test(from.tagName);
    const to = whole ? from.cloneNode(true) as Element : document.createElement(from.tagName === "CANVAS" ? "canvas" : "span");
    for (const name of ["id", "name", "for", "autofocus"]) to.removeAttribute(name);
    // The letters of the icon font come from its classes.
    if (from.tagName === "I") to.setAttribute("class", from.className);
    (to as HTMLElement).style.cssText = LOOKS.map((name) => `${name}:${look.getPropertyValue(name)}`).join(";") + ";transition:none;animation:none";
    if (from instanceof HTMLCanvasElement) {
      const small = to as HTMLCanvasElement, share = Math.min(1, 480 / from.width);
      small.width = from.width * share;
      small.height = from.height * share;
      try { small.getContext("2d")?.drawImage(from, 0, 0, small.width, small.height); } catch { /* not ours to look at */ }
    }
    if (whole) return to;
    const box = from.getBoundingClientRect();
    if (from !== panel && (box.bottom < frame.top || box.top > frame.bottom)) return to;
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) to.append(node.cloneNode());
      else if (node instanceof Element && left > 0 && !node.matches(".amr-guide")) to.append(copy(node));
    }
    return to;
  };
  const picture = copy(panel) as HTMLElement;
  // The number for its layer is not taken along, because the back of the paper has to be over it.
  picture.style.cssText += `;position:absolute;z-index:0;inset:0 auto auto 0;margin:0;width:${panel.offsetWidth}px;height:${panel.offsetHeight}px;overflow:hidden;transform:none;transform-origin:0 0`;
  return picture;
}
/** How large a window is in his hands, in pixels: as high as he is, and a fifth more (work.js, HIGH). */
const WIDE = 120.7, TALL = 144.8;
/** It is closed. The picture of it goes over to him and gets as small as he can hold it. */
function fold(way: Way, picture: HTMLElement, frame: DOMRect, scrolled: number): Errand | null {
  const corner = document.querySelector(".amr-launcher")?.getBoundingClientRect();
  if (!corner?.width) return null;
  const middle = Math.max(WIDE / 2 + 10, Math.min(innerWidth - WIDE / 2 - 10, corner.left + corner.width / 2)), ground = corner.top + corner.height * 0.965;
  const paper = document.createElement("div");
  paper.setAttribute("aria-hidden", "true");
  paper.inert = true;
  paper.style.cssText = `position:fixed;z-index:988;pointer-events:none;left:${middle - WIDE / 2}px;top:${ground - TALL}px;width:${WIDE}px;height:${TALL}px`;
  const small = `${WIDE / frame.width} ${TALL / frame.height}`;
  picture.style.scale = small;
  paper.append(picture);
  document.body.append(paper);
  const errand = way.send("fold", paper, { direct: true, every: 60 });
  if (!errand) { paper.remove(); return null; }
  picture.scrollTop = scrolled;
  picture.animate([{ translate: `${frame.left - middle + WIDE / 2}px ${frame.top - ground + TALL}px`, scale: "1 1" }, { translate: "0 0", scale: small }], { duration: 480, easing: "cubic-bezier(.5,0,.2,1)" });
  void errand.done.then((whole) => {
    if (whole || !paper.firstChild) paper.remove();
    else paper.animate([{ opacity: 1 }, { opacity: 0 }], 160).finished.then(() => paper.remove(), () => paper.remove());
  });
  return errand;
}

/** He keeps what the visitor keeps: saved, shared, downloaded and closed. */
export const keepsakes: Group = {
  watch(way) {
    // The pictures are loaded when the button for them comes near.
    const near = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) {
        near.unobserve(target);
        // A pointer comes to the icons before it presses one, and a finger does not.
        if (target.matches(CARD)) way.soon("ribbon", ...matchMedia("(hover: none)").matches ? ["sling" as const] : []);
        else way.soon(target.matches(LISTEN) ? "dj" : "parcel");
      }
    }, { rootMargin: "400px 0px" });
    way.on.signal.addEventListener("abort", () => near.disconnect());
    look = () => {
      near.disconnect();
      for (const target of document.querySelectorAll(`${CARD}, .rd-start .rd-primary, ${FILE}, ${EXPORT}`)) near.observe(target);
      hang(document.querySelector<HTMLElement>(CARD));
    };
    way.later(1200, look);

    document.addEventListener("pointerover", (event) => {
      if (closest(event.target, LISTEN)) way.soon("dj");
      else if (closest(event.target, FILE)) way.soon("parcel");
      else if (closest(event.target, CARD)) way.soon("sling");
    }, way.on);

    // The new tab of the network came in front before he could shoot. He does it when the visitor is back.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || !unseen) return;
      const { icon, at } = unseen;
      unseen = null;
      if (performance.now() - at < 600_000) way.later(450, () => { if (inView(icon)) way.send("sling", icon, { direct: true }); });
    }, way.on);

    document.addEventListener("click", () => {
      // Whoever opens a window will close it again.
      way.later(350, () => { if (document.querySelector(WINDOWS)) way.soon("fold"); });
    }, way.on);

    /** Before the page itself hears of it: if this closes a window, there is a picture of it. */
    const closes = (event: Event) => {
      const panel = document.querySelector<HTMLElement>(WINDOWS);
      if (!panel) {
        if (event.type === "keydown") way.later(350, () => { if (document.querySelector(WINDOWS)) way.soon("fold"); });
        return;
      }
      if (event.type === "keydown" ? (event as KeyboardEvent).key !== "Escape" : panel.contains(event.target as Node) ? !closest(event.target, "[aria-label=Close]") : closest(event.target, "a, button, input, select, .amr-launcher") && !closest(event.target, OPENERS)) return;
      if (way.errand() || !way.turns.free("fold", 60, true)) return;
      const frame = panel.getBoundingClientRect(), scrolled = panel.scrollTop, picture = pictureOf(panel);
      // First the page without it is painted, so that nobody waits for him.
      requestAnimationFrame(() => way.later(0, () => {
        if (!(panel.isConnected && panel.getClientRects().length)) fold(way, picture, frame, scrolled);
      }));
    };
    for (const type of ["pointerdown", "click", "keydown"]) document.addEventListener(type, closes, way.capture);
  },
  answers: {
    arrived() { look(); return null; },
    saved(_, way) {
      const card = document.querySelector<HTMLElement>(CARD);
      if (!card || !saved(card) || "ribbon" in card.dataset) return null;
      settle(card);
      const errand = way.send("ribbon", card, { direct: true });
      // It may have been taken out again meanwhile.
      if (errand) void errand.done.then(() => { hang(card); drop(card); });
      else hang(card, true);
      return errand;
    },
    // Not when it only goes on after a pause. The player is a new one every time.
    listening({ on }, way) {
      const errand = way.errand(), player = document.querySelector(".rd-player") ?? undefined;
      if (!on && errand?.name === "dj") errand.over();
      return on ? way.send("dj", player, { direct: true, every: 60, once: player }) : null;
    },
    shared(_, way) {
      // The window of the phone to share with can be open for a while.
      const icon = way.pressed(SHARE) ?? way.pressed(".nativeshare", 600_000);
      if (!icon) return null;
      const later = () => { unseen = { icon, at: performance.now() }; };
      if (document.hidden) { later(); return null; }
      let shot = false;
      const errand = way.send("sling", icon, { direct: true, every: 12, state: { shot: () => { shot = true; } } });
      if (errand) void errand.done.then(() => { if (!shot && document.hidden) later(); });
      return errand;
    },
    downloaded(_, way) {
      // It is told again when the file of a PDF is there, and then the parcel falls.
      const errand = way.errand(), link = way.pressed(FILE, 20_000);
      if (errand?.name === "parcel" && link?.matches(PDF)) { errand.tell({ waits: false }); return errand; }
      if (!link || link.matches(".lb-pdf-actions a") && !link.matches(PDF)) return null;
      return way.send("parcel", link, { direct: true, every: 8, state: { waits: link.matches(PDF) } });
    },
    tool({ event }, way) {
      if (event.tool === "pdf" && event.did === "saved") {
        const errand = way.errand();
        if (errand?.name !== "parcel") return way.send("parcel", way.pressed(PDF, 60_000), { direct: true, every: 8 });
        errand.tell({ waits: false });
        return errand;
      }
      return event.tool === "library" && event.did === "exported" ? way.send("parcel", way.pressed("button"), { direct: true, every: 8 }) : null;
    },
  },
};
/** Looks at the page that was opened. */
let look = () => {};
/** An icon that was pressed, and nobody saw what he did about it. */
let unseen: { icon: Element; at: number } | null = null;
