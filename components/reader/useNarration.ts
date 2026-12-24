"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { blank, rankVoices, sentences } from "@/lib/reader/narration";
import type { Prefs } from "@/lib/reader/prefs";
import { placeLines } from "@/lib/reader/recording";
import type { ArticleRecording } from "@/lib/queries/recording";
import { articleText, bring, rangeAt, runsOf } from "./dom";
import { deviceTeller, recordingTeller, type Line, type Teller } from "./tellers";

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

/** The article's sentences as they were recorded, or as the browser finds them. */
function linesOf(content: HTMLElement, recording: ArticleRecording | null): Line[] {
  const runs = runsOf(content);
  if (!recording) {
    return runs.flatMap(({ block, start: first, text }) =>
      sentences(text).map(({ start, spoken }) => ({ block, start: first + start, spoken })));
  }
  const text = content.textContent ?? "";
  return placeLines(recording.lines, text).flatMap(({ start, end, ...times }) => {
    const run = runs.findLast((other) => other.start <= start);
    return run ? [{ block: run.block, start, spoken: blank(text.slice(start, end)), ...times }] : [];
  });
}

/**
 * Reads the article aloud, from its recording or with the voices of the reader's own
 * device, and marks the sentence and the word. The marks are painted with the CSS Custom
 * Highlight API, so the text itself, which highlights are anchored to, is never touched.
 */
export function useNarration(prefs: Prefs, title: string, recording: ArticleRecording | null) {
  const [status, setStatus] = useState<NarrationStatus>("off");
  const [index, setIndex] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [failed, setFailed] = useState(false);
  const [speaks, setSpeaks] = useState(false);
  const [broken, setBroken] = useState(false);
  // A reader who chose a voice of their device gets that one.
  const recorded = recording && !broken && !prefs.voice ? recording : null;

  const teller = useRef<Teller | null>(null);
  const place = useRef({ line: 0, letter: 0 });
  const script = useRef<Line[]>([]);
  const settings = useRef(prefs);
  const playing = useRef(false);
  const touched = useRef(0);
  const copy = useRef<Copy | null>(null);
  const beat = useRef<((word: string) => void) | null>(null);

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
    playing.current = false;
    teller.current?.hush();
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

  const speak = useCallback((line: number, letter = 0) => {
    playing.current = true;
    setStatus("playing");
    teller.current?.tell(line, letter);
  }, []);

  /**
   * Starts at a position in the text. Without one, at the first sentence on the screen,
   * or at the top for a reader who is still above the text.
   */
  const begin = useCallback(function begin(source: ArticleRecording | null, from?: number) {
    const content = articleText();
    if (!content) return;
    const found = linesOf(content, source);
    if (!found.length) return;
    teller.current?.hush();
    const listener = {
      onLine: (at: number) => {
        place.current = { line: at, letter: 0 };
        setIndex(at);
        show(found[at]);
      },
      onWord: (start: number, end: number) => {
        const line = found[place.current.line];
        place.current.letter = start;
        paint("rd-word", both(line.start + start, line.start + end));
        beat.current?.(line.spoken.slice(start, end));
      },
      onEnd: stop,
      onPause: () => {
        playing.current = false;
        setStatus("paused");
      },
      onFail: () => {
        if (source) {
          // The device goes on from the same sentence.
          setBroken(true);
          if ("speechSynthesis" in window) begin(null, found[place.current.line].start);
          else stop();
          return;
        }
        stop();
        setFailed(true);
      },
    };
    teller.current = source
      ? recordingTeller(source.url, found as Required<Line>[], settings.current, listener)
      : deviceTeller(found, settings.current, listener);
    script.current = found;
    setLines(found);
    setFailed(false);
    touched.current = 0;
    const seen = from !== undefined ? found.findIndex((line) => line.start + line.spoken.length > from)
      : content.getBoundingClientRect().top > 0 ? 0 : found.findIndex((line) =>
      (rangeAt(content, line.start, line.start + line.spoken.length)?.getBoundingClientRect().top ?? 0) > 60);
    speak(Math.max(0, seen));
  }, [both, show, speak, stop]);
  const start = useCallback((from?: number) => begin(recorded, from), [begin, recorded]);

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
  const follow = useCallback((next: Copy | null, onWord?: (word: string) => void) => {
    copy.current = next;
    beat.current = onWord ?? null;
    const line = script.current[place.current.line];
    if (next && line && playing.current) paint("rd-sentence", both(line.start, line.start + line.spoken.length));
  }, [both]);

  const dismiss = useCallback(() => setFailed(false), []);

  const reveal = useCallback(() => {
    touched.current = 0;
    const line = script.current[place.current.line];
    if (line) bring(line.block, "center");
  }, []);

  useEffect(() => {
    const before = settings.current;
    settings.current = prefs;
    if (before.voice === prefs.voice) {
      if (before.rate !== prefs.rate) teller.current?.tune(prefs);
      return;
    }
    // Another voice goes on from the same sentence.
    const line = script.current[place.current.line];
    if (playing.current && line) begin(recorded, line.start);
    else stop();
  }, [prefs, recorded, begin, stop]);

  // The buttons on a locked screen, a headset or a keyboard.
  useEffect(() => {
    if (!recorded || status === "off" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({
      title, artist: "Amr Elharony", album: "Fintech Bilinguals",
      artwork: [{ src: "/profile.jpg", type: "image/jpeg" }],
    });
    const actions = { play: toggle, pause: toggle, previoustrack: () => jump(-1), nexttrack: () => jump(1), stop };
    const names = Object.keys(actions) as (keyof typeof actions)[];
    names.forEach((name) => session.setActionHandler(name, () => actions[name]()));
    return () => {
      names.forEach((name) => session.setActionHandler(name, null));
      session.metadata = null;
    };
  }, [recorded, status, title, toggle, jump, stop]);

  useEffect(() => {
    const speech = "speechSynthesis" in window ? speechSynthesis : null;
    setSpeaks(!!speech);
    const list = () => setVoices(rankVoices(speech?.getVoices() ?? []));
    list();
    // Safari has had speechSynthesis without it being an event target.
    speech?.addEventListener?.("voiceschanged", list);
    const looking = () => { touched.current = Date.now(); };
    addEventListener("wheel", looking, { passive: true });
    addEventListener("touchmove", looking, { passive: true });
    // Speech outlives the page in some browsers.
    const leave = () => {
      hush();
      // The page may come back as it was, with the Back button.
      setStatus((now) => now === "playing" ? "paused" : now);
    };
    addEventListener("pagehide", leave);
    return () => {
      speech?.removeEventListener?.("voiceschanged", list);
      removeEventListener("wheel", looking);
      removeEventListener("touchmove", looking);
      removeEventListener("pagehide", leave);
      hush();
      clear();
    };
  }, [hush, clear]);

  const now = lines[index], last = lines.at(-1);
  const left = last?.until !== undefined && now?.at !== undefined ? last.until - now.at
    : lines.slice(index).reduce((sum, { spoken }) => sum + spoken.length, 0) / PACE;
  return {
    status, supported: speaks || !!recorded, failed, voices, index, total: lines.length, secondsLeft: left / (prefs.rate ?? 1),
    /** The name of the recorded voice, if this article has one. */
    recordedBy: broken ? null : recording?.voice ?? null,
    /** Whether that is the one that reads. */
    recorded: !!recorded,
    /** The length of the recording in seconds, or 0. */
    length: recorded?.lines.at(-1)?.[3] ?? 0,
    /** Where the sentence being read starts in the text. */
    offset: status === "off" ? -1 : now?.start ?? -1,
    /** The sentence being read. */
    saying: now?.spoken ?? "",
    start, toggle, stop, jump, seek, follow, reveal, dismiss,
  };
}
export type Narration = ReturnType<typeof useNarration>;
