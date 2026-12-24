// Visits per article per day, for the overview, the analytics and the health
// page. The table keeps about 60 days and only the service key may read it
// (migration 0012), so everything here runs on the server behind requireAdmin().
import type { SupabaseClient } from "@supabase/supabase-js";
import { utcDay } from "./time";

const DAY = 86_400_000;
const PAGE = 1000;

export interface ViewRow { article_id: string; day: string; views: number }
export interface Point { day: string; views: number }

const addDays = (day: string, n: number) => utcDay(Date.parse(`${day}T00:00:00Z`) + n * DAY);

/** Every row from `from` on. Pages are fetched side by side, since there are about 14 of them. */
async function readRows(service: SupabaseClient, from: string): Promise<ViewRow[]> {
  const page = (i: number) => service.from("article_view_daily")
    .select("article_id,day,views", i ? undefined : { count: "exact" })
    .gte("day", from)
    .order("day", { ascending: true }).order("article_id", { ascending: true })
    .range(i * PAGE, i * PAGE + PAGE - 1);
  const first = await page(0);
  if (first.error) throw first.error;
  const pages = Math.min(120, Math.ceil((first.count ?? 0) / PAGE));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 1)));
  const failed = rest.find((r) => r.error);
  if (failed) throw failed.error;
  return [first, ...rest].flatMap((r) => (r.data ?? []) as ViewRow[]);
}

// Moving between the console's pages reads the same rows again and again. A few
// minutes' memory in the running server spares the database most of it.
const kept = new Map<string, { at: number; rows: Promise<ViewRow[]> }>();
const KEEP_MS = 3 * 60_000;

/** `fresh` reads them again, for a reader who wants to see whether a repair worked. */
export function viewRows(service: SupabaseClient, days = 90, now = Date.now(), fresh = false): Promise<ViewRow[]> {
  const from = utcDay(now - days * DAY);
  const had = kept.get(from);
  if (!fresh && had && now - had.at < KEEP_MS) return had.rows;
  const rows = readRows(service, from);
  kept.clear();
  kept.set(from, { at: now, rows });
  rows.catch(() => kept.delete(from));
  return rows;
}

/** One point for each day from `from` to `to`, both included, zero where nothing was counted. */
export function daily(rows: { day: string; views: number | null }[], from: string, to: string): Point[] {
  const sums = new Map<string, number>();
  for (const r of rows) {
    const day = r.day.slice(0, 10);
    sums.set(day, (sums.get(day) ?? 0) + (r.views ?? 0));
  }
  const out: Point[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) out.push({ day, views: sums.get(day) ?? 0 });
  return out;
}

export interface Gap { from: string; to: string; days: number }

/**
 * Runs of days on which nobody was counted at all, although days before were
 * busy. With visits every day of the year, an empty day means that the counting
 * stopped, not the reading; while there are few visits, it takes two in a row. An
 * empty stretch that is still going on counts too; days before the first visit do not.
 */
export function findGaps(points: Point[]): Gap[] {
  const first = points.findIndex((p) => p.views > 0);
  if (first < 0) return [];
  const busy = points.filter((p) => p.views > 0).map((p) => p.views).sort((a, b) => a - b);
  const usual = busy[busy.length >> 1];
  if (usual < 5) return []; // too quiet for an empty day to mean anything
  const least = usual < 20 ? 2 : 1;
  const gaps: Gap[] = [];
  for (let i = first; i < points.length; i++) {
    if (points[i].views > 0) continue;
    let end = i;
    while (end + 1 < points.length && points[end + 1].views === 0) end++;
    if (end - i + 1 >= least) gaps.push({ from: points[i].day, to: points[end].day, days: end - i + 1 });
    i = end;
  }
  return gaps;
}

export interface Period {
  days: number;
  /** Whole days only, ending yesterday, since today is not over. */
  now: Point[];
  /** The same number of days before those, or null when the table holds less than half of them. */
  before: Point[] | null;
  total: number;
  beforeTotal: number | null;
  /** Visits on an average day that was counted; days inside a gap are left out. */
  perDay: number;
  beforePerDay: number | null;
  gaps: Gap[];
  /** Stretches without counting in the days before. */
  beforeGaps: Gap[];
  /** Days without counting in the days before. */
  beforeMissing: number;
  /** Days of this period on which visits were counted. */
  counted: number;
  today: number;
}

const sum = (points: Point[]) => points.reduce((n, p) => n + p.views, 0);

export function period(rows: { day: string; views: number | null }[], days: number, now = Date.now()): Period {
  const today = utcDay(now);
  const oldest = rows.reduce((min, r) => (r.day < min ? r.day.slice(0, 10) : min), today);
  const to = addDays(today, -1), from = addDays(today, -days);
  const current = daily(rows, from, to);
  const wasTo = addDays(from, -1), wasFrom = addDays(from, -days);
  const before = oldest <= addDays(wasFrom, days >> 1) ? daily(rows, wasFrom, wasTo) : null;
  // Looked for in everything the table holds. A stretch without counting that began before
  // these days would otherwise look like the time before the first visit.
  const all = findGaps(daily(rows, oldest < from ? oldest : from, to));
  if (rows.length && oldest > from) all.unshift({ from, to: addDays(oldest, -1), days: 0 }); // the table begins later
  else if (before && oldest > wasFrom) all.unshift({ from: wasFrom, to: addDays(oldest, -1), days: 0 });
  const cut = (a: string, b: string) => all.flatMap((g) => {
    const lo = g.from > a ? g.from : a, hi = g.to < b ? g.to : b;
    return lo <= hi ? [{ from: lo, to: hi, days: (Date.parse(hi) - Date.parse(lo)) / DAY + 1 }] : [];
  });
  const gaps = cut(from, to), beforeGaps = before ? cut(wasFrom, wasTo) : [];
  const missing = (g: Gap[]) => g.reduce((n, x) => n + x.days, 0);
  const rate = (points: Point[], g: Gap[]) => sum(points) / Math.max(1, points.length - missing(g));
  return {
    days, now: current, before, total: sum(current), beforeTotal: before && sum(before),
    perDay: rate(current, gaps), beforePerDay: before && rate(before, beforeGaps),
    gaps, beforeGaps, beforeMissing: missing(beforeGaps), counted: days - missing(gaps),
    today: sum(rows.filter((r) => r.day.slice(0, 10) === today) as Point[]),
  };
}

/** Visits per article over whole days, most first. */
export function topArticles(rows: ViewRow[], days: number, now = Date.now()): { id: string; views: number }[] {
  const today = utcDay(now), from = addDays(today, -days);
  const sums = new Map<string, number>();
  for (const r of rows) if (r.day >= from && r.day < today) sums.set(r.article_id, (sums.get(r.article_id) ?? 0) + r.views);
  return [...sums].map(([id, views]) => ({ id, views })).sort((a, b) => b.views - a.views || a.id.localeCompare(b.id));
}
