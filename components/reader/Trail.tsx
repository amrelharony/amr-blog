"use client";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { onTellFirst } from "@/lib/companion/signals";
import { clip } from "@/lib/reader/passages";
import { termById } from "@/lib/reader/terms";
import type { TocItem } from "@/lib/toc";
import { articleText } from "./dom";
import { Icon } from "./icons";

export interface Walker { move: (share: number) => void }

/** Cells of public/amr-motion/trail.webp, eight in a row, and how long each is shown. */
const CLIPS = {
  read: [[12, 900], [13, 800], [14, 900], [13, 800], [12, 900], [14, 700], [15, 170], [12, 1100]],
  hop: [[18, 420], [17, 1300]],
  whoa: [[10, 420], [11, 1300]],
  wave: [[19, 420], [29, 380], [19, 420], [16, 700]],
  tell: [[20, 1500], [21, 1900]],
  lens: [[22, 1500], [23, 1200]],
  note: [[24, 2400]],
  noted: [[25, 1500]],
  cheer: [[28, 500], [18, 420], [28, 700]],
  think: [[31, 2200], [20, 1200]],
  listen: [[30, 640], [26, 640]],
} satisfies Record<string, [number, number][]>;
type Clip = keyof typeof CLIPS;
/** These go on until something else happens. */
const LASTING = new Set<Clip>(["read", "listen", "tell"]);
const ANSWERS: Record<string, Clip> = { term: "lens", highlighted: "noted", noting: "note", noted: "noted", quoting: "noted", copied: "noted", shared: "cheer" };
/** Pixels of scrolling for each step, and pixels a millisecond from which he runs. */
const STRIDE = 24, RUN = 1.7;
const WIDTH = 48, MARGIN = 10;
const LINES = "amr-lines-off", SHEET = "/amr-motion/trail.webp";

interface Says { text: string; ask?: string; label?: string; walk?: boolean }

const place = (cell: number) => `${cell % 8 * 100 / 7}% ${Math.floor(cell / 8) * 100 / 3}%`;

/**
 * Amr on a phone. There is no room for him beside the text, so he is small and walks along
 * the lower edge of the screen: how far he has come is how much has been read. While someone
 * reads on, only his head shows. Pressing him explains the part on the screen.
 */
export default function Trail({ ref, inText, section, items, parts, listening, onWalk }: {
  ref: Ref<Walker>;
  inText: boolean;
  section: number;
  items: TocItem[];
  parts: number;
  listening: boolean;
  onWalk: () => void;
}) {
  const him = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLElement>(null);
  const [here, setHere] = useState(false);
  /** Standing up, and not only looking over the edge. */
  const [up, setUp] = useState(false);
  const [tag, setTag] = useState("");
  const [says, setSays] = useState<Says | null>(null);
  const rest = useRef<Clip>("read");
  const state = useRef({ y: 0, at: 0, way: 0, fast: 0, x: 0, still: false, moving: false });
  const timers = useRef<{ clip?: number; stop?: number; down?: number; tag?: number }>({});
  const told = useRef(new Set<string>());

  // Only where he can't stand beside the text, and not for someone who sent him away.
  useEffect(() => {
    const narrow = matchMedia("(max-width: 1099px)");
    const check = () => {
      let away = false;
      try { away = localStorage.getItem("fintech-amr-hidden") === "1"; } catch {}
      const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
      setHere(narrow.matches && !away && !connection?.saveData);
    };
    check();
    state.current.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    narrow.addEventListener("change", check);
    // The chat, where he can be hidden and called back, covers the page.
    window.addEventListener("amr:hidden", check);
    return () => {
      narrow.removeEventListener("change", check);
      window.removeEventListener("amr:hidden", check);
    };
  }, []);

  const show = useCallback((cell: number) => {
    if (picture.current) picture.current.style.backgroundPosition = place(cell);
  }, []);
  const play = useCallback((clip: Clip) => {
    window.clearTimeout(timers.current.clip);
    const beats: [number, number][] = CLIPS[clip];
    let i = 0;
    (function next() {
      if (i >= beats.length) {
        if (!LASTING.has(clip)) { play(rest.current); return; }
        i = 0;
      }
      const [cell, time] = beats[i++];
      show(cell);
      if (!state.current.still) timers.current.clip = window.setTimeout(next, time);
      else if (clip !== rest.current) timers.current.clip = window.setTimeout(() => play(rest.current), 1800);
    })();
  }, [show]);
  /** Stands up for a moment. */
  const rise = useCallback((time: number) => {
    setUp(true);
    window.clearTimeout(timers.current.down);
    timers.current.down = window.setTimeout(() => setUp(false), time);
  }, []);
  const face = useCallback((direction: 1 | -1) => {
    if (picture.current) picture.current.style.scale = `${direction} 1`;
  }, []);

  useImperativeHandle(ref, () => ({
    move(share) {
      if (!him.current) return;
      const now = performance.now(), { current: his } = state;
      his.x = MARGIN + share * (innerWidth - WIDTH - MARGIN * 2);
      him.current.style.transform = `translateX(${his.x.toFixed(1)}px)`;
      const moved = scrollY - his.y, speed = Math.abs(moved) / Math.max(8, now - his.at);
      his.y = scrollY;
      his.at = now;
      if (Math.abs(moved) < 1 || his.still) return;
      his.way += Math.abs(moved);
      his.fast = speed > RUN ? his.fast + 1 : Math.max(0, his.fast - 0.5);
      his.moving = true;
      window.clearTimeout(timers.current.clip);
      setSays(null);
      const step = Math.floor(his.way / STRIDE);
      show(his.fast > 3 ? 8 + (step >> 2) % 2 : step % 8);
      face(moved > 0 ? 1 : -1);
      window.clearTimeout(timers.current.stop);
      timers.current.stop = window.setTimeout(() => {
        const ran = his.fast > 8;
        his.fast = 0;
        his.moving = false;
        face(1);
        if (ran) rise(1700);
        play(ran ? "whoa" : rest.current);
      }, 170);
    },
  }), [face, play, rise, show]);

  useEffect(() => {
    if (!here || !inText) return;
    const all = timers.current;
    state.current.y = scrollY;
    // He says hello the first time, so that people know what he is.
    let first = false;
    try {
      first = !sessionStorage.getItem("amr-trail");
      sessionStorage.setItem("amr-trail", "1");
    } catch {}
    const hello = first ? window.setTimeout(() => { rise(2400); if (!state.current.moving) play("wave"); }, 900) : undefined;
    play(rest.current);
    return () => {
      window.clearTimeout(hello);
      Object.values(all).forEach((timer) => window.clearTimeout(timer));
      setUp(false);
      setSays(null);
      setTag("");
    };
  }, [here, inText, play, rise]);

  useEffect(() => {
    rest.current = listening ? "listen" : "read";
    if (here && inText && !state.current.moving) play(rest.current);
  }, [listening, here, inText, play]);

  // A new part begins.
  const passed = useRef(section);
  useEffect(() => {
    const before = passed.current;
    passed.current = section;
    if (!here || !inText || section <= before || section < 0 || items.length < 2) return;
    rise(1900);
    setTag(`${section + 1} of ${items.length}`);
    window.clearTimeout(timers.current.tag);
    timers.current.tag = window.setTimeout(() => setTag(""), 1900);
    const hop = window.setTimeout(() => { if (!state.current.moving) play("hop"); }, 200);
    return () => window.clearTimeout(hop);
  }, [section, here, inText, items.length, play, rise]);

  // What is done with the text. The one who usually answers is not on the screen now.
  useEffect(() => {
    if (!here || !inText) return;
    return onTellFirst((signal) => {
      if (document.querySelector("dialog[open]")) return false;
      const answer = ANSWERS[signal.type];
      if (answer) {
        rise(3000);
        play(answer);
      } else if (signal.type === "stuck") {
        let silent = false;
        try { silent = localStorage.getItem(LINES) === "1"; } catch {}
        if (silent) return false;
        rise(12_000);
        play("think");
        setSays({ text: "Is this part hard going? I can explain it in other words.", label: "Explain it", ask: explain(signal.text) });
      }
      return false;
    });
  }, [here, inText, play, rise]);

  useEffect(() => {
    if (!says) return;
    const timer = window.setTimeout(() => {
      setSays(null);
      play(rest.current);
    }, 9000 + says.text.length * 60);
    return () => window.clearTimeout(timer);
  }, [says, play]);

  function press() {
    if (says) {
      setSays(null);
      setUp(false);
      play(rest.current);
      return;
    }
    rise(60_000);
    play("tell");
    // The words on the screen that have an explanation, one after the other, and then the text itself.
    const seen = [...articleText()?.querySelectorAll<HTMLElement>(".rd-term") ?? []].filter((element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return bottom > 0 && top < innerHeight * 0.85;
    }).map((element) => termById.get(element.dataset.term ?? ""));
    const term = seen.find((other) => other && !told.current.has(other.id));
    if (term) {
      told.current.add(term.id);
      setSays({ text: `${term.name}: ${term.business}`, label: "Ask me more", ask: `What does ${term.name} mean for my work?` });
      return;
    }
    const now = articleText()?.querySelector("[data-now]:not(h2, h3)") ?? null;
    setSays({ text: "Shall I explain this part, or walk you through the article?", label: "Explain it", ask: explain(now?.textContent ?? ""), walk: parts > 0 });
  }

  if (!here) return null;
  return (
    <div className="rd-trail" data-on={inText || undefined} data-up={up || !!says || undefined}>
      <button ref={him} type="button" aria-label="Amr, explain this part" aria-expanded={!!says} tabIndex={inText ? 0 : -1} onClick={press}>
        <i ref={picture} style={{ backgroundImage: `url(${SHEET})`, backgroundPosition: place(12) }} />
        {tag && <span>{tag}</span>}
      </button>
      <div className="rd-trail-says" role="status" data-on={says ? "" : undefined}>
        {says && (
          <>
            <p>{says.text}</p>
            <div>
              {says.ask && <button type="button" className="rd-primary" onClick={() => {
                setSays(null);
                window._openMascotChat?.(says.ask);
              }}>{says.label}</button>}
              {says.walk && <button type="button" onClick={() => {
                setSays(null);
                onWalk();
              }}>Walk me through</button>}
            </div>
            <button type="button" className="rd-aside-close" aria-label="Close" onClick={press}><Icon name="close" size={16} /></button>
          </>
        )}
      </div>
    </div>
  );
}

const explain = (text: string) => `Can you explain this part: “${clip(text, 380)}”`;
