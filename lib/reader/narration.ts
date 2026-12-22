// Turns the text of a paragraph into sentences for the browser's speech engine.

export interface Sentence {
  /** Where the sentence stands in the paragraph's text. */
  start: number;
  end: number;
  /**
   * What is said: the same length as the written sentence, so that the engine's word
   * positions point at the written words. Signs and hashtags are silent spaces.
   */
  spoken: string;
}

const SILENT = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]|(?<=^|\s)#[\p{L}\p{N}_]+|https?:\/\/\S+/gu;
/** Engines stop without a word after some fifteen seconds of one utterance, so none gets that long. */
const LONGEST = 260;

/** A text with its signs and hashtags turned into as many spaces. */
export const blank = (text: string) => text.replace(SILENT, (found) => " ".repeat(found.length));
const says = (text: string) => /[\p{L}\p{N}]/u.test(text);

function bounds(text: string): number[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)].map((part) => part.index);
  }
  return [0, ...[...text.matchAll(/[.!?]["”’)]*\s+(?=[A-Z"“‘(])/g)].map((match) => match.index + match[0].length)];
}

/** Breaks an overlong sentence at a pause, or at a space if it has none. */
function* pieces(text: string, start: number, end: number): Generator<[number, number]> {
  while (end - start > LONGEST) {
    const part = text.slice(start, start + LONGEST);
    const pause = Math.max(part.lastIndexOf(", "), part.lastIndexOf("; "), part.lastIndexOf(": "), part.lastIndexOf("—"));
    const cut = pause > LONGEST / 3 ? pause + 1 : part.lastIndexOf(" ") > 0 ? part.lastIndexOf(" ") : LONGEST;
    yield [start, start + cut];
    start += cut;
  }
  yield [start, end];
}

export function sentences(text: string): Sentence[] {
  const quiet = blank(text);
  const starts = bounds(quiet);
  const out: Sentence[] = [];
  starts.forEach((from, i) => {
    for (const [a, b] of pieces(quiet, from, starts[i + 1] ?? text.length)) {
      const part = quiet.slice(a, b);
      if (!says(part)) continue;
      const lead = part.length - part.trimStart().length;
      const start = a + lead;
      const end = start + part.trim().length;
      // "Follow me on:" says nothing without the address after it, which is silent.
      if (quiet[end - 1] === ":" && /^\s*https?:\/\//.test(text.slice(end, b))) continue;
      out.push({ start, end, spoken: quiet.slice(start, end) });
    }
  });
  return out;
}

/** The word at a position, for engines that report where a word starts but not how long it is. */
export function wordAt(text: string, index: number): [number, number] {
  const rest = /^[\p{L}\p{N}\p{M}'’.,%$€£&-]+/u.exec(text.slice(index))?.[0].replace(/[.,'’-]+$/, "") ?? "";
  return [index, index + rest.length];
}

export interface Voice { name: string; lang: string; voiceURI: string; localService: boolean; default: boolean }

/** Men's names among the voices of Edge, Apple's systems, Chrome and Windows, and the codes Android uses. */
const MALE = /\b(?:andrew|brian|christopher|eric|guy|roger|steffan|ryan|thomas|william|liam|connor|prabhat|luke|wayne|mitchell|james|abeo|chilemba|elimu|sam|davis|tony|jason|jacob|brandon|aaron|alex|daniel|arthur|evan|nathan|tom|oliver|jamie|lee|gordon|rishi|david|mark|george|richard|sean|ravi|male)(?:multilingual)?\b|-x-(?:iol|iom|tpd|gbb|gbd|rjs)\b/i;
/** Voices made for fun or for very old machines. */
const ROBOTIC = /compact|espeak|eloquence|\b(?:fred|ralph|albert|junior|eddy|reed|rocko|grandpa|grandma|flo|sandy|shelley)\b/i;

export const isMale = ({ name, voiceURI }: Pick<Voice, "name" | "voiceURI">) => MALE.test(name) || MALE.test(voiceURI);

/**
 * English voices, the most natural ones first. The articles are Amr's, so a man reads
 * them: other voices are offered only on a device that has no man's voice.
 */
export function rankVoices<T extends Voice>(voices: readonly T[]): T[] {
  const score = ({ name, lang }: Voice) =>
    (/natural|neural|premium|enhanced|siri/i.test(name) ? 4 : 0) + (/google/i.test(name) ? 2 : 0) +
    (/multilingual/i.test(name) ? 1 : 0) + (/^en[-_]US/i.test(lang) ? 1 : 0) - (ROBOTIC.test(name) ? 9 : 0);
  const english = voices
    .filter(({ lang }) => /^en\b|^en[-_]/i.test(lang))
    .map((voice, i) => ({ voice, i, score: score(voice) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ voice }) => voice);
  const men = english.filter((voice) => isMale(voice) && !ROBOTIC.test(voice.name));
  return men.length ? men : english;
}
