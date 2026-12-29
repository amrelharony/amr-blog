import type { AmrController } from "@/components/Mascot";
import type { Errand, Job } from "@/lib/companion/errands";
import { closest, type Group } from "./way";

/** Once in a visit he pulls the window in, and once he shakes hands as it opens (public/amr-sprite.js). */
const OPENED = "amr-chat-opened", HELLO = "amr-chat-hello";
/** At the other times he deals the questions, but not again so soon. */
const AGAIN = 60_000;
/** The window waits for him so long as it opens. After that it comes by itself. */
const PATIENCE = 200;
/** Nothing has happened in the window for so long, and he leans at its edge. He loads the pictures a while before that. */
const STILL = 20_000, SOON = 8_000;
/** How high the tip of his finger is when he presses, in heights of him (public/amr-live/jobs/chat.js). */
const FINGERS: [Job, number][] = [["ask-high", 0.8], ["ask-middle", 0.54], ["ask-low", 0.227]];
/** A question that he has not dealt yet looks like this. It can be read and pressed. */
const PALE = { opacity: 0.8 };

const seen = (key: string) => { try { return !!sessionStorage.getItem(key); } catch { return true; } };
const remember = (key: string) => { try { sessionStorage.setItem(key, "1"); } catch {} };
let dealt = -Infinity;
/** The window was open in this visit, and may be opened again. */
let known = false;
/** A pointer this close to his corner may be on its way to him, in pixels. */
const CLOSE = 340;
/** What he may do as the window opens, the best first. The pictures have to be here, or it opens as always. */
const openings = (wide: boolean): Job[] => [
  ...(wide && !seen(OPENED) ? ["chatopen" as const] : []),
  ...(seen(HELLO) && performance.now() - dealt > AGAIN ? ["chatdeal" as const] : []),
];

export function openingOf(page: { current: AmrController | null }, wide: boolean) {
  known = true;
  const name = openings(wide).find((name) => page.current?.equip?.(name));
  return name ? { name, wide } : null;
}

/** On the page: a pointer or the keyboard comes to what opens the window. */
export const chat: Group = {
  watch(way) {
    const soon = () => way.soon(...openings(innerWidth >= 760 && innerHeight >= 560).slice(0, 1));
    for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (event) => {
      if (closest(event.target, ".amr-launcher, .amr-bubble, [data-command-palette]")) soon();
    }, way.on);
    document.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse" && event.clientX > innerWidth - CLOSE && event.clientY > innerHeight - CLOSE && !seen(OPENED)) soon();
    }, way.on);
    // It was just closed, and a pointer that rests on him or a finger tells nothing before it opens it again.
    if (known) for (const ms of [100, 600]) way.later(ms, soon);
  },
};

interface Room {
  dialog: HTMLElement;
  amr(): AmrController | null;
  /** He stands beside the conversation and reaches it. */
  wide: boolean;
  /** He speaks, or the online part tells him what to do. */
  busy(): boolean;
}
export type ChatErrands = ReturnType<typeof startChat>;

/** What he does in his window, beside answering. */
export function startChat({ dialog, amr, wide, busy }: Room) {
  const abort = new AbortController(), { signal } = abort, on = { signal, passive: true, capture: true };
  const timers = new Set<number>(), questions = () => [...dialog.querySelectorAll<HTMLElement>(".amr-prompts:not([inert]) button")];
  const panel = dialog.querySelector<HTMLElement>(".amr-panel")!;
  let errand: Errand | null = null, still = 0, from: [number, number] | null = null;
  const later = (ms: number, run: () => void) => {
    const timer = window.setTimeout(() => { timers.delete(timer); run(); }, ms);
    timers.add(timer);
  };
  const working = () => !!dialog.querySelector(".amr-host [data-amr-work]");
  function send(name: Job, element: HTMLElement, state = {}): Errand | null {
    const next = amr()?.work?.(name, element, { direct: true, state }) ?? null;
    if (!next) return null;
    errand = next;
    void next.done.then(() => { if (errand === next) errand = null; });
    return next;
  }

  /** He begins as soon as he is there. Until then these things look as they do in his first picture. */
  function start(name: Job, things: Element[], look: Keyframe, state = {}) {
    const held = things.map((thing) => thing.animate([look, look], { duration: 1, fill: "both" })), until = performance.now() + PATIENCE;
    const release = (ms = 0) => things.forEach((thing, i) => {
      if (ms) thing.animate([look, {}], { duration: ms, easing: "ease-out" });
      held[i].cancel();
    });
    from = null;
    let sent: Errand | null = null;
    (function go() {
      if (signal.aborted) return release();
      // The questions are gone as soon as one of them is asked.
      const at = name === "chatdeal" && !wide ? questions()[0]?.parentElement : panel;
      if (at) sent ??= send(name, at, state);
      if (working()) {
        if (name === "chatopen") remember(OPENED); else dealt = performance.now();
        return release();
      }
      if (performance.now() < until) { requestAnimationFrame(go); return; }
      sent?.drop();
      release(240);
    })();
  }

  // Whoever presses something is not kept waiting. The window stands still while it is pressed, so that nothing slips away.
  dialog.addEventListener("pointerdown", () => { if (errand?.name === "chatopen") errand.tell({ held: true }); }, on);
  // The menu of the right button keeps to itself that it was let go.
  for (const type of ["pointerup", "pointercancel", "contextmenu"]) window.addEventListener(type, () => { if (errand?.name === "chatopen") errand.drop(); }, on);
  dialog.addEventListener("keydown", () => {
    if (errand?.name === "chatopen") errand.drop();
    else if (errand?.name === "chatdeal") errand.tell({ over: true, all: true }, true);
  }, on);
  // Someone goes to the questions, and he shows all of them.
  dialog.addEventListener("pointermove", ({ target, clientX: x, clientY: y }) => {
    from ??= [x, y];
    // The buttons beside the title are small, so the window is in its place by the time a pointer is there.
    if (errand?.name === "chatopen" && y < panel.getBoundingClientRect().top + 62) errand.drop();
    if (errand?.name === "chatdeal" && closest(target, ".amr-prompts") && Math.hypot(x - from[0], y - from[1]) > 24) errand.tell({ over: true, all: true }, true);
  }, on);

  // Nothing happens for a while.
  function wait() {
    window.clearTimeout(still);
    if (errand?.name === "chatlean") errand.over(true);
    still = window.setTimeout(() => {
      amr()?.equip?.("chatlean");
      still = window.setTimeout(() => {
        const field = document.activeElement?.matches("input, textarea, select, ask-amr-chat");
        if (errand || field || busy() || document.hidden || dialog.querySelector(".amr-options") || !send("chatlean", panel)) wait();
      }, SOON);
    }, STILL - SOON);
  }
  if (wide) {
    wait();
    for (const type of ["pointerdown", "keydown", "wheel", "scroll", "input", "touchstart"]) dialog.addEventListener(type, wait, on);
    // A browser also tells of a pointer that rests while something moves under it.
    dialog.addEventListener("pointermove", (event) => { if (event.movementX || event.movementY) wait(); }, on);
    later(700, () => { for (const [name] of FINGERS) amr()?.equip?.(name); });
  }

  return {
    /** The window opens, and nothing was asked yet. */
    open(name: Job) {
      if (name === "chatopen") start(name, [...dialog.querySelectorAll(".amr-panel, .amr-top > :not(.amr-tile), .amr-scroll, .amr-status")], { translate: `${innerWidth - panel.getBoundingClientRect().left + 20}px` });
      else start(name, questions(), PALE);
    },
    /** The questions are there again. Tells whether he deals them. */
    again(): boolean {
      if (!amr()?.equip?.("chatdeal")) return false;
      start("chatdeal", questions(), PALE, { n: 8 });
      return true;
    },
    /**
     * Something was asked, with one of the large buttons if there is one. He presses it with the visitor. The answer is
     * there at once, so what he presses is a copy that lies over it for less than half a second.
     */
    press(button?: HTMLElement) {
      later(3000, () => amr()?.equip?.("chatdeal"));
      if (errand) { errand.drop(); return; }
      if (!button || !wide || busy()) return;
      const host = dialog.querySelector(".amr-host")!.getBoundingClientRect(), box = button.getBoundingClientRect();
      const high = (host.top + host.height * 247 / 256 - box.top - box.height / 2) / (host.height * 234 / 256), away = (finger: number) => Math.abs(finger - high);
      const [name, finger] = FINGERS.reduce((best, one) => away(one[1]) < away(best[1]) ? one : best);
      if (away(finger) > 0.17 || !amr()?.equip?.(name)) return;
      const copy = double(button), pressing = send(name, copy.firstElementChild as HTMLElement);
      signal.addEventListener("abort", () => copy.remove());
      if (!pressing) { copy.remove(); return; }
      void pressing.done.then(() => copy.remove());
      later(250, () => { if (!working()) { pressing.drop(); copy.remove(); } });
    },
    /** He is at the question that was pressed, and speaks after that. */
    pressing: () => !!errand?.name.startsWith("ask-"),
    /** Something else is waiting for him. */
    drop() { errand?.drop(); },
    stop() {
      abort.abort();
      window.clearTimeout(still);
      timers.forEach((timer) => window.clearTimeout(timer));
    },
  };
}

/** The button once more, over the place where it was. */
function double(button: HTMLElement): HTMLElement {
  const list = document.createElement("div"), copy = button.cloneNode(true) as HTMLElement, sheet = button.closest(".amr-sheet")!;
  const at = button.getBoundingClientRect(), box = sheet.getBoundingClientRect(), { backgroundColor, borderColor } = getComputedStyle(button);
  list.className = "amr-prompts";
  list.inert = true;
  list.setAttribute("aria-hidden", "true");
  list.style.cssText = `position:absolute;z-index:1;margin:0;pointer-events:none;left:${at.left - box.left}px;top:${at.top - box.top}px;width:${at.width}px;height:${at.height}px`;
  Object.assign(copy.style, { background: `linear-gradient(${backgroundColor}, ${backgroundColor}) var(--amr-panel)`, borderColor });
  list.append(copy);
  sheet.append(list);
  return list;
}
