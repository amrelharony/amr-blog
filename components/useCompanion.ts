"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { AmrController } from "./Mascot";
import { createDirector, fresh, type Act, type Director, type Memory } from "@/lib/companion/director";
import { onTell, tell, type Signal } from "@/lib/companion/signals";
import { READER_KEYS } from "@/lib/reader-data";

export interface Line { text: string; act?: Act; id: number }

const MEMORY = "amr-companion-v1";
const LINES = "amr-lines-off";
/** Seconds without any sign of the visitor before he looks around, has a coffee and dozes off. */
const IDLE = [40, 95, 190];

function recall(): Memory {
  try {
    return { ...fresh(), ...JSON.parse(sessionStorage.getItem(MEMORY) || "{}") };
  } catch {
    return fresh();
  }
}
/** True the first time in a visit. */
function firstTime(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {}
  return true;
}

function unfinished(): { slug: string; title: string } | undefined {
  try {
    const entries = Object.values(JSON.parse(localStorage.getItem(READER_KEYS.history) || "{}")) as
      { slug?: string; title?: string; progress?: number; completed?: boolean; last_read_at?: string }[];
    const latest = entries
      .filter(({ slug, title, progress = 0, completed, last_read_at }) => slug && title && !completed && progress >= 10 && progress <= 90 &&
        Date.now() - new Date(last_read_at ?? 0).getTime() < 14 * 86_400_000)
      .sort((a, b) => (b.last_read_at ?? "").localeCompare(a.last_read_at ?? ""))[0];
    return latest && { slug: latest.slug!, title: latest.title! };
  } catch {
    return undefined;
  }
}

function holiday(now: Date): "islamic" | "festive" | undefined {
  const name = (window as Window & { _holidayEngine?: { detect?: () => { name?: string } | null } })._holidayEngine?.detect?.()?.name ?? "";
  if (/ramadan|eid/i.test(name)) return "islamic";
  return ["1-1", "12-31"].includes(`${now.getMonth() + 1}-${now.getDate()}`) || /new-year|christmas/i.test(name) ? "festive" : undefined;
}

/** Whether there is room for a bubble: nothing is open over the page and he is there to say it. */
function clear(launcher: HTMLElement | null): boolean {
  return !!launcher && !launcher.hidden && getComputedStyle(launcher).visibility !== "hidden" &&
    !document.querySelector("dialog[open], .rd-floating, .rd-panel") &&
    ![...document.querySelectorAll('[aria-modal="true"]')].some((element) => element.getClientRects().length);
}

/**
 * Watches what the visitor does, lets the director choose an answer and has Amr give it.
 * What only a component knows (a comment was posted, an article is finished) comes from
 * there through tell(); what anyone can see on the page is watched here.
 */
export function useCompanion({ ready, pathname, active, launcher, actor }: {
  ready: boolean;
  pathname: string;
  /** He is on the page: not hidden, and the chat is closed. */
  active: boolean;
  launcher: RefObject<HTMLElement | null>;
  actor: RefObject<AmrController | null>;
}) {
  const [line, setLine] = useState<Line | null>(null);
  const [silent, setSilent] = useState(false);
  const director = useRef<Director | null>(null);
  const state = useRef({ active, silent });
  const count = useRef(0);
  useEffect(() => { state.current = { active, silent }; }, [active, silent]);
  useEffect(() => {
    try { setSilent(localStorage.getItem(LINES) === "1"); } catch {}
  }, []);

  const keep = useCallback(() => {
    try { sessionStorage.setItem(MEMORY, JSON.stringify(director.current?.memory)); } catch {}
  }, []);
  const hush = useCallback((closed = false) => {
    setLine(null);
    if (!closed) return;
    director.current?.closed();
    keep();
  }, [keep]);
  const toggleSilent = useCallback(() => {
    setLine(null);
    setSilent((now) => {
      try {
        if (now) localStorage.removeItem(LINES);
        else localStorage.setItem(LINES, "1");
      } catch {}
      return !now;
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    director.current ??= createDirector(recall());
    let stop: (() => void) | undefined;
    // He needs a moment to appear. Until then tell() keeps what happens.
    const timer = window.setTimeout(() => { stop = onTell((signal: Signal) => {
      if (!state.current.active) return;
      const reply = director.current!.decide(signal, performance.now(),
        // His lines are in English, and the Arabic pages are not.
        !state.current.silent && !location.pathname.startsWith("/ar/") && clear(launcher.current));
      if (!reply) return;
      actor.current?.perform?.(reply.pose, reply.direct);
      if (reply.say) setLine({ text: reply.say, act: reply.act, id: ++count.current });
      keep();
    }); }, 700);
    return () => {
      window.clearTimeout(timer);
      stop?.();
    };
  }, [ready, actor, launcher, keep]);

  // A page opens. What he said about the last one goes with it.
  useEffect(() => {
    setLine(null);
    if (!ready) return;
    const timer = window.setTimeout(() => {
      const now = new Date();
      tell({ type: "arrived", path: pathname, hour: now.getHours(), first: firstTime("amr-greeting-v1"), holiday: holiday(now), unfinished: unfinished() });
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [ready, pathname]);

  useEffect(() => {
    if (!active) setLine(null);
  }, [active]);

  useEffect(() => {
    if (!ready || !active) return;
    const abort = new AbortController();
    const { signal } = abort;
    const passive = { signal, passive: true } as const;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // How long ago the visitor last moved.
    let seen = performance.now(), stage = 0, hiddenAt = 0;
    const alive = () => {
      seen = performance.now();
      if (stage === 3) tell({ type: "woke" });
      stage = 0;
    };
    for (const name of ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"]) window.addEventListener(name, alive, passive);
    const watch = window.setInterval(() => {
      if (still || document.hidden || stage >= IDLE.length || performance.now() - seen < IDLE[stage] * 1000) return;
      stage++;
      tell({ type: "idle", stage: stage as 1 | 2 | 3 });
    }, 1000);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) hiddenAt = Date.now();
      else {
        const away = Date.now() - hiddenAt;
        seen = performance.now();
        stage = 0;
        if (hiddenAt) window.setTimeout(() => { if (!signal.aborted) tell({ type: "returned", away }); }, 700);
      }
    }, passive);

    // A mouse that leaves through the top is on its way to another tab.
    document.documentElement.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && event.clientY <= 0 && firstTime("amr-left")) tell({ type: "leaving" });
    }, passive);

    // Several quick presses in one spot that does nothing.
    let presses: { x: number; y: number; at: number }[] = [];
    document.addEventListener("pointerdown", (event) => {
      const target = event.target as Element;
      if (target.closest?.("a, button, input, textarea, select, label, summary, canvas, video, audio, [role=button], [role=dialog]")) { presses = []; return; }
      const now = performance.now();
      presses = [...presses.filter((press) => now - press.at < 1300 && Math.hypot(press.x - event.clientX, press.y - event.clientY) < 28), { x: event.clientX, y: event.clientY, at: now }];
      // Three select a paragraph.
      if (presses.length === 5) {
        presses = [];
        tell({ type: "hammered" });
      }
    }, passive);

    // Resting on an article in a list.
    let card: Element | null = null, dwell: number | undefined;
    document.addEventListener("pointerover", (event) => {
      if (event.pointerType !== "mouse") return;
      const next = (event.target as Element).closest?.(".lb-card-v2, .lb-hero, .lb-search-hit, .lb-read-next-card, .lb-related-card") ?? null;
      if (next === card) return;
      card = next;
      window.clearTimeout(dwell);
      if (next) dwell = window.setTimeout(() => tell({ type: "looking", at: "card" }), 1500);
    }, passive);

    let writing = 0, selection: number | undefined;
    document.addEventListener("input", (event) => {
      const field = event.target as HTMLElement;
      if (!field.matches?.(".lb-comment-textarea, .lb-comment-reply-input") || performance.now() - writing < 20_000) return;
      writing = performance.now();
      tell({ type: "commenting" });
    }, passive);
    document.addEventListener("selectionchange", () => {
      window.clearTimeout(selection);
      selection = window.setTimeout(() => {
        const chosen = getSelection();
        if (chosen && !chosen.isCollapsed && (chosen.anchorNode?.parentElement)?.closest(".lb-content")) tell({ type: "selecting" });
      }, 700);
    }, passive);
    document.addEventListener("copy", () => {
      if (!getSelection()?.isCollapsed) tell({ type: "copied" });
    }, passive);

    // The links and forms of the page that no component of ours stands behind.
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest?.("a.lb-share-icon")) tell({ type: "shared" });
    }, passive);

    let theme = document.documentElement.classList.contains("light-mode");
    window.addEventListener("themechange", (event) => {
      const { light } = (event as CustomEvent<{ light: boolean }>).detail;
      // It also fires when a tab gets the focus back and nothing changed.
      if (light === theme) return;
      theme = light;
      tell({ type: "theme", light });
    }, passive);

    let sky: number | undefined;
    const forecast = (data: { temp: number; code: number; isDay: boolean }) => {
      window.clearTimeout(sky);
      sky = window.setTimeout(() => tell({ type: "weather", ...data }), 16_000);
    };
    window.addEventListener("weatherupdate", (event) => forecast((event as CustomEvent).detail), passive);
    try {
      const cached = JSON.parse(localStorage.getItem("cairoWeather") || "null");
      if (cached?.data && Date.now() - cached.ts < 3_600_000) forecast(cached.data);
    } catch {}

    return () => {
      abort.abort();
      window.clearInterval(watch);
      [dwell, selection, sky].forEach((timer) => window.clearTimeout(timer));
    };
  }, [ready, active]);

  return { line, hush, silent, toggleSilent };
}
