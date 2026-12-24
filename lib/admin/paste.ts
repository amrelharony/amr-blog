// What was copied in Word, Google Docs, LinkedIn or on a web page, as Markdown. Only what
// an article can hold comes through: no colours, sizes, pictures or HTML.
import { parseDocument } from "htmlparser2";
import { address } from "./editing";

type Node = ReturnType<typeof parseDocument>["children"][number];
type Tag = Extract<Node, { attribs: unknown }>;

interface Look { bold: boolean; italic: boolean; strike: boolean; code: boolean; high: "" | "sup" | "sub"; lines: boolean; href: string }
interface Run extends Pick<Look, "bold" | "italic" | "strike" | "code" | "href"> { text: string; /** Markdown already. */ done?: boolean }
type Block =
  | { kind: "text"; text: string; /** Markdown already, not to be touched. */ asIs?: boolean }
  | { kind: "heading"; level: number; text: string }
  | { kind: "item"; level: number; ordered: boolean; n?: number; box?: string; blocks: Block[]; /** Numbered by hand, as it stood. */ typed?: string }
  | { kind: "quote"; blocks: Block[]; loose: boolean }
  | { kind: "code"; text: string; lang: string }
  | { kind: "table"; rows: string[][]; align: string[] }
  | { kind: "note"; id: string; text: string }
  | { kind: "rule" };

const PLAIN: Look = { bold: false, italic: false, strike: false, code: false, high: "", lines: false, href: "" };
const SKIP = new Set("script style noscript head title meta link template svg math img picture source video audio iframe object embed canvas button input select textarea xml".split(" "));
const BLOCKS = new Set("p div section article main header footer aside nav address center figure figcaption form fieldset details summary dl dt dd ul ol li table caption thead tbody tfoot tr td th blockquote pre hr h1 h2 h3 h4 h5 h6 body html".split(" "));

// ── Reading a tag ──

const isTag = (n: Node): n is Tag => "attribs" in n;
const css = (el: Tag): Map<string, string> => new Map((el.attribs.style ?? "").split(";").map((s) => {
  const at = s.indexOf(":");
  return [s.slice(0, at).trim().toLowerCase(), s.slice(at + 1).trim().toLowerCase()];
}));
const hasClass = (el: Tag, name: RegExp) => (el.attribs.class ?? "").split(/\s+/).some((c) => name.test(c));

/** What a reader of the page did not see either, and the remarks and struck-out changes of a Word review. */
function hidden(el: Tag, style: Map<string, string>): boolean {
  if (SKIP.has(el.name) || /^[vm]:/.test(el.name)) return true;
  if ("hidden" in el.attribs || el.attribs["aria-hidden"] === "true") return true;
  if (style.get("display") === "none" || style.get("visibility") === "hidden" || style.get("mso-hide") === "all") return true;
  if (/^comment/.test(style.get("mso-element") ?? "") || hasClass(el, /^(?:visually-hidden|sr-only|msocom\w+|MsoComment\w+|msoDel)$/i)) return true;
  return el.name === "del" && ("cite" in el.attribs || "datetime" in el.attribs);
}

/** The text as it is, for code. */
function raw(nodes: Node[]): string {
  return nodes.map((n) => {
    if (n.type === "text") return n.data;
    if (!isTag(n) || hidden(n, css(n))) return "";
    return n.name === "br" ? "\n" : raw(n.children);
  }).join("");
}
function find(nodes: Node[], test: (el: Tag) => boolean): Tag | null {
  for (const n of nodes) {
    if (!isTag(n)) continue;
    const hit = test(n) ? n : find(n.children, test);
    if (hit) return hit;
  }
  return null;
}

// ── Addresses ──

const TRACKERS = /^(?:utm_\w+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|igshid|igsh|mc_cid|mc_eid|mkt_tok|_hsenc|_hsmi|trk|trkInfo|trackingId|lipi|licu|midToken|midSig|trkEmail|miniProfileUrn|rcm|ref_src|ref_url)$/i;

/** Where a link really goes, or "" when it goes nowhere outside the page it was copied from. */
export function cleanAddress(href: string): string {
  let url = href.trim();
  for (let i = 0; i < 3; i++) {
    let u: URL;
    try { u = new URL(url); } catch { return ""; }
    if (!/^(?:https?|mailto|tel):$/.test(u.protocol)) return "";
    const inside = /(?:^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === "/url" ? u.searchParams.get("q") ?? u.searchParams.get("url")
      : /(?:^|\.)linkedin\.com$/.test(u.hostname) && /^\/(?:redir\/redirect|safety\/go)/.test(u.pathname) ? u.searchParams.get("url")
        : /^lm?\.facebook\.com$/.test(u.hostname) ? u.searchParams.get("u")
          : /\.safelinks\.protection\.outlook\.com$/.test(u.hostname) ? u.searchParams.get("url") : null;
    if (!inside) {
      // A topic on LinkedIn is a word there, not a source.
      if (/(?:^|\.)linkedin\.com$/.test(u.hostname) && /^\/(?:feed\/hashtag|search\/results)/.test(u.pathname)) return "";
      break;
    }
    url = inside;
  }
  const [rest, hash] = url.split(/(?=#)/, 2), at = rest.indexOf("?");
  if (at >= 0) {
    const kept = rest.slice(at + 1).split("&").filter((p) => p && !TRACKERS.test(p.split("=")[0]));
    url = rest.slice(0, at) + (kept.length ? `?${kept.join("&")}` : "") + (hash ?? "");
  }
  return address(url);
}

// ── Words ──

const ADDRESS = /(?:https?:\/\/|www\.)[^\s<>]+/gi;
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ", SUB = "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙ", FLAT = "0123456789+-=()n";

/** Puts a backslash before signs that would turn into Markdown, and only before those. */
function escaper(runs: Run[]): (text: string) => string {
  const words = runs.map((r) => (r.code || r.done ? "" : r.text)).join("").replace(ADDRESS, "");
  const some = (key: "bold" | "italic" | "strike" | "href") => runs.some((r) => r[key]);
  const many = (sign: RegExp) => (words.match(sign)?.length ?? 0) > 1;
  // A sign can only open or close something where it touches a word, or a mark beside it.
  const touching = (sign: string, edge = "") => new RegExp(`\\${sign}(?=\\S${edge && "|$"})|(?<=\\S${edge && "|^"})\\${sign}`, "g");
  const line = /(?<![\p{L}\p{N}])_(?=\S|$)|(?<=\S|^)_(?![\p{L}\p{N}])/gu;
  const rules: [RegExp, string][] = [
    [/\\(?=[!-/:-@[-`{-~]|$)/g, "\\\\"],
    [/&(?=#?\w+;)/g, "\\&"],
    [/<(?=[a-z/!?]|$)/gi, "\\<"],
    [/\[(?=[^\]]*\]\()/g, "\\["],
  ];
  if (some("bold") || some("italic")) rules.push([touching("*", "too"), "\\*"]);
  else if (many(touching("*"))) rules.push([touching("*"), "\\*"]);
  if (some("strike")) rules.push([touching("~", "too"), "\\~"]);
  else if (many(touching("~"))) rules.push([touching("~"), "\\~"]);
  if (some("italic") || many(line)) rules.push([line, "\\_"]);
  if (some("href") || many(/`/g)) rules.push([/`/g, "\\`"]);
  const fix = (text: string) => rules.reduce((t, [sign, to]) => t.replace(sign, () => to), text);
  return (text) => {
    let out = "", at = 0;
    for (const m of text.matchAll(ADDRESS)) {
      out += fix(text.slice(at, m.index)) + m[0];
      at = m.index + m[0].length;
    }
    return out + fix(text.slice(at));
  };
}

const LETTER = /[^\s\p{P}\p{S}]/u;
const first = (text: string) => text.match(/^[\s\S]/u)?.[0] ?? "";
const last = (text: string) => text.match(/[\s\S]$/u)?.[0] ?? "";
/** Marked, which renders the site, takes an emoji beside a mark for a letter. */
const touches = (sign: string) => LETTER.test(sign) || sign.length > 1;

/**
 * Marks around words, or null where the site would show the stars themselves: beside
 * another mark, or with a sign at the edge that a letter touches. Spaces go outside, and so
 * does the colon of "Note:" when a letter follows it at once.
 */
function around(inner: string, mark: string, before: string, after: string): string | null {
  const lead = inner.match(/^\s*/)![0];
  let words = inner.trim(), tail = inner.slice(lead.length + words.length);
  if (!/[\p{L}\p{N}]/u.test(words) || (!lead && before === mark[0])) return null;
  if (!tail && touches(after)) {
    const signs = words.match(/(?<!\\)[.,:;!?…"”’]+$/)?.[0] ?? "";
    words = words.slice(0, words.length - signs.length);
    tail = signs;
    if (!LETTER.test(last(words))) return null;
  }
  if (!lead && touches(before) && !LETTER.test(first(words))) return null;
  return lead + mark + words + mark + tail;
}

// Italic is written with "_" where it meets bold: "***a* b**" is more than the site can read.
const MARKS = { bold: "**", italic: "*", strike: "~~", href: "" } as const;
type Key = keyof typeof MARKS;
const KEYS = Object.keys(MARKS) as Key[];

/** A stretch that has to stay in one piece is bold as a whole or not at all. */
function evenOut(runs: Run[], same: (a: Run, b: Run) => boolean) {
  for (let i = 0, j: number; i < runs.length; i = j) {
    for (j = i + 1; j < runs.length && same(runs[i], runs[j]);) j++;
    const part = runs.slice(i, j);
    for (const key of ["bold", "italic", "strike"] as const) {
      const all = part.every((r) => r[key] || !r.text.trim());
      if (part.length > 1) for (const r of part) r[key] = all;
    }
  }
}

function code(text: string): string {
  const words = text.trim(), ticks = "`".repeat(1 + Math.max(0, ...(words.match(/`+/g) ?? []).map((t) => t.length)));
  const pad = /^`|`$/.test(words) ? " " : "";
  return (/^\s/.test(text) ? " " : "") + ticks + pad + words.replace(/\s+/g, " ") + pad + ticks + (/\s$/.test(text) ? " " : "");
}

function linked(inner: string, words: string, href: string, before: string, after: string): string {
  const label = inner.trim(), lead = inner.match(/^\s*/)![0], tail = label ? inner.slice(lead.length + label.length) : "";
  if (!label) return inner;
  // An address that is its own label can stand alone, unless a letter touches it.
  if (/^https?:\/\/\S+$/i.test(words) && (lead || !LETTER.test(before)) && (tail || !/[^\s.,;:!?)]/.test(after)) && cleanAddress(words) === href) return lead + href + tail;
  const open = label.replace(/\\./g, "").replace(/[^[\]]/g, "").replace(/\[\]/g, "");
  return `${lead}[${(open ? label.replace(/(^|[^\\])(?=[[\]])/g, "$1\\") : label).replace(/\]\(/g, "]\\(").replace(/\s*\n\s*/g, " ")}](${href})${tail}`;
}

/** Runs of text as Markdown on as few marks as it takes: the mark that lasts longest goes outside. */
function inline(runs: Run[], cell = false): string {
  evenOut(runs, (a, b) => a.code && b.code);
  evenOut(runs, (a, b) => !!a.href && a.href === b.href);
  const escape = escaper(runs);
  const level = (part: Run[], keys: Key[], before: string, after: string, outer: Key[] = []): string => {
    let out = "";
    for (let i = 0, j: number; i < part.length; i = j) {
      const run = part[i], long = (key: Key) => { let n = i + 1; while (n < part.length && part[n][key] === run[key]) n++; return n; };
      const key = keys.filter((k) => run[k]).sort((a, b) => long(b) - long(a))[0];
      const prev = last(out) || before;
      if (key) {
        j = long(key);
        const some = part.slice(i, j), rest = keys.filter((k) => k !== key), next = first(part[j]?.text ?? "") || after, inner = level(some, rest, "", "", [...outer, key]);
        const meets = inner.includes("**") || (outer.includes("bold") && (outer.at(-1) !== "bold" || some.length < part.length));
        // "Wow![this](address)" would be a picture.
        if (key === "href" && prev === "!") out = out.replace(/!$/, "\\!");
        out += key === "href" ? linked(inner, some.map((r) => r.text).join("").trim(), run.href, prev, next)
          : around(inner, key === "italic" && meets && !touches(prev) && !touches(next) ? "_" : MARKS[key], prev, next) ?? level(some, rest, prev, next, outer);
        continue;
      }
      j = i + 1;
      while (run.code && j < part.length && part[j].code && !keys.some((k) => part[j][k])) j++;
      const text = part.slice(i, j).map((r) => r.text).join("");
      out += run.done ? text : run.code && text.trim() && !(run.href && text.includes("`")) ? code(text) : escape(text);
    }
    return out;
  };
  const text = level(runs, KEYS, "", "").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n");
  return cell ? text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim() : text;
}

// ── Walking the page ──

class Walker {
  out: Block[] = [];
  private line: Run[] = [];
  private note = "";
  constructor(
    /** How deep lists found here are nested. */
    private depth = 0,
    /** Everything on one line: for headings and table cells. */
    private flat = false,
    private inItem = false,
    private inNotes = false,
  ) {}

  private say(text: string, look: Look, done?: boolean) {
    if (!text) return;
    const last = this.line.at(-1), { bold, italic, strike, code, href } = look;
    if (last && !done && !last.done && last.bold === bold && last.italic === italic && last.strike === strike && last.code === code && last.href === href) last.text += text;
    else this.line.push({ text, bold, italic, strike, code, href, done });
  }

  /** Ends the paragraph that is being collected. */
  end() {
    if (this.flat) return void (this.line.length && this.say(" ", PLAIN));
    // Spaces at the joints: one is enough.
    const text = inline(this.line).trim();
    this.line = [];
    if (this.note) this.out.push({ kind: "note", id: this.note, text: text.replace(/\s+/g, " ") });
    else for (const part of text.split(/\n{2,}/)) if (part.trim()) this.out.push(...typed(part.trim()));
    this.note = "";
  }

  /** The runs of what is inside a tag, on one line. */
  private runs(nodes: Node[], look: Look): Run[] {
    const w = new Walker(0, true);
    w.walk(nodes, look);
    return w.line.map((r) => ({ ...r, text: r.text.replace(/\n/g, " ") }));
  }

  private look(el: Tag, style: Map<string, string>, from: Look): Look {
    const look = { ...from }, weight = style.get("font-weight"), slant = style.get("font-style"), line = style.get("text-decoration-line") ?? style.get("text-decoration");
    if (/^(?:b|strong|dt)$/.test(el.name)) look.bold = true;
    if (/^(?:i|em|cite)$/.test(el.name)) look.italic = true;
    if (/^(?:s|strike|del)$/.test(el.name)) look.strike = true;
    if (/^(?:code|kbd|samp|tt)$/.test(el.name)) look.code = true;
    if (el.name === "sup" || el.name === "sub") look.high = el.name;
    if (weight) look.bold = /^bold/.test(weight) || Number(weight) >= 600;
    if (slant) look.italic = /^(?:italic|oblique)/.test(slant);
    if (line?.includes("line-through")) look.strike = true;
    const high = style.get("vertical-align"), space = style.get("white-space");
    if (high === "super" || high === "sub") look.high = high === "super" ? "sup" : "sub";
    if (space) look.lines = /^(?:pre|break-spaces)/.test(space);
    if (el.name === "a") look.href = cleanAddress(el.attribs.href ?? "");
    return look;
  }

  walk(nodes: Node[], from: Look) {
    for (const n of nodes) {
      if (n.type === "text") {
        const text = n.data.replace(/[\u200b\u2060\ufeff\u00ad]/g, "").replace(from.lines ? /[^\S\n]+/g : /\s+/g, " ");
        const small = from.high && [...text.trim()];
        const signs = from.high === "sup" ? SUP : SUB;
        this.say(small && small.length && small.every((c) => FLAT.includes(c)) ? small.map((c) => [...signs][FLAT.indexOf(c)]).join("") : text, from);
      } else if (isTag(n)) this.tag(n, from);
    }
  }

  private tag(el: Tag, from: Look) {
    const style = css(el);
    if (hidden(el, style)) return;
    if (el.name === "br") return void this.say(this.flat ? " " : "\n", from);
    if (style.get("mso-list") === "ignore") return void (this.inItem || this.say(`${raw(el.children).trim()} `, from));

    if (el.name === "a") {
      // Notes at the foot of a Word or Google document: the mark in the text, and the way back beside the note.
      const mark = (el.attribs.href ?? "").match(/#_?(ftn|edn)(?:t)?(_?ref)?(\d+)$/);
      const id = mark && `${mark[1] === "edn" ? "e" : ""}${mark[3]}`;
      if (id && mark[2]) return void (this.note = id);
      if (id) return void this.say(`[^${id}]`, { ...PLAIN, href: "" }, true);
      if (hasClass(el, /^(?:anchor|headerlink)$/) || (/#/.test(el.attribs.href ?? "") && /^[#¶§]$/.test(raw(el.children).trim()))) return;
    }
    const look = this.look(el, style, from);
    if (!BLOCKS.has(el.name)) return this.walk(el.children, look);
    if (this.flat) {
      this.end();
      if (el.name === "li") this.say("• ", PLAIN);
      this.walk(el.children, look);
      return this.end();
    }
    this.end();
    this.block(el, style, look);
    this.end();
  }

  private inside(nodes: Node[], look: Look, inItem = false): Block[] {
    const w = new Walker(inItem ? this.depth + 1 : 0, false, inItem, this.inNotes);
    w.walk(nodes, look);
    w.end();
    return w.out;
  }

  private item(nodes: Node[], look: Look, level: number, ordered: boolean, n?: number, box?: string) {
    const all = this.inside(nodes, look, true), own = all.filter((b) => b.kind !== "item");
    if (own.length) this.out.push({ kind: "item", level, ordered, n, box, blocks: own });
    this.out.push(...all.filter((b) => b.kind === "item"));
  }

  private list(el: Tag, look: Look, level: number) {
    const ordered = el.name === "ol";
    let n: number | undefined = ordered ? Number.parseInt(el.attribs.start ?? "1", 10) || 1 : undefined;
    for (const li of el.children) {
      if (!isTag(li) || hidden(li, css(li))) continue;
      // Google Docs puts a nested list beside the item it belongs to, not inside it.
      if (li.name === "ul" || li.name === "ol") { this.list(li, look, level + 1); continue; }
      if (li.name !== "li") { this.tag(li, look); this.end(); continue; }
      // Word on the web gives every item a list of its own and says how deep it is.
      const deep = Number(li.attribs["data-aria-level"]) - 1;
      const tick = li.attribs.role === "checkbox" ? li.attribs["aria-checked"] === "true" : find(li.children, (e) => e.name === "input" && e.attribs.type === "checkbox")?.attribs;
      const box = tick == null ? undefined : tick === true || (typeof tick === "object" && "checked" in tick) ? "[x] " : "[ ] ";
      const depth = this.depth;
      this.depth = level;
      this.item(li.children, this.look(li, css(li), look), deep >= 0 ? deep : level, ordered, Number.parseInt(li.attribs.value ?? "", 10) || n, box);
      this.depth = depth;
      n = undefined;
    }
  }

  private block(el: Tag, style: Map<string, string>, look: Look) {
    const { name, children } = el;
    if (/^h[1-6]$/.test(name) || hasClass(el, /^MsoTitle$/)) {
      const text = inline(this.runs(children, look).map((r) => ({ ...r, bold: false }))).trim();
      if (text) this.out.push({ kind: "heading", level: name[0] === "h" ? Number(name[1]) : 1, text });
    } else if (name === "ul" || name === "ol") this.list(el, look, this.depth);
    else if (/^l\d+ level\d/.test(style.get("mso-list") ?? "")) {
      // Word writes a list as paragraphs that only look like one.
      const mark = raw(find(children, (e) => css(e).get("mso-list") === "ignore")?.children ?? []).trim();
      const ordered = /^\(?(?:\d+|[a-z]{1,5})[.)]/i.test(mark);
      this.item(children, look, Number(style.get("mso-list")!.match(/level(\d+)/)![1]) - 1, ordered, ordered ? Number.parseInt(mark.replace("(", ""), 10) || undefined : undefined);
    } else if (name === "blockquote" || hasClass(el, /^Mso(?:Intense)?Quote/)) {
      const blocks = this.inside(children, name === "blockquote" ? look : { ...look, italic: false });
      const last = this.out.at(-1);
      if (name !== "blockquote" && last?.kind === "quote" && last.loose) last.blocks.push(...blocks);
      else if (blocks.length) this.out.push({ kind: "quote", blocks, loose: name !== "blockquote" });
    } else if (name === "pre") this.listing(el);
    else if (name === "hr") { if (!this.inNotes) this.out.push({ kind: "rule" }); }
    else if (name === "table") this.table(el, look);
    else if (/^(?:foot|end)note-list$/.test(style.get("mso-element") ?? "")) {
      this.inNotes = true;
      this.walk(children, look);
      this.end();
      this.inNotes = false;
    } else if (/^pre/.test(style.get("white-space") ?? "") && /mono|consolas|menlo|courier/.test(style.get("font-family") ?? "")) {
      // Lines from a code editor. Someone who writes in Markdown there wants it as it is.
      const text = children.map((c) => (isTag(c) && BLOCKS.has(c.name) ? `${raw([c]).replace(/\n$/, "")}\n` : raw([c]))).join("").replace(/\u00a0/g, " ").replace(/\n+$/, "");
      if (/^(?:#{1,6} |[-*+] |\d+\. |> )/m.test(text) && !/<[a-z/!]/i.test(text)) this.out.push({ kind: "text", text, asIs: true });
      else if (text.trim()) this.out.push({ kind: "code", text, lang: "" });
    } else this.walk(children, look);
  }

  private listing(el: Tag) {
    const codes = el.children.filter((c) => isTag(c) && c.name === "code");
    const code = codes.length === 1 ? (codes[0] as Tag) : codes.length ? el : find(el.children, (e) => e.name === "code") ?? el;
    const named = [code, el, ...(el.parent && "attribs" in el.parent ? [el.parent as Tag] : [])].map((t) => t.attribs.class ?? "").join(" ");
    const lang = named.match(/(?:^|\s)(?:language-|lang-|highlight-source-|brush:\s*)([\w+#-]+)/)?.[1] ?? "";
    const text = raw(code.children).replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").replace(/^\n|\s+$/g, "");
    if (text.trim()) this.out.push({ kind: "code", text, lang });
  }

  private table(el: Tag, look: Look) {
    const trs: Tag[] = [];
    const collect = (nodes: Node[]) => nodes.forEach((n) => {
      if (!isTag(n) || hidden(n, css(n))) return;
      if (n.name === "tr") trs.push(n);
      else if (/^(?:thead|tbody|tfoot)$/.test(n.name)) collect(n.children);
      else if (n.name === "caption") { this.walk(n.children, look); this.end(); }
    });
    collect(el.children);
    const rows: string[][] = [], align: string[] = [], held = new Map<string, true>();
    const cells = trs.map((tr) => tr.children.filter((c): c is Tag => isTag(c) && (c.name === "td" || c.name === "th") && !hidden(c, css(c))));
    const wide = Math.max(0, ...cells.map((r) => r.reduce((n, c) => n + (Number(c.attribs.colspan) || 1), 0)));
    // One row, one column or a table inside a table only arrange a page.
    if (trs.length < 2 || wide < 2 || find(el.children, (e) => e.name === "table")) {
      for (const cell of cells.flat()) { this.walk(cell.children, look); this.end(); }
      return;
    }
    cells.forEach((row, y) => {
      const line: string[] = [];
      let x = 0;
      for (const cell of row) {
        while (held.has(`${y},${x}`)) line[x++] = "";
        const across = Math.min(50, Number(cell.attribs.colspan) || 1), down = Math.min(500, Number(cell.attribs.rowspan) || 1);
        for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) if (i || j) held.set(`${y + j},${x + i}`, true);
        if (!rows.length) align[x] = cell.attribs.align?.toLowerCase() ?? css(cell).get("text-align") ?? "";
        line[x++] = inline(this.runs(cell.children, cell.name === "th" || !y ? { ...look, bold: false } : look).map((r) => (y ? r : { ...r, bold: false })), true);
      }
      while (held.has(`${y},${x}`)) line[x++] = "";
      if (line.some((c) => c)) rows.push(line);
    });
    if (rows.length) this.out.push({ kind: "table", rows, align });
  }
}

// ── Writing it down ──

const BULLET = /^[•▪◦‣●∙·]\s*(?=\S)/, NUMBER = /^(\d{1,3})[.)]\s+(?=\S)/;

/** A paragraph whose lines start with typed bullets or numbers is a list. */
function typed(text: string): Block[] {
  const lines = text.split("\n");
  if (lines.every((l) => NUMBER.test(l))) {
    return lines.map((l) => ({ kind: "item", level: 0, ordered: true, n: Number(l.match(NUMBER)![1]), typed: l, blocks: [{ kind: "text", text: l.replace(NUMBER, "") }] }));
  }
  const out: Block[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    if (BULLET.test(line)) out.push({ kind: "item", level: 0, ordered: false, blocks: [{ kind: "text", text: line.replace(BULLET, "") }] });
    else if (last?.kind === "text") last.text += `\n${line}`;
    else out.push({ kind: "text", text: line });
  }
  return out;
}

/** Numbers typed by hand make a list only when they count: 1, 2, 3. A lone "2024." stays a word. */
function counted(blocks: Block[]): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < blocks.length;) {
    const b = blocks[i];
    let j = i;
    for (let n = 1; ; n++, j++) {
      const next = blocks[j];
      if (next?.kind !== "item" || next.typed == null || next.n !== n) break;
    }
    if (j - i > 1) out.push(...blocks.slice(i, i = j));
    else {
      out.push(b.kind === "item" && b.typed != null ? { kind: "text", text: b.typed } : b);
      i++;
    }
  }
  return out;
}

const indent = (text: string, by: string) => text.replace(/\n(?!\n|$)/g, `\n${by}`);

/** Signs at the start of a line that would make it a heading, a list, a quote or a rule. */
const safe = (text: string) => text.split("\n").map((line, i) => line
  .replace(/^(#{1,6}|[-+*]|>)(?=\s|$)|^(?=>)|^(?=\[[^\]]+\]:)/, (_, sign?: string) => `\\${sign ?? ""}`)
  .replace(/^(\d{1,9})([.)])(?=\s|$)/, "$1\\$2")
  .replace(i ? /^(?=(?:=+|-{2,})$)/ : /^(?!)/, "\\")).join("\n");

function list(items: Extract<Block, { kind: "item" }>[]): string {
  const levels: { width: number; next: number; ordered: boolean }[] = [];
  const loose = items.some((i) => i.blocks.length > 1);
  return items.map((item) => {
    const depth = Math.min(Math.max(0, item.level), levels.length);
    levels.length = Math.min(levels.length, depth + 1);
    let here = levels[depth];
    if (!here || here.ordered !== item.ordered) here = levels[depth] = { width: 0, next: 1, ordered: item.ordered };
    const n = item.n ?? here.next, mark = item.ordered ? `${n}. ` : "- ";
    here.next = n + 1;
    here.width = mark.length;
    const by = " ".repeat(levels.slice(0, depth).reduce((sum, l) => sum + l.width, 0));
    return by + mark + (item.box ?? "") + indent(write(item.blocks), by + " ".repeat(mark.length));
  }).join(loose ? "\n\n" : "\n");
}

function write(all: Block[]): string {
  const blocks = counted(all), parts: string[] = [], notes: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind === "text") parts.push(b.asIs ? b.text : safe(b.text));
    else if (b.kind === "heading") parts.push(`${"#".repeat(b.level)} ${b.text}`);
    else if (b.kind === "item") {
      const items = [b];
      for (let next = blocks[i + 1]; next?.kind === "item"; next = blocks[++i + 1]) items.push(next);
      const top = Math.min(...items.map((x) => x.level));
      parts.push(list(items.map((x) => ({ ...x, level: x.level - top }))));
    } else if (b.kind === "quote") {
      const inner = write(b.blocks);
      if (inner) parts.push(inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n"));
    } else if (b.kind === "code") {
      const fence = "`".repeat(Math.max(3, ...(b.text.match(/`{3,}/g) ?? []).map((t) => t.length + 1)));
      parts.push(`${fence}${b.lang}\n${b.text}\n${fence}`);
    } else if (b.kind === "table") {
      const wide = Math.max(...b.rows.map((r) => r.length));
      const row = (cells: string[]) => `| ${Array.from({ length: wide }, (_, x) => cells[x] ?? "").join(" | ")} |`.replace(/ {2,}/g, " ");
      const rule = Array.from({ length: wide }, (_, x) => (b.align[x] === "right" ? "---:" : b.align[x] === "center" ? ":---:" : "---"));
      parts.push([row(b.rows[0]), row(rule), ...b.rows.slice(1).map(row)].join("\n"));
    } else if (b.kind === "rule") { if (parts.length && parts.at(-1) !== "---") parts.push("---"); }
    // A note of a single word or address would be read as the target of a link.
    else if (b.text) notes.push(`[^${b.id}]${/\s/.test(b.text) ? "" : "\\"}: ${b.text}`);
  }
  if (parts.at(-1) === "---") parts.pop();
  return [...parts, ...notes].join("\n\n");
}

/** Copied HTML as Markdown. Empty when there were no words in it. */
export function htmlToMarkdown(html: string): string {
  const walker = new Walker();
  walker.walk(parseDocument(html).children, PLAIN);
  walker.end();
  // An article's own title is its only first-level heading. Sections that were first-level
  // go one down with everything below them; a single one is the document's title.
  const tops = walker.out.filter((b) => b.kind === "heading" && b.level === 1).length;
  for (const b of walker.out) if (b.kind === "heading") b.level = Math.min(6, tops > 1 ? b.level + 1 : Math.max(2, b.level));
  return write(walker.out).trim();
}
