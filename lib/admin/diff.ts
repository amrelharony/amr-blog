// What changed between two texts: paragraph by paragraph, and word by word where a
// paragraph was changed and not replaced.

export type Piece = { kind: "same" | "added" | "removed"; text: string };

/** Past this many insertions and deletions two pieces count as different throughout. */
const MOST_EDITS = 900;

/**
 * The shortest way from one list to the other (Myers), as a kept / removed / added mark per
 * step. Null when it takes more than `most` edits.
 */
function steps(a: readonly string[], b: readonly string[], most = MOST_EDITS): Piece["kind"][] | null {
  let lead = 0, tail = 0;
  while (lead < a.length && lead < b.length && a[lead] === b[lead]) lead++;
  while (tail < a.length - lead && tail < b.length - lead && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const n = a.length - lead - tail, m = b.length - lead - tail, max = Math.min(n + m, most);
  const middle: Piece["kind"][] = [];
  if (n && m) {
    const far = new Int32Array(2 * max + 3);
    const trace: Int32Array[] = [];
    let found = -1;
    search: for (let d = 0; d <= max; d++) {
      trace.push(far.slice(max + 1 - d, max + 2 + d));
      for (let k = -d; k <= d; k += 2) {
        const at = max + 1 + k;
        let x = k === -d || (k !== d && far[at - 1] < far[at + 1]) ? far[at + 1] : far[at - 1] + 1;
        while (x < n && x - k < m && a[lead + x] === b[lead + x - k]) x++;
        far[at] = x;
        if (x >= n && x - k >= m) { found = d; break search; }
      }
    }
    if (found < 0) return null;
    let x = n, y = m;
    for (let d = found; d > 0; d--) {
      // trace[d] holds the reach before round d, for the diagonals -d to d.
      const before = trace[d], k = x - y, down = k === -d || (k !== d && before[d + k - 1] < before[d + k + 1]);
      const from = down ? before[d + k + 1] : before[d + k - 1], k0 = down ? k + 1 : k - 1;
      while (x > from + (down ? 0 : 1) && y > from - k0 + (down ? 1 : 0)) { middle.push("same"); x--; y--; }
      middle.push(down ? "added" : "removed");
      x = from;
      y = from - k0;
    }
    while (x-- > 0) middle.push("same");
    middle.reverse();
  } else if (n + m > 0) for (let i = 0; i < n + m; i++) middle.push(n ? "removed" : "added");
  return [...Array<"same">(lead).fill("same"), ...middle, ...Array<"same">(tail).fill("same")];
}

/** Adds a piece, joined to the last one of its kind. What goes stands before what comes. */
function put(out: Piece[], kind: Piece["kind"], text: string) {
  if (!text) return;
  const last = out.at(-1), before = out.at(-2);
  if (last?.kind === kind) last.text += text;
  else if (kind === "removed" && last?.kind === "added") {
    if (before?.kind === "removed") before.text += text;
    else out.splice(-1, 0, { kind, text });
  } else out.push({ kind, text });
}

const WORDS = /\s+|[\p{L}\p{M}\p{N}_’']+|[^\s\p{L}\p{M}\p{N}_’']/gu;
const tokens = (text: string) => text.match(WORDS) ?? [];
const isWord = (t: string) => /[\p{L}\p{N}]/u.test(t);

/** One paragraph against the other, word by word; as a whole when little of it is left. */
function words(before: string, after: string): Piece[] {
  const whole: Piece[] = [{ kind: "removed", text: before }, { kind: "added", text: after }];
  const a = tokens(before), b = tokens(after), way = steps(a, b);
  if (!way) return whole;
  const parts: { kind: Piece["kind"]; text: string; words: number }[] = [];
  let i = 0, j = 0, kept = 0;
  for (const kind of way) {
    const text = kind === "added" ? b[j++] : a[i++], n = isWord(text) ? 1 : 0;
    if (kind === "same") { j++; kept += n; }
    const last = parts.at(-1);
    if (last?.kind === kind) { last.text += text; last.words += n; } else parts.push({ kind, text, words: n });
  }
  if (kept * 3 < Math.min(a.filter(isWord).length, b.filter(isWord).length)) return whole;
  // A space or a comma left standing between two changes only makes them harder to read.
  const joined: Piece[] = [];
  parts.forEach((p, n) => {
    const around = new Set(parts.slice(Math.max(0, n - 2), n + 3).map((x) => x.kind));
    const between = p.kind === "same" && !p.words && !p.text.includes("\n") && n > 0 && n < parts.length - 1;
    if (between && around.has("added") && around.has("removed")) { put(joined, "removed", p.text); put(joined, "added", p.text); } else put(joined, p.kind, p.text);
  });
  // Spaces that both sides of a change begin or end with did not change.
  const out: Piece[] = [];
  for (let n = 0; n < joined.length; n++) {
    const p = joined[n], q = joined[n + 1];
    if (p.kind !== "removed" || q?.kind !== "added") { put(out, p.kind, p.text); continue; }
    const edge = (side: RegExp) => { const x = p.text.match(side)![0], y = q.text.match(side)![0]; return x === y && x.length < Math.min(p.text.length, q.text.length) ? x : ""; };
    const lead = edge(/^\s*/), tail = edge(/\s*$/);
    put(out, "same", lead);
    for (const x of [p, q]) put(out, x.kind, x.text.slice(lead.length, x.text.length - tail.length));
    put(out, "same", tail);
    n++;
  }
  return out;
}

/** How much two paragraphs share, from 0 to 1. */
function likeness(a: Set<string>, b: Set<string>): number {
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return a.size + b.size ? (2 * both) / (a.size + b.size) : 0;
}
const bag = (text: string) => new Set(tokens(text.toLowerCase()).filter(isWord));

/** A stretch of changed paragraphs: those that belong together are compared by words. */
function changed(gone: string[], come: string[], out: Piece[]) {
  if (!gone.length || !come.length || gone.length * come.length > 40_000) {
    put(out, "removed", gone.join(""));
    put(out, "added", come.join(""));
    return;
  }
  const a = gone.map(bag), b = come.map(bag), wide = b.length + 1;
  // The pairs, in order, that are most alike together.
  const best = new Float64Array((a.length + 1) * wide), alike = new Float64Array(a.length * b.length);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    const l = a[i].size || b[j].size ? likeness(a[i], b[j]) : gone[i].trim() === come[j].trim() ? 1 : 0;
    alike[i * b.length + j] = l >= .35 ? l : 0;
    best[i * wide + j] = Math.max(best[(i + 1) * wide + j], best[i * wide + j + 1], alike[i * b.length + j] ? alike[i * b.length + j] + best[(i + 1) * wide + j + 1] : 0);
  }
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    const pair = alike[i * b.length + j];
    if (pair && best[i * wide + j] === pair + best[(i + 1) * wide + j + 1]) for (const p of words(gone[i++], come[j++])) put(out, p.kind, p.text);
    else if (best[(i + 1) * wide + j] >= best[i * wide + j + 1]) put(out, "removed", gone[i++]);
    else put(out, "added", come[j++]);
  }
  put(out, "removed", gone.slice(i).join(""));
  put(out, "added", come.slice(j).join(""));
}

const lines = (text: string) => text.match(/[^\n]*\n+|[^\n]+$/g) ?? [];

/**
 * The way from `before` to `after`. The "same" and "removed" pieces together are the first
 * text, "same" and "added" the second.
 */
export function diffText(before: string, after: string): Piece[] {
  const out: Piece[] = [];
  const a = lines(before.replace(/\r\n?/g, "\n")), b = lines(after.replace(/\r\n?/g, "\n"));
  const way = steps(a, b, 2000);
  if (!way) {
    changed(a, b, out);
    return out;
  }
  let i = 0, j = 0, gone: string[] = [], come: string[] = [];
  const settle = () => { changed(gone, come, out); gone = []; come = []; };
  for (const kind of way) {
    if (kind === "removed") gone.push(a[i++]);
    else if (kind === "added") come.push(b[j++]);
    else { settle(); put(out, "same", a[i++]); j++; }
  }
  settle();
  return out;
}

// ── For showing it ──

/** One paragraph on the screen, with the pieces in it. */
export type Paragraph = Piece[];
export type Fold = { fold: Paragraph[] } | { show: Paragraph };

/** The pieces sorted into paragraphs, blank lines left out. */
export function paragraphs(pieces: Piece[]): Paragraph[] {
  const all: Paragraph[] = [[]];
  for (const { kind, text } of pieces) text.split("\n").forEach((part, n) => {
    if (n) all.push([]);
    if (part) all.at(-1)!.push({ kind, text: part });
  });
  return all.filter((p) => p.some((x) => x.text.trim()));
}

/** Long unchanged stretches folded away, one paragraph beside each change left to find the place by. */
export function folded(all: Paragraph[], least = 3): Fold[] {
  const same = all.map((p) => p.every((x) => x.kind === "same"));
  const near = all.map((_, i) => !same[i] || (i > 0 && !same[i - 1]) || (i + 1 < all.length && !same[i + 1]));
  const out: Fold[] = [];
  for (let i = 0, j: number; i < all.length; i = j) {
    for (j = i; j < all.length && !near[j];) j++;
    if (j - i >= least) out.push({ fold: all.slice(i, j) });
    else for (const p of all.slice(i, j)) out.push({ show: p });
    if (j === i || j < all.length) out.push({ show: all[j++] });
  }
  return out;
}

/** How many words come and go. */
export function amounts(pieces: Piece[]): { added: number; removed: number } {
  const n = (kind: Piece["kind"]) => pieces.reduce((sum, p) => sum + (p.kind === kind ? tokens(p.text).filter(isWord).length : 0), 0);
  return { added: n("added"), removed: n("removed") };
}
