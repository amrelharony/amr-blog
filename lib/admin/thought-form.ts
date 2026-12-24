// A thought while it is being written: what can go into it, what is still missing,
// how it becomes a row, and what happens to the votes when its poll is changed.
import { fmtContent } from "@/lib/microblog-format";
import type { Poll, Thought } from "@/lib/types";
import type { ThoughtState } from "./status";

export const MAX = 500;
export const PER_PAGE = 30;
export const LEAST_ANSWERS = 2;
export const MOST_ANSWERS = 4;

export type ThoughtRow = Pick<Thought, "id" | "content" | "created_at" | "pinned" | "likes" | "reactions" | "views" | "poll" | "published" | "scheduled_at"> & { state: ThoughtState };

export interface Answer {
  /** Tells the fields apart while answers come and go. */
  key: number;
  text: string;
  /** Its place in the saved poll, which is where its votes are. */
  from?: number;
}
export interface PollForm { question: string; answers: Answer[] }
export interface ThoughtForm {
  text: string;
  poll: PollForm | null;
  /** Given a day and an hour instead of going out now. */
  later: boolean;
  /** What the day and hour field says, in the browser's own zone. */
  at: string;
}

export const EMPTY: ThoughtForm = { text: "", poll: null, later: false, at: "" };
export const newPoll = (question = ""): PollForm => ({ question, answers: [{ key: 1, text: "" }, { key: 2, text: "" }] });

export const same = (a: ThoughtForm, b: ThoughtForm) => {
  const plain = (f: ThoughtForm) => JSON.stringify([f.text, f.poll && [f.poll.question, f.poll.answers.map((x) => [x.text, x.from])], f.later, f.later && f.at]);
  return plain(a) === plain(b);
};

/** The form of a saved thought. `at` is its time as the field shows it. */
export function fromThought(t: Pick<ThoughtRow, "content" | "poll" | "state">, at: string): ThoughtForm {
  // A thought that is only a poll used to be saved with its question as the text as well.
  const twice = t.poll && t.content.trim() === t.poll.question.trim();
  return {
    text: twice ? "" : t.content,
    poll: t.poll && { question: t.poll.question, answers: t.poll.options.map((o, i) => ({ key: i + 1, text: o.text, from: i })) },
    later: t.state === "scheduled",
    at: t.state === "scheduled" ? at : "",
  };
}

// ── Writing ──

/** The older way to write a poll, `[poll:Question?|One|Two]`, taken out of the text into fields. */
export function readPollCode(text: string): { poll: PollForm; rest: string } | null {
  const code = text.match(/\[poll:([^|\]]+)\|([^\]]+)\]/);
  if (!code) return null;
  const answers = code[2].split("|").map((a) => a.trim()).filter(Boolean);
  while (answers.length < LEAST_ANSWERS) answers.push("");
  return {
    poll: { question: code[1].trim(), answers: answers.map((a, i) => ({ key: i + 1, text: a })) },
    rest: text.replace(code[0], "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(),
  };
}

export type Mark = "bold" | "italic" | "code" | "topic" | "hidden";
const MARKS: Record<Exclude<Mark, "topic">, { sign: string; words: string }> = {
  bold: { sign: "**", words: "bold words" },
  italic: { sign: "*", words: "words" },
  code: { sign: "`", words: "code" },
  hidden: { sign: "|||", words: "hidden words" },
};

export interface Change {
  /** What part of the text is replaced, by what, and what is selected afterwards. */
  from: number;
  to: number;
  put: string;
  select: [number, number];
}

/** Puts a mark around what is selected, or takes it off again; with nothing selected, words to type over. */
export function mark(kind: Mark, text: string, from: number, to: number): Change {
  // A double click also selects the space after the word.
  while (from < to && /\s/.test(text[from])) from++;
  while (to > from && /\s/.test(text[to - 1])) to--;
  const chosen = text.slice(from, to);
  if (kind === "topic") {
    const word = chosen.replace(/\W+/g, "") || "topic";
    const gap = from > 0 && /\S/.test(text[from - 1]) ? " " : "";
    const start = from + gap.length + 1;
    return { from, to, put: `${gap}#${word}`, select: [start, start + word.length] };
  }
  const { sign, words } = MARKS[kind];
  const n = sign.length;
  if (chosen.length > 2 * n && chosen.startsWith(sign) && chosen.endsWith(sign)) return { from, to, put: chosen.slice(n, -n), select: [from, to - 2 * n] };
  if (chosen && text.slice(from - n, from) === sign && text.slice(to, to + n) === sign && (kind !== "italic" || text[from - 2] !== "*")) return { from: from - n, to: to + n, put: chosen, select: [from - n, to - n] };
  if (chosen.includes("\n") && kind !== "hidden") {
    // Signs inside a line don't reach over its end.
    const put = kind === "code" ? `\`\`\`\n${chosen}\n\`\`\`` : chosen.split("\n").map((l) => (l.trim() ? sign + l + sign : l)).join("\n");
    return { from, to, put, select: [from, from + put.length] };
  }
  const inside = chosen || words;
  return { from, to, put: sign + inside + sign, select: [from + n, from + n + inside.length] };
}

/** The eleven signs that name a video, from any address YouTube uses. */
export const videoId = (url: string): string | null =>
  url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*?&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;

/** Puts a video on a line of its own, in the short form the site turns into a player. */
export function putVideo(id: string, text: string, from: number, to: number): Change {
  const before = from > 0 && text[from - 1] !== "\n" ? "\n" : "", after = to < text.length && text[to] !== "\n" ? "\n" : "";
  const put = `${before}https://youtu.be/${id}${after}`;
  return { from, to, put, select: [from + put.length, from + put.length] };
}

// ── Showing ──

const VIDEO = /<div class="blog-yt-embed"><iframe src="[^"]*\/embed\/([\w-]{11})"[^>]*><\/iframe><\/div>/g;

/** As on the site, with a still picture for a video, which would start over with every letter typed. */
export const previewHtml = (text: string) =>
  fmtContent(text).replace(VIDEO, '<div class="blog-yt-embed th-still"><img src="https://i.ytimg.com/vi/$1/hqdefault.jpg" alt="YouTube video"></div>');

/** For the list: the same words and signs, but nothing that plays, opens or takes much room. */
export const listHtml = (text: string) =>
  fmtContent(text)
    .replace(VIDEO, '<span class="th-tag">YouTube video</span>')
    .replace(/<div class="blog-spoiler"[^>]*><div class="blog-spoiler-body">([\s\S]*?)<\/div><\/div>/g, '<span class="th-tag">Hidden part</span> $1');

/** One plain line that names the thought, for messages and the activity log. */
export function nameOf(t: { content: string; poll: { question: string } | null }, most = 80): string {
  const line = (t.content || t.poll?.question || "")
    .replace(/https?:\/\/\S+/g, (u) => (videoId(u) ? "YouTube video" : u))
    .replace(/\|\|\|/g, " ").replace(/\*\*|~~|`+/g, "").replace(/(^|\s)\*(\S[^*\n]*)\*/g, "$1$2").replace(/\s+/g, " ").trim();
  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line;
}

export const votesOf = (poll: Poll | null) => (poll?.options ?? []).reduce((n, o) => n + (o.votes || 0), 0);
export const reactionsOf = (t: Pick<ThoughtRow, "likes" | "reactions">) => (t.likes || 0) + Object.values(t.reactions ?? {}).reduce((n, v) => n + (Number(v) || 0), 0);

// ── Saving ──

export interface Problems { text?: string; question?: string; answers?: string; at?: string }

/** What still stands in the way. A draft may be unfinished, but not empty. */
export function check(form: ThoughtForm, as: "publish" | "schedule" | "draft", at: string | null, now = Date.now()): Problems {
  const out: Problems = {};
  const text = form.text.trim(), poll = form.poll;
  const answers = poll?.answers.map((a) => a.text.trim()).filter(Boolean) ?? [];
  if (as === "draft") {
    if (!text && !poll?.question.trim() && !answers.length) out.text = "Write something first.";
    return out;
  }
  if (!text && !poll) out.text = "Write something first.";
  if (text.length > MAX) out.text = `Shorten it by ${text.length - MAX}. A thought has room for ${MAX} characters.`;
  if (poll) {
    if (!poll.question.trim()) out.question = "Ask a question.";
    if (answers.length < LEAST_ANSWERS) out.answers = "Give at least two answers.";
    else if (new Set(answers.map((a) => a.toLowerCase())).size < answers.length) out.answers = "Two answers are the same.";
  }
  if (as === "schedule") {
    if (!at) out.at = "Choose a day and an hour.";
    else if (Date.parse(at) <= now) out.at = "This time has passed.";
  }
  return out;
}

export type PollChange = "none" | "new" | "question" | "answers" | "removed";

/** How far the poll in the form is from the saved one. Votes stay as they are unless its answers change. */
export function pollChange(saved: Poll | null, form: PollForm | null): PollChange {
  if (!saved || !form) return saved ? "removed" : form ? "new" : "none";
  const answers = form.answers.filter((a) => a.text.trim());
  if (answers.length !== saved.options.length || answers.some((a, i) => a.from !== i || a.text.trim() !== saved.options[i].text.trim())) return "answers";
  return form.question.trim() === saved.question.trim() ? "none" : "question";
}

/** Votes on answers that are still in the form. */
export const votesKept = (saved: Poll | null, form: PollForm | null) =>
  (form?.answers ?? []).reduce((n, a) => n + (a.from != null && a.text.trim() ? saved?.options[a.from]?.votes || 0 : 0), 0);

/** What a changed poll costs in votes, and whether that has to be asked. `now` is the poll freshly read, since readers go on voting while the page is open. */
export function votesAtStake(how: PollChange, now: Poll | null, form: PollForm | null): { ask: "" | "answers" | "removed"; votes: number; kept: number } {
  const votes = votesOf(now);
  return { ask: votes && (how === "answers" || how === "removed") ? how : "", votes, kept: votesKept(now, form) };
}

/** The poll to save. With `keep`, each answer takes along the votes it has in `saved`, which should be freshly read. */
export function toPoll(form: PollForm | null, saved: Poll | null = null, keep = false): Poll | null {
  if (!form) return null;
  const options = form.answers.filter((a) => a.text.trim())
    .map((a) => ({ text: a.text.trim(), votes: keep && a.from != null ? saved?.options[a.from]?.votes || 0 : 0 }));
  return form.question.trim() || options.length ? { question: form.question.trim(), options } : null;
}

/**
 * The day readers see and lists sort by. A thought nobody has seen yet begins its life
 * when it goes out; one that was live before keeps its day when it comes back.
 */
export function outOn(t: Pick<ThoughtRow, "created_at" | "views" | "likes" | "reactions" | "poll">, now = Date.now()): string {
  const seen = !!t.views || reactionsOf(t) > 0 || votesOf(t.poll) > 0;
  return seen && Date.parse(t.created_at) <= now ? t.created_at : new Date(now).toISOString();
}

/**
 * The columns that decide who sees it. A scheduled thought is published at once and hidden
 * by row-level security until its time (lib/admin/status.ts); `created_at` is that same time,
 * so that it then stands at the top. `linkedin_posted` keeps the LinkedIn job away from thoughts.
 */
export function placement(as: "publish" | "schedule" | "draft", at: string | null, created: string): { published: boolean; scheduled_at: string | null; created_at: string; linkedin_posted: true } {
  if (as === "schedule") return { published: true, scheduled_at: at, created_at: at ?? created, linkedin_posted: true };
  return { published: as === "publish", scheduled_at: null, created_at: created, linkedin_posted: true };
}

// ── The list ──

export type Show = "all" | ThoughtState;
export const readShow = (v: string | string[] | undefined): Show => (v === "live" || v === "scheduled" || v === "draft" || v === "stuck" ? v : "all");

/** thoughtState() from lib/admin/status.ts as a filter, for `.or()`. */
export function stateFilter(state: ThoughtState, now: string): string {
  return {
    live: `and(published.is.true,or(scheduled_at.is.null,scheduled_at.lte.${now}))`,
    scheduled: `and(published.is.true,scheduled_at.gt.${now})`,
    draft: "and(published.not.is.true,scheduled_at.is.null)",
    stuck: "and(published.not.is.true,scheduled_at.not.is.null)",
  }[state];
}
