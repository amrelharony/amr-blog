// What the editor's buttons and keys do to the Markdown in the text field. Pure: each
// takes the text and the selection and answers with one replacement.

/** Replace value[from..to] by `text`, then select. */
export interface Edit { from: number; to: number; text: string; select: [number, number] }
export interface Heading { level: number; text: string; at: number }

export const applyEdit = (value: string, e: Edit): string => value.slice(0, e.from) + e.text + value.slice(e.to);

// ── Lines ──

const newline = (value: string) => (value.includes("\r\n") ? "\r\n" : "\n");
// lastIndexOf counts a start below zero as zero, so the first character needs a test of its own.
const lineStart = (value: string, at: number) => (at > 0 ? value.lastIndexOf("\n", at - 1) + 1 : 0);
const lineEnd = (value: string, at: number) => {
  const next = value.indexOf("\n", at);
  if (next < 0) return value.length;
  return next > at && value[next - 1] === "\r" ? next - 1 : next;
};

interface Line { at: number; text: string }

/** The lines a selection touches. One that ends at the start of a line leaves that line out. */
function linesOf(value: string, start: number, end: number): Line[] {
  const last = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const lines: Line[] = [];
  for (let at = lineStart(value, start); ;) {
    const stop = lineEnd(value, at), next = value.indexOf("\n", at);
    lines.push({ at, text: value.slice(at, stop) });
    if (next < 0 || next >= last) return lines;
    at = next + 1;
  }
}

/** The lines rewritten at their front, with the selection staying on the same words. */
function rewrite(value: string, lines: Line[], next: string[], start: number, end: number): Edit {
  let first = 0, last = lines.length - 1;
  while (first < last && lines[first].text === next[first]) first++;
  while (last > first && lines[last].text === next[last]) last--;
  let text = "";
  for (let i = first; i <= last; i++) {
    if (i > first) text += value.slice(lines[i - 1].at + lines[i - 1].text.length, lines[i].at);
    text += next[i];
  }
  const place = (at: number) => {
    let moved = 0;
    for (let i = 0; i < lines.length; i++) {
      const { at: from, text: old } = lines[i];
      if (at < from) break;
      const grown = next[i].length - old.length;
      if (at <= from + old.length) {
        let kept = 0;
        while (kept < Math.min(old.length, next[i].length) && old.at(-1 - kept) === next[i].at(-1 - kept)) kept++;
        return from + moved + (at - from < old.length - kept ? 0 : at - from + grown);
      }
      moved += grown;
    }
    return at + moved;
  };
  return { from: lines[first].at, to: lines[last].at + lines[last].text.length, text, select: [place(start), place(end)] };
}

interface Item {
  /** Quote marks before anything else. */
  quote: string;
  indent: string;
  /** "-", "3." or "" when the line is not a list item. */
  mark: string;
  /** Spaces after the mark. */
  gap: string;
  /** "[ ] " */
  box: string;
  text: string;
}

const RULE = /^\s*([-*_])[ \t]*(?:\1[ \t]*){2,}$/;

function read(line: string): Item {
  const quote = line.match(/^(?: {0,3}>[ \t]?)+/)?.[0] ?? "";
  const rest = line.slice(quote.length);
  const m = !RULE.test(rest) && rest.match(/^([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+|$)(\[[ xX]\](?:[ \t]+|$))?(.*)$/);
  if (m) return { quote, indent: m[1], mark: m[2], gap: m[3], box: m[4] ?? "", text: m[5] };
  const indent = rest.match(/^[ \t]*/)![0];
  return { quote, indent, mark: "", gap: "", box: "", text: rest.slice(indent.length) };
}
const write = (i: Item) => i.quote + i.indent + i.mark + i.gap + i.box + i.text;
const wide = (indent: string) => indent.replace(/\t/g, "    ").length;
const isNumber = (mark: string) => /^\d/.test(mark);
const numbers = (mark: string) => Number.parseInt(mark, 10);

/** Numbers that follow on from `next` in the list that goes on at `at`: the edit's new tail. */
function renumber(value: string, at: number, like: Item, next: number): { to: number; text: string } {
  let to = at, text = "", kept = at, blank = false;
  for (let from = at; from < value.length;) {
    const stop = lineEnd(value, from), line = value.slice(from, stop), item = read(line);
    const deep = wide(item.indent) - wide(like.indent);
    if (!item.text && !item.mark) blank = true;
    else if (deep < 0 || item.quote.trim() !== like.quote.trim() || (deep === 0 && !isNumber(item.mark) && (item.mark || blank))) break;
    else if (deep === 0 && item.mark) {
      if (item.mark.at(-1) !== like.mark.at(-1)) break;
      const mark = `${next++}${item.mark.at(-1)}`;
      if (mark !== item.mark) {
        text += value.slice(kept, from) + write({ ...item, mark });
        kept = to = stop;
      }
      blank = false;
    }
    const end = value.indexOf("\n", from);
    if (end < 0) break;
    from = end + 1;
  }
  return { to, text };
}

// ── Marks around words ──

const WORD = /[\p{L}\p{M}\p{N}_’'-]/u;
/** What a line starts with before its words: quote, list, checkbox, heading. */
const FRONT = /^(?:[ \t]*>)*[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?(?:\[[ xX]\][ \t]+)?(?:#{1,6}[ \t]+)?/;

/** Whether a run of `count` equal signs holds the mark: "***" is both bold and italic. */
const holds = (count: number, size: number, sign: string) =>
  sign === "*" || sign === "_" ? (size === 2 ? count >= 2 : count % 2 === 1) : count === size;

/** The runs of a sign in a text that can open or close: not escaped, not standing free between spaces. */
function runs(text: string, sign: string, size: number): { at: number; count: number }[] {
  const found: { at: number; count: number }[] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] !== sign) continue;
    const at = i;
    while (text[i + 1] === sign) i++;
    const free = /\s|^$/.test(text[at - 1] ?? "") && /\s|^$/.test(text[i + 1] ?? "");
    if (!free && holds(i + 1 - at, size, sign)) found.push({ at, count: i + 1 - at });
  }
  return found;
}

interface Span { from: number; to: number; core: [number, number]; on: boolean; inside: boolean }

/** How one stretch of a line stands to a mark: wrapped in it, part of a longer wrapped stretch, or bare. */
function look(value: string, start: number, end: number, mark: string): Span {
  const sign = mark[0], size = mark.length;
  let i = start, j = end;
  while (i < j && value[i] === sign) i++;
  while (j > i && value[j - 1] === sign) j--;
  let a = i, b = j;
  while (a > 0 && value[a - 1] === sign) a--;
  while (b < value.length && value[b] === sign) b++;
  const from = lineStart(value, start), line = value.slice(from, lineEnd(value, end));
  const all = runs(line, sign, size);
  const before = (place: number) => all.filter((r) => from + r.at < place).length;
  const within = all.some((r) => from + r.at >= i && from + r.at < j);
  const both = Math.min(i - a, b - j);
  const on = i < j && !within && before(a) % 2 === 0 && both >= size && holds(both, size, sign);
  const inside = !on && !within && before(i) % 2 === 1 && all.some((r) => from + r.at >= j);
  return { from: a, to: b, core: [i, j], on, inside };
}

/** A text without its own marks of this kind. */
function bare(text: string, mark: string): string {
  let out = "", kept = 0;
  const all = runs(text, mark[0], mark.length);
  for (const r of all.slice(0, all.length - (all.length % 2))) {
    out += text.slice(kept, r.at) + mark[0].repeat(r.count - mark.length);
    kept = r.at + r.count;
  }
  return out + text.slice(kept);
}

/**
 * Puts marks around the selection, or takes them off when they are there, inside the
 * selection or just outside it. Spaces at the edges stay out of the marks, as bold with a
 * space inside is not bold. Several lines are marked one by one. Without a selection it
 * works on the word the cursor is in, or leaves `placeholder` selected.
 */
export function wrap(value: string, start: number, end: number, before: string, after = before, placeholder = ""): Edit {
  if (before !== after || /[^*_~`=]/.test(before)) return wrapUnlike(value, start, end, before, after, placeholder);
  const size = before.length;
  // Pasted text has italic with "_" where it meets bold. The same button takes that off.
  if (before === "*" && /^_[^_\s]|^[^_\s][^\n]*_$/.test(value.slice(start, end) + (value[end] ?? "")) && look(value, start, end, "_").on) return wrap(value, start, end, "_");

  if (!value.slice(start, end).trim()) {
    let a = start, b = start;
    if (WORD.test(value[start - 1] ?? "") && WORD.test(value[start] ?? "")) {
      while (WORD.test(value[a - 1] ?? "") && value[a - 1] !== before[0]) a--;
      while (WORD.test(value[b] ?? "") && value[b] !== before[0]) b++;
    }
    if (b > a) {
      const e = wrap(value, a, b, before, after);
      const at = e.select[0] + Math.min(start - a, e.select[1] - e.select[0]);
      return { ...e, select: [at, at] };
    }
    const around = value.slice(start - size, start) === before && value.slice(start, start + size) === before;
    if (start >= size && around && value[start - size - 1] !== before[0] && value[start + size] !== before[0]) {
      return { from: start - size, to: start + size, text: "", select: [start - size, start - size] };
    }
    return { from: start, to: start, text: before + placeholder + before, select: [start + size, start + size + placeholder.length] };
  }

  const spans: Span[] = [];
  for (const line of linesOf(value, start, end)) {
    let a = Math.max(start, line.at + line.text.match(FRONT)![0].length), b = Math.min(end, line.at + line.text.length);
    while (a < b && /\s/.test(value[a])) a++;
    while (b > a && /\s/.test(value[b - 1])) b--;
    if (a < b) spans.push(look(value, a, b, before));
  }
  if (!spans.length) return { from: start, to: start, text: "", select: [start, end] };

  if (spans.length === 1 && spans[0].inside) {
    // Part of a longer stretch: that one closes before it and opens again after it.
    const [i, j] = spans[0].core, open = value.slice(0, i).match(/[ \t]*$/)![0], shut = value.slice(j).match(/^[ \t]*/)![0];
    const a = i - open.length, b = j + shut.length;
    const first = value.slice(a - size, a) === before, last = value.startsWith(before, b);
    const lead = first ? open : before + open;
    const from = first ? a - size : a;
    return { from, to: last ? b + size : b, text: lead + value.slice(i, j) + (last ? shut : shut + before), select: [from + lead.length, from + lead.length + j - i] };
  }

  const off = spans.every((s) => s.on), origin = spans[0].from;
  let text = "", kept = origin, first = 0, last = 0;
  for (const s of spans) {
    text += value.slice(kept, s.from);
    const words = off ? value.slice(s.from + size, s.to - size) : s.on ? value.slice(s.from, s.to) : bare(value.slice(s.from, s.to), before);
    const own = off || s.on ? 0 : size;
    // Signs of another mark at the edges stay outside the selection, so that it can be pressed off again.
    const edge = (side: RegExp) => words.match(side)![0].length;
    const lead = text.length + own + edge(new RegExp(`^\\${before[0]}*`));
    if (s === spans[0]) first = lead;
    text += own ? before + words + before : words;
    last = text.length - own - edge(new RegExp(`\\${before[0]}*$`));
    kept = s.to;
  }
  return { from: origin, to: kept, text, select: [origin + first, origin + last] };
}

/** Marks that open and close differently. */
function wrapUnlike(value: string, start: number, end: number, before: string, after: string, placeholder: string): Edit {
  let a = start, b = end;
  while (a < b && /\s/.test(value[a])) a++;
  while (b > a && /\s/.test(value[b - 1])) b--;
  const text = value.slice(a, b);
  if (text.length >= before.length + after.length && text.startsWith(before) && text.endsWith(after)) {
    const inner = text.slice(before.length, text.length - after.length);
    return { from: a, to: b, text: inner, select: [a, a + inner.length] };
  }
  if (value.slice(a - before.length, a) === before && a >= before.length && value.startsWith(after, b)) {
    return { from: a - before.length, to: b + after.length, text, select: [a - before.length, b - before.length] };
  }
  const inner = text || placeholder;
  return { from: a, to: b, text: before + inner + after, select: [a + before.length, a + before.length + inner.length] };
}

// ── Marks at the start of lines ──

const HEADING = /^#{1,6}(?:[ \t]+|$)/;

/**
 * Starts every selected line with `prefix`, or takes it off when all have it. A heading
 * replaces a heading of another level, and one kind of list another.
 */
export function linePrefix(value: string, start: number, end: number, prefix: string): Edit {
  const lines = linesOf(value, start, end), sign = prefix.trim();
  const full = lines.filter((l) => l.text.trim());
  const used = full.length ? full : lines;

  if (sign === ">") {
    const off = full.length > 0 && full.every((l) => /^ {0,3}>/.test(l.text));
    return rewrite(value, lines, lines.map(({ text }) => (off ? text.replace(/^ {0,3}>[ \t]?/, "") : text.trim() || lines.length === 1 ? prefix + text : ">")), start, end);
  }
  const box = sign.match(/^[-*+] (\[[ xX]\])$/);
  if (/^#{1,6}$/.test(sign)) {
    const off = full.length > 0 && full.every((l) => read(l.text).text.match(HEADING)?.[0].trim() === sign && !read(l.text).mark);
    return rewrite(value, lines, lines.map((l) => {
      if (!used.includes(l)) return l.text;
      const { quote, text } = read(l.text), words = text.replace(HEADING, "");
      return quote + (off ? "" : `${sign} `) + words;
    }), start, end);
  }
  if (box || /^[-*+]$/.test(sign)) {
    const has = (i: Item) => /^[-*+]$/.test(i.mark) && !!i.box === !!box;
    const off = full.length > 0 && full.every((l) => has(read(l.text)));
    return rewrite(value, lines, lines.map((l) => {
      if (!used.includes(l)) return l.text;
      const item = read(l.text), text = item.text.replace(HEADING, "");
      if (off) return item.quote + item.indent + text;
      return write({ ...item, text, mark: /^[-*+]$/.test(item.mark) ? item.mark : sign[0], gap: " ", box: box ? item.box || `${box[1]} ` : "" });
    }), start, end);
  }
  const off = full.length > 0 && full.every((l) => l.text.startsWith(prefix));
  return rewrite(value, lines, lines.map((l) => (!used.includes(l) ? l.text : off ? l.text.slice(prefix.length) : prefix + l.text)), start, end);
}

/** Numbers every selected line, going on from a list just above, or takes the numbers off. */
export function numbered(value: string, start: number, end: number): Edit {
  const lines = linesOf(value, start, end), full = lines.filter((l) => l.text.trim());
  const used = full.length ? full : lines;
  const off = full.length > 0 && full.every((l) => isNumber(read(l.text).mark));
  const above = lines[0].at > 0 ? read(value.slice(lineStart(value, lines[0].at - 1), lineEnd(value, lineStart(value, lines[0].at - 1)))) : null;
  const next = new Map<number, number>();
  if (above && isNumber(above.mark)) next.set(wide(above.indent), numbers(above.mark) + 1);
  return rewrite(value, lines, lines.map((l) => {
    if (!used.includes(l)) return l.text;
    const item = read(l.text), text = item.text.replace(HEADING, "");
    if (off) return item.quote + item.indent + text;
    const deep = wide(item.indent), n = next.get(deep) ?? 1;
    for (const k of next.keys()) if (k > deep) next.delete(k);
    next.set(deep, n + 1);
    return write({ ...item, text, mark: `${n}.`, gap: " ", box: item.box });
  }), start, end);
}

// ── Pieces put in ──

/**
 * Puts a block on lines of its own with a blank line around it. With nothing selected the
 * line the cursor is in stays whole and the block goes after it. `selectFrom` and
 * `selectTo` count inside the block; without them the cursor goes below it.
 */
export function insertBlock(value: string, start: number, end: number, block: string, selectFrom?: number, selectTo?: number): Edit {
  const nl = newline(value), fit = (s: string) => (nl === "\n" ? s : s.replace(/\r?\n/g, nl));
  let a = start, b = end;
  if (start === end && value.slice(lineStart(value, start), start).trim()) a = b = lineEnd(value, start);
  const head = value.slice(0, a).trimEnd(), blank = value.slice(b).match(/^(?:[ \t]*\r?\n)*(?:[ \t]*$)?/)![0];
  const from = head.length, to = b + (blank.length || value.slice(b).match(/^[ \t]*/)![0].length);
  const before = head ? nl + nl : "", text = before + fit(block) + nl + nl;
  const place = (n: number) => from + before.length + fit(block.slice(0, n)).length;
  return { from, to, text, select: selectFrom == null ? [from + text.length, from + text.length] : [place(selectFrom), place(selectTo ?? selectFrom)] };
}

const LINK = /(!?)\[((?:\\.|[^\]\\\n])*)\]\(((?:\\.|\([^()\n]*\)|[^()\\\n])*)\)/g;
const ADDRESS = /^(?:https?:\/\/|mailto:|www\.)\S+$/i;

/** An address that holds inside the round brackets of a link. */
export function address(url: string): string {
  let u = url.trim().replace(/\s/g, "%20");
  if (/^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i.test(u)) u = `mailto:${u}`;
  else if (!/^(?:[a-z][a-z\d+.-]*:|[/#?])/i.test(u)) u = `https://${u}`;
  let open = 0;
  for (const c of u) {
    if (c === "(") open++;
    else if (c === ")" && --open < 0) break;
  }
  return open ? u.replace(/\(/g, "%28").replace(/\)/g, "%29") : u;
}

/**
 * Makes the selection a link. Without `url` the address is left selected, to be typed or
 * pasted over; with it the cursor goes behind the link. In a link that is already there,
 * the address is what changes.
 */
export function link(value: string, start: number, end: number, url?: string): Edit {
  const to = url?.trim() ? address(url) : "";
  const from = lineStart(value, start), line = value.slice(from, lineEnd(value, end));
  for (const m of line.matchAll(LINK)) {
    const a = from + m.index, b = a + m[0].length;
    if (start < a || end > b || (start === end && (start === a || start === b))) continue;
    const at = b - 1 - m[3].length;
    return to ? { from: at, to: b - 1, text: to, select: [at + to.length + 1, at + to.length + 1] } : { from: at, to: at, text: "", select: [at, b - 1] };
  }
  let a = start, b = end;
  while (a < b && /\s/.test(value[a])) a++;
  while (b > a && /\s/.test(value[b - 1])) b--;
  if (a === b && WORD.test(value[a - 1] ?? "") && WORD.test(value[a] ?? "")) {
    while (WORD.test(value[a - 1] ?? "")) a--;
    while (WORD.test(value[b] ?? "")) b++;
  }
  const words = value.slice(a, b);
  // The selection is an address itself: what is missing are the words.
  if (!to && ADDRESS.test(words)) {
    const text = `[link text](${address(words)})`;
    return { from: a, to: b, text, select: [a + 1, a + 10] };
  }
  const open = words.replace(/\\./g, "").replace(/[^[\]]/g, "").replace(/\[\]/g, "");
  const label = !words ? "link text" : open ? words.replace(/(^|[^\\])([[\]])/g, "$1\\$2") : words;
  const goal = to || "https://", text = `[${label}](${goal})`;
  if (!words) return { from: a, to: b, text, select: [a + 1, a + 1 + label.length] };
  return { from: a, to: b, text, select: to ? [a + text.length, a + text.length] : [a + label.length + 3, a + label.length + 3 + goal.length] };
}

/**
 * A footnote at the cursor, or behind the word it is in, with the next number not in use.
 * Its note goes to the end, where the cursor then is. Notes need a blank line between
 * them: the site reads one note per paragraph.
 */
export function footnote(value: string, start: number): Edit {
  const nl = newline(value);
  const used = new Set([...value.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1])));
  let n = 1;
  while (used.has(n)) n++;
  let at = start;
  if (WORD.test(value[at - 1] ?? "")) while (WORD.test(value[at] ?? "")) at++;
  const text = `[^${n}]${value.slice(at).trimEnd()}${nl}${nl}[^${n}]: `;
  return { from: at, to: value.length, text, select: [at + text.length, at + text.length] };
}

// ── Keys ──

/** Whether a place is inside a fenced block of code. */
function inFence(value: string, at: number): boolean {
  let fence = "";
  for (const line of value.slice(0, lineStart(value, at)).split("\n")) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!m) continue;
    if (!fence) fence = m[1];
    else if (m[1][0] === fence[0] && m[1].length >= fence.length && !m[2].trim()) fence = "";
  }
  return !!fence;
}

/**
 * Enter inside a list or a quote starts the next item; on an empty one it steps out: a
 * nested item goes one level up, any other becomes a plain line. Null for a normal Enter.
 */
export function onEnter(value: string, start: number, end: number): Edit | null {
  const from = lineStart(value, start), line = value.slice(from, lineEnd(value, start));
  const item = read(line);
  if ((!item.mark && !item.quote) || inFence(value, start)) return null;
  const front = item.quote.length + (item.mark ? item.indent.length + item.mark.length + item.gap.length + item.box.length : 0);
  if (start - from < front && line.length > front) return null;
  const nl = newline(value);

  if (!item.text.trim() && start === end) {
    if (item.mark && wide(item.indent)) return onTab(value, start, end, true);
    // One quote mark less, or none of the list.
    const less = item.mark ? item.quote : item.quote.replace(/ {0,3}>[ \t]?$/, "");
    return { from, to: from + line.length, text: less, select: [from + less.length, from + less.length] };
  }
  let to = end;
  while (value[to] === " " || value[to] === "\t") to++;
  const next = item.mark
    ? item.quote + item.indent + (isNumber(item.mark) ? `${numbers(item.mark) + 1}${item.mark.at(-1)}` : item.mark) + (item.gap || " ") + (item.box ? "[ ] " : "")
    : item.quote;
  let text = nl + next;
  const at = start + text.length;
  if (isNumber(item.mark)) {
    const stop = lineEnd(value, to), below = value.indexOf("\n", stop);
    if (below >= 0) {
      const tail = renumber(value, below + 1, item, numbers(item.mark) + 2);
      if (tail.text) {
        text += value.slice(to, below + 1) + tail.text;
        to = tail.to;
      }
    }
  }
  return { from: start, to, text, select: [at, at] };
}

/** Tab moves list items a level in, and with `back` a level out, taking what hangs below them along. Null outside lists. */
export function onTab(value: string, start: number, end: number, back: boolean): Edit | null {
  const chosen = linesOf(value, start, end), items = chosen.map((l) => read(l.text));
  const lead = items.findIndex((i) => i.mark);
  if (lead < 0 || items.slice(0, lead).some((i) => i.text) || inFence(value, start)) return null;
  const head = items[lead], deep = wide(head.indent);
  const stay: Edit = { from: start, to: start, text: "", select: [start, end] };

  // The item to go under: the nearest above that is no deeper; or, going out, the nearest that is less deep.
  let above: Item | null = null;
  for (let at = chosen[lead].at; at > 0;) {
    at = lineStart(value, at - 1);
    const line = read(value.slice(at, lineEnd(value, at)));
    if (!line.mark && !line.text) continue;
    if (line.quote.trim() !== head.quote.trim() || (!line.mark && !wide(line.indent))) break;
    if (line.mark && (back ? wide(line.indent) < deep : wide(line.indent) <= deep)) { above = line; break; }
  }
  if (back ? !deep : !above || wide(above.indent) < deep) return stay;
  const goal = back ? (above ? wide(above.indent) : 0) : deep + above!.mark.length + Math.max(1, Math.min(4, above!.gap.length));
  const move = goal - deep;

  // What hangs below the last chosen item comes along; the rest of the list gets its numbers right.
  const all = [...chosen], floor = wide(items.findLast((i) => i.mark)!.indent);
  const parsed = [...items];
  let along = true, moving = chosen.length;
  for (let at = value.indexOf("\n", chosen.at(-1)!.at + chosen.at(-1)!.text.length); at >= 0 && at + 1 < value.length; at = value.indexOf("\n", at + 1)) {
    const text = value.slice(at + 1, Math.max(at + 1, lineEnd(value, at + 1))), line = read(text);
    const empty = !line.mark && !line.text;
    if (!empty && (line.quote.trim() !== head.quote.trim() || (!line.mark && !wide(line.indent)))) break;
    if (!empty && wide(line.indent) <= floor) along = false;
    all.push({ at: at + 1, text });
    parsed.push(line);
    if (along && !empty) moving = all.length;
  }
  for (let i = lead; i < moving; i++) {
    const p = parsed[i];
    if (p.mark || p.text) parsed[i] = { ...p, indent: " ".repeat(Math.max(0, wide(p.indent) + move)) };
  }

  // Count again from the top of the list, each level for itself.
  const levels: { deep: number; next: number }[] = [];
  const up: Item[] = [];
  for (let at = chosen[lead].at; at > 0;) {
    at = lineStart(value, at - 1);
    const line = read(value.slice(at, lineEnd(value, at)));
    if (!line.mark && !line.text) continue;
    if (line.quote.trim() !== head.quote.trim() || (!line.mark && !wide(line.indent))) break;
    up.unshift(line);
  }
  const count = (p: Item, fix: boolean): Item => {
    if (!p.mark) return p;
    const at = wide(p.indent);
    while (levels.length && levels.at(-1)!.deep > at) levels.pop();
    let level = levels.at(-1);
    if (level?.deep !== at) levels.push(level = { deep: at, next: isNumber(p.mark) ? (fix && levels.length ? 1 : numbers(p.mark)) : 1 });
    if (!isNumber(p.mark)) return p;
    const n = fix ? level!.next : numbers(p.mark);
    level!.next = n + 1;
    return fix ? { ...p, mark: `${n}${p.mark.at(-1)}` } : p;
  };
  up.forEach((p) => count(p, false));
  return rewrite(value, all, parsed.map((p, i) => (i < lead ? all[i].text : write(count(p, true)))), start, end);
}

// ── Reading ──

const plain = (md: string) => md
  .replace(/!?\[((?:\\.|[^\]\\])*)\]\([^)]*\)/g, "$1")
  .replace(/\[\^\w+\]/g, "")
  .replace(/(`+)(.+?)\1/g, "$2")
  .replace(/(\*{1,3}|~~)(?=\S)(.+?)(?<=\S)\1/g, "$2")
  .replace(/(?<![\p{L}\p{N}])(_{1,3})(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}])/gu, "$2")
  .replace(/\\([!-/:-@[-`{-~])/g, "$1")
  .replace(/\s+/g, " ").trim();

/** The headings in order, in plain words, each with the place its line starts. Code is not read. */
export function headings(value: string): Heading[] {
  const found: Heading[] = [];
  let fence = "", above: { at: number; text: string } | null = null;
  for (let at = 0; at <= value.length;) {
    const next = value.indexOf("\n", at), line = value.slice(at, next < 0 ? value.length : next).replace(/\r$/, "");
    const f = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/), under = line.match(/^ {0,3}(=+|-+)[ \t]*$/);
    const m = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !f[2].trim()) fence = "";
      above = null;
    } else if (f) {
      fence = f[1];
      above = null;
    } else if (m) {
      if (plain(m[2] ?? "")) found.push({ level: m[1].length, text: plain(m[2]), at });
      above = null;
    } else if (under && above) {
      // A line underlined with === or --- is a heading too.
      found.push({ level: under[1][0] === "=" ? 1 : 2, text: plain(above.text), at: above.at });
      above = null;
    } else {
      const words = read(line);
      above = line.trim() && !words.mark && !words.quote && !/^(?: {4}|\t)/.test(line) && !/^\s*\|/.test(line) ? above ? { at: above.at, text: `${above.text} ${line}` } : { at, text: line } : null;
    }
    if (next < 0) break;
    at = next + 1;
  }
  return found;
}

/** Trimmed, without blanks and without repeats, whatever their capitals. The first spelling stays. */
export function tidyTags(tags: string[]): string[] {
  const seen = new Map<string, string>();
  for (const tag of tags) {
    const t = tag.replace(/\s+/g, " ").trim();
    if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  }
  return [...seen.values()];
}
