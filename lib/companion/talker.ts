// Gives Amr the words of an answer, one after the other.
import type { AmrController, Reaction } from "../../components/Mascot";
import { gestureFor, type Gesture } from "./gestures";
import { thingFor, type Thing } from "./things";

export interface Said {
  word: string;
  /** The sentence this word begins. */
  sentence?: string;
}

/** Words he says of an answer that is on the screen already. Nobody watches him finish a long one. */
const MOST = 48;

export function createTalker(answer: string) {
  const text = answer.replace(/[ \t]+/g, " ").trim(), words = [...text.matchAll(/\S+/g)].slice(0, MOST);
  let said = 0;
  return {
    next(): Said | null {
      if (said >= words.length) return null;
      const { 0: word, index } = words[said];
      const begins = !said || /[.!?:;؟](?:["”’)\]]*)$/.test(words[said - 1][0]) || text.slice(words[said - 1].index, index).includes("\n");
      const rest = text.slice(index), end = rest.search(/[.!?؟](?=\s|$)|\n/);
      said++;
      return begins ? { word, sentence: (end < 0 ? rest : rest.slice(0, end + 1)).trim() } : { word };
    },
    get done() { return said >= words.length; },
  };
}
export type Talker = ReturnType<typeof createTalker>;

type Speaker = Pick<AmrController, "react" | "speechReady" | "speak">;
const WORD_MS = 210;
const MAX_WAIT_MS = 5500;

/**
 * The answer is already visible. Hold its first word until the gesture gives way to the speaking face. That is an idea,
 * unless he is at the question itself (`begun`).
 */
export function animateReply(talker: Talker, current: () => Speaker | null, finish: () => void, begun = false) {
  let gesture: Gesture | undefined, thing: Thing | null = null, line = 0;
  let speaker = current(), cue: Reaction = "say-open";
  let deadline = 0;
  if (!begun) speaker?.react("idea");
  let timer = setTimeout(next, 4 * WORD_MS);

  function next() {
    const said = talker.next();
    if (!said) { finish(); return; }
    if (said.sentence) {
      const subject = thingFor(said.sentence, thing);
      if (subject && line % 2 === 0) {
        thing = subject;
        cue = `with-${thing}`;
      } else {
        gesture = gestureFor(said.sentence, line, gesture);
        cue = `say-${gesture}`;
      }
      line++;
      speaker = current();
      // Allow one startup wait if the script has not mounted a figure yet.
      if (line === 1 || speaker) deadline = Date.now() + MAX_WAIT_MS;
      speaker?.react(cue);
    }
    const word = said.word;
    // A new viewport can mount a different figure while this word is pending.
    // Bound the wait if loading stalls. The normal player signals readiness at the actual beat.
    function deliver() {
      const actor = current();
      if (speaker !== actor) {
        speaker = actor;
        speaker?.react(cue);
        deadline = Date.now() + MAX_WAIT_MS;
      }
      if ((!speaker || speaker.speechReady?.(cue) === false) && Date.now() < deadline) {
        timer = setTimeout(deliver, 24);
        return;
      }
      speaker?.speak?.(word);
      timer = setTimeout(next, WORD_MS);
    }
    deliver();
  }

  return () => {
    clearTimeout(timer);
    speaker?.speak?.();
  };
}
