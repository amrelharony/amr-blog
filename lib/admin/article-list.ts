// The list of articles: what its address asks for, and what its rows say.
import { categoryByLabel } from "@/lib/categories";
import { LINKEDIN_WINDOW_MS } from "./article-save";
import { neverLive } from "./articles";
import { titleFilter } from "./search";
import { LATE_AFTER_MS, articleState, type ArticleState } from "./status";
import { count } from "./time";

export const PAGE_SIZE = 30;
export const LIST_PATH = "/admin/articles";

export type Tab = "" | "live" | "scheduled" | "draft";
export type Needs = "" | "category" | "details";
/** What can be asked for. Without one, the tab and the search decide. */
export type Sort = "newest" | "views" | "edited" | "title" | "oldest";
export type Order = Sort | "due" | "match";

export interface ListState {
  status: Tab;
  needs: Needs;
  /** One of CATEGORY_LABELS, or "" for any. Articles without one are `needs: "category"`. */
  category: string;
  q: string;
  sort: Sort | "";
  /** From 1. */
  page: number;
}

export const TABS: { key: Tab; label: string }[] = [
  { key: "", label: "All" },
  { key: "live", label: "Live" },
  { key: "scheduled", label: "Scheduled" },
  { key: "draft", label: "Drafts" },
];
export const ORDERS: Record<Order, string> = {
  match: "Best match first", due: "Soonest first", newest: "Newest first", views: "Most read first", edited: "Last edited first", title: "By title, A to Z", oldest: "Oldest first",
};
const SORTS: Sort[] = ["newest", "views", "edited", "title", "oldest"];

type Asked = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const oneOf = <T extends string>(v: string, all: readonly T[]): T | "" => all.find((a) => a === v) ?? "";

/** How the list is sorted when nobody chose: by what one looks for there. */
export const usualOrder = (s: Pick<ListState, "status" | "q">): Order =>
  s.q ? "match" : s.status === "scheduled" ? "due" : s.status === "draft" ? "edited" : "newest";
export const orderOf = (s: ListState): Order => s.sort || usualOrder(s);
/** The database moves `updated_at` with every visit too, so only what readers can't open yet is known by its last edit. */
const editsShow = (s: Pick<ListState, "status">) => s.status === "draft" || s.status === "scheduled";
/** The orders to choose from, the usual one first. */
export const ordersFor = (s: ListState): Order[] => [usualOrder(s), ...SORTS.filter((o) => o !== usualOrder(s) && (o !== "edited" || editsShow(s)))];

function tidy(s: ListState): ListState {
  return { ...s, category: s.needs === "category" ? "" : s.category, sort: s.sort === usualOrder(s) || (s.sort === "edited" && !editsShow(s)) ? "" : s.sort };
}

/** Reads the address. Whatever it does not know counts as not asked for. */
export function parseList(asked: Asked): ListState {
  const category = one(asked.category).trim();
  const page = one(asked.page), q = one(asked.q).trim().slice(0, 100);
  return tidy({
    status: oneOf(one(asked.status), ["live", "scheduled", "draft"]),
    needs: oneOf(one(asked.needs), ["category", "details"]) || (category.toLowerCase() === "none" ? "category" : ""),
    category: categoryByLabel(category)?.label ?? "",
    q: titleFilter(q) ? q : "",
    sort: oneOf(one(asked.sort), SORTS),
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  });
}

/** The same list with something changed. Any change but the page starts at the first page again. */
export function changed(state: ListState, change: Partial<ListState>): ListState {
  const next = { ...state, page: 1, ...change };
  // Asking for a category leaves the view of those without one.
  if (change.category && next.needs === "category") next.needs = "";
  return tidy(next);
}

export function listHref(s: ListState): string {
  const p = new URLSearchParams();
  if (s.status) p.set("status", s.status);
  if (s.needs) p.set("needs", s.needs);
  if (s.category) p.set("category", s.category);
  if (s.q) p.set("q", s.q);
  if (s.sort) p.set("sort", s.sort);
  if (s.page > 1) p.set("page", String(s.page));
  const query = p.toString();
  return query ? `${LIST_PATH}?${query}` : LIST_PATH;
}

/** Everything but the tab, back to how it was. */
export const CLEARED: Partial<ListState> = { needs: "", category: "", q: "", sort: "" };
/** What is set behind the filter button on phones. */
export const setCount = (s: ListState) => [s.needs, s.category, s.sort].filter(Boolean).length;
export const isNarrowed = (s: ListState) => !!(s.needs || s.category || s.q);

/** The pages to offer: the first, the last and those around this one, with null where some are left out. */
export function pageNumbers(page: number, last: number): (number | null)[] {
  const near = [1, page - 1, page, page + 1, last].filter((n) => n >= 1 && n <= last);
  // Three at either end, so that the row does not grow while walking away from it.
  if (page <= 2) near.push(...[2, 3].filter((n) => n <= last));
  if (page >= last - 1) near.push(...[last - 1, last - 2].filter((n) => n >= 1));
  const all = [...new Set(near)].sort((a, b) => a - b);
  return all.flatMap((n, i) => {
    const gap = i ? n - all[i - 1] : 1;
    return gap === 1 ? [n] : gap === 2 ? [n - 1, n] : [null, n];
  });
}

export interface Counts { live: number; scheduled: number; late: number; drafts: number }
export const total = (c: Counts) => c.live + c.scheduled + c.drafts;
export const inTab = (c: Counts, tab: Tab) => ({ "": total(c), live: c.live, scheduled: c.scheduled, draft: c.drafts })[tab];

/** "3,122 articles are live, 3 are scheduled and 1 is a draft." */
export function headline(c: Counts): string {
  if (!total(c)) return "Everything you write is kept here, from the first draft on.";
  const said = ([[c.live, "are live", "is live"], [c.scheduled, "are scheduled", "is scheduled"], [c.drafts, "are drafts", "is a draft"]] as const)
    .filter(([n]) => n)
    .map(([n, many, single], i) => `${i ? n.toLocaleString("en") : count(n, "article")}\u00a0${n === 1 ? single : many}`);
  return `${said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said.at(-1)}` : said[0]}.`;
}

// ── Rows ──

/** A row as the database gives it. */
export interface StoredArticle {
  id: string;
  title: string | null;
  slug: string;
  published: boolean | null;
  scheduled_at: string | null;
  created_at: string;
  updated_at: string;
  views: number | null;
  category: string | null;
  series_name: string | null;
  series_order: number | null;
  tags: string[] | null;
  excerpt: string | null;
  tldr: string | null;
  linkedin_posted: boolean | null;
}

export type Missing = "text" | "category" | "excerpt" | "summary" | "tags";

export interface ArticleRow {
  id: string;
  title: string;
  slug: string;
  state: ArticleState;
  published: boolean;
  scheduled_at: string | null;
  created_at: string;
  updated_at: string;
  views: number;
  category: string | null;
  series: string;
  tags: string[];
  excerpt: string;
  linkedin_posted: boolean;
  /** Readers have had it, so it keeps its date when it comes back. */
  seen: boolean;
  missing: Missing[];
}

/** `announced`: articles whose turn for an email to readers is over, which tells of those that were live without a single visit. */
export function toRow(a: StoredArticle, withoutText: ReadonlySet<string>, now = Date.now(), announced: ReadonlySet<string> = new Set()): ArticleRow {
  const lacks: Record<Missing, boolean> = {
    text: withoutText.has(a.id), category: !a.category, excerpt: !a.excerpt?.trim(), summary: !a.tldr?.trim(), tags: !a.tags?.length,
  };
  return {
    id: a.id, title: a.title?.trim() || "Untitled", slug: a.slug, state: articleState(a, now),
    published: !!a.published, scheduled_at: a.scheduled_at, created_at: a.created_at, updated_at: a.updated_at,
    views: a.views ?? 0, category: a.category, tags: a.tags ?? [], excerpt: a.excerpt?.trim() ?? "", linkedin_posted: !!a.linkedin_posted,
    series: a.series_name?.trim() ? `${a.series_name.trim()}${a.series_order ? `, part\u00a0${a.series_order}` : ""}` : "",
    seen: !neverLive(a) || announced.has(a.id),
    missing: (Object.keys(lacks) as Missing[]).filter((k) => lacks[k]),
  };
}

/** "No summary, no tags", where a line never ends after a "no" */
export function missingWords(missing: Missing[]): string {
  const said = missing.map((m) => (m === "text" ? "no\u00a0text\u00a0yet" : `no\u00a0${m}`)).join(", ");
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** Before this moment, a scheduled article should have gone live. */
export const lateBefore = (now = Date.now()) => new Date(now - LATE_AFTER_MS).toISOString();

/**
 * Rows that hold the same values in these columns, so that each group can be put back
 * with one request. This is what makes a change of several articles exactly undoable.
 */
export function sameValues<K extends keyof ArticleRow>(rows: ArticleRow[], columns: readonly K[]): { ids: string[]; values: Pick<ArticleRow, K> }[] {
  const groups = new Map<string, { ids: string[]; values: Pick<ArticleRow, K> }>();
  for (const row of rows) {
    const key = JSON.stringify(columns.map((c) => row[c]));
    const had = groups.get(key);
    if (had) had.ids.push(row.id);
    else groups.set(key, { ids: [row.id], values: Object.fromEntries(columns.map((c) => [c, row[c]])) as Pick<ArticleRow, K> });
  }
  return [...groups.values()];
}

/** A list of ids in pieces that fit in an address. */
export const chunks = <T>(all: T[], size = 100): T[][] =>
  Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, i * size + size));

/** The ids from one row to another, both included, whichever comes first. */
export function between(ids: string[], a: string | null, b: string): string[] {
  const from = a ? ids.indexOf(a) : -1, to = ids.indexOf(b);
  return from < 0 || to < 0 ? [b] : ids.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/** A title in two inks: the parts that were searched for, and the rest. */
export function markWords(text: string, q: string): { text: string; hit: boolean }[] {
  const words = [...new Set(q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1))].sort((a, b) => b.length - a.length);
  if (!words.length) return [{ text, hit: false }];
  return text.split(new RegExp(`(${words.join("|")})`, "giu")).flatMap((part, i) => (part ? [{ text: part, hit: i % 2 === 1 }] : []));
}

/** Whether an article still belongs in the list after a change to these columns. */
export function fits(s: Pick<ListState, "status" | "needs" | "category">, a: Pick<ArticleRow, "published" | "scheduled_at" | "category">): boolean {
  if (s.status && s.status !== (a.published ? "live" : a.scheduled_at ? "scheduled" : "draft")) return false;
  if (s.needs === "category" && a.category) return false;
  return !s.category || s.category === a.category;
}

/** “Its title” for one, "4 articles" for several. */
export function nameOf(rows: Pick<ArticleRow, "title">[]): string {
  if (rows.length !== 1) return count(rows.length, "article");
  const title = [...rows[0].title];
  return `“${title.length > 70 ? `${title.slice(0, 68).join("").trimEnd()}…` : title.join("")}”`;
}

/** What publishing these leads to on LinkedIn: its job takes what is dated in the last two days, five at a time, when it works. */
export function linkedinWords(rows: Pick<ArticleRow, "seen" | "linkedin_posted" | "created_at">[], now = Date.now()): string {
  const n = rows.filter((r) => !r.linkedin_posted && (!r.seen || now - Date.parse(r.created_at) < LINKEDIN_WINDOW_MS)).length;
  if (!n) return "";
  const who = rows.length === 1 ? "It" : n === rows.length ? "They" : `${n} of them`;
  return `${who} should also be posted on LinkedIn${n > 5 ? ", five at each run of that job" : " at that job’s next run"}.`;
}
