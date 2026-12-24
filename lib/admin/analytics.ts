// What the analytics page works out from the visits, the articles' facts and the
// questions put to Ask Amr. Nothing is read here; lib/queries/admin-analytics.ts does that.
import { CATEGORY_LABELS } from "@/lib/categories";
import { csvCell } from "@/lib/csv";
import { visitsSay } from "./overview";
import { count, utcDay } from "./time";
import { daily, findGaps, period, type Gap, type Period, type Point, type ViewRow } from "./views";

const DAY = 86_400_000;

export const RANGES = [7, 30, 60] as const;
export type Days = (typeof RANGES)[number];

/** The range in the address. Anything else means 30 days. */
export function readDays(raw: string | string[] | undefined): Days {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return RANGES.find((d) => d === n) ?? 30;
}

const inWords = (day: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)).replace(",", "");
/** "Tue 15 Dec" */
export const dayLabel = (day: string) => inWords(day, { weekday: "short", day: "numeric", month: "short" });
/** "15 December" */
export const dayName = (day: string) => inWords(day, { day: "numeric", month: "long" });

/** The first and the last whole day of a range that ends yesterday. */
export const spanOf = (days: number, now = Date.now()) => ({ from: utcDay(now - days * DAY), to: utcDay(now - DAY) });

/* ── Visits ── */

export interface FairPeriod extends Period {
  /** Stretches without counting in the days before. */
  beforeGaps: Gap[];
  /** Days of this period on which visits were counted. */
  counted: number;
  /** Whether the two periods can be set side by side at all. */
  fair: boolean;
  best: Point | null;
}

const missing = (gaps: Gap[]) => gaps.reduce((n, g) => n + g.days, 0);

/**
 * The period and the one before it, with the days without counting found in everything
 * the table holds. `period()` looks only at the days it compares, so a stretch that began
 * earlier looks to it like the time before the first visit, and its empty days would
 * count as days when nobody came.
 */
export function fairPeriod(rows: ViewRow[], days: number, now = Date.now()): FairPeriod {
  const p = period(rows, days, now);
  const { from, to } = spanOf(days, now);
  const oldest = rows.reduce((min, r) => (r.day < min ? r.day.slice(0, 10) : min), to);
  const all = findGaps(daily(rows, oldest, to));
  // Days from before the table begins were not counted either.
  if (rows.length && oldest > from) all.unshift({ from, to: utcDay(Date.parse(oldest) - DAY), days: 0 });
  const within = (a: string, b: string) => all.flatMap((g) => {
    const lo = g.from > a ? g.from : a, hi = g.to < b ? g.to : b;
    return lo <= hi ? [{ from: lo, to: hi, days: (Date.parse(hi) - Date.parse(lo)) / DAY + 1 }] : [];
  });
  const gaps = within(from, to);
  const beforeGaps = p.before ? within(p.before[0].day, p.before[p.before.length - 1].day) : [];
  const rate = (total: number, g: Gap[]) => total / Math.max(1, days - missing(g));
  const out = {
    ...p, gaps, beforeGaps, beforeMissing: missing(beforeGaps), counted: days - missing(gaps),
    perDay: rate(p.total, gaps), beforePerDay: p.beforeTotal == null ? null : rate(p.beforeTotal, beforeGaps),
  };
  return {
    ...out, fair: visitsSay(out).share != null,
    best: p.now.reduce<Point | null>((top, d) => (d.views > (top?.views ?? 0) ? d : top), null),
  };
}

const add = (sums: Map<string, number>, id: string, n: number) => sums.set(id, (sums.get(id) ?? 0) + n);

/** Visits per article from `from` to `to`, both included. */
export function visitsBetween(rows: ViewRow[], from: string, to: string): Map<string, number> {
  const sums = new Map<string, number>();
  for (const r of rows) if (r.day >= from && r.day <= to) add(sums, r.article_id, r.views);
  return sums;
}

export interface Moved {
  id: string;
  views: number;
  /** What the days before would have brought in as many counted days; null when there is no fair comparison. */
  was: number | null;
}

/** Every article that was opened in the period, most visits first. */
export function movedArticles(rows: ViewRow[], p: FairPeriod): Moved[] {
  const now = visitsBetween(rows, p.now[0].day, p.now[p.now.length - 1].day);
  const before = p.fair && p.before ? visitsBetween(rows, p.before[0].day, p.before[p.before.length - 1].day) : null;
  const scale = p.counted / Math.max(1, p.days - p.beforeMissing);
  return [...now].map(([id, views]) => ({ id, views, was: before && (before.get(id) ?? 0) * scale }))
    .sort((a, b) => b.views - a.views || a.id.localeCompare(b.id));
}

// Most articles get a visit or two a month. Below these, a rise is one person.
export const LEAST_VISITS = 5, LEAST_GAIN = 3;

/** The articles that gained most on the days before. */
export function goingUp(all: Moved[]): Moved[] {
  return all.filter((a) => a.was != null && a.views >= LEAST_VISITS && a.views - Math.round(a.was) >= LEAST_GAIN)
    .sort((a, b) => b.views - b.was! - (a.views - a.was!) || b.views - a.views || a.id.localeCompare(b.id));
}

export interface Change { way: "up" | "down" | "same"; says: string }

/** "15 more", "3 fewer", against the days before. */
export function changeOf(a: Pick<Moved, "views" | "was">): Change | null {
  if (a.was == null) return null;
  const before = Math.round(a.was), gain = a.views - before;
  if (!gain) return { way: "same", says: "No change" };
  if (!before) return { way: "up", says: "None before" };
  return gain > 0 ? { way: "up", says: `${gain.toLocaleString("en")} more` } : { way: "down", says: `${(-gain).toLocaleString("en")} fewer` };
}

/* ── Categories and topics ── */

export interface Fact {
  id: string;
  category: string | null;
  tags: string[] | null;
  views: number | null;
  published: boolean | null;
  reactions: Record<string, number> | null;
}

export interface Group {
  /** Null for articles without a category. */
  name: string | null;
  /** Live articles only, for all three figures. */
  articles: number;
  visits: number;
  /** Visits per live article. */
  each: number;
}

const grouped = (sums: Map<string | null, { articles: number; visits: number }>): Group[] =>
  [...sums].map(([name, g]) => ({ name, ...g, each: g.articles ? g.visits / g.articles : 0 }));

/** All live articles together, to measure the groups against. */
export function overall(facts: Fact[], visits: Map<string, number>): Group {
  const live = facts.filter((f) => f.published);
  return grouped(new Map([[null, { articles: live.length, visits: live.reduce((n, f) => n + (visits.get(f.id) ?? 0), 0) }]]))[0];
}

/**
 * The categories, most visits first. All of the site's own are there, even without a
 * visit; a name that is none of them stays visible rather than vanishing. Articles
 * without a category come last, and only while there are any.
 */
export function byCategory(facts: Fact[], visits: Map<string, number>): Group[] {
  const sums = new Map<string | null, { articles: number; visits: number }>(CATEGORY_LABELS.map((l) => [l, { articles: 0, visits: 0 }]));
  for (const f of facts) {
    if (!f.published) continue;
    const g = sums.get(f.category) ?? { articles: 0, visits: 0 };
    sums.set(f.category, { articles: g.articles + 1, visits: g.visits + (visits.get(f.id) ?? 0) });
  }
  return grouped(sums).sort((a, b) => Number(a.name === null) - Number(b.name === null) || b.visits - a.visits || b.articles - a.articles || a.name!.localeCompare(b.name!));
}

export function byTopic(facts: Fact[], visits: Map<string, number>): Group[] {
  const sums = new Map<string | null, { articles: number; visits: number }>();
  for (const f of facts) {
    if (!f.published) continue;
    const seen = visits.get(f.id) ?? 0;
    for (const tag of new Set((f.tags ?? []).map((t) => (t || "").trim()).filter(Boolean))) {
      const g = sums.get(tag) ?? { articles: 0, visits: 0 };
      sums.set(tag, { articles: g.articles + 1, visits: g.visits + seen });
    }
  }
  return grouped(sums);
}

/** With fewer articles than this, one lucky article makes a topic look good. */
export const LEAST_ARTICLES = 3;

export function topTopics(all: Group[], by: "visits" | "each", n = 12): Group[] {
  return all.filter((g) => g.visits > 0 && (by === "visits" || g.articles >= LEAST_ARTICLES))
    .sort((a, b) => b[by] - a[by] || b.visits - a.visits || a.name!.localeCompare(b.name!)).slice(0, n);
}

/** Visits per article, two digits at least: "94", "6.1", "1.0", "0.37". */
export const eachLabel = (n: number) => (!n || n >= 9.95 ? Math.round(n).toLocaleString("en") : n.toLocaleString("en", { minimumSignificantDigits: 2, maximumSignificantDigits: 2 }));

/* ── Days of the week ── */

export interface Weekday { name: string; average: number; days: number; best: Point | null }

const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const inGap = (day: string, gaps: Gap[]) => gaps.some((g) => day >= g.from && day <= g.to);

/** The average for each day of the week, or null while there are fewer than three counted ones of each. */
export function weekdays(points: Point[], gaps: Gap[], least = 3): Weekday[] | null {
  const kept: Point[][] = WEEK.map(() => []);
  for (const p of points) if (!inGap(p.day, gaps)) kept[(new Date(`${p.day}T00:00:00Z`).getUTCDay() + 6) % 7].push(p);
  if (kept.some((k) => k.length < least)) return null;
  return kept.map((k, i) => ({
    name: WEEK[i], days: k.length, average: k.reduce((n, p) => n + p.views, 0) / k.length,
    best: k.reduce<Point | null>((top, p) => (p.views > (top?.views ?? 0) ? p : top), null),
  }));
}

/** Which day is the busiest, and whether a single day made it so. */
export function weekdaysSay(week: Weekday[]): string {
  const ranked = [...week].sort((a, b) => b.average - a.average);
  const [top] = ranked, last = ranked[ranked.length - 1];
  const mean = week.reduce((n, d) => n + d.average, 0) / week.length;
  if (!mean || top.average < mean * 1.15) return last.average < mean * 0.85 ? `${last.name} is the quietest day. The others are much the same.` : "Much the same on every day of the week.";
  const without = top.best && top.days > 1 ? (top.average * top.days - top.best.views) / (top.days - 1) : top.average;
  const lucky = without <= ranked[1].average && top.best;
  return `${top.name} is the busiest day${last.average < mean * 0.85 ? ` and ${last.name} the quietest` : ""}.${lucky ? ` One day alone, ${dayName(top.best!.day)}, put ${top.name} first.` : ""}`;
}

/* ── How they read ── */

export interface Reading { reads: number; readers: number; progress: number; seconds: number; finished: number }

/** The day from which progress is measured over the article's text rather than the whole page. */
export const MEASURED_SINCE = "2026-12-22";
/** Below this many readings, a handful of people move every share. */
export const FEW_READINGS = 500;

/**
 * Who came back for more. There is one reading for each reader and article, so of
 * 163 readers with 208 readings at most 45 can have opened a second article.
 */
export function comingBack(r: Reading): string {
  const more = Math.min(r.readers, r.reads - r.readers);
  if (r.readers < 1) return "";
  if (more <= 0) return "Each of them opened one article.";
  if (more >= r.readers) return `${eachLabel(r.reads / r.readers)} articles each on average.`;
  return `At most ${more.toLocaleString("en")} of them opened a second article.`;
}

/** "1 min 43 s" */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds)), m = Math.floor(s / 60);
  if (!m) return `${s} s`;
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
}

/* ── Ask Amr ── */

export interface Question { created_at: string; user_id: string; tokens_used: number | null }

export interface Asked {
  points: Point[];
  total: number;
  people: number;
  tokens: number;
  today: number;
  /** Since the first question. */
  ever: { total: number; people: number; since: string | null };
}

export function asked(rows: Question[], days: number, now = Date.now()): Asked {
  const { from, to } = spanOf(days, now), today = utcDay(now);
  const day = (q: Question) => q.created_at.slice(0, 10);
  const inside = rows.filter((q) => day(q) >= from && day(q) <= to);
  const people = (list: Question[]) => new Set(list.map((q) => q.user_id)).size;
  return {
    points: daily(inside.map((q) => ({ day: day(q), views: 1 })), from, to),
    total: inside.length, people: people(inside), tokens: inside.reduce((n, q) => n + (q.tokens_used ?? 0), 0),
    today: rows.filter((q) => day(q) === today).length,
    ever: { total: rows.length, people: people(rows), since: rows.reduce<string | null>((min, q) => (!min || day(q) < min ? day(q) : min), null) },
  };
}

/* ── Reactions ── */

// The names readers see under an article (components/ArticleEngagement.tsx).
const REACTIONS: Record<string, string> = { heart: "Love", fire: "Fire", bulb: "Insightful", clap: "Bravo", target: "On point" };

export interface Loved { total: number; kinds: { name: string; n: number }[]; top: { id: string; n: number }[]; articles: number }

export function loved(facts: Fact[], n = 5): Loved {
  const kinds = new Map<string, number>();
  const top: Loved["top"] = [];
  for (const f of facts) {
    let own = 0;
    for (const [key, raw] of Object.entries(f.reactions ?? {})) {
      const times = Number(raw) || 0;
      if (times <= 0) continue;
      own += times;
      add(kinds, REACTIONS[key] ?? key.charAt(0).toUpperCase() + key.slice(1), times);
    }
    if (own) top.push({ id: f.id, n: own });
  }
  top.sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
  return { total: top.reduce((s, t) => s + t.n, 0), articles: top.length, top: top.slice(0, n), kinds: [...kinds].map(([name, k]) => ({ name, n: k })).sort((a, b) => b.n - a.n) };
}

/* ── Files ── */

// The mark at the start tells spreadsheets that titles are in UTF-8.
export const csvFile = (rows: unknown[][]) => `\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;

export const daysCsv = (p: FairPeriod) => csvFile([
  ["Day", "Visits", "Note"],
  ...p.now.map((d) => (inGap(d.day, p.gaps) ? [d.day, "", "Not counted"] : [d.day, d.views, ""])),
]);

export function articlesCsv(moved: Moved[], named: Map<string, { title: string; slug: string; category: string | null; views: number | null }>, p: FairPeriod, site: string): string {
  return csvFile([
    ["Article", "Address", "Category", `Visits in ${count(p.days, "day")}`, ...(p.fair ? ["Visits in the days before, for as many counted days"] : []), "Views since it was published"],
    ...moved.flatMap((m) => {
      const a = named.get(m.id);
      return a ? [[a.title, `${site}/p/${a.slug}`, a.category ?? "", m.views, ...(p.fair ? [Math.round(m.was ?? 0)] : []), a.views ?? 0]] : [];
    }),
  ]);
}
