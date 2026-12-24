// Reads articles for the console, drafts and scheduled ones included, through the
// signed-in admin's own client. The public site's reads are in lib/queries/articles.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { INCOMPLETE, neverLive } from "@/lib/admin/articles";
import { articleSearch, titleFilter } from "@/lib/admin/search";
import {
  PAGE_SIZE, inTab, isNarrowed, lateBefore, orderOf, toRow,
  type ArticleRow, type Counts, type ListState, type Order, type StoredArticle,
} from "@/lib/admin/article-list";

// The builder's own type is too deep to be generic over (see lib/queries/activity.ts),
// so the filters see only the methods they call, each of which returns the same builder.
interface Filterable {
  eq(column: string, value: unknown): Filterable;
  is(column: string, value: null): Filterable;
  not(column: string, operator: string, value: unknown): Filterable;
  or(filters: string): Filterable;
}

function narrow<Q>(query: Q, s: ListState): Q {
  let q = query as unknown as Filterable;
  if (s.status === "live") q = q.eq("published", true);
  if (s.status === "scheduled") q = q.eq("published", false).not("scheduled_at", "is", null);
  if (s.status === "draft") q = q.eq("published", false).is("scheduled_at", null);
  if (s.needs === "category") q = q.is("category", null);
  if (s.needs === "details") q = q.or(INCOMPLETE);
  if (s.category) q = q.eq("category", s.category);
  const search = articleSearch(s.q);
  if (search) q = q.or(search);
  return q as unknown as Q;
}

const SORTED: Record<Order, [column: string, ascending: boolean]> = {
  match: ["created_at", false], newest: ["created_at", false], oldest: ["created_at", true],
  views: ["views", false], edited: ["updated_at", false], title: ["title", true], due: ["scheduled_at", true],
};
const COLUMNS = "id,title,slug,published,scheduled_at,created_at,updated_at,views,category,series_name,series_order,tags,excerpt,tldr,linkedin_posted";

export interface ArticleList {
  rows: ArticleRow[];
  /** The page that is shown: the last one when a later one was asked for. */
  page: number;
  pages: number;
  /** How many there are in each tab with what is asked for now. */
  counts: Counts;
  /** The same with nothing asked for. */
  library: Counts;
  /** What choosing either of these would show. */
  lacking: { category: number; details: number };
}

/**
 * One page of the list with every number around it. Throws when the database does not answer.
 * `service` may read which articles were announced; without it that is taken for no.
 */
export async function readArticleList(sb: SupabaseClient, state: ListState, service: SupabaseClient | null, now = Date.now()): Promise<ArticleList> {
  const articles = () => sb.from("longform_articles");
  const amount = async (s: ListState, late = false) => {
    const all = narrow(articles().select("id", { count: "exact", head: true }), s);
    const { count, error } = await (late ? all.lt("scheduled_at", lateBefore(now)) : all);
    if (error) throw error;
    return count ?? 0;
  };
  const counted = async (s: ListState): Promise<Counts> => {
    const [live, scheduled, late, drafts] = await Promise.all([
      amount({ ...s, status: "live" }), amount({ ...s, status: "scheduled" }), amount({ ...s, status: "scheduled" }, true), amount({ ...s, status: "draft" }),
    ]);
    return { live, scheduled, late, drafts };
  };

  const order = orderOf(state);
  const like = titleFilter(state.q);
  const read = async (from: number, size: number, titles?: boolean) => {
    let query = narrow(articles().select(COLUMNS), state);
    if (titles != null && like) query = titles ? query.ilike("title", like) : query.not("title", "ilike", like);
    const [column, ascending] = SORTED[order];
    const { data, error } = await query.order(column, { ascending }).order("id", { ascending: false }).range(from, from + size - 1);
    if (error) throw error;
    return (data ?? []) as StoredArticle[];
  };
  // The best match is one in the title. Those come first, then the ones that only have
  // the words in their text, as one list with pages running across both.
  const titled = order === "match" && like
    ? (async () => {
      const { count, error } = await narrow(articles().select("id", { count: "exact", head: true }), state).ilike("title", like);
      if (error) throw error;
      return count ?? 0;
    })()
    : null;
  const readPage = async (page: number) => {
    const from = (page - 1) * PAGE_SIZE;
    if (!titled) return read(from, PAGE_SIZE);
    const [first, found] = await Promise.all([read(from, PAGE_SIZE, true), titled]);
    if (first.length === PAGE_SIZE) return first;
    return [...first, ...await read(Math.max(0, from - found), PAGE_SIZE - first.length, false)];
  };

  const none: ListState = { ...state, needs: "", category: "", q: "" };
  const [asked, counts, library, category, details, empty] = await Promise.all([
    readPage(state.page),
    counted(state),
    isNarrowed(state) ? counted(none) : null,
    amount({ ...state, needs: "category", category: "" }),
    amount({ ...state, needs: "details" }),
    articles().select("id").or("content.is.null,content.eq.").limit(1000),
  ]);
  if (empty.error) throw empty.error;
  const pages = Math.max(1, Math.ceil(inTab(counts, state.status) / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const rows = page === state.page ? asked : await readPage(page);
  const withoutText = new Set((empty.data ?? []).map((a: { id: string }) => a.id));
  const unsure = rows.filter(neverLive).map((a) => a.id);
  const log = service && unsure.length ? (await service.from("article_notification_log").select("article_id").in("article_id", unsure)).data : null;
  const announced = new Set((log ?? []).map((l: { article_id: string }) => l.article_id));
  return { rows: rows.map((a) => toRow(a, withoutText, now, announced)), page, pages, counts, library: library ?? counts, lacking: { category, details } };
}

/**
 * True if `slug` is already used by a different article — checked SERVER-SIDE so
 * it is immune to the 1000-row cap (the in-memory isSlugTaken() only sees the
 * current page). Returns false on error to avoid blocking a save on a transient
 * lookup failure (the DB unique constraint remains the hard backstop).
 */
export async function slugTakenServer(
  sb: SupabaseClient,
  slug: string,
  currentId: string,
): Promise<boolean> {
  const s = slug.trim().toLowerCase();
  if (!s) return false;
  let query = sb.from("longform_articles").select("id").eq("slug", s).limit(1);
  if (currentId) query = query.neq("id", currentId);
  const { data, error } = await query.maybeSingle();
  if (error) return false;
  return !!data;
}
