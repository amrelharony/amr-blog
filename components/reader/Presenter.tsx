"use client";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref, type RefObject } from "react";
import type { AmrController, Reaction } from "@/components/Mascot";
import { gestureFor, meaning, type Gesture } from "@/lib/companion/gestures";
import { onTellFirst } from "@/lib/companion/signals";
import { thingFor, type Thing } from "@/lib/companion/things";
import { named, type Topic } from "@/lib/companion/topics";
import { termById, termsIn } from "@/lib/reader/terms";
import { Icon } from "./icons";

export interface Speaker { speak: (word: string) => void }

interface Aside { text: string; topic?: Topic; label?: string }

/** What he answers with, for things done with the text of the page. */
const ANSWERS: Record<string, Reaction> = { term: "lens", highlighted: "highlight", noting: "note", noted: "noted", quoting: "quote", copied: "nod" };
/** Seconds without a page being turned before he asks, and how much longer than its reading time that has to be. */
const PATIENCE = 45, LONG = 2;
const LINES = "amr-lines-off";

function silent() {
  try { return localStorage.getItem(LINES) === "1"; } catch { return false; }
}
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * Amr beside the figure of a walk through. While the article is read aloud he says it, with
 * his mouth on the words and his hands on what they mean. Otherwise he reads along: he turns
 * the page with the reader, and shows what the new one is about. Pressing him explains it.
 */
export default function Presenter({ ref, title, kind, at, count, minutes, back, talking, saying, line, text, points, reads, onAsk }: {
  ref: Ref<Speaker>;
  title: string;
  kind: "cover" | "page" | "end";
  at: number;
  count: number;
  minutes: number;
  back: boolean;
  talking: boolean;
  /** The sentence being read, and its number. */
  saying: string;
  line: number;
  /** The text on the screen. */
  text: RefObject<HTMLElement | null>;
  /** Whether the article has key points, and whether it can be read aloud. */
  points: boolean;
  reads: boolean;
  onAsk: (topic: Topic) => void;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const amr = useRef<AmrController | null>(null);
  const hands = useRef<Gesture | undefined>(undefined);
  const holds = useRef<{ thing: Thing; line: number } | null>(null);
  const turned = useRef<number[]>([]);
  const seen = useRef<string | null>(null);
  const offered = useRef(false);
  const told = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const [aside, setAside] = useState<Aside | null>(null);

  useImperativeHandle(ref, () => ({
    speak(word) {
      // A recording can report the first word in the same tick as its start.
      // Give it a speaking face before React commits the sentence gesture.
      if (!talking && word) amr.current?.react("say-open", { narration: true });
      amr.current?.speak?.(word);
    },
  }), [talking]);
  const later = useCallback((wait: number, act: () => void) => { timers.current.push(window.setTimeout(act, wait)); }, []);
  const still = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useLayoutEffect(() => {
    if (!host.current || !window.AmrSprite) return;
    // The text is to the right of him, or below him on a phone.
    const sprite = window.AmrSprite.mount(host.current, {
      assets: "/amr/", site: "blog", inline: true, side: matchMedia("(max-width: 860px)").matches ? "right" : "left",
    });
    amr.current = sprite;
    return () => {
      sprite.destroy();
      amr.current = null;
    };
  }, []);

  // The page is another one.
  useEffect(() => {
    setAside(null);
    if (kind === "cover") {
      amr.current?.settle?.();
      amr.current?.react("wave");
      const about = thingFor(title);
      later(2300, () => amr.current?.react(about ? `with-${about}` : "say-open"));
    } else if (kind === "end") {
      amr.current?.settle?.();
      amr.current?.react("applaud");
      later(1900, () => amr.current?.react("cheer"));
      later(4600, () => amr.current?.react("say-open"));
    }
    return still;
  }, [kind, title, later, still]);

  // Without the voice he reads along.
  useEffect(() => {
    if (kind !== "page" || talking) return;
    const first = seen.current === null;
    const same = seen.current === String(at);
    seen.current = String(at);
    const sprite = amr.current;
    sprite?.settle?.("follow");
    if (first || same) sprite?.react(first ? "glasses" : "follow");
    else {
      const now = performance.now();
      turned.current = [...turned.current.filter((time) => now - time < 3200), now];
      if (turned.current.length >= 5) {
        sprite?.react("spin");
      } else {
        sprite?.react(back ? "leafback" : "leaf");
        // How it begins tells what it is about.
        const start = (text.current?.textContent ?? "").slice(0, 160);
        const thing = thingFor(start, holds.current?.thing), about = meaning(start, hands.current);
        if ((thing || about) && !back) {
          if (thing) holds.current = { thing, line: -9 };
          else hands.current = about ?? undefined;
          later(1300, () => amr.current?.react(thing ? `with-${thing}` : `say-${about!}`));
          later(4700, () => amr.current?.react("follow"));
        }
      }
    }
    // Someone who has gone for a coffee is not stuck, so there has to be a sign of life.
    let alive = performance.now(), waited = 0;
    const sign = () => { alive = performance.now(); };
    const patience = Math.max(PATIENCE, wordsOf(text.current?.textContent ?? "") / 200 * 60 * LONG);
    const watch = window.setInterval(() => {
      if (document.hidden || performance.now() - alive > 25_000) return;
      if (++waited < patience || offered.current || silent()) return;
      window.clearInterval(watch);
      const words = text.current?.textContent ?? "", terms = termsIn(words);
      if (!terms.length) return;
      offered.current = true;
      amr.current?.react("think");
      setAside({ text: `Is this page hard going? I can explain ${named(terms.map(({ name }) => name))}.`, label: "Explain it", topic: { on: "part", text: words } });
    }, 1000);
    for (const name of ["pointermove", "keydown", "touchstart"]) window.addEventListener(name, sign, { passive: true });
    return () => {
      still();
      window.clearInterval(watch);
      for (const name of ["pointermove", "keydown", "touchstart"]) window.removeEventListener(name, sign);
    };
  }, [kind, at, back, talking, text, later, still]);

  // With the voice he says it.
  useEffect(() => {
    if (!talking) {
      amr.current?.speak?.();
      return;
    }
    seen.current = String(at);
    amr.current?.settle?.();
    // An object for what the sentence is about, but not one for every sentence.
    const held = holds.current, rested = !held || Math.abs(line - held.line) > 1;
    const thing = rested ? thingFor(saying, held?.thing) : null;
    if (thing) {
      holds.current = { thing, line };
      amr.current?.react(`with-${thing}`, { narration: true });
    } else {
      hands.current = gestureFor(saying, line, hands.current);
      amr.current?.react(`say-${hands.current}`, { narration: true });
    }
    // A long sentence is not said with one gesture.
    let more = line;
    const timer = window.setInterval(() => {
      hands.current = gestureFor("", ++more, hands.current);
      amr.current?.react(`say-${hands.current}`, { narration: true });
    }, 3600);
    return () => window.clearInterval(timer);
    // The sentence decides, and a page that turns during one does not start it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talking, saying, line]);

  // What is done with the text of this page is for him, and not for the one on the page behind.
  useEffect(() => onTellFirst(({ type }) => {
    const answer = ANSWERS[type];
    if (!answer) return false;
    if (!talking) {
      still();
      amr.current?.react(answer);
    }
    return true;
  }), [talking, still]);

  useEffect(() => {
    if (!aside) return;
    const timer = window.setTimeout(() => setAside(null), 6000 + wordsOf(aside.text) * 420);
    return () => window.clearTimeout(timer);
  }, [aside]);

  function press() {
    if (aside) {
      setAside(null);
      return;
    }
    still();
    if (kind === "cover") {
      setAside({ text: `${count} ${count === 1 ? "page" : "pages"}, about ${minutes} min. I can read it to you, or we read it together.` });
      return;
    }
    if (kind === "end") {
      setAside(points ? { text: "Shall we go over the key points once more?", label: "Key points", topic: { on: "article", what: "points" } } : { text: "Thank you for reading along." });
      return;
    }
    if (!talking) amr.current?.react("explain");
    // The words of this page, one after the other.
    const terms = [...(text.current?.querySelectorAll<HTMLElement>(".rd-term") ?? [])].map((element) => termById.get(element.dataset.term ?? ""));
    const term = terms.find((other) => other && !told.current.has(other.id)) ?? terms[0];
    if (term) {
      told.current.add(term.id);
      setAside({ text: `${term.name}: ${term.business}`, label: "Ask me more", topic: { on: "term", id: term.id } });
    } else setAside({ text: reads && !talking ? "No terms to explain on this page. Press play and I’ll read it to you." : "No terms to explain on this page." });
  }

  return (
    <>
      <button type="button" className="rd-presenter" aria-label={kind === "page" ? "Amr, explain this page" : "Amr"} aria-expanded={!!aside} onClick={press}>
        <span ref={host} aria-hidden="true" />
      </button>
      <div className="rd-aside" role="status" data-on={aside ? "" : undefined}>
        {aside && (
          <>
            <p>{aside.text}</p>
            {aside.topic && <button type="button" className="rd-primary" onClick={() => onAsk(aside.topic!)}>{aside.label}</button>}
            <button type="button" className="rd-aside-close" aria-label="Close" onClick={() => setAside(null)}><Icon name="close" size={16} /></button>
          </>
        )}
      </div>
    </>
  );
}
