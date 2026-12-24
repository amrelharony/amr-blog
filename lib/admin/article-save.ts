// The rules behind the article editor: what a form holds, what a save writes for each
// button, which date readers get to see, and what is kept in the browser until then.
import { slugify } from "@/lib/format";
import { neverLive } from "./articles";

/** The columns the editor reads and writes. */
export const EDITOR_COLUMNS = "id,title,slug,excerpt,content,tags,category,series_name,series_order,tldr,published,scheduled_at,created_at,updated_at,views,linkedin_posted";

/** An article as the database holds it. */
export interface Row {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  tags: string[] | null;
  category: string | null;
  series_name: string | null;
  series_order: number | null;
  tldr: string | null;
  published: boolean | null;
  scheduled_at: string | null;
  created_at: string;
  updated_at: string;
  views: number | null;
  linkedin_posted: boolean | null;
}

/** What is typed. */
export interface Form {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tags: string[];
  category: string;
  series_name: string;
  series_order: string;
  tldr: string;
  /** The date readers see, when it was chosen by hand: a moment, or "fresh" for the day it goes live. Empty leaves it to `dateFor`. */
  date: string;
}

export const EMPTY: Form = { title: "", slug: "", excerpt: "", content: "", tags: [], category: "", series_name: "", series_order: "", tldr: "", date: "" };

// A textarea turns every line end into "\n", so the text is compared and kept that way.
const lines = (s: string | null | undefined) => (s ?? "").replace(/\r\n?/g, "\n");

export const formFrom = (row: Row): Form => ({
  title: row.title ?? "",
  slug: row.slug ?? "",
  excerpt: lines(row.excerpt),
  content: lines(row.content),
  tags: row.tags ?? [],
  category: row.category ?? "",
  series_name: row.series_name ?? "",
  series_order: row.series_order ? String(row.series_order) : "",
  tldr: lines(row.tldr),
  date: "",
});

/** A new draft from an article: everything but its address and its place in a series. */
export const copyFrom = (row: Row): Form => ({ ...formFrom(row), title: `${row.title.trim()} (copy)`, slug: "", series_order: "" });

/** The address a form asks for. Empty when nothing in the title can be part of one, as with a title in Arabic. */
export const slugOf = (form: Pick<Form, "slug" | "title">): string => slugify(form.slug || form.title);

/**
 * Whether readers have had the article. Visits and LinkedIn tell for most; `told` is how many
 * got an email about it, which goes out in the minute an article is published.
 */
export const wasSeen = (row: Pick<Row, "published" | "views" | "linkedin_posted"> | null, told: number | null = null): boolean =>
  !!row && (!neverLive(row) || told !== null);

/** Whether the address still goes along with the title: until it is typed by hand or readers have had it. */
export const followsTitle = (seen: boolean, form: Pick<Form, "slug" | "title">): boolean =>
  !seen && (!form.slug || form.slug === slugify(form.title));

export const FIELDS: [keyof Form, string][] = [
  ["title", "Title"], ["excerpt", "Excerpt"], ["content", "Text"], ["tldr", "Summary"], ["category", "Category"], ["tags", "Tags"],
  ["slug", "Address"], ["series_name", "Series"], ["series_order", "Part"], ["date", "Date"],
];

/** A field as it would be saved, so that a space at the end is no change. */
export function asSaved(form: Form, key: keyof Form): string {
  if (key === "content") return form.content;
  if (key === "tags") return form.tags.join(", ");
  if (key === "slug") return slugOf(form);
  if (key === "series_order") return String(Number(form.series_order) || 0);
  return form[key].trim();
}

/** The fields in which two forms differ. */
export const changed = (a: Form, b: Form): (keyof Form)[] => FIELDS.map(([key]) => key).filter((key) => asSaved(a, key) !== asSaved(b, key));
export const isSame = (a: Form, b: Form): boolean => a === b || FIELDS.every(([key]) => asSaved(a, key) === asSaved(b, key));

/** What was typed here, laid over what another tab or device saved since `base`. */
export const merged = (base: Form, mine: Form, theirs: Form): Form => ({ ...theirs, ...Object.fromEntries(changed(base, mine).map((key) => [key, mine[key]])) });

/** The fields that both sides changed, each in its own way. */
export function contested(base: Form, mine: Form, theirs: Form): (keyof Form)[] {
  const there = changed(base, theirs), differ = changed(mine, theirs);
  return changed(base, mine).filter((key) => there.includes(key) && differ.includes(key));
}

/** `save` keeps the article where it stands; the others move it. */
export type Mode = "save" | "publish" | "schedule" | "draft";

type Standing = Pick<Row, "published" | "views" | "linkedin_posted" | "created_at" | "scheduled_at">;

/**
 * The date readers will see, or undefined to leave it alone. An article nobody has seen
 * gets the day it goes live; one that was live before keeps its date unless told otherwise.
 */
export function dateFor(mode: Mode, form: Pick<Form, "date">, before: Standing | null, now: number, at?: string, seen = wasSeen(before)): string | undefined {
  if (form.date && form.date !== "fresh") return form.date;
  const today = new Date(now).toISOString();
  const goesLive = mode === "schedule" ? at : mode === "save" && before && !before.published && before.scheduled_at ? before.scheduled_at : today;
  if (form.date === "fresh") return goesLive;
  if (seen) return undefined;
  if (mode === "publish" || mode === "schedule") return goesLive;
  // Back from a schedule: a date in the future would keep the draft on top of every list.
  return mode === "draft" && before && Date.parse(before.created_at) > now ? today : undefined;
}

/** What a save writes. `at` is the time to go live, for a schedule. */
export function rowFor(mode: Mode, form: Form, before: Standing | null, now: number, at?: string, seen?: boolean): Partial<Row> {
  const date = dateFor(mode, form, before, now, at, seen);
  return {
    title: form.title.trim(),
    slug: slugOf(form),
    excerpt: form.excerpt.trim(),
    content: form.content,
    tags: form.tags,
    category: form.category || null,
    series_name: form.series_name.trim() || null,
    series_order: Number(form.series_order) || 0,
    tldr: form.tldr.trim() || null,
    ...(mode === "publish" ? { published: true, scheduled_at: null }
      // The hourly job publishes whatever has a time, so a draft must not keep one.
      : mode === "draft" ? { published: false, scheduled_at: null }
        : mode === "schedule" ? { published: false, scheduled_at: at ?? null }
          : before ? {} : { published: false, scheduled_at: null }),
    ...(date && { created_at: date }),
  };
}

/** The word for the activity log (lib/admin/activity-words.ts). */
export function verbFor(mode: Mode, before: Pick<Row, "published" | "scheduled_at"> | null): string {
  if (mode === "publish" || mode === "schedule") return mode;
  if (mode === "draft") return before?.published ? "unpublish" : "draft";
  return before?.published || before?.scheduled_at ? "update" : "draft";
}

/**
 * Whether an article is still as it was loaded, in its words and where it stands. `updated_at`
 * can't tell: every visit to a live article counts a view, and that moves it too.
 */
export const unmoved = (loaded: Row, now: Row): boolean =>
  !!loaded.published === !!now.published && loaded.scheduled_at === now.scheduled_at && loaded.created_at === now.created_at
  && loaded.linkedin_posted === now.linkedin_posted && isSame(formFrom(loaded), formFrom(now));

/** Pages of tags that were taken off have to drop the article, so old and new ones are made again. */
export const tagsToRefresh = (before: string[] | null | undefined, after: string[]) => [...new Set([...after, ...(before ?? [])])];

// ── Times ──

export interface Quick { label: string; at: Date }

/** Tomorrow and next Monday at nine, by the clock of whoever asks. */
export function quickTimes(now: Date): Quick[] {
  const nine = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 9);
  const toMonday = ((8 - now.getDay()) % 7) || 7;
  return [
    ...(now.getHours() < 8 ? [{ label: "Today", at: nine(0) }] : []),
    { label: "Tomorrow", at: nine(1) },
    ...(toMonday > 1 ? [{ label: "Next Monday", at: nine(toMonday) }] : []),
  ];
}

export function timeProblem(at: string | null, now: number): string | null {
  if (!at) return "Choose a day and an hour.";
  return Date.parse(at) <= now ? "That time has passed. Choose a later one, or publish now." : null;
}

/** How far back the LinkedIn job looks (scripts/publish-linkedin.mjs). */
export const LINKEDIN_WINDOW_MS = 48 * 3_600_000;

// ── What the browser keeps ──

export const draftKey = (slot: string) => `_lb_article_draft_${slot || "new"}`;

export interface Draft {
  form: Form;
  /** When it was typed, in milliseconds; 0 when not known. */
  at: number;
  /** The open editor it was typed in. Each editor only ever replaces its own. */
  by?: string;
  /** The fields that were typed in, so that a restore leaves alone what was saved elsewhere since. */
  fields?: (keyof Form)[];
  /** A save of it was sent and its answer never came; "first" when that was the first publication. */
  sent?: "first" | "yes";
  /** Readers had the article when that save was sent. Its row can't tell once it is offline. */
  seen?: true;
}

/** A kept text as it goes back into an editor that now holds `base`. */
export const laid = (base: Form, d: Draft): Form => (d.fields ? { ...base, ...Object.fromEntries(d.fields.map((key) => [key, d.form[key]])) } : d.form);

const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

function readForm(v: unknown): Form | null {
  if (!v || typeof v !== "object") return null;
  const f = v as Record<string, unknown>;
  if (f.title === undefined && f.content === undefined) return null;
  // The editor before this one kept the tags as one string with commas, and part 0 stood for none.
  const tags = Array.isArray(f.tags) ? f.tags.map(text) : text(f.tags).split(",");
  const order = text(f.series_order);
  return {
    title: text(f.title), slug: text(f.slug), excerpt: lines(text(f.excerpt)), content: lines(text(f.content)), tags: tags.map((t) => t.trim()).filter(Boolean),
    category: text(f.category), series_name: text(f.series_name), series_order: order === "0" ? "" : order, tldr: lines(text(f.tldr)), date: text(f.date),
  };
}

/**
 * The texts under a key, newest first. There is more than one when typing went on while
 * an older one was still waiting to be restored or thrown away.
 */
export function readDrafts(raw: string | null): Draft[] {
  if (!raw) return [];
  try {
    const one = (v: unknown): Draft[] => {
      const d = v as { form?: unknown; at?: unknown; by?: unknown; fields?: unknown; sent?: unknown; seen?: unknown } | null;
      const form = readForm(d?.form);
      return form ? [{ form, at: typeof d?.at === "number" ? d.at : 0, ...(typeof d?.by === "string" && { by: d.by }),
        ...(Array.isArray(d?.fields) && { fields: FIELDS.map(([key]) => key).filter((key) => (d.fields as unknown[]).includes(key)) }), ...((d?.sent === "first" || d?.sent === "yes") && { sent: d.sent }), ...(d?.seen === true && { seen: true as const }) }] : [];
    };
    const kept = JSON.parse(raw) as { waiting?: unknown } | null;
    return [...one(kept), ...(Array.isArray(kept?.waiting) ? kept.waiting.flatMap(one) : [])];
  } catch {
    return [];
  }
}

/**
 * The texts to keep under a key when one editor writes there and others may have it open too.
 * `mine` are the texts of the editor `me`, and replace those it kept before. Of the others only
 * those go that it was offered (`shown`) and that were since restored or thrown away.
 */
export function withOthers(stored: Draft[], me: string, mine: Draft[], shown: Draft[], offers: Draft[]): Draft[] {
  const among = (list: Draft[], d: Draft) => list.some((x) => x.at === d.at && x.by === d.by);
  return [...mine, ...stored.filter((d) => d.by !== me && (among(offers, d) || !among(shown, d)))].sort((a, b) => b.at - a.at);
}

/** The value for a key; null when there is nothing worth keeping. */
export function writeDrafts(drafts: Draft[]): string | null {
  const [first, ...waiting] = drafts;
  return first ? JSON.stringify({ ...first, ...(waiting.length && { waiting }) }) : null;
}

// ── What went wrong ──

export interface Failure { message?: string; code?: string; status?: number }

export const isSignedOut = (e: Failure): boolean =>
  e.status === 401 || e.code === "PGRST301" || e.code === "PGRST303" || /\bjwt\b|not authorized|unauthorized/i.test(e.message ?? "");

/** An error in words that say what to do. */
export function failureSays(e: Failure): string {
  const m = e.message ?? "";
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(m)) return "The site could not be reached. Check the connection and try again.";
  if (e.code === "23505") return "Another article already uses this address.";
  if (e.code === "57014" || /timeout|timed out/i.test(m)) return "The database took too long to answer. Try again in a moment.";
  return m ? `The answer was: ${m.replace(/\.$/, "")}.` : "No reason was given. Try again.";
}
