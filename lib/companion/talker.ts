// Gives Amr the words of an answer, one after the other.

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
