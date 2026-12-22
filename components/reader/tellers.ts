// The two ways an article is read aloud: from its recording, and by the reader's own
// device. Both say the same lines and report the same things.
import { rankVoices, wordAt } from "@/lib/reader/narration";
import type { Prefs } from "@/lib/reader/prefs";
import { wordTimes } from "@/lib/reader/recording";

export interface Line {
  block: Element;
  /** Where the sentence starts in the article's text. */
  start: number;
  spoken: string;
  /** The seconds of the recording it is heard from and to. */
  at?: number;
  until?: number;
  words?: number[];
}

export interface Listener {
  onLine: (line: number) => void;
  /** A word of the line, from one letter to another. */
  onWord: (from: number, to: number) => void;
  onEnd: () => void;
  /** The device stopped it, for a call or another sound. */
  onPause: () => void;
  onFail: () => void;
}

export interface Teller {
  /** Goes on from a letter of a line. */
  tell: (line: number, letter: number) => void;
  hush: () => void;
  /** Takes over changed settings. */
  tune: (prefs: Prefs) => void;
}

/** The voices of the browser, one sentence at a time. */
export function deviceTeller(lines: Line[], prefs: Prefs, listener: Listener): Teller {
  // Engines report the end of a cancelled utterance too, some of them late. Only the
  // events of the current turn count.
  let turn = 0, place: [number, number] = [0, 0];
  // Chrome forgets the events of an utterance that nothing refers to.
  let current: SpeechSynthesisUtterance | null = null;

  const hush = () => {
    turn++;
    current = null;
    speechSynthesis.cancel();
  };
  const tell = (at: number, letter: number) => {
    hush();
    const line = lines[at];
    if (!line) {
      listener.onEnd();
      return;
    }
    const mine = turn;
    place = [at, letter];
    listener.onLine(at);
    const words = current = new SpeechSynthesisUtterance(line.spoken.slice(letter));
    const ranked = rankVoices(speechSynthesis.getVoices());
    const chosen = ranked.find(({ voiceURI }) => voiceURI === prefs.voice) ?? ranked[0];
    words.lang = chosen?.lang ?? "en-US";
    if (chosen) words.voice = chosen;
    words.rate = prefs.rate ?? 1;
    words.onboundary = (event) => {
      if (turn !== mine || (event.name && event.name !== "word")) return;
      const [from, to] = wordAt(line.spoken, letter + event.charIndex);
      if (to <= from) return;
      place = [at, from];
      listener.onWord(from, to);
    };
    words.onend = () => {
      if (turn === mine) tell(at + 1, 0);
    };
    words.onerror = () => {
      if (turn === mine) listener.onFail();
    };
    speechSynthesis.speak(words);
  };
  return {
    tell,
    hush,
    tune: (next) => {
      prefs = next;
      if (current) tell(...place);
    },
  };
}

/** The recording of the article. */
export function recordingTeller(url: string, lines: Required<Pick<Line, "at" | "until">>[] & Line[], prefs: Prefs, listener: Listener): Teller {
  const sound = new Audio();
  sound.preload = "auto";
  sound.src = url;
  let on = false, line = -1, word = -1, frame = 0, from = 0;
  let words: { index: number; at: number }[] = [];

  const follow = () => {
    if (!on) return;
    // Until it has got to where it was sent, it is still at the old place.
    const now = sound.seeking || sound.readyState < 2 ? from : sound.currentTime;
    const next = lines.findIndex(({ until }) => now < until);
    const at = next < 0 ? lines.length - 1 : next;
    if (at !== line) {
      line = at;
      word = -1;
      words = wordTimes(lines[at].spoken, lines[at]);
      listener.onLine(at);
    }
    const heard = words.findLastIndex((other) => other.at <= now + 0.03);
    if (heard !== word && heard >= 0) {
      word = heard;
      const [start, end] = wordAt(lines[at].spoken, words[heard].index);
      if (end > start) listener.onWord(start, end);
    }
  };
  // Frames stop on a locked phone, where the sound itself goes on reporting.
  const watch = () => {
    follow();
    frame = on ? requestAnimationFrame(watch) : 0;
  };
  const hush = () => {
    on = false;
    cancelAnimationFrame(frame);
    sound.pause();
  };
  const seek = () => {
    if (Math.abs(sound.currentTime - from) > 0.25) sound.currentTime = from;
  };
  sound.addEventListener("timeupdate", follow);
  // Safari forgets a place that it was sent to before it knew how long the sound is.
  sound.addEventListener("loadedmetadata", seek);
  sound.addEventListener("ended", () => {
    if (!on) return;
    hush();
    listener.onEnd();
  });
  sound.addEventListener("pause", () => {
    if (!on || sound.ended) return;
    hush();
    listener.onPause();
  });
  const fail = () => {
    if (!on) return;
    hush();
    listener.onFail();
  };
  sound.addEventListener("error", fail);

  return {
    tell: (at, letter) => {
      if (!lines[at]) {
        hush();
        listener.onEnd();
        return;
      }
      cancelAnimationFrame(frame);
      from = wordTimes(lines[at].spoken, lines[at]).findLast(({ index }) => index <= letter)?.at ?? lines[at].at;
      line = -1;
      on = true;
      sound.currentTime = from;
      sound.playbackRate = prefs.rate ?? 1;
      sound.play().catch((error: Error) => {
        // Being told to stop before it began is no failure.
        if (error.name !== "AbortError") fail();
      });
      watch();
    },
    hush,
    tune: (next) => {
      prefs = next;
      sound.playbackRate = prefs.rate ?? 1;
    },
  };
}
