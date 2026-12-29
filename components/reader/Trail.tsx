"use client";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { onTellFirst } from "@/lib/companion/signals";
import { named, type Topic } from "@/lib/companion/topics";
import { termById } from "@/lib/reader/terms";
import type { TocItem } from "@/lib/toc";
import { articleText } from "./dom";
import { Icon } from "./icons";

export interface Walker { move: (share: number) => void }

/** What there is of public/amr-live/live.js, the figure that public/amr-sprite.js moves too. */
interface Puppet {
  show(name: string, beat: number, how: { still: boolean; take?: boolean }): void;
  walk(speed: number, distance: number): void;
  leftward(on: boolean): void;
  look(x: number, y: number, time?: number): void;
  run(on: boolean): void;
  destroy(): void;
}
interface Scene { n: number }
interface Engine {
  open(): Promise<boolean>;
  timing(name: string): { times: number[]; hold: number; loop: number; take?: boolean } | null;
  /** Whether a movement has drawings of its own, whether they are here, and how to get them. */
  played(name: string): boolean;
  ready(name: string): boolean;
  prepare(name: string): Promise<boolean>;
  /** How the movements of public/amr-live/moves.js go on: the number of the next picture, OVER or WAIT. */
  begin(name: string): Scene;
  onward(scene: Scene): number;
  lasting(scene: Scene, ms: number): number;
  OVER: number;
  WAIT: number;
  create(canvas: HTMLCanvasElement, feel: () => null): Puppet;
  STRIDE: number;
}
const ENGINE = "/amr-live/live.js?v=fb-portrait-15", POSTER = "/amr-live/poster.webp?v=fb-portrait-15";
const drawings: Record<string, string> = {
  wave: "fb-hello", think: "fb-think", headphones: "am-music",
  lens: "fb-detail", highlight: "fb-highlight", note: "fb-note", noted: "fb-confirmed",
  quote: "fb-quote", nod: "fb-halfway", cheer: "fb-cheer", explain: "fb-detail",
};

/** For every part that was read, in turn. */
const THUMBS = ["am-thumb", "am-fist", "am-thumbs"];
let thumb = 0;

/** What he does with the text, by what is done with it. */
const ANSWERS: Record<string, string> = { term: "lens", highlighted: "highlight", noting: "note", noted: "noted", quoting: "quote", copied: "nod", shared: "cheer" };
/** Pixels of scrolling for two steps, and the most of them for one move of the page. */
const PACE = 190, LEAP = 0.16;
/** Pixels a millisecond from which he runs. */
const RUN = 1.7;
/** How long he waits for the drawings of a movement. Without them he does something alike on his joints. */
const PATIENCE = 260;
const WIDTH = 48, MARGIN = 10;
const LINES = "amr-lines-off";

interface Says { text: string; topic?: Topic; label?: string; walk?: boolean }

/**
 * Amr on a phone. There is no room for him beside the text, so he is small and walks along
 * the lower edge of the screen: how far he has come is how much has been read. While someone
 * reads on, only his head shows. Pressing him explains the part on the screen.
 */
export default function Trail({ ref, inText, section, items, parts, points, listening, onWalk }: {
  ref: Ref<Walker>;
  inText: boolean;
  section: number;
  items: TocItem[];
  parts: number;
  /** The article has key points. */
  points: boolean;
  listening: boolean;
  onWalk: () => void;
}) {
  const him = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLElement>(null);
  const [here, setHere] = useState(false);
  const [asked, setAsked] = useState(false);
  /** Standing up, and not only looking over the edge. */
  const [up, setUp] = useState(false);
  const [tag, setTag] = useState("");
  const [says, setSays] = useState<Says | null>(null);
  const rest = useRef("follow");
  const state = useRef({ y: 0, at: 0, way: 0, fast: 0, x: 0, still: false, moving: false, does: "" });
  const puppet = useRef<{ engine: Engine; figure: Puppet } | null>(null);
  const timers = useRef<{ clip?: number; stop?: number; down?: number; tag?: number }>({});
  const told = useRef(new Set<string>());
  /** Only what he was asked for last begins once its drawings are here. */
  const turns = useRef(0);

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
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      state.current.still = reduced.matches;
      if (reduced.matches) setAsked(false);
    };
    update();
    reduced.addEventListener("change", update);
    narrow.addEventListener("change", check);
    // The chat, where he can be hidden and called back, covers the page.
    window.addEventListener("amr:hidden", check);
    return () => {
      reduced.removeEventListener("change", update);
      narrow.removeEventListener("change", check);
      window.removeEventListener("amr:hidden", check);
    };
  }, []);

  const play = useCallback((name: string) => {
    const turn = ++turns.current;
    window.clearTimeout(timers.current.clip);
    const { engine, figure } = puppet.current ?? {}, { current: his } = state;
    his.does = name;
    if (!engine || !figure || his.still) return;
    const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    const clip = /2g|3g/.test(connection?.effectiveType ?? "") ? name : name === "approve" ? THUMBS[thumb++ % THUMBS.length] : drawings[name] ?? name;
    const start = () => {
      const ready = engine.ready(clip);
      const displayed = clip !== name && !ready ? "rest" : clip;
      const act = engine.timing(displayed);
      if (!act) return;
      if (displayed.startsWith("am-")) {
        const scene = engine.begin(displayed);
        const paint = () => {
          figure.show(displayed, scene.n - 1, { still: false, take: act.take });
          timers.current.clip = window.setTimeout(follow, engine.lasting(scene, act.times[scene.n - 1]));
        };
        const follow = () => {
          if (his.still) return;
          const n = engine.onward(scene);
          if (n === engine.OVER) play(rest.current);
          else if (n === engine.WAIT) timers.current.clip = window.setTimeout(follow, 80);
          else paint();
        };
        paint();
        return;
      }
      (function next(beat: number) {
        figure.show(displayed, beat, { still: false, take: act.take });
        if (displayed === "rest" || displayed === "follow") return;
        const after = beat + 1 < act.times.length ? beat + 1 : act.loop;
        timers.current.clip = window.setTimeout(() => {
          if (after >= 0 && !his.still) next(after);
          else if (name !== rest.current) play(rest.current);
        }, act.times[beat]);
      })(0);
    };
    // What he does all the time is mostly out of sight, so it is not worth a download on a phone.
    if (clip === "follow" || !engine.played(clip) || engine.ready(clip)) start();
    else void Promise.race([engine.prepare(clip), new Promise((done) => setTimeout(done, clip === name ? PATIENCE : 2400))]).then(() => {
      if (turns.current === turn && !his.moving && puppet.current?.figure === figure) start();
    });
  }, []);
  /** Stands up for a moment. */
  const rise = useCallback((time: number) => {
    setUp(true);
    window.clearTimeout(timers.current.down);
    timers.current.down = window.setTimeout(() => setUp(false), time);
  }, []);

  // One small picture of him until he can move, or for good where the browser can't do it.
  useEffect(() => {
    const box = picture.current;
    if (!asked || !here || !inText || !box || state.current.still) return;
    let gone = false;
    const canvas = document.createElement("canvas");
    void (import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ENGINE) as Promise<Engine>).then(async (engine) => {
      if (!await engine.open() || gone) return;
      const scale = Math.min(3, Math.max(2, devicePixelRatio || 1));
      canvas.width = WIDTH * scale;
      canvas.height = WIDTH * scale * 4 / 3;
      const figure = engine.create(canvas, () => null);
      puppet.current = { engine, figure };
      figure.run(!state.current.still);
      figure.show("rest", 0, { still: false });
      box.replaceChildren(canvas);
      box.dataset.live = "";
      play(state.current.does || rest.current);
    }).catch(() => {});
    return () => {
      gone = true;
      puppet.current?.figure.destroy();
      puppet.current = null;
      canvas.remove();
      delete box.dataset.live;
    };
  }, [asked, here, inText, play]);

  // His eyes go where the thumb was.
  useEffect(() => {
    if (!here || !inText) return;
    const look = (event: PointerEvent) => {
      if (state.current.still || him.current?.contains(event.target as Node)) return;
      puppet.current?.figure.look((event.clientX - state.current.x - WIDTH / 2) / (innerWidth * 0.45), (event.clientY - innerHeight) / (innerHeight * 0.7), 2.5);
    };
    window.addEventListener("pointerdown", look, { passive: true });
    return () => window.removeEventListener("pointerdown", look);
  }, [here, inText]);

  useImperativeHandle(ref, () => ({
    move(share) {
      if (!him.current || !asked || state.current.still) return;
      const now = performance.now(), { current: his } = state;
      his.x = MARGIN + share * (innerWidth - WIDTH - MARGIN * 2);
      him.current.style.transform = `translateX(${his.x.toFixed(1)}px)`;
      const moved = scrollY - his.y, speed = Math.abs(moved) / Math.max(8, now - his.at);
      his.y = scrollY;
      his.at = now;
      if (Math.abs(moved) < 1 || his.still) return;
      his.way += Math.min(LEAP, Math.abs(moved) / PACE);
      his.fast = speed > RUN ? his.fast + 1 : Math.max(0, his.fast - 0.5);
      window.clearTimeout(timers.current.clip);
      setSays(null);
      if (puppet.current) {
        puppet.current.figure.leftward(moved < 0);
        if (!his.moving) puppet.current.figure.show("walk", 0, { still: false });
        puppet.current.figure.walk(0, his.way * puppet.current.engine.STRIDE);
      }
      his.moving = true;
      window.clearTimeout(timers.current.stop);
      timers.current.stop = window.setTimeout(() => {
        const ran = his.fast > 8;
        his.fast = 0;
        his.moving = false;
        if (ran) rise(1700);
        play(ran ? "hot" : rest.current);
      }, 170);
    },
  }), [asked, play, rise]);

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
    rest.current = listening ? "headphones" : "follow";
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
    const hop = window.setTimeout(() => { if (!state.current.moving) play("approve"); }, 200);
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
        if (silent || !signal.terms.length && !parts) return false;
        rise(12_000);
        play("think");
        setSays(signal.terms.length ? { text: `Is this part hard going? I can explain ${named(signal.terms)}.`, label: "Explain it", topic: { on: "part", text: signal.text } }
          : { text: "Is this part hard going? I can walk you through it, one page at a time.", walk: true });
      }
      return false;
    });
  }, [here, inText, parts, play, rise]);

  useEffect(() => {
    if (!says) return;
    const timer = window.setTimeout(() => {
      setSays(null);
      play(rest.current);
    }, 9000 + says.text.length * 60);
    return () => window.clearTimeout(timer);
  }, [says, play]);

  function press() {
    if (!state.current.still) setAsked(true);
    // Someone who stops the page with a finger on him wants an answer, and not a walk that ends.
    window.clearTimeout(timers.current.stop);
    state.current.moving = false;
    if (says) {
      setSays(null);
      setUp(false);
      play(rest.current);
      return;
    }
    rise(60_000);
    play("explain");
    // The words on the screen that have an explanation, one after the other, and then the text itself.
    const seen = [...articleText()?.querySelectorAll<HTMLElement>(".rd-term") ?? []].filter((element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return bottom > 0 && top < innerHeight * 0.85;
    }).map((element) => termById.get(element.dataset.term ?? ""));
    const term = seen.find((other) => other && !told.current.has(other.id));
    if (term) {
      told.current.add(term.id);
      setSays({ text: `${term.name}: ${term.business}`, label: "Ask me more", topic: { on: "term", id: term.id } });
      return;
    }
    setSays({
      text: points && parts ? "Shall I tell you the key points, or walk you through the article?" : points ? "Shall I tell you the key points?" : parts ? "Shall I walk you through the article?" : "You are doing well.",
      ...(points && { label: "Key points", topic: { on: "article", what: "points" } }), walk: parts > 0,
    });
  }

  if (!here) return null;
  return (
    <div className="rd-trail" data-on={inText || undefined} data-up={up || !!says || undefined}>
      <button ref={him} type="button" aria-label="Amr, explain this part" aria-expanded={!!says} tabIndex={inText ? 0 : -1} onClick={press}>
        <i ref={picture} style={{ backgroundImage: `url(${POSTER})` }} />
        {tag && <span>{tag}</span>}
      </button>
      <div className="rd-trail-says" role="status" data-on={says ? "" : undefined}>
        {says && (
          <>
            <p>{says.text}</p>
            <div>
              {says.topic && <button type="button" className="rd-primary" onClick={() => {
                setSays(null);
                window._openMascotChat?.(says.topic);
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
