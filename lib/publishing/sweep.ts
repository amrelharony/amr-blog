import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { logEvent } from "@/lib/log";
import { revalidateListings } from "@/lib/listing-pages";
import { revalidateTagPages } from "@/lib/tag-pages";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Bound every Supabase fetch: a hung connection must not wedge the cron run
// (nothing here retries — the next scheduled invocation is the retry).
const FETCH_TIMEOUT_MS = 8_000;

// Refresh recent entries as well so a missed cache invalidation recovers on the next run.
const SCHEDULED_TAG_WINDOW_MS = 4 * 24 * 60 * 60 * 1000;

export async function runSweep(checkOnly: boolean) {
  const started = Date.now();
  logEvent("cron.keepalive.start");
  const ts = new Date().toISOString();
  const sbHeaders = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" };
  try {
    // 1. Ping (keep-alive)
    const ping = await fetch(`${SB_URL}/rest/v1/longform_articles?select=id&limit=1`, {
      headers: sbHeaders,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (checkOnly) {
      return NextResponse.json({ ok: ping.ok, checkOnly: true }, { status: ping.ok ? 200 : 502 });
    }
    // The scheduler also publishes in SQL before dispatch, so the site can recover from an outage.
    //    A failure is reported at the end (502), after the remaining steps have run.
    const publishError = await fetch(`${SB_URL}/rest/v1/rpc/publish_scheduled_posts`, {
      method: "POST",
      headers: { ...sbHeaders, apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY },
      body: "{}",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    }).then(
      (res) => (res.ok ? null : `HTTP ${res.status}`),
      (err: Error) => err.message,
    );
    // 3. Refresh ISR so newly-published scheduled posts appear
    revalidatePath("/");
    revalidatePath("/thoughts");
    // 3b. ...including the lists and feeds, their own /p/ pages and their tag pages, which nothing else
    //     revalidates for a scheduled publish. The article page matters: a visit
    //     before go-live (the editor's View button) caches a 404 for the page's
    //     daily ISR window, and the LinkedIn post and subscriber email link
    //     straight to it. publish_scheduled_posts keeps scheduled_at, so
    //     "published, scheduled_at within the window" covers what just went live.
    //     Repeat sweeps re-mark the same few pages stale, which costs nothing until
    //     a page is next visited. Best-effort.
    try {
      const since = new Date(Date.now() - SCHEDULED_TAG_WINDOW_MS).toISOString();
      const res = await fetch(
        `${SB_URL}/rest/v1/longform_articles?select=slug,tags&published=eq.true` +
          `&scheduled_at=gte.${encodeURIComponent(since)}&scheduled_at=lte.${encodeURIComponent(ts)}&limit=50`,
        { headers: sbHeaders, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) },
      );
      if (res.ok) {
        const rows = (await res.json()) as { slug: string | null; tags: string[] | null }[];
        if (rows.length > 0) revalidateListings();
        for (const r of rows) if (r.slug) revalidatePath(`/p/${r.slug}`);
        revalidateTagPages(rows.flatMap((r) => r.tags || []));
      }
    } catch {
      /* article and tag pages fall back to their TTL */
    }
    // 4. Prune the trending view-rollup past its 60-day window (service role —
    //    the table is RLS-locked with no policies; skip silently if unconfigured).
    const svcKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (svcKey) {
      const cutoff = new Date(Date.now() - 60 * 86400_000).toISOString().slice(0, 10);
      await fetch(`${SB_URL}/rest/v1/article_view_daily?day=lt.${cutoff}`, {
        method: "DELETE",
        headers: { apikey: svcKey, Authorization: `Bearer ${svcKey}` },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }).catch(() => {});
    }

    // 5. Instant-notification sweep: cover scheduled publishes (which have no
    //    request-time trigger) and resume half-sent runs. Keep processing
    //    independent work, but surface query and delivery failures to the cron.
    //    Count article attempts, never addresses or private error details.
    const notifications = {
      processed: 0, skipped: 0, failed: 0, unconfigured: 0, refused: 0, down: 0, queryErrors: 0,
    };
    try {
      const { createServiceClient } = await import("@/lib/supabase/service");
      const { runArticleNotify } = await import("@/lib/newsletter/notify");
      const svc = createServiceClient();
      const since = new Date(Date.now() - 7 * 86400_000).toISOString();
      const { data: due, error: dueError } = await svc
        .from("longform_articles")
        .select("id,article_notification_log(id)")
        .eq("published", true)
        .gte("scheduled_at", since)
        .lte("scheduled_at", ts)
        .is("article_notification_log", null)
        .order("scheduled_at", { ascending: true })
        .limit(20);
      if (dueError || !Array.isArray(due)) notifications.queryErrors++;
      // Leave room in the function deadline for a final mail batch and receipt.
      // Never re-enter a failed batch again in the same invocation.
      const attempted = new Set<string>();
      const outOfTime = () => Date.now() - started > 95_000;
      for (const row of due ?? []) {
        if (outOfTime()) { notifications.down++; break; }
        const logs = (row as { article_notification_log?: { id: string }[] }).article_notification_log;
        if (!logs || logs.length === 0) {
          attempted.add(row.id);
          notifications[await runArticleNotify((row as { id: string }).id)]++;
        }
      }
      // Offer both 'pending' (resume) and 'in_progress' (potentially wedged) rows;
      // runArticleNotify's resolveClaim decides whether a run is stale enough to
      // reclaim, so a fresh in_progress run is simply skipped. Without in_progress
      // here, a wedged row would never be revisited and the reclaim path is dead.
      const { data: pend, error: pendingError } = await svc
        .from("article_notification_log")
        .select("article_id")
        .in("status", ["pending", "in_progress"])
        .limit(10);
      if (pendingError || !Array.isArray(pend)) notifications.queryErrors++;
      for (const p of pend ?? []) {
        if (attempted.has(p.article_id)) continue;
        if (outOfTime()) { notifications.down++; break; }
        notifications[await runArticleNotify((p as { article_id: string }).article_id)]++;
      }
    } catch {
      notifications.queryErrors++;
    }
    const { failed, down, refused, unconfigured, queryErrors } = notifications;
    const notificationsOk = failed + down + refused + unconfigured + queryErrors === 0;
    const publishOk = publishError === null;
    const ok = ping.ok && publishOk && notificationsOk;
    const summary = { ok, checkOnly: false, status: ping.status, publishOk, notificationsOk, notifications };
    logEvent("cron.keepalive.end", {
      ...summary,
      pingStatus: ping.status,
      publishError,
      durationMs: Date.now() - started,
    });
    // The next scheduled run, never an inline retry, resumes unfinished work.
    return NextResponse.json({ ...summary, ts }, { status: ok ? 200 : 502 });
  } catch (err) {
    logEvent("cron.keepalive.error", {
      message: (err as Error).message,
      durationMs: Date.now() - started,
    });
    return NextResponse.json({ ok: false, error: "Sweep interrupted", ts }, { status: 500 });
  }
}
