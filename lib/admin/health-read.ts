// The readings behind lib/admin/health.ts. Server only: uses the service key.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { judge, readSettings, type Check, type JobRun, type Readings } from "./health";
import type { Timed } from "./status";
import { utcDay } from "./time";
import { daily, viewRows } from "./views";

const GITHUB = "https://api.github.com/repos/amrelharony/amr-blog/actions";
// How long GitHub may take altogether, and the database for each reading.
const GITHUB_MS = 4000, DATABASE_MS = 8000;
const TEN_MINUTES = 600_000;

/** The service client, or null where its key is not set. */
export function serviceOrNull(): SupabaseClient | null {
  try {
    return createServiceClient();
  } catch {
    return null;
  }
}

// The repository is public, so no key is needed, but there are few answers an hour without one.
// The last ones are kept for ten minutes, here and in the site's own cache.
const heard = new Map<string, { at: number; answer: unknown }>();

async function github<T>(path: string, fresh: boolean, signal: AbortSignal): Promise<T> {
  const had = heard.get(path), known = had && Date.now() - had.at < TEN_MINUTES ? had : null;
  if (known && !fresh) return known.answer as T;
  const headers = { Accept: "application/vnd.github+json" };
  let res = fresh ? await fetch(`${GITHUB}${path}`, { headers, signal, cache: "no-store" }).catch(() => null) : null;
  if (!res?.ok) {
    if (known) return known.answer as T;
    // The number changes every ten minutes. By time alone, the cache would hand out an answer from
    // days ago once more before it asks again.
    res = await fetch(`${GITHUB}${path}&slot=${Math.floor(Date.now() / TEN_MINUTES)}`, { headers, signal, next: { revalidate: 600 } });
  }
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const answer = (await res.json()) as T;
  heard.set(path, { at: Date.now(), answer });
  return answer;
}

interface Run { run_started_at: string; created_at: string; conclusion: string | null; status: string; html_url: string }

/** Recordings still run on GitHub. Publishing checks there do not publish anything. */
async function lastRecording(fresh: boolean, signal: AbortSignal): Promise<JobRun | null> {
  const [run] = (await github<{ workflow_runs?: Run[] }>("/workflows/record-articles.yml/runs?per_page=1&exclude_pull_requests=true", fresh, signal)).workflow_runs ?? [];
  return run ? { at: run.run_started_at ?? run.created_at, result: run.conclusion, status: run.status, url: run.html_url } : null;
}

/** A worker can finish just one step. A skipped step must not reset its own clock.
 * Keep explicit false results so the latest failure cannot hide behind a previous success. */
async function latestPublishingRun(service: SupabaseClient, field: "sweep_ok" | "linkedin_ok"): Promise<JobRun | null | undefined> {
  const response = await orNull(service.from("publishing_ticks").select("finished_at,sweep_ok,linkedin_ok")
    .eq("kind", "publish").not("finished_at", "is", null).not(field, "is", null)
    .order("finished_at", { ascending: false }).limit(1));
  if (!response?.data || response.error) return undefined;
  const row = response.data[0];
  if (!row) return null;
  if (!Number.isFinite(Date.parse(row.finished_at)) || typeof row[field] !== "boolean") return undefined;
  return { at: row.finished_at, result: row[field] ? "success" : "failure", status: "completed", url: "https://supabase.com/dashboard" };
}

/** What a reading gives, or null when it fails or takes too long. */
export const orNull = <T,>(p: PromiseLike<T>): Promise<T | null> => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<null>((done) => { timer = setTimeout(() => done(null), DATABASE_MS); });
  return Promise.race([Promise.resolve(p).then((v) => v, () => null), late]).finally(() => clearTimeout(timer));
};

/**
 * Everything the checks need. `sb` is the signed-in admin's own client. Whatever can't
 * be read comes back as null and shows as "can't tell", never as an error page.
 */
export async function readHealth(sb: SupabaseClient, now = Date.now(), fresh = false): Promise<Readings> {
  const service = serviceOrNull();
  const since = new Date(now - 7 * 86_400_000).toISOString();
  const signal = AbortSignal.timeout(GITHUB_MS);
  const amount = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const r = await q;
    if (r.error) throw r.error;
    return r.count ?? 0;
  };
  const rows = async <T,>(q: PromiseLike<{ data: unknown; error: unknown }>) => {
    const r = await q;
    if (r.error) throw r.error;
    return (r.data ?? []) as T[];
  };
  const head = { count: "exact" as const, head: true };
  const people = () => sb.from("newsletter_subscribers").select("id", head).is("unsubscribed_at", null);

  const started = performance.now();
  const [database, visits, oldest, scheduledArticles, scheduledThoughts, confirmed, waiting, digest, unmatched, unposted, sweep, linkedin, expiry, recordings] = await Promise.all([
    orNull(rows(sb.from("longform_articles").select("id").limit(1)).then(() => performance.now() - started)),
    service ? orNull(viewRows(service, 90, now, fresh)) : null,
    // On its own, because the rows above go back only 90 days and the clean-up may be further behind.
    service ? orNull(rows<{ day: string }>(service.from("article_view_daily").select("day").order("day").limit(1))) : null,
    orNull(rows<Timed>(sb.from("longform_articles").select("published,scheduled_at").eq("published", false).not("scheduled_at", "is", null).limit(500))),
    orNull(rows<Timed>(sb.from("microblog").select("published,scheduled_at").not("scheduled_at", "is", null).or(`published.eq.false,scheduled_at.gt.${new Date(now).toISOString()}`).limit(500))),
    orNull(amount(people().eq("confirmed", true))),
    orNull(amount(people().eq("confirmed", false))),
    orNull(rows<NonNullable<Readings["digest"]>>(sb.rpc("get_recent_bulletins", { p_limit: 1 }))),
    orNull((async () => {
      const { data, count, error } = await sb.from("longform_articles").select("title", { count: "exact" }).eq("published", true).is("embedding", null).order("created_at", { ascending: false }).limit(5);
      if (error) throw error;
      return { n: count ?? 0, titles: (data as { title: string }[]).map((a) => a.title) };
    })()),
    orNull(rows<{ scheduled_at: string | null; created_at: string }>(sb.from("longform_articles").select("scheduled_at,created_at").eq("published", true).or("linkedin_posted.is.null,linkedin_posted.eq.false").or(`scheduled_at.gte.${since},and(scheduled_at.is.null,created_at.gte.${since})`).limit(500))),
    service ? latestPublishingRun(service, "sweep_ok").catch(() => undefined) : undefined,
    service ? latestPublishingRun(service, "linkedin_ok").catch(() => undefined) : undefined,
    service ? orNull(rows<{ expires_at: string | null }>(service.from("publishing_config")
      .select("expires_at").eq("name", "linkedin").limit(1))) : null,
    lastRecording(fresh, signal).catch(() => undefined),
  ]);
  const days = visits?.map((v) => v.day).sort() ?? [], today = utcDay(now), yesterday = utcDay(now - 86_400_000);
  return {
    now, settings: readSettings(), database,
    views: visits && daily(visits, days[0] ?? yesterday, yesterday),
    today: visits?.reduce((n, v) => (v.day === today ? n + v.views : n), 0) ?? 0,
    oldestView: oldest?.[0]?.day ?? days[0] ?? null,
    scheduledArticles, scheduledThoughts,
    subscribers: confirmed == null || waiting == null ? null : { confirmed, waiting },
    digest: digest ? digest[0] ?? null : undefined,
    withoutEmbedding: unmatched && unmatched.n, unmatched: unmatched?.titles,
    linkedinMissing: unposted && unposted.map((a) => a.scheduled_at ?? a.created_at),
    linkedinExpiresAt: expiry?.[0]?.expires_at ?? null,
    jobs: { sweep, linkedin, recordings },
  };
}

// The menu shows how many checks need a look, so every page asks. Two minutes' memory
// keeps that from slowing the console down.
const KEEP_MS = 2 * 60_000;
let kept: { at: number; checks: Promise<Check[]> } | null = null;

/** `fresh` asks everything again, GitHub too: "Check again" has to see a repair. */
export function health(sb: SupabaseClient, fresh = false, now = Date.now()): Promise<Check[]> {
  if (!fresh && kept && now - kept.at < KEEP_MS) return kept.checks;
  const readings = readHealth(sb, now, fresh), checks = readings.then(judge);
  const mine = { at: now, checks };
  kept = mine;
  // What the database did not say is asked again soon, so that it doesn't stand beside numbers it gave since.
  readings.then((r) => {
    const serviceMiss = r.settings.service && (!r.views || r.jobs.sweep === undefined || r.jobs.linkedin === undefined);
    if (r.database == null || serviceMiss || !r.scheduledArticles || r.digest === undefined || r.withoutEmbedding == null) mine.at = Date.now() - KEEP_MS + 10_000;
  }, () => {});
  checks.catch(() => { if (kept === mine) kept = null; });
  return checks;
}
