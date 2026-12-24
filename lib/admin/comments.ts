// Readers' comments as a tree, seen from one page of them: what a change reaches, how
// it is taken back, and what readers can see of it.
import { ADMIN_UUID } from "@/lib/constants";
import { titleFilter } from "./search";

export const PER_PAGE = 30;
/** What post_article_comment() accepts (db/migrations/0014). */
export const MAX_REPLY = 4000;

export type CommentStatus = "approved" | "pending" | "spam";
export type Show = "all" | CommentStatus;

/** One comment in its thread, without its words. */
export interface Node { id: string; article_id: string; parent_id: string | null; status: CommentStatus; author_id: string | null }

export interface CommentRow extends Node {
  author_name: string;
  content: string;
  created_at: string;
  likes: number | null;
}

/** All that a card needs. */
export interface CommentCard extends CommentRow {
  article: { title: string; slug: string; live: boolean } | null;
  /** The comment this one answers. */
  parent: { name: string; content: string } | null;
  /** Whether the reader left an address to be told of replies. Null when that can't be read. */
  wantsMail: boolean | null;
}

export const readShow = (v: string | string[] | undefined): Show | null => (v === "all" || v === "approved" || v === "pending" || v === "spam" ? v : null);

/** What comes first: the comments that wait, when there are any. */
export const firstShow = (waiting: number): Show => (waiting ? "pending" : "all");

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const readId = (v: string | string[] | undefined): string | null => (typeof v === "string" && UUID.test(v) ? v : null);

/** Finds comments by the words in them or by who wrote them. For `.or()`. */
export function commentSearch(typed: string): string | null {
  const like = titleFilter(typed)?.replaceAll("%", "*");
  return like ? `content.ilike."${like}",author_name.ilike."${like}"` : null;
}

export function address(to: { show?: Show | null; article?: string | null; q?: string; page?: number }): string {
  const q = new URLSearchParams();
  if (to.show) q.set("show", to.show);
  if (to.article) q.set("article", to.article);
  if (to.q) q.set("q", to.q);
  if (to.page && to.page > 1) q.set("page", String(to.page));
  const s = q.toString();
  return `/admin/comments${s ? `?${s}` : ""}`;
}

/** The comments themselves and everything written under them. */
export function withReplies<T extends Pick<Node, "id" | "parent_id">>(nodes: T[], ids: string[]): T[] {
  const under = new Map<string, T[]>();
  for (const n of nodes) if (n.parent_id) under.set(n.parent_id, [...(under.get(n.parent_id) ?? []), n]);
  const seen = new Set<string>(), out: T[] = [];
  const walk = (n: T) => {
    if (seen.has(n.id)) return;
    seen.add(n.id);
    out.push(n);
    under.get(n.id)?.forEach(walk);
  };
  for (const n of nodes) if (ids.includes(n.id)) walk(n);
  return out;
}

/** How many replies would go along with these, beyond the ones chosen. */
export const repliesUnder = (nodes: Node[], ids: string[]) => withReplies(nodes, ids).length - nodes.filter((n) => ids.includes(n.id)).length;

/**
 * What set_comment_status() changes: hiding a comment hides its replies with it, since the
 * site can't show a reply without what it answers; approving one leaves its replies alone.
 */
export const reach = (nodes: Node[], ids: string[], status: CommentStatus): Node[] =>
  (status === "approved" ? nodes.filter((n) => ids.includes(n.id)) : withReplies(nodes, ids)).filter((n) => n.status !== status);

/**
 * The calls that bring these comments and everything under them back to the status they have
 * in `nodes`. Hiding reaches down, so it is done from the top of a thread to its end, and
 * what was approved comes last.
 */
export function undoSteps(nodes: Node[], ids: string[]): { ids: string[]; status: CommentStatus }[] {
  const before = withReplies(nodes, ids);
  const own = new Map(before.map((n) => [n.id, n]));
  const depth = (n: Node): number => {
    let d = 0;
    for (let p = n.parent_id && own.get(n.parent_id); p && d < 50; p = p.parent_id && own.get(p.parent_id)) d++;
    return d;
  };
  const steps = new Map<string, { ids: string[]; status: CommentStatus; rank: number }>();
  for (const n of before) {
    const rank = n.status === "approved" ? 1000 : depth(n);
    const key = `${rank}${n.status}`;
    const step = steps.get(key) ?? { ids: [], status: n.status, rank };
    step.ids.push(n.id);
    steps.set(key, step);
  }
  return [...steps.values()].sort((a, b) => a.rank - b.rank).map(({ ids, status }) => ({ ids, status }));
}

/** Whether something above it is hidden, which keeps an approved reply off the site as well. */
export function underHidden(nodes: Node[], id: string): boolean {
  const own = new Map(nodes.map((n) => [n.id, n]));
  let n = own.get(id);
  for (let i = 0; n?.parent_id && i < 50; i++) {
    n = own.get(n.parent_id);
    if (n && n.status !== "approved") return true;
  }
  return false;
}

export const isAmr = (c: Pick<Node, "author_id">) => c.author_id === ADMIN_UUID;
/** Whether Amr has answered it on the site. */
export const answered = (nodes: Node[], id: string) => nodes.some((n) => n.parent_id === id && isAmr(n) && n.status === "approved");

const clip = (s: string, most: number) => (s.length > most ? `${s.slice(0, most - 1).trimEnd()}…` : s);
/** Names a comment in the activity log: “Mona’s comment on “Title””. */
export const nameOf = (c: Pick<CommentCard, "author_name" | "article" | "author_id">) =>
  `${isAmr(c) ? "your" : `${clip(c.author_name, 40)}’s`} comment${c.article ? ` on “${clip(c.article.title, 90)}”` : ""}`;

export const cannot = (message: string): string =>
  /rate limit/i.test(message) ? "the site takes five replies in ten minutes, and you have sent that many. Try again in a few minutes."
    : /not available for comments/i.test(message) ? "the article is not live, so nothing can be added under it."
      : /invalid parent/i.test(message) ? "the comment is hidden or no longer there. Load the page again."
        : /fetch|network|load failed/i.test(message) ? "there was no connection. Try again in a moment." : message;

/** What is needed to see whether a comment was answered. */
export type Asked = Pick<Node, "id" | "parent_id" | "author_id"> & { created_at: string };

/** Readers' comments that Amr has not written anything after, in the same thread. */
export function unanswered(rows: Asked[]): number {
  const up = new Map(rows.map((r) => [r.id, r.parent_id]));
  const thread = (id: string) => {
    let at = id;
    for (let i = 0; i < 50; i++) { const over = up.get(at); if (!over) break; at = over; }
    return at;
  };
  const answered = new Map<string, string>();
  for (const r of rows) if (isAmr(r)) { const t = thread(r.id); if ((answered.get(t) ?? "") < r.created_at) answered.set(t, r.created_at); }
  return rows.filter((r) => !isAmr(r) && r.created_at > (answered.get(thread(r.id)) ?? "")).length;
}
