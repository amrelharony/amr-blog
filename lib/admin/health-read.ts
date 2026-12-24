// The readings behind lib/admin/health.ts. Server only: uses the service key.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { judge, readSettings, type Check, type JobRun, type Readings } from "./health";
import type { Timed } from "./status";
import { utcDay } from "./time";
import { daily, viewRows } from "./views";

const API = "https://api.github.com/repos/amrelharony/amr-blog/actions/workflows";

/** The service client, or null where its key is not set. */
export function serviceOrNull(): SupabaseClient | null {
  try {
    return createServiceClient();
  } catch {
    return null;
  }
}

/** The newest run of a scheduled job. The repository is public, so no key is needed; asked at most every ten minutes. */
async function lastRun(file: string): Promise<JobRun | null> {
  const res = await fetch(`${API}/${file}/runs?per_page=1&exclude_pull_requests=true`, {
    headers: { Accept: "application/vnd.github+json" },
    next: { revalidate: 600 },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const run = ((await res.json()) as { workflow_runs?: { run_started_at: string; created_at: string; conclusion: string | null; status: string; html_url: string }[] }).workflow_runs?.[0];
  return run ? { at: run.run_started_at ?? run.created_at, result: run.conclusion, status: run.status, url: run.html_url } : null;
}

const orNull = <T,>(p: PromiseLike<T>): Promise<T | null> => Promise.resolve(p).then((v) => v, () => null);

/**
 * Everything the checks need. `sb` is the signed-in admin's own client. Whatever can't
 * be read comes back as null and shows as "can't tell", never as an error page.
 */
export async function readHealth(sb: SupabaseClient, now = Date.now()): Promise<Readings> {
  const service = serviceOrNull();
  const since = new Date(now - 2 * 86_400_000).toISOString();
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
  const articles = () => sb.from("longform_articles").select("id", head);
  const people = () => sb.from("newsletter_subscribers").select("id", head).is("unsubscribed_at", null);

  const started = performance.now();
  const [database, visits, scheduledArticles, scheduledThoughts, confirmed, waiting, digest, liveArticles, withoutEmbedding, linkedinWaiting, linkedinEver, liJob, recJob] = await Promise.all([
    orNull(rows(sb.from("longform_articles").select("id").limit(1)).then(() => performance.now() - started)),
    service ? orNull(viewRows(service, 90, now)) : null,
    orNull(rows<Timed>(sb.from("longform_articles").select("published,scheduled_at").eq("published", false).not("scheduled_at", "is", null).limit(500))),
    orNull(rows<Timed>(sb.from("microblog").select("published,scheduled_at").not("scheduled_at", "is", null).or(`published.eq.false,scheduled_at.gt.${new Date(now).toISOString()}`).limit(500))),
    orNull(amount(people().eq("confirmed", true))),
    orNull(amount(people().eq("confirmed", false))),
    sb.rpc("get_recent_bulletins", { p_limit: 1 }).then((r) => (r.error ? undefined : ((r.data?.[0] ?? null) as Readings["digest"])), () => undefined),
    orNull(amount(articles().eq("published", true))),
    orNull(amount(articles().eq("published", true).is("embedding", null))),
    orNull(amount(articles().eq("published", true).or("linkedin_posted.is.null,linkedin_posted.eq.false").or(`scheduled_at.gte.${since},and(scheduled_at.is.null,created_at.gte.${since})`))),
    orNull(amount(articles().eq("linkedin_posted", true))),
    lastRun("publish-linkedin.yml").catch(() => undefined),
    lastRun("record-articles.yml").catch(() => undefined),
  ]);
  const days = visits?.map((v) => v.day).sort() ?? [];
  return {
    now, settings: readSettings(), database,
    views: visits && daily(visits, days[0] ?? utcDay(now - 86_400_000), utcDay(now - 86_400_000)),
    oldestView: days[0] ?? null,
    scheduledArticles, scheduledThoughts,
    subscribers: confirmed == null || waiting == null ? null : { confirmed, waiting },
    digest, liveArticles, withoutEmbedding, linkedinWaiting, linkedinEver,
    jobs: { linkedin: liJob, recordings: recJob },
  };
}

// The menu shows how many checks need a look, so every page asks. Two minutes' memory
// keeps that from slowing the console down.
let kept: { at: number; checks: Promise<Check[]> } | null = null;

export function health(sb: SupabaseClient, fresh = false, now = Date.now()): Promise<Check[]> {
  if (!fresh && kept && now - kept.at < 2 * 60_000) return kept.checks;
  const checks = readHealth(sb, now).then(judge);
  kept = { at: now, checks };
  checks.catch(() => { kept = null; });
  return checks;
}
