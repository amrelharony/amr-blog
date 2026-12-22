// Pure aggregation helpers for the discovery pages (/archive, /tags, /series) —
// no Supabase, fully unit-testable. The paged fetches live in lib/queries/articles.ts.

export interface ArchiveRow {
  slug: string;
  title: string;
  created_at: string;
  category?: string | null;
}

/** What a month's tower in the archive city stands for. */
export interface MonthGroup {
  year: number;
  /** 0 for January. */
  month: number;
  count: number;
  /** How many of them are about technology or fintech. The rest are business and leadership. */
  tech: number;
}

/** The two inks: technology and fintech in one, business and leadership in the other. */
export const isTech = (category: string | null | undefined) => /^(tech|fintech)$/i.test(category ?? "");

/** Months that have articles, oldest first. Rows with unparseable dates are dropped. */
export function groupByMonth(rows: { created_at: string; category?: string | null }[]): MonthGroup[] {
  const months = new Map<number, MonthGroup>();
  for (const r of rows) {
    const date = new Date(r.created_at);
    const key = date.getUTCFullYear() * 12 + date.getUTCMonth();
    if (!Number.isFinite(key)) continue;
    let group = months.get(key);
    if (!group) months.set(key, (group = { year: Math.floor(key / 12), month: key % 12, count: 0, tech: 0 }));
    group.count++;
    if (isTech(r.category)) group.tech++;
  }
  return [...months.entries()].sort((a, b) => a[0] - b[0]).map(([, group]) => group);
}

export interface YearGroup {
  year: number;
  count: number;
}

/** Publication years with counts, newest first. Rows with unparseable dates are dropped. */
export function groupByYear(rows: { created_at: string }[]): YearGroup[] {
  const counts = new Map<number, number>();
  for (const r of rows) {
    const y = new Date(r.created_at).getUTCFullYear();
    if (!Number.isFinite(y)) continue;
    counts.set(y, (counts.get(y) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year - a.year);
}

/** The rows published in a given year, newest first. */
export function articlesInYear<T extends { created_at: string }>(rows: T[], year: number): T[] {
  return rows
    .filter((r) => new Date(r.created_at).getUTCFullYear() === year)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface TopicRow {
  slug: string;
  tags: string[] | null;
  category?: string | null;
}

/**
 * Tag frequencies across articles, by count desc then name. Tags are counted
 * by exact stored value (the corpus normalizes casing at ingest).
 */
export function tagCounts(rows: { tags: string[] | null }[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    for (const t of new Set(r.tags)) {
      if (!t) continue;
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** A shared tag leads to its collection. Group every one-article topic by
 * destination so its slug only travels once in the directory payload. */
export function topicDirectory(rows: TopicRow[]) {
  const counts = tagCounts(rows);
  const shared = counts.filter(t => t.count > 1);
  const singles = new Set(counts.filter(t => t.count === 1).map(t => t.tag));
  const direct = rows.flatMap(({ slug, tags }) => {
    const names = [...new Set(tags)].filter(tag => singles.has(tag)).sort((a, b) => a.localeCompare(b));
    return names.length ? [{ slug, label: names.join(" · ") }] : [];
  }).sort((a, b) => a.label.localeCompare(b.label));
  return { total: counts.length, shared, direct };
}

/** The most used topics as places on a globe, and which of them share articles. */
export interface TopicMap {
  topics: {
    tag: string;
    count: number;
    /** Share of its articles that are about technology or fintech, 0 to 1. */
    tech: number;
    /** Where it stands on a globe with a radius of 1. */
    at: [number, number, number];
  }[];
  /** Two topics by their place in the list, and how many articles they share. */
  links: [number, number, number][];
}

/**
 * Lays the `size` most used topics out on a globe. Topics that often appear in the same
 * article pull each other close, and all others push each other away, so subjects end up
 * as continents. The same rows always give the same map.
 */
export function topicMap(rows: TopicRow[], size = 56): TopicMap {
  const top = tagCounts(rows).filter((t) => t.count > 1).slice(0, size);
  const place = new Map(top.map((t, i) => [t.tag, i]));
  const tech = top.map(() => 0);
  const together = new Map<number, number>();
  for (const { tags, category } of rows) {
    const found = [...new Set(tags)].map((t) => place.get(t)).filter((i) => i !== undefined).sort((a, b) => a - b);
    if (isTech(category)) for (const i of found) tech[i]++;
    found.forEach((a, i) => found.slice(i + 1).forEach((b) => {
      const key = a * top.length + b;
      together.set(key, (together.get(key) ?? 0) + 1);
    }));
  }
  const pairs = [...together].map(([key, n]): [number, number, number] => [Math.floor(key / top.length), key % top.length, n]);

  // Start evenly spread out, then let the topics settle.
  const at = top.map((_, i): [number, number, number] => {
    const y = 1 - ((i + 0.5) / top.length) * 2, a = i * 2.399963, r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  });
  const steps = 260;
  for (let step = 0; step < steps; step++) {
    const push = at.map((): [number, number, number] => [0, 0, 0]);
    const pull = (a: number, b: number, force: number) => {
      for (let k = 0; k < 3; k++) {
        const d = (at[b][k] - at[a][k]) * force;
        push[a][k] += d;
        push[b][k] -= d;
      }
    };
    for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
      const far = Math.max(0.05, Math.hypot(at[b][0] - at[a][0], at[b][1] - at[a][1], at[b][2] - at[a][2]));
      pull(a, b, -0.055 / far ** 3);
    }
    for (const [a, b, n] of pairs) pull(a, b, 2.6 * Math.min(0.5, n / Math.min(top[a].count, top[b].count)));
    const heat = 0.09 * (1 - step / steps);
    at.forEach((p, i) => {
      const force = Math.hypot(...push[i]) || 1;
      for (let k = 0; k < 3; k++) p[k] += (push[i][k] / force) * Math.min(heat, force * 0.05);
      const r = Math.hypot(...p);
      for (let k = 0; k < 3; k++) p[k] /= r;
    });
  }
  const short = (n: number) => Math.round(n * 1000) / 1000;
  return {
    topics: top.map(({ tag, count }, i) => ({ tag, count, tech: short(tech[i] / count), at: at[i].map(short) as [number, number, number] })),
    links: pairs.filter(([, , n]) => n > 1).sort((x, y) => y[2] - x[2] || x[0] - y[0] || x[1] - y[1]).slice(0, 96),
  };
}

/** Chip font-size weight (px) for the /tags cloud: log-scaled between bounds. */
export function tagWeight(count: number, max: number, minPx = 12, maxPx = 26): number {
  if (max <= 1 || count <= 0) return minPx;
  const norm = Math.log(count + 1) / Math.log(max + 1);
  return Math.round(minPx + (maxPx - minPx) * Math.min(1, norm));
}

export interface SeriesSummary {
  name: string;
  count: number;
  latest: string; // ISO date of the most recent part
}

/** Distinct series with part counts, most recently updated first. */
export function seriesIndex(rows: { series_name: string | null; created_at: string }[]): SeriesSummary[] {
  const map = new Map<string, SeriesSummary>();
  for (const r of rows) {
    const name = (r.series_name || "").trim();
    if (!name) continue;
    const cur = map.get(name);
    if (!cur) map.set(name, { name, count: 1, latest: r.created_at });
    else {
      cur.count += 1;
      if (r.created_at > cur.latest) cur.latest = r.created_at;
    }
  }
  return [...map.values()].sort((a, b) => b.latest.localeCompare(a.latest));
}
