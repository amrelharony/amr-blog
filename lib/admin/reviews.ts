// Review links: a private page with one draft, for people the author asks to read it.
// `article_reviews` holds a row per link, with the reviewers' remarks inside it.
// The two readers below take the client as an argument, so this file is safe to import
// anywhere; the client with the service key is only ever made on the server.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Remark { name: string; text: string; at: string | null }
export interface ReviewLink { token: string; made: string; ends: string; remarks: Remark[]; /** Its signed address on the site, which only the author is given (lib/admin/review-link.ts). */ path?: string | null }
/** What GET /api/review answers. `opens` is false where the site lacks the key that lets a review page show a draft. */
export interface ReviewLinks { links: ReviewLink[]; opens: boolean }

export interface Draft { title: string; slug: string; excerpt: string; content: string; summary: string; live: boolean }
export type Review =
  | { state: "open"; ends: string; remarks: Remark[]; draft: Draft }
  | { state: "ended"; ends: string }
  | { state: "unknown" }
  | { state: "failed"; why: string };

/** How long a link works, as create_review_link() in the database has it. */
export const WORKS_MS = 7 * 86_400_000;
/** The longest remark the page takes, and the database keeps. */
export const LONGEST = 4000;
/** The name under a remark whose writer gave none. */
export const NO_NAME = "Reviewer";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Links carry crypto.randomUUID(); anything else is turned away before the database is asked. */
export const isToken = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

const time = (at: string | null | undefined) => Date.parse(at ?? "") || 0;
const word = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The remarks kept in a row, oldest first. Whatever does not look like one is left out. */
export function remarks(json: unknown): Remark[] {
  if (!Array.isArray(json)) return [];
  return json
    .flatMap((r: Record<string, unknown> | null) => {
      const text = word(r?.text);
      return text ? [{ text, name: word(r?.reviewer) || NO_NAME, at: time(word(r?.created_at)) ? word(r?.created_at) : null }] : [];
    })
    .sort((a, b) => time(a.at) - time(b.at));
}

const same = (a: Pick<Remark, "name" | "text">, all: Remark[]) => all.filter((b) => b.text === a.text.trim() && b.name === (a.name.trim() || NO_NAME)).length;
/** Whether a remark sent just now is among those kept, also when the same words were sent before. */
export const wasKept = (sent: Pick<Remark, "name" | "text">, before: Remark[], after: Remark[]) => same(sent, after) > same(sent, before);

interface Row { article_id: string; review_token: string; comments: unknown; created_at: string; expires_at: string }

/** The links that still work and those that have ended, both newest first. */
export function byEnd(links: ReviewLink[], now: number): { open: ReviewLink[]; ended: ReviewLink[] } {
  const all = [...links].sort((a, b) => time(b.made) - time(a.made));
  return { open: all.filter((l) => time(l.ends) > now), ended: all.filter((l) => time(l.ends) <= now) };
}

/** Every link of one article. Throws where the table can't be read. */
export async function linksOf(sb: SupabaseClient, articleId: string): Promise<ReviewLink[]> {
  const { data, error } = await sb.from("article_reviews").select("review_token,comments,created_at,expires_at").eq("article_id", articleId).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return (data as Row[]).map((r) => ({ token: r.review_token, made: r.created_at, ends: r.expires_at, remarks: remarks(r.comments) }));
}

/** What is behind a link: that one draft while the link works, and no more than its page needs. `sb` has the service key. */
export async function openReview(sb: SupabaseClient, token: string, fits: (article: string) => boolean, now = Date.now()): Promise<Review> {
  if (!isToken(token)) return { state: "unknown" };
  const link = await sb.from("article_reviews").select("article_id,comments,expires_at").eq("review_token", token).maybeSingle<Row>();
  if (link.error) return { state: "failed", why: link.error.message };
  if (!link.data || !fits(link.data.article_id)) return { state: "unknown" };
  // A link without an end counts as ended: a draft is never open for good.
  if (!(time(link.data.expires_at) > now)) return { state: "ended", ends: link.data.expires_at };
  const { data: a, error } = await sb.from("longform_articles").select("title,slug,excerpt,content,tldr,published").eq("id", link.data.article_id)
    .maybeSingle<{ title: string | null; slug: string | null; excerpt: string | null; content: string | null; tldr: string | null; published: boolean }>();
  if (error) return { state: "failed", why: error.message };
  if (!a) return { state: "unknown" };
  return {
    state: "open", ends: link.data.expires_at, remarks: remarks(link.data.comments),
    draft: { title: word(a.title), slug: word(a.slug), excerpt: word(a.excerpt), content: a.content ?? "", summary: word(a.tldr), live: a.published },
  };
}
