import type { AmrController } from "@/components/Mascot";
import { createTurns, type Errand, type Job } from "@/lib/companion/errands";
import type { Signal } from "@/lib/companion/signals";
import { buttons } from "./buttons";
import { cards } from "./cards";
import { chat } from "./chat";
import { forms } from "./forms";
import { keepsakes } from "./keepsakes";
import { menus } from "./menus";
import { reader } from "./reader";
import { waits } from "./waits";
import type { Answers, Group, Way } from "./way";

/** The first one that goes for something keeps it. */
const GROUPS: Group[] = [forms, waits, keepsakes, reader, menus, cards, chat, buttons];

/** What will probably be wanted is asked for again after so many milliseconds, so often, until its pictures are here. */
const ASK = 250, TRIES = 60;
/** Someone who has typed something this recently, in milliseconds, is still at it, and he keeps away. */
const WRITES = 6000;

const turns = createTurns();
const visited = new WeakMap<Element, Set<string>>();

/**
 * Sends Amr to the buttons, fields, cards and menus of the page. `answer` tells whether he goes for what was told. The
 * listeners stay for as long as he is on the page.
 */
export function startErrands(actor: () => AmrController | null) {
  const abort = new AbortController(), { signal } = abort, timers = new Set<number>(), wished = new Map<Job, number>();
  let current: Errand | null = null, last: { element: Element; at: number } | null = null, from: Element | undefined;
  // A link that a component presses itself, as for a download, is not what the visitor pressed.
  const press = (event: Event) => { if (event.isTrusted && event.target instanceof Element) last = { element: event.target, at: performance.now() }; };
  for (const type of ["pointerdown", "keydown", "click"]) document.addEventListener(type, press, { signal, passive: true, capture: true });
  let typed = -Infinity;
  document.addEventListener("input", () => { typed = performance.now(); }, { signal, passive: true, capture: true });

  const way: Way = {
    on: { signal, passive: true },
    capture: { signal, passive: true, capture: true },
    turns,
    send(name, element, { every = 0, key = name, once, ...options } = {}) {
      if (!element || signal.aborted || !turns.free(key, every, options.direct) || once && visited.get(once)?.has(key)) return null;
      // He has just said something, and it would be gone with him. Only what the visitor does is worth that.
      if (!options.direct && (performance.now() - typed < WRITES || document.querySelector(".amr-bubble"))) return null;
      const errand = actor()?.work?.(name, element, { ...options, from }) ?? null;
      if (!errand) return null;
      current = errand;
      turns.took(key, options.direct);
      if (once) visited.set(once, (visited.get(once) ?? new Set()).add(key));
      void errand.done.then(() => { if (current === errand) current = null; });
      return errand;
    },
    soon(...names) {
      for (const name of names) if (!actor()?.equip?.(name)) wished.set(name, TRIES);
      if (wished.size) asking ||= way.later(ASK, ask);
    },
    errand: () => current,
    pressed: (selector, within = 3000) => last && performance.now() - last.at < within ? last.element.closest(selector) : null,
    later(ms, run) {
      const timer = window.setTimeout(() => { timers.delete(timer); run(); }, ms);
      timers.add(timer);
      return timer;
    },
  };
  // Before he is there himself he does not hear what he is asked for.
  let asking = 0;
  const ask = () => {
    for (const [name, tries] of wished) if (actor()?.equip?.(name) || !tries) wished.delete(name); else wished.set(name, tries - 1);
    asking = wished.size ? way.later(ASK, ask) : 0;
  };
  for (const group of GROUPS) group.watch?.(way);
  return {
    /** `out` is the place of a tool that he is in, and comes out of. */
    answer(told: Signal, out?: Element): boolean {
      from = out;
      try {
        for (const group of GROUPS) {
          const answer = group.answers?.[told.type] as ((signal: Signal, way: Way) => ReturnType<NonNullable<Answers["saved"]>>) | undefined;
          if (answer?.(told, way)) return true;
        }
        return false;
      } finally { from = undefined; }
    },
    stop() {
      abort.abort();
      timers.forEach((timer) => window.clearTimeout(timer));
    },
  };
}
