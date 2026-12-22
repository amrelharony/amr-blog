// Articles read aloud ahead of time. scripts/record.py makes a sound file and a list of
// times for each article and keeps both in this repository's releases. Places in the
// text are counted in letters without the spaces between them, which stay the same
// however the page is laid out.

const RELEASES = "https://github.com/amrelharony/amr-blog/releases/download";

/**
 * A sentence: its first letter, the letter after its last, the seconds it is heard from
 * and to, and the seconds after its start at which each of its words begins, if known.
 */
export type RecordedLine = [from: number, to: number, at: number, until: number, words?: number[]];

export interface Recording {
  /** The voice's name, as readers see it. */
  voice: string;
  /** The fingerprint of what was recorded, from script(). */
  text: string;
  lines: RecordedLine[];
}

export interface PlacedLine { start: number; end: number; at: number; until: number; words?: number[] }

const SPACE = /\s/;

/** A short mark of a text that changes when any of its letters does (FNV-1a, two of them). */
export function fingerprint(text: string): string {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    if (SPACE.test(text[i])) continue;
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** A release holds at most 1,000 files, so the articles are spread over sixteen of them. */
export const releaseOf = (slug: string) => `voice-${parseInt(fingerprint(slug).slice(0, 8), 16) % 16}`;
export const recordingFile = (slug: string, kind: "mp3" | "json") => `${RELEASES}/${releaseOf(slug)}/${slug}.${kind}`;

/** How many letters come before each position of a text. */
export function lettersBefore(text: string): Uint32Array {
  const counts = new Uint32Array(text.length + 1);
  for (let i = 0; i < text.length; i++) counts[i + 1] = counts[i] + (SPACE.test(text[i]) ? 0 : 1);
  return counts;
}

/** The recorded sentences in the text of the page. */
export function placeLines(lines: readonly RecordedLine[], text: string): PlacedLine[] {
  const positions: number[] = [];
  for (let i = 0; i < text.length; i++) if (!SPACE.test(text[i])) positions.push(i);
  return lines.flatMap(([from, to, at, until, words]) =>
    to > from && to <= positions.length ? [{ start: positions[from], end: positions[to - 1] + 1, at, until, words }] : []);
}

/** How long a sign takes to say, next to a letter: figures are long words, and commas are pauses. */
const weight = (sign: string) => /\p{L}/u.test(sign) ? 1 : /\d/.test(sign) ? 3.2 : /[,;:—–]/.test(sign) ? 4 : 0.6;

/**
 * Where each word of a sentence starts, and when it is heard. When the voice did not
 * report its words, the sentence's time is spread over them by their length.
 */
export function wordTimes(spoken: string, { at, until, words }: Pick<PlacedLine, "at" | "until" | "words">): { index: number; at: number }[] {
  const found = [...spoken.matchAll(/\S+/g)];
  if (words?.length === found.length) return found.map(({ index }, i) => ({ index, at: at + words[i] }));
  const weights = found.map(([word]) => [...word].reduce((sum, sign) => sum + weight(sign), 0.6));
  const second = (until - at) / weights.reduce((sum, own) => sum + own, 0);
  let next = at;
  return found.map(({ index }, i) => {
    const start = next;
    next += weights[i] * second;
    return { index, at: start };
  });
}
