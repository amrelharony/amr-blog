// Splits an article into the pages of the walk through it (components/reader/Walk.tsx).

export interface Piece {
  /** 2 or 3 for a heading, 0 for anything else. */
  level: number;
  words: number;
}
export interface Card {
  /** Which part of the article it belongs to: 0 before the first section. */
  part: number;
  /** The blocks on it, from and up to but not including. */
  from: number;
  to: number;
}

/** About what fits a phone's screen in large type. */
const FULL = 75;
/** Less than this is not worth a page of its own. */
const SCRAP = 20;

/** Every section starts a page, and a long one takes several. */
export function cards(pieces: readonly Piece[]): Card[] {
  const out: (Card & { words: number })[] = [];
  let part = 0;
  // A heading stays with what it introduces.
  let bare = false;
  pieces.forEach(({ level, words }, i) => {
    const last = out.at(-1);
    if (level === 2) {
      part++;
      out.push({ part, from: i, to: i + 1, words });
      bare = true;
      return;
    }
    const full = last && last.words + words > FULL && last.words >= SCRAP;
    if (!last || (!bare && (full || (level === 3 && last.words >= FULL / 2)))) out.push({ part, from: i, to: i + 1, words });
    else {
      last.to = i + 1;
      last.words += words;
    }
    bare = level === 3 || (bare && !words);
  });
  // A line left over at the end of a section goes back to the page before it.
  for (let i = out.length - 1; i > 0; i--) {
    const [before, card] = [out[i - 1], out[i]];
    if (card.part !== before.part || card.words >= SCRAP || before.words + card.words > FULL * 1.5) continue;
    before.to = card.to;
    before.words += card.words;
    out.splice(i, 1);
  }
  return out.map(({ part: of, from, to }) => ({ part: of, from, to }));
}
