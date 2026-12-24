// The article's text as the browser has it. Everything here goes by offsets into
// `textContent`, because highlights split text nodes and offsets survive that.

export const articleText = () => document.querySelector<HTMLElement>(".rd-column > .lb-content");

/** Paragraphs, headings and lists, without the drawings placed between them. */
export const blocksOf = (content: HTMLElement) =>
  ([...content.children] as HTMLElement[]).filter((block) => !block.classList.contains("fb-vignette"));

export function offsetOf(content: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(content);
  range.setEnd(node, offset);
  return range.toString().length;
}

function* textNodes(root: Node): Generator<Text> {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) yield walker.currentNode as Text;
}

export function rangeAt(content: HTMLElement, start: number, end: number): Range | null {
  const range = document.createRange();
  let seen = 0, open = false;
  for (const node of textNodes(content)) {
    const next = seen + node.length;
    if (!open && next > start) {
      range.setStart(node, start - seen);
      open = true;
    }
    if (open && next >= end) {
      range.setEnd(node, end - seen);
      return range;
    }
    seen = next;
  }
  return null;
}

const BLOCK = "p,li,h2,h3,h4,h5,h6,blockquote,td,th,pre,.callout-title";

/** Stretches of text that belong to one paragraph, heading or list item, for reading aloud. */
export function runsOf(content: HTMLElement): { block: Element; start: number; text: string }[] {
  const runs: { block: Element; start: number; text: string }[] = [];
  let seen = 0;
  for (const node of textNodes(content)) {
    const block = node.parentElement?.closest(BLOCK);
    const last = runs.at(-1);
    if (block && content.contains(block) && !block.matches("pre") && !block.closest(".lb-footnotes")) {
      if (last?.block === block && last.start + last.text.length === seen) last.text += node.data;
      else runs.push({ block, start: seen, text: node.data });
    }
    seen += node.length;
  }
  return runs;
}

/** Wraps a passage in <mark>s, one for each piece of text, so that paragraphs stay paragraphs. */
export function mark(content: HTMLElement, start: number, end: number, id: string, color: string) {
  const pieces: [Text, number, number][] = [];
  let seen = 0;
  for (const node of textNodes(content)) {
    const from = Math.max(0, start - seen), to = Math.min(node.length, end - seen);
    if (from < to && node.data.slice(from, to).trim()) pieces.push([node, from, to]);
    seen += node.length;
    if (seen >= end) break;
  }
  pieces.forEach(([node, from, to], i) => {
    const piece = from ? node.splitText(from) : node;
    if (to - from < piece.length) piece.splitText(to - from);
    const element = document.createElement("mark");
    element.className = "rd-mark";
    element.dataset.color = color;
    element.dataset.id = id;
    // One stop for the keyboard, however many pieces there are.
    if (!i) element.tabIndex = 0;
    piece.replaceWith(element);
    element.append(piece);
  });
}

export const marksOf = (content: HTMLElement, id: string) =>
  [...content.querySelectorAll<HTMLElement>("mark.rd-mark")].filter((element) => element.dataset.id === id);

export function unmark(content: HTMLElement, id: string) {
  for (const element of marksOf(content, id)) {
    const parent = element.parentNode!;
    element.replaceWith(...element.childNodes);
    parent.normalize();
  }
}

/** Whether a click or key press on a term is meant for the highlight there: the highlight is no longer than the term, or it has the keyboard itself. */
export function takesTerm(event: Event, content: HTMLElement, term: Element): boolean {
  if (event instanceof KeyboardEvent && (event.target as Element).matches("mark.rd-mark")) return true;
  const id = (term.closest<HTMLElement>("mark.rd-mark") ?? term.querySelector<HTMLElement>("mark.rd-mark"))?.dataset.id;
  const words = id && marksOf(content, id).map((element) => element.textContent).join("").trim();
  return !!words && words.length <= (term.textContent ?? "").trim().length;
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function bring(element: Element, block: ScrollLogicalPosition = "start") {
  element.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block });
}

/** Copies text, also where the clipboard API is missing. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
