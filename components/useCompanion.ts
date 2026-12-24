"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { AmrController } from "./Mascot";
import { createDirector, fresh, type Act, type Director, type Memory } from "@/lib/companion/director";
import { pickFor } from "@/lib/companion/pick";
import { onTell, tell, type Signal } from "@/lib/companion/signals";
import { READER_KEYS } from "@/lib/reader-data";
import type { ArticleCard } from "@/lib/types";
import { PICK } from "./CompanionBubble";

/** `other` is a second way to go on. `asked` answers a press, so it shows wherever he is. */
export interface Line { text: string; act?: Act; other?: Act; asked?: boolean; id: number }

const MEMORY = "amr-companion-v1";
const LINES = "amr-lines-off";
/** Seconds without any sign of the visitor before he looks around, has a coffee and dozes off. */
const IDLE = [40, 95, 190];
const CARDS = ".lb-card-v2, .lb-hero, .lb-search-hit, .lb-read-next-card, .lb-related-card, .lb-trending-item, .lb-tag-chip";
/** Going through this many screens of articles in at least this many seconds, and opening none. */
const BROWSED = 2.5, BROWSING = 25;
/** Someone who writes is told of again after this long, so that he types along for a while and then waits. */
const WRITING = 9000;
/** How long the cards are shuffled at least. */
const SHUFFLE = 2300;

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
      if (!state.current.active) {
        // What goes on for longer is still going on when he comes back.
        if (signal.type === "listening" || signal.type === "reading") {
          const reply = director.current!.decide(signal, performance.now(), false);
          if (reply) actor.current?.perform?.(reply.pose, false);
        }
        return;
      }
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
      tell({ type: "arrived", path: pathname, title: document.querySelector("h1")?.textContent ?? "", hour: now.getHours(), first: firstTime("amr-greeting-v1"), holiday: holiday(now), unfinished: unfinished() });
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

    // Resting on an article in a list, with a mouse or in the middle of a phone.
    const look = (element: Element) => tell({ type: "looking", about: element.getAttribute("aria-label") || element.textContent || "" });
    let card: Element | null = null, dwell: number | undefined;
    document.addEventListener("pointerover", (event) => {
      if (event.pointerType !== "mouse") return;
      const next = (event.target as Element).closest?.(CARDS) ?? null;
      if (next === card) return;
      card = next;
      window.clearTimeout(dwell);
      if (next) dwell = window.setTimeout(() => look(next), 900);
    }, passive);
    const began = performance.now();
    let from = scrollY, way = 0;
    window.addEventListener("scroll", () => {
      way += Math.abs(scrollY - from);
      from = scrollY;
      if (!document.querySelector(".lb-card-v2")) return;
      if (matchMedia("(hover: none)").matches) {
        window.clearTimeout(dwell);
        dwell = window.setTimeout(() => {
          const next = document.elementFromPoint(innerWidth * 0.4, innerHeight * 0.4)?.closest(CARDS) ?? null;
          if (next && next !== card) look(next);
          card = next;
        }, 700);
      }
      if (way > innerHeight * BROWSED && performance.now() - began > BROWSING * 1000 && firstTime("amr-browsed")) tell({ type: "browsing" });
    }, passive);

    let writing = 0, selection: number | undefined;
    document.addEventListener("input", (event) => {
      const field = event.target as HTMLElement;
      if (!field.matches?.(".lb-comment-textarea, .lb-comment-reply-input, input[type=email]") || performance.now() - writing < WRITING) return;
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

  // He shuffles his cards and draws an article. Asked for, so it is no offer and has no limits.
  const drawn = useRef<string[]>([]);
  const pool = useRef<Promise<ArticleCard[]> | null>(null);
  useEffect(() => {
    if (!ready) return;
    let turn = 0;
    const pick = async () => {
      const mine = ++turn;
      setLine(null);
      // Coming out of the chat he needs a moment to be back on the page.
      const shuffle = (tries: number) => {
        if (mine === turn && !actor.current?.perform?.("trick", true) && tries) window.setTimeout(() => shuffle(tries - 1), 120);
      };
      shuffle(6);
      pool.current ??= fetch("/api/recommend").then(async (response) => {
        if (!response.ok) throw new Error(`recommend HTTP ${response.status}`);
        return ((await response.json()) as { articles: ArticleCard[] }).articles;
      });
      let articles: ArticleCard[] = [];
      try {
        [articles] = await Promise.all([pool.current, new Promise((done) => window.setTimeout(done, SHUFFLE))]);
      } catch {
        pool.current = null;
      }
      if (mine !== turn) return;
      let history = {};
      try { history = JSON.parse(localStorage.getItem(READER_KEYS.history) || "{}"); } catch {}
      const here = location.pathname.replace(/^\/p\//, "");
      const found = pickFor(articles, history, [...drawn.current, here]);
      if (!found) {
        actor.current?.perform?.("shrug", true);
        setLine({ text: articles.length ? "You have seen all of my cards. The archive has many more." : "I could not get to the articles just now.",
          act: { label: "Open the archive", href: "/archive" }, asked: true, id: ++count.current });
        return;
      }
      drawn.current = [...drawn.current, found.slug];
      actor.current?.perform?.("drawn", true);
      setLine({ text: `“${found.title}”. ${found.why}`, act: { label: "Read it", href: `/p/${found.slug}` },
        other: { label: "Another one", pick: true }, asked: true, id: ++count.current });
    };
    window.addEventListener(PICK, pick);
    return () => {
      turn = -1;
      window.removeEventListener(PICK, pick);
    };
  }, [ready, actor]);

  return { line, hush, silent, toggleSilent };
}
