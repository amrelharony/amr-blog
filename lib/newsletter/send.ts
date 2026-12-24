// Shared newsletter-digest pipeline, extracted from app/api/newsletter/bulletin
// so BOTH the Vercel-cron route (secret-authed) and the new admin console
// (session-authed /api/admin/newsletter) reuse one send() path and one HTML
// builder — no duplicated logic, and bulletin_log is written identically.
import { logEvent } from "@/lib/log";
import { deliverAll } from "@/lib/newsletter/mail";
import { withRetry } from "@/lib/retry";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// Service-role key, NOT the anon key: the bulletin RPCs return subscriber
// emails and mutate bulletin_log, so their EXECUTE is revoked from anon/
// authenticated (db/migrations/0015). This module only ever runs server-side
// (secret-authed cron route + session-authed admin route), never in a browser.
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://fintechbilinguals.amrelharony.com";
const BATCH = 90;

export interface BulletinArticle {
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image: string | null;
  created_at: string;
  tags: string[] | null;
}
interface Subscriber {
  email: string;
  unsubscribe_token: string;
  job_title: string | null;
}

export interface BulletinResult {
  ok?: boolean;
  error?: string;
  skipped?: boolean;
  reason?: string;
  articles?: number;
  sent?: number;
  totalSubscribers?: number;
  remaining?: number;
}

function esc(s: string) {
  return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// A hung Supabase connection would otherwise wedge the whole cron run
// (maxDuration = 60 on the bulletin route) — bound every fetch.
const RPC_TIMEOUT_MS = 10_000;

async function rpc<T>(fn: string, params?: unknown): Promise<T> {
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(params || {}),
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`RPC ${fn} failed: ${res.status} ${await res.text()}`);
  // A function that returns nothing answers with an empty body.
  const body = await res.text();
  return (body ? JSON.parse(body) : undefined) as T;
}

// PostgREST caps every result set — including set-returning RPCs — at ~1000 rows. For
// reads that must return EVERY row (the full recipient list), page with the Range header
// until a short page comes back. Relies on the RPC having a deterministic ORDER BY, which
// the offset-based resume in runBulletinSend already assumes.
async function rpcAll<T>(fn: string, params?: unknown): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "Range-Unit": "items",
        Range: `${from}-${from + PAGE - 1}`,
      },
      body: JSON.stringify(params || {}),
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`RPC ${fn} failed: ${res.status} ${await res.text()}`);
    const rows = (await res.json()) as T[];
    if (!Array.isArray(rows) || rows.length === 0) break;
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Take back a run that has emailed nobody. */
async function dropRun(id: string) {
  const res = await fetch(`${SB_URL}/rest/v1/bulletin_log?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Dropping a digest run failed: ${res.status} ${await res.text()}`);
}

/** Run (or resume) a digest send. Returns an HTTP status + JSON body for the caller. */
export async function runBulletinSend(): Promise<{ status: number; result: BulletinResult }> {
  const RESEND_KEY = process.env.RESEND_API_KEY;
  if (!RESEND_KEY) return { status: 500, result: { error: "RESEND_API_KEY not configured" } };
  if (!SB_KEY) return { status: 500, result: { error: "SUPABASE_SERVICE_ROLE_KEY not configured" } };

  type Batch = { id: string; recipient_count: number; batch_remaining: number; articles_since: string };
  const claimed = await rpc<Batch[]>("claim_pending_bulletin", {});
  const pending = Array.isArray(claimed) && claimed.length ? claimed[0] : null;

  type Logged = { id: string; sent_at: string; batch_remaining: number };
  const latest = async (status: string) => (await rpc<Logged[] | null>("get_last_bulletin", { p_status: status }))?.[0];

  const last = pending ? undefined : await latest("sent");
  const articlesSince = pending?.articles_since ?? last?.sent_at ?? new Date(Date.now() - 14 * 86400000).toISOString();

  const articles = await rpc<BulletinArticle[]>("get_bulletin_articles", { p_since: articlesSince });
  if (!Array.isArray(articles) || articles.length === 0)
    return { status: 200, result: { ok: true, skipped: true, reason: "No new articles" } };

  const subscribers = await rpcAll<Subscriber>("get_bulletin_subscribers");
  if (!Array.isArray(subscribers) || subscribers.length === 0)
    return { status: 200, result: { ok: true, skipped: true, reason: "No confirmed subscribers" } };

  // recipient_count is frozen when the run is created, and claim_pending_bulletin derives
  // the resume offset from it (recipient_count - batch_remaining). The subscriber list is
  // re-fetched every batch and drifts: new confirmations append at the tail (ORDER BY
  // created_at asc) and unsubscribes shrink it. `remaining` must therefore be anchored to
  // that same frozen count so the stored batch_remaining advances the offset by exactly
  // this batch's length. Deriving it from the live length instead lets every new
  // confirmation pull the next offset backwards and re-send the boundary subscribers.
  const total = pending ? pending.recipient_count : subscribers.length;
  let offset = 0;
  let logId: string | null = null;
  if (pending) {
    offset = Math.max(0, pending.recipient_count - pending.batch_remaining);
    logId = pending.id;
  }
  const batch = subscribers.slice(offset, offset + BATCH);

  // Claim the in-progress slot BEFORE sending anything: the unique partial index
  // idx_bulletin_in_progress rejects a concurrent invocation (e.g. the Vercel cron
  // GET racing a manual admin "Send now" POST), so only ONE run dispatches the
  // first batch — otherwise both would email batch 1 before either claimed the lock.
  if (!logId) {
    try {
      logId = await rpc<string>("create_bulletin_log", {
        p_article_count: articles.length,
        p_recipient_count: subscribers.length,
        // Nobody has been emailed yet. If this run is cut off, the next one starts over;
        // Resend skips the people it already accepted (see deliver in mail.ts).
        p_batch_remaining: subscribers.length,
        p_articles_since: articlesSince,
        p_status: "in_progress",
      });
    } catch (e) {
      if (/duplicate key|unique constraint|idx_bulletin_in_progress/i.test(String((e as Error).message)))
        return { status: 200, result: { ok: true, skipped: true, reason: "Another send in progress" } };
      throw e;
    }
    // A whole run can fit between the claim above and this slot. Now that the slot is
    // ours no other run can start, so look again whether there is still a digest to send.
    const [newest, waiting] = await Promise.all([latest("sent"), latest("pending")]);
    if (newest?.id !== last?.id || (waiting?.batch_remaining ?? 0) > 0) {
      await withRetry(() => dropRun(logId!), { attempts: 3, delaysMs: [300, 1200] });
      return { status: 200, result: { ok: true, skipped: true, reason: "Another send in progress" } };
    }
  }

  const { done, sent, down } = await deliverAll(RESEND_KEY, batch, (sub) => ({
    mail: {
      from: "Amr Elharony <noreply@updates.amrelharony.com>",
      to: [sub.email],
      subject: `${articles.length} New Article${articles.length !== 1 ? "s" : ""} — Biweekly Digest`,
      html: bulletinHTML(articles, `${SITE}/api/newsletter/unsubscribe?token=${encodeURIComponent(sub.unsubscribe_token)}`),
    },
    key: `digest/${logId}/${sub.unsubscribe_token}`,
  }));
  // When the live list is exhausted (the tail unsubscribed), finish — otherwise a shrunk
  // list would leave a 'pending' row that reclaims empty batches forever.
  const remaining = offset + done >= subscribers.length ? 0 : Math.max(0, total - offset - done);

  // Emails for this batch are already out. If this write is lost the run stays
  // 'in_progress' and the 2h stale reclaim (claim_pending_bulletin) will re-send
  // the whole batch — so retry a few times before surfacing the failure.
  try {
    await withRetry(
      () => rpc("update_bulletin_log", { p_id: logId, p_batch_remaining: remaining, p_status: remaining > 0 ? "pending" : "sent" }),
      { attempts: 3, delaysMs: [300, 1200] },
    );
  } catch (e) {
    logEvent("bulletin.update_log_failed", { logId, remaining, sent, message: (e as Error).message });
    throw e; // route already logs cron.bulletin.error and returns 500
  }

  const counts = { articles: articles.length, sent, totalSubscribers: subscribers.length, remaining };
  if (down) {
    logEvent("bulletin.stopped", { logId, sent, remaining });
    if (sent === 0)
      return {
        status: 502,
        result: { error: "The email service is not accepting emails. Nobody was skipped: send again to continue.", ...counts },
      };
  }
  return { status: 200, result: { ok: true, ...counts } };
}

/** What the NEXT digest would contain — for the admin preview (no send, no log). */
export async function previewBulletin(): Promise<{ html: string; articleCount: number; subscriberCount: number; since: string }> {
  const last = await rpc<{ sent_at: string }[]>("get_last_bulletin", { p_status: "sent" });
  const since = Array.isArray(last) && last.length ? last[0].sent_at : new Date(Date.now() - 14 * 86400000).toISOString();
  const articles = await rpc<BulletinArticle[]>("get_bulletin_articles", { p_since: since });
  const subscribers = await rpcAll<Subscriber>("get_bulletin_subscribers");
  const list = Array.isArray(articles) ? articles : [];
  const html = list.length ? bulletinHTML(list, `${SITE}/api/newsletter/unsubscribe?token=PREVIEW`) : "";
  return { html, articleCount: list.length, subscriberCount: Array.isArray(subscribers) ? subscribers.length : 0, since };
}

export function bulletinHTML(articles: BulletinArticle[], unsubUrl: string) {
  const mono = "'JetBrains Mono',monospace";
  const sans = "'Inter',system-ui,-apple-system,sans-serif";
  const cards = articles
    .map((a) => {
      const date = new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const tags = (a.tags || [])
        .slice(0, 3)
        .map(
          (t) =>
            `<span style="display:inline-block;padding:3px 10px;background:rgba(0,225,255,0.06);color:#00e1ff;border-radius:20px;font-size:10px;font-family:${mono};margin-right:6px;border:1px solid rgba(0,225,255,0.1)">${esc(t)}</span>`,
        )
        .join("");
      const link = `${SITE}/p/${encodeURIComponent(a.slug)}`;
      return `<tr><td style="padding:0 0 24px">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#0c1018;border-radius:15px;overflow:hidden;border:1px solid rgba(0,225,255,0.15)">
          <tr><td style="padding:24px 28px">
            <div style="font-size:11px;color:#64748b;font-family:${mono};letter-spacing:0.5px;padding-bottom:12px">◆ ${date}</div>
            <h2 style="margin:0 0 10px;line-height:1.4"><a href="${link}" style="color:#f0f2f5;font-size:18px;font-weight:700;text-decoration:none;font-family:${sans}">${esc(a.title)}</a></h2>
            ${a.excerpt ? `<p style="color:#8a95a8;font-size:13px;line-height:1.7;margin:0 0 16px;font-family:${sans}">${esc(a.excerpt.slice(0, 200))}${a.excerpt.length > 200 ? "…" : ""}</p>` : ""}
            ${tags ? `<div style="margin-bottom:18px">${tags}</div>` : ""}
            <a href="${link}" style="display:inline-block;padding:8px 18px;color:#00e1ff;font-size:11px;font-weight:700;text-decoration:none;font-family:${mono};letter-spacing:0.8px;background:rgba(0,225,255,0.06);border-radius:6px;border:1px solid rgba(0,225,255,0.1)">READ MORE →</a>
          </td></tr>
        </table>
      </td></tr>`;
    })
    .join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#06080f;font-family:${sans}">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#06080f"><tr><td align="center" style="padding:48px 16px 40px">
<table width="600" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%">
  <tr><td style="padding:0 0 36px;text-align:center">
    <p style="margin:0 0 6px;color:#64748b;font-size:11px;font-family:${mono};letter-spacing:2px;text-transform:uppercase">BIWEEKLY DIGEST</p>
    <h1 style="margin:0 0 8px;color:#f0f2f5;font-size:26px;font-weight:800;font-family:${sans}">Your Latest Articles</h1>
    <p style="margin:0 0 22px;color:#64748b;font-size:13px;font-family:${mono}">${articles.length} article${articles.length !== 1 ? "s" : ""}</p>
    <div style="width:80px;height:3px;border-radius:3px;background:linear-gradient(90deg,#00e1ff,#6366f1,#a855f7);margin:0 auto"></div>
  </td></tr>
  ${cards}
  <tr><td style="text-align:center;padding:12px 0 40px">
    <a href="${SITE}/" style="display:inline-block;padding:15px 40px;color:#06080f;font-weight:700;font-size:12px;text-decoration:none;letter-spacing:1.5px;text-transform:uppercase;font-family:${mono};border-radius:10px;background:linear-gradient(135deg,#00e1ff,#6366f1)">VIEW ALL ARTICLES</a>
  </td></tr>
  <tr><td style="text-align:center;padding:28px 0 0;border-top:1px solid rgba(255,255,255,.06)">
    <p style="color:#475569;font-size:11px;margin:16px 0 12px;font-family:${sans}">You're receiving this because you subscribed at <a href="${SITE}" style="color:#64748b;text-decoration:none">fintechbilinguals.amrelharony.com</a></p>
    <a href="${unsubUrl}" style="color:#475569;font-size:11px;text-decoration:underline;font-family:${sans}">Unsubscribe</a>
    <p style="color:#1e293b;font-size:10px;margin:20px 0 0;font-family:${mono};letter-spacing:1.5px">© ${new Date().getFullYear()} AMR ELHARONY</p>
  </td></tr>
</table></td></tr></table></body></html>`;
}
