"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { rankVoices, sentences, wordAt } from "@/lib/reader/narration";
import type { Prefs } from "@/lib/reader/prefs";
import { articleText, bring, rangeAt, runsOf } from "./dom";

interface Line { block: Element; start: number; spoken: string }
export type NarrationStatus = "off" | "playing" | "paused";

/** Characters an English voice says in a second at normal speed. */
const PACE = 14.5;

/** A copy of a stretch of the text elsewhere on the page, which is marked along with it. */
export interface Copy { root: HTMLElement; start: number; end: number }

function paint(name: "rd-sentence" | "rd-word", ranges: (Range | null)[]) {
  if (typeof CSS === "undefined" || !CSS.highlights) return false;
  const found = ranges.filter((range) => range !== null);
  if (found.length) CSS.highlights.set(name, new Highlight(...found));
  else CSS.highlights.delete(name);
  return true;
}

/**
 * Reads the article aloud with the browser's own voices, one sentence at a time, and
 * marks the sentence and the word. The marks are painted with the CSS Custom Highlight
 * API, so the text itself, which highlights are anchored to, is never touched.
 */
export function useNarration(prefs: Prefs) {
  const [status, setStatus] = useState<NarrationStatus>("off");
  const [index, setIndex] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [failed, setFailed] = useState(false);
  const [supported, setSupported] = useState(false);

  // Engines report the end of a cancelled utterance too, some of them late. Only the
  // events of the current turn count.
  const turn = useRef(0);
  const place = useRef({ line: 0, letter: 0 });
  const script = useRef<Line[]>([]);
  const settings = useRef(prefs);
  // Chrome forgets the events of an utterance that nothing refers to.
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const touched = useRef(0);
  const copy = useRef<Copy | null>(null);
  const beat = useRef<(() => void) | null>(null);

  /** The words at two positions of the text, in the article and in the copy that is open. */
  const both = useCallback((from: number, to: number) => {
    const content = articleText(), other = copy.current;
    return [
      content && rangeAt(content, from, to),
      other && from >= other.start && to <= other.end ? rangeAt(other.root, from - other.start, to - other.start) : null,
    ];
  }, []);

  const clear = useCallback(() => {
    paint("rd-word", []);
    if (!paint("rd-sentence", [])) document.querySelectorAll(".rd-spoken").forEach((block) => block.classList.remove("rd-spoken"));
  }, []);

  const hush = useCallback(() => {
    turn.current++;
    current.current = null;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }, []);

  const stop = useCallback(() => {
    hush();
    clear();
    setStatus("off");
  }, [hush, clear]);

  const show = useCallback((line: Line) => {
    const ranges = both(line.start, line.start + line.spoken.length), range = ranges[0];
    clear();
    if (!paint("rd-sentence", ranges)) line.block.classList.add("rd-spoken");
    if (!range || copy.current || Date.now() - touched.current < 4000) return;
    // Follow the voice, unless the reader is looking around, and only when it leaves the middle of the screen.
    const { top, bottom } = range.getBoundingClientRect();
    if (top < innerHeight * 0.12 || bottom > innerHeight * 0.72) {
      const target = scrollY + top - innerHeight * 0.3;
      scrollTo({ top: target, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [both, clear]);

  const speak = useCallback(function speak(at: number, letter = 0) {
    const line = script.current[at];
    hush();
    if (!line) {
      clear();
      setStatus("off");
      return;
    }
    const mine = turn.current;
    place.current = { line: at, letter };
    setIndex(at);
    setStatus("playing");
    show(line);
    const words = new SpeechSynthesisUtterance(line.spoken.slice(letter));
    const { voice, rate } = settings.current;
    const ranked = rankVoices(speechSynthesis.getVoices());
    const chosen = ranked.find(({ voiceURI }) => voiceURI === voice) ?? ranked[0];
    words.lang = chosen?.lang ?? "en-US";
    if (chosen) words.voice = chosen;
    words.rate = rate ?? 1;
    words.onboundary = (event) => {
      if (turn.current !== mine || (event.name && event.name !== "word")) return;
      const [from, to] = wordAt(line.spoken, letter + event.charIndex);
      if (to <= from) return;
      place.current.letter = from;
      paint("rd-word", both(line.start + from, line.start + to));
      beat.current?.();
    };
    words.onend = () => {
      if (turn.current === mine) speak(at + 1);
    };
    words.onerror = () => {
      if (turn.current !== mine) return;
      stop();
      setFailed(true);
    };
    current.current = words;
    speechSynthesis.speak(words);
  }, [both, clear, hush, show, stop]);

  /**
   * Starts at a position in the text. Without one, at the first sentence on the screen,
   * or at the top for a reader who is still above the text.
   */
  const start = useCallback((from?: number) => {
    const content = articleText();
    if (!content) return;
    const script_ = runsOf(content).flatMap(({ block, start: first, text }) =>
      sentences(text).map(({ start: at, spoken }) => ({ block, start: first + at, spoken })));
    if (!script_.length) return;
    script.current = script_;
    setLines(script_);
    setFailed(false);
    touched.current = 0;
    const seen = from !== undefined ? script_.findIndex((line) => line.start + line.spoken.length > from)
      : content.getBoundingClientRect().top > 0 ? 0 : script_.findIndex((line) =>
      (rangeAt(content, line.start, line.start + line.spoken.length)?.getBoundingClientRect().top ?? 0) > 60);
    speak(Math.max(0, seen));
  }, [speak]);

  // Several mobile engines cannot pause, so a pause is a stop that remembers the word.
  const toggle = useCallback(() => {
    if (status === "off") start();
    else if (status === "paused") speak(place.current.line, place.current.letter);
    else {
      hush();
      setStatus("paused");
    }
  }, [status, start, speak, hush]);

  const jump = useCallback((by: number) => {
    const at = Math.min(script.current.length - 1, Math.max(0, place.current.line + by));
    speak(at);
  }, [speak]);

  /** Goes to a position in the text, and stays paused if it was. */
  const seek = useCallback((from: number) => {
    const at = script.current.findIndex((line) => line.start + line.spoken.length > from);
    if (at < 0) return;
    if (status === "playing") speak(at);
    else {
      place.current = { line: at, letter: 0 };
      setIndex(at);
    }
  }, [status, speak]);

  /** Marks the words in a copy of the text too, until it is taken away with null. */
  const follow = useCallback((next: Copy | null, onWord?: () => void) => {
    copy.current = next;
    beat.current = onWord ?? null;
    const line = script.current[place.current.line];
    if (next && line && current.current) paint("rd-sentence", both(line.start, line.start + line.spoken.length));
  }, [both]);

  const reveal = useCallback(() => {
    touched.current = 0;
    const line = script.current[place.current.line];
    if (line) bring(line.block, "center");
  }, []);

  useEffect(() => {
    const changed = settings.current.rate !== prefs.rate || settings.current.voice !== prefs.voice;
    settings.current = prefs;
    if (changed && current.current) speak(place.current.line, place.current.letter);
  }, [prefs, speak]);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    setSupported(true);
    const list = () => setVoices(rankVoices(speechSynthesis.getVoices()));
    list();
    // Safari has had speechSynthesis without it being an event target.
    speechSynthesis.addEventListener?.("voiceschanged", list);
    const looking = () => { touched.current = Date.now(); };
    addEventListener("wheel", looking, { passive: true });
    addEventListener("touchmove", looking, { passive: true });
    // Speech outlives the page in some browsers.
    addEventListener("pagehide", hush);
    return () => {
      speechSynthesis.removeEventListener?.("voiceschanged", list);
      removeEventListener("wheel", looking);
      removeEventListener("touchmove", looking);
      removeEventListener("pagehide", hush);
      hush();
      clear();
    };
  }, [hush, clear]);

  const left = lines.slice(index).reduce((sum, { spoken }) => sum + spoken.length, 0) / PACE / (prefs.rate ?? 1);
  return {
    status, supported, failed, voices, index, total: lines.length, secondsLeft: left,
    /** Where the sentence being read starts in the text. */
    offset: status === "off" ? -1 : lines[index]?.start ?? -1,
    start, toggle, stop, jump, seek, follow, reveal,
  };
}
export type Narration = ReturnType<typeof useNarration>;
