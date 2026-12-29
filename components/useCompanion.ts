"use client";
import type { startErrands } from "./errands";
import { missed, visitorReaction, withVisitorTarget } from "@/lib/companion/visitor";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { AmrController, Reaction } from "./Mascot";
import { createDirector, fresh, IDLE, type Act, type Director, type Memory } from "@/lib/companion/director";
import { pickFor } from "@/lib/companion/pick";
import { onGoOut } from "@/lib/companion/place";
import { createCircling, createClatter } from "@/lib/companion/pointer";
import { onTell, tell, type Signal } from "@/lib/companion/signals";
import { READER_KEYS } from "@/lib/reader-data";
import type { ArticleCard } from "@/lib/types";
import { PICK } from "./CompanionBubble";

/** `other` is a second way to go on. `asked` answers a press, so it shows wherever he is. */
export interface Line { text: string; act?: Act; other?: Act; asked?: boolean; id: number }

const MEMORY = "amr-companion-v1";
const LINES = "amr-lines-off";
const CARDS = ".lb-card-v2, .lb-hero, .lb-search-hit, .lb-read-next-card, .lb-related-card, .lb-trending-item, .lb-tag-chip, a[data-ae-action='listened']";
/** Going through this many screens of articles in at least this many seconds, and opening none. */
const BROWSED = 2.5, BROWSING = 25;
/** Someone who writes is told of again after this long, in case he was busy or had stopped typing along. */
const WRITING = 1400;
/** How long an article takes to read. The date stands right in front of it, so each of them is looked at alone. */
const minutesOf = (list: Iterable<Element>) => Number([...list].map((e) => /^(\d+)\s*min/.exec(e.textContent?.trim() ?? "")?.[1]).find(Boolean)) || undefined;
/** What he will probably be asked for after these. */
const SOON: Partial<Record<Signal["type"], Reaction[]>> = { selecting: ["am-tear"], halfway: ["am-bow"] };
/** Someone who went to and fro between two articles this often, in so many milliseconds, can't choose. */
const TORN = 5, TEARING = 9000;
/** What answers for itself when it is pressed, and what opens a page. */
const ANSWERED = "a, .amr-launcher, .amr-bubble, .amr-chat, .lb-content, [role=dialog], [data-amr-answers]";
/** How long the cards are shuffled at least. */
const SHUFFLE = 2300;
/** These go on for as long as they last, so he is told of them although he is out for something. */
const LASTS: Signal["type"][] = ["listening", "reading"];
/** What he wanted to say when he set off is said when he is back, unless that took longer than this. */
const STALE = 9000;
/** An offer is still good after this many times as long. */
const OFFERED = 3;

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

const sessionSaid = (key: string) => { try { return !!sessionStorage.getItem(key); } catch { return true; } };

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
export function useCompanion({ ready, pathname, active, inside, launcher, actor }: {
  ready: boolean;
  pathname: string;
  /** He is on the page: not hidden, and the chat is closed. */
  active: boolean;
  /** He is in a tool, and may come out of it. */
  inside: boolean;
  launcher: RefObject<HTMLElement | null>;
  actor: RefObject<AmrController | null>;
}) {
  const [line, setLine] = useState<Line | null>(null);
  const [silent, setSilent] = useState(false);
  const director = useRef<Director | null>(null);
  const state = useRef({ active, silent });
  const count = useRef(0);
  const errands = useRef<ReturnType<typeof startErrands> | null>(null);
  const unsaid = useRef<{ line: Line; at: number } | null>(null);
  const shown = useRef<Line | null>(null);
  useEffect(() => { state.current = { active, silent }; }, [active, silent]);
  useEffect(() => { shown.current = line; }, [line]);
  useEffect(() => {
    try { setSilent(localStorage.getItem(LINES) === "1"); } catch {}
  }, []);

  const keep = useCallback(() => {
    try { sessionStorage.setItem(MEMORY, JSON.stringify(director.current?.memory)); } catch {}
  }, []);
  /** `later`: he goes away to do something on the page. What he has just offered he offers again when he is back. */
  const hush = useCallback((closed = false, later = false) => {
    if (later && shown.current?.act) unsaid.current = { line: shown.current, at: performance.now() };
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
      // Something on the page itself that he can work at comes first. Then he does nothing about it in his corner.
      const away = errands.current?.answer(signal);
      const reply = director.current!.decide(signal, performance.now(),
        // His lines are in English, and the Arabic pages are not.
        !state.current.silent && !location.pathname.startsWith("/ar/") && clear(launcher.current));
      if (!reply) return;
      const pose = visitorReaction(signal, reply.pose, launcher.current);
      // What comes only once is kept for later if he had no time for it.
      if ((!away || LASTS.includes(signal.type)) && actor.current?.perform?.(pose, reply.direct, pose === reply.pose ? reply.thrown : undefined) === false && !away) {
        director.current!.missed(pose);
        missed(pose);
      }
      // What will probably come next.
      const next = SOON[signal.type];
      if (next) actor.current?.rehearse?.(next);
      const line = reply.say ? { text: reply.say, act: reply.act, id: ++count.current } : null;
      // While he is out nobody would be there to say it. An offer goes before a word of thanks.
      if (line && (away || !launcher.current?.querySelector(".amr-figure"))) {
        if (line.act || !unsaid.current?.line.act) unsaid.current = { line, at: performance.now() };
      } else if (line) setLine(line);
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
    unsaid.current = null;
    if (!ready) return;
    actor.current?.arrive?.();
    const timer = window.setTimeout(() => {
      const now = new Date();
      tell({ type: "arrived", path: pathname, title: document.querySelector("h1")?.textContent ?? "", hour: now.getHours(), first: firstTime("amr-greeting-v1"), holiday: holiday(now), unfinished: unfinished(),
        minutes: minutesOf(document.querySelectorAll(".lb-article-meta span")) });
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [ready, pathname, actor]);

  useEffect(() => {
    if (!active) setLine(null);
  }, [active]);

  // He goes to the buttons and fields of the page. That takes many pictures, so not everyone gets it.
  const around = active || inside;
  useEffect(() => {
    const host = launcher.current;
    const { saveData, effectiveType = "" } = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection ?? {};
    if (!ready || !around || !host || saveData || /2g|3g/.test(effectiveType) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    void import("./errands").then(({ startErrands }) => { if (!gone) errands.current = startErrands(() => actor.current); }, () => {});
    const back = () => {
      const kept = unsaid.current;
      unsaid.current = null;
      if (kept && performance.now() - kept.at < STALE * (kept.line.act ? OFFERED : 1) && clear(host)) setLine(kept.line);
    };
    host.addEventListener("amr:home", back);
    const stop = onGoOut((signal, from) => !!errands.current?.answer(signal, from));
    return () => {
      gone = true;
      stop();
      host.removeEventListener("amr:home", back);
      errands.current?.stop();
      errands.current = unsaid.current = null;
    };
  }, [ready, around, actor, launcher]);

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
      if (stage === IDLE.length) tell({ type: "woke" });
      stage = 0;
    };
    for (const name of ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"]) window.addEventListener(name, alive, passive);
    const watch = window.setInterval(() => {
      if (still || document.hidden || stage >= IDLE.length || performance.now() - seen < IDLE[stage].after * 1000) return;
      stage++;
      tell({ type: "idle", stage, hour: new Date().getHours() });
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
    let high = false;
    document.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || event.buttons) return;
      const up = event.clientY < innerHeight * 0.3;
      if (up && !high && !sessionSaid("amr-left")) actor.current?.rehearse?.(["am-leave"]);
      high = up;
    }, passive);

    // Round and round goes the pointer, or the visitor presses all over the place.
    const circling = createCircling(), clatter = createClatter();
    document.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse" && !event.buttons && circling(event.clientX, event.clientY, performance.now())) tell({ type: "circled" });
    }, passive);

    // Several quick presses in one spot that does nothing.
    let presses: { x: number; y: number; at: number }[] = [];
    document.addEventListener("pointerdown", (event) => {
      const target = event.target as Element;
      if (clatter(performance.now())) tell({ type: "clattered" });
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
    const look = (element: Element) => tell(withVisitorTarget({ type: "looking", about: element.getAttribute("aria-label") || element.textContent || "" }, element));
    let card: Element | null = null, dwell: number | undefined;
    let visits: { card: Element; at: number }[] = [];
    // This one, that one, this one, that one: he flips a coin for whoever can't choose.
    const choose = (next: Element) => {
      const now = performance.now();
      visits = [...visits.filter(({ at }) => now - at < TEARING), { card: next, at: now }].slice(-TORN);
      if (new Set(visits.map((visit) => visit.card)).size !== 2 || visits.length < 3) return;
      if (visits.length === 3) actor.current?.rehearse?.(["am-coin"]);
      if (visits.length === TORN && firstTime("amr-torn")) tell({ type: "undecided" });
    };
    document.addEventListener("pointerover", (event) => {
      if (event.pointerType !== "mouse") return;
      const next = (event.target as Element).closest?.(CARDS) ?? null;
      if (next === card) return;
      card = next;
      window.clearTimeout(dwell);
      if (!next) return;
      if (visits.at(-1)?.card !== next) choose(next);
      dwell = window.setTimeout(() => look(next), 900);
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
      tell({ type: "commenting", field: field.matches("input[type=email]") ? "email" : undefined });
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
    // Outside players don't report completion. Only react to opening the exercise.
    document.addEventListener("toggle", (event) => {
      if (location.pathname === "/podcast" && event.target instanceof HTMLDetailsElement &&
        event.target.id === "data-quality" && event.target.open) tell({ type: "podcast-exercise" });
    }, { capture: true, signal });
    document.addEventListener("click", (event) => {
      const target = event.target as Element, link = target.closest?.<HTMLAnchorElement>("a[href]");
      if (target.closest?.("a.lb-share-icon")) tell({ type: "shared" });
      else if (link && (link.hasAttribute("download") || /\.(pdf|epub|zip)$/i.test(link.pathname))) tell({ type: "downloaded" });
      // Next.js opens the page itself, so by now the browser was told not to.
      else if (link) {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !link.target &&
          link.origin === location.origin && link.pathname !== location.pathname) actor.current?.depart?.();
      } else if (!target.closest?.(ANSWERED)) {
        const button = target.closest?.("button, summary, [role=button], [role=tab]");
        if (button) tell(withVisitorTarget({ type: "pressed", label: (button.getAttribute("aria-label") || button.textContent || "").trim().slice(0, 80) }, button));
      }
    }, passive);

    // The colours of the site change in the moment in which he clicks his lamp (ThemeManager asks).
    window.addEventListener("amr:lamp", (event) => {
      const { light, change } = (event as CustomEvent<{ light: boolean; change: () => void }>).detail;
      if (actor.current?.light?.(light, change)) event.preventDefault();
    }, { signal });
    for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (event) => {
      if ((event.target as Element).closest?.(".ae-theme, .sc-btn")) actor.current?.rehearse?.(["am-lamp-on", "am-lamp-off"]);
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
  }, [ready, active, actor]);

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
