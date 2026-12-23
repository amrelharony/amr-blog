// Turns an answer that arrives piece by piece into words he can say one after the other.

export interface Said {
  word: string;
  /** The sentence this word begins. */
  sentence?: string;
}

/** What is said of Markdown: the words, without the signs and addresses. */
export function spoken(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^\s*(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm, "")
    .replace(/[*_`~|]+/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Words of a sentence he wants to have before he begins it, to know what it is about. */
const AHEAD = 6;
/** Words he may be behind once the whole answer is on the screen. Nobody watches him finish a long one. */
const BEHIND = 16;

export function createTalker() {
  let text = "", said = 0, whole = false;
  const words = () => [...text.matchAll(/\S+/g)];
  return {
    /** All of the answer so far. */
    hear(markdown: string, finished = false) {
      text = spoken(markdown);
      whole = finished;
      if (whole) said = Math.max(said, words().length - BEHIND);
    },
    next(): Said | null {
      const all = words();
      // The last word may still be growing.
      if (said >= all.length - (whole ? 0 : 1)) return null;
      const { 0: word, index } = all[said];
      const begins = !said || /[.!?:;؟](?:["”’)\]]*)$/.test(all[said - 1][0]) || text.slice(all[said - 1].index, index).includes("\n");
      const rest = text.slice(index), end = rest.search(/[.!?؟](?=\s|$)|\n/);
      if (begins && !whole && end < 0 && all.length - said < AHEAD) return null;
      said++;
      return begins ? { word, sentence: (end < 0 ? rest : rest.slice(0, end + 1)).trim() } : { word };
    },
    get done() { return whole && said >= words().length; },
  };
}
export type Talker = ReturnType<typeof createTalker>;
