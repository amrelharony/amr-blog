import type { Errand, ErrandOptions, Job, Turns } from "@/lib/companion/errands";
import type { Signal } from "@/lib/companion/signals";

/** What every group of errands works with. */
export interface Way {
  /** For the listeners of a group. They end when he is not on the page any more. */
  on: { signal: AbortSignal; passive: true };
  /** The same for events that do not bubble. */
  capture: { signal: AbortSignal; passive: true; capture: true };
  /**
   * Sends him to an element. Null if he does not go: he is busy, there is no room, the pictures are not here yet (they are
   * asked for by that), or it is too soon. `every` are the seconds until he may go for this `key` again (its name if none
   * is given), and `once` is an element that he goes for only once.
   */
  send(name: Job, element: Element | null | undefined, options?: ErrandOptions & { every?: number; key?: string; once?: Element }): Errand | null;
  /** Loads the pictures of what will probably be asked for next, also if he is not there yet. */
  soon(...names: Job[]): void;
  /** What he is out for now. */
  errand(): Errand | null;
  turns: Turns;
  /** What the visitor pressed last, with a pointer or a key, if that was less than so many milliseconds ago. */
  pressed(selector: string, within?: number): Element | null;
  /** A timer that ends with him. */
  later(ms: number, run: () => void): number;
}
/** What he goes for when something was told (lib/companion/signals.ts). Without an errand he answers as before, in his corner. */
export type Answers = { [T in Signal["type"]]?: (signal: Extract<Signal, { type: T }>, way: Way) => Errand | null | undefined };
export interface Group {
  /** Listens to the page itself. */
  watch?(way: Way): void;
  answers?: Answers;
}

/** The element or the one around it that fits, for the target of an event. */
export const closest = (target: EventTarget | null, selector: string) => target instanceof Element ? target.closest(selector) : null;

/** Whether all of it, or this share of its height, can be seen in the window. */
export function inView(element: Element, share = 1): boolean {
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && box.right > 0 && box.left < innerWidth && Math.min(box.bottom, innerHeight) - Math.max(box.top, 0) >= box.height * share;
}

/** A button or a link that looks like one: it has a ground or a frame of its own, and is large enough for him. */
export function isButton(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.matches("button, a, summary, [role=button]") || element.closest(".amr-launcher, .amr-bubble, .amr-chat, [data-amr-answers]")) return false;
  const { width, height } = element.getBoundingClientRect();
  if (width < 84 || height < 32 || height > 76) return false;
  const look = getComputedStyle(element), clear = /, 0\)$|^transparent$/;
  return look.visibility !== "hidden" && (!clear.test(look.backgroundColor) || look.boxShadow !== "none" || parseFloat(look.borderTopWidth) > 0 && !clear.test(look.borderTopColor));
}
/** The buttons of the page that he can stand at, from the top to the bottom. */
export const buttons = (root: ParentNode = document) => [...root.querySelectorAll(":is(main, .lb-wrap) :is(button, a, summary)")].filter((element) => inView(element)).filter(isButton);
