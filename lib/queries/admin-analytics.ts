// The readings behind the analytics page. Server only, behind requireAdmin(). What
// they add up to is worked out in lib/admin/analytics.ts. Deliberately no new database
// functions: those have to be rolled out by hand (docs/upgrade-rollout.md).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Fact, Question, Reading } from "@/lib/admin/analytics";

const PAGE = 1000; // the most PostgREST gives in one answer

interface Answer { data: unknown; error: unknown; count?: number | null }

/**
 * Every row of a query, its pages fetched side by side. `page(from, to, first)` asks for
 * one range, and for the exact count too when `first`. Throws when any page fails: part of
 * the rows would quietly skew every figure made from them.
 */
export async function allPages<T>(page: (from: number, to: number, first: boolean) => PromiseLike<Answer>): Promise<T[]> {
  const first = await page(0, PAGE - 1, true);
  if (first.error) throw first.error;
  const pages = Math.ceil((first.count ?? 0) / PAGE);
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page((i + 1) * PAGE, (i + 2) * PAGE - 1, false)));
  const failed = rest.find((r) => r.error);
  if (failed) throw failed.error;
  return [first, ...rest].flatMap((r) => (r.data ?? []) as T[]);
}

const exact = (first: boolean) => (first ? { count: "exact" as const } : undefined);

// Changing the range reads the same three thousand articles again. As with the visits
// (lib/admin/views.ts), a few minutes' memory in the running server spares that.
const KEEP_MS = 3 * 60_000;
let kept: { at: number; facts: Promise<Fact[]> } | null = null;

/** What every article's figures are grouped by, in a few narrow columns. */
export function articleFacts(sb: SupabaseClient, now = Date.now()): Promise<Fact[]> {
  if (kept && now - kept.at < KEEP_MS) return kept.facts;
  const facts = allPages<Fact>((from, to, first) => sb.from("longform_articles")
    .select("id,category,tags,views,published,reactions", exact(first))
    .order("id") // a fixed order, so that no page repeats or skips a row
    .range(from, to));
  kept = { at: now, facts };
  facts.catch(() => { if (kept?.facts === facts) kept = null; });
  return facts;
}

export interface Named { id: string; title: string; slug: string; category: string | null; views: number | null }

/** Titles for the articles that are shown. Asked in lots, to keep each address short. */
export async function articleNames(sb: SupabaseClient, ids: string[]): Promise<Map<string, Named>> {
  const all = [...new Set(ids)];
  const lots = Array.from({ length: Math.ceil(all.length / 80) }, (_, i) => all.slice(i * 80, (i + 1) * 80));
  const answers = await Promise.all(lots.map((lot) => sb.from("longform_articles").select("id,title,slug,category,views").in("id", lot)));
  const failed = answers.find((a) => a.error);
  if (failed) throw failed.error;
  return new Map(answers.flatMap((a) => (a.data ?? []) as Named[]).map((a) => [a.id, a]));
}

/**
 * How far readers get. Reading histories belong to the readers: only this function in
 * the database (migration 0001) may add them up, for the admin alone, and it gives
 * totals since the beginning, never a single reader's row.
 */
export async function readingTotals(sb: SupabaseClient): Promise<Reading> {
  const { data, error } = await sb.rpc("get_reading_engagement");
  if (error) throw error;
  const r = ((data as Record<string, unknown>[] | null)?.[0] ?? {}) as Record<string, unknown>;
  const n = (key: string) => Number(r[key] ?? 0) || 0;
  return { reads: n("reads"), readers: n("readers"), progress: n("avg_progress"), seconds: n("avg_time_spent"), finished: n("completed_count") };
}

/** Every question put to Ask Amr. Only the service key may read the table. */
export function askedQuestions(service: SupabaseClient): Promise<Question[]> {
  return allPages<Question>((from, to, first) => service.from("chat_usage")
    .select("created_at,user_id,tokens_used", exact(first))
    .order("created_at").order("id")
    .range(from, to));
}
