// Highlights are stored as offsets into the article's text plus the words themselves.
// Articles get edited, so the words decide and the offsets only say where to look first.

export interface Passage {
  text: string;
  start: number;
  end: number;
}

/** The text without white space, with the position of every character that is left. */
function dense(text: string): { letters: string; at: number[] } {
  let letters = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) continue;
    letters += text[i];
    at.push(i);
  }
  return { letters, at };
}

/**
 * Where a passage stands in the article today, or null if its words are gone. White
 * space is ignored: a selection over two paragraphs has a line break that the
 * article's own text does not.
 */
export function locate(article: string, passage: Passage): { start: number; end: number } | null {
  const wanted = dense(passage.text).letters;
  if (!wanted) return null;
  const { start, end } = passage;
  if (dense(article.slice(start, end)).letters === wanted) return { start, end };
  const { letters, at } = dense(article);
  let best = -1;
  for (let i = letters.indexOf(wanted); i !== -1; i = letters.indexOf(wanted, i + 1)) {
    if (best === -1 || Math.abs(at[i] - start) < Math.abs(at[best] - start)) best = i;
  }
  return best === -1 ? null : { start: at[best], end: at[best + wanted.length - 1] + 1 };
}

/** One paragraph of plain words, cut at a word if it is too long. */
export function clip(text: string, most: number): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= most) return line;
  const cut = line.slice(0, most - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), most / 2)).replace(/[\s,;:.–—-]+$/, "")}…`;
}

const encode = (text: string) => encodeURIComponent(text).replace(/-/g, "%2D");

/** A link that opens the article at the passage, in browsers that know text fragments. */
export function passageUrl(url: string, text: string): string {
  // A fragment has to match within one paragraph at each end, so long passages use their first and last words.
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return url;
  const first = lines[0].split(/\s+/);
  const last = lines[lines.length - 1].split(/\s+/);
  const whole = lines.length === 1 && first.length <= 10;
  return `${url}#:~:text=${whole ? encode(first.join(" ")) : `${encode(first.slice(0, 5).join(" "))},${encode(last.slice(-5).join(" "))}`}`;
}

/** Highlights as Markdown, for a reader's own notes. */
export function passagesMarkdown(title: string, url: string, list: readonly { text: string; note?: string | null }[]): string {
  const quotes = list.map(({ text, note }) => {
    const quote = text.split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => `> ${line}`).join("\n>\n");
    return note ? `${quote}\n\n${note}` : quote;
  });
  return [`# ${title}`, url, ...quotes].join("\n\n") + "\n";
}
