// Newsletter double opt-in.
// POST: the sign-up form. Saves the address and emails its confirmation link (Resend).
// GET: the reader opened that link.
// The rules live in lib/newsletter/subscribe.ts and confirm.ts, where they are tested.
import { NextRequest, NextResponse } from "next/server";
import { isValidConfirmToken, confirmationSucceeded } from "@/lib/newsletter/confirm";
import { parseSignup, saveSignup, type Signup } from "@/lib/newsletter/subscribe";
import { createServiceClient } from "@/lib/supabase/service";
import { createIpWindow, clientIpFrom } from "@/lib/rate-limit/ip-window";
import { logEvent } from "@/lib/log";

// Every POST can send an email. Without a cap, a loop over one address would flood
// that inbox. Per-IP in-memory window (per-instance on Vercel, so it blunts the
// loop; Resend's own limits are the outer backstop). GET confirms are unaffected.
const signupLimiter = createIpWindow({ limit: 5, windowMs: 10 * 60_000 });
const FAILED = "Couldn't send the confirmation email. Please try again in a moment.";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://fintechbilinguals.amrelharony.com";

function esc(s: string) {
  return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function page(title: string, body: string) {
  return new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — Amr Elharony</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Inter',system-ui,sans-serif;background:#0a0e17;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
.card{max-width:440px;text-align:center;padding:48px 32px;border:1px solid rgba(255,255,255,.08);border-radius:16px;background:rgba(255,255,255,.03)}
.icon{font-size:48px;margin-bottom:16px}.title{font-size:22px;font-weight:700;margin-bottom:8px}.sub{font-size:14px;color:#94a3b8;line-height:1.6;margin-bottom:24px}
a.btn{display:inline-block;padding:12px 28px;background:#00e1ff;color:#0a0e17;font-weight:700;font-size:13px;text-decoration:none;border-radius:8px;letter-spacing:.5px;text-transform:uppercase}</style></head><body><div class="card">${body}</div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
// Bound every call, same as lib/newsletter/send.ts: an unbounded fetch lets a hung
// Supabase connection hold the invocation to the platform ceiling.
const RPC_TIMEOUT_MS = 10_000;

async function rpc(fn: string, params: unknown) {
  return fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
  });
}

async function alreadyConfirmed(token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return false;
  try {
    const { data } = await createServiceClient()
      .from("newsletter_subscribers")
      .select("confirmed,unsubscribed_at")
      .eq("confirmation_token", token)
      .maybeSingle();
    return data?.confirmed === true && !data.unsubscribed_at;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("token");
  if (!isValidConfirmToken(token)) {
    return page("Invalid Link", `<div class="icon">⚠️</div><div class="title">Invalid Link</div><div class="sub">This confirmation link is missing or malformed.</div><a class="btn" href="${SITE}">Go to Fintech Bilinguals</a>`);
  }
  // A transient network failure or the timeout above rejects here. Unhandled, that
  // replaced this route's whole reason for existing — the styled result page — with a
  // raw Next 500. Treat it as "couldn't confirm right now" and tell the user to retry:
  // the link is still valid, so a second click succeeds.
  let res: Response;
  try {
    res = await rpc("confirm_newsletter", { p_token: token });
  } catch (e) {
    logEvent("newsletter.confirm.rpc_error", { message: e instanceof Error ? e.message : String(e) });
    return page("Try Again", `<div class="icon">⚠️</div><div class="title">Something Went Wrong</div><div class="sub">We couldn't confirm your subscription just now. Your link is still valid — please try it again in a moment.</div><a class="btn" href="${SITE}">Go to Fintech Bilinguals</a>`);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {}
  // Company mail filters often open links before the reader does, and people click
  // twice. The database answers false then, but the subscription is fine.
  if (!confirmationSucceeded(res.ok, body) && !(await alreadyConfirmed(token as string))) {
    return page("Invalid or Expired", `<div class="icon">⚠️</div><div class="title">Invalid or Expired Link</div><div class="sub">This confirmation link may have expired. Please subscribe again.</div><a class="btn" href="${SITE}">Subscribe Again</a>`);
  }
  return page("Subscription Confirmed", `<div class="icon">✅</div><div class="title">You're In!</div><div class="sub">Your subscription is confirmed. New articles from Amr Elharony will come to your inbox.</div><a class="btn" href="${SITE}">Read Articles</a>`);
}

/** Sign up: save the address as unconfirmed and email its confirmation link. */
export async function POST(req: NextRequest) {
  const answer = (status: number, body: object, headers = {}) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
  try {
    const ip = clientIpFrom(req.headers);
    const rl = signupLimiter.check(ip);
    if (!rl.allowed) {
      logEvent("newsletter.confirm.rate_limited", { ip });
      return answer(
        429,
        { error: "Too many attempts. Please try again in a few minutes." },
        { "Retry-After": String(rl.retryAfterSec) },
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return answer(400, { error: "Invalid JSON body" });
    }
    const signup = parseSignup(body);
    if ("problem" in signup) return answer(400, { error: signup.problem });

    // Checked first, so that nobody is saved who then can't be emailed.
    const RESEND_KEY = process.env.RESEND_API_KEY;
    if (!RESEND_KEY) {
      logEvent("newsletter.confirm.not_configured", {});
      return answer(503, { error: FAILED });
    }

    const result = await saveSignup(createServiceClient(), signup);
    if (result.state === "blocked") return answer(400, { error: "Please use a corporate email address." });
    if (result.state === "subscribed") return answer(200, { subscribed: true });

    const confirmUrl = `${SITE}/api/newsletter/confirm?token=${encodeURIComponent(result.token)}`;
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Amr Elharony <noreply@updates.amrelharony.com>",
        to: [signup.email],
        subject: "Confirm your subscription — Amr Elharony",
        html: confirmEmail(confirmUrl, signup.frequency),
      }),
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
    });
    if (!emailRes.ok) {
      logEvent("newsletter.confirm.send_failed", { status: emailRes.status });
      return answer(502, { error: FAILED });
    }
    return answer(200, { ok: true });
  } catch (e) {
    logEvent("newsletter.confirm.error", { message: e instanceof Error ? e.message : String(e) });
    return answer(500, { error: FAILED });
  }
}

function confirmEmail(confirmUrl: string, frequency: Signup["frequency"]) {
  const what =
    frequency === "instant"
      ? "an email for every new article from <strong style=\"color:#cbd5e1\">Amr Elharony</strong>"
      : "<strong style=\"color:#cbd5e1\">Amr Elharony's</strong> biweekly digest";
  const sans = "'Inter',system-ui,-apple-system,sans-serif";
  const mono = "'JetBrains Mono',monospace";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#06080f;font-family:${sans}">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#06080f"><tr><td align="center" style="padding:56px 16px">
<table width="520" cellpadding="0" cellspacing="0" role="presentation" style="max-width:520px;width:100%;background:#0c1018;border-radius:18px;border:1px solid rgba(0,225,255,.15)"><tr><td style="padding:48px 40px;text-align:center">
<h1 style="color:#f0f2f5;font-size:23px;font-weight:800;margin:0 0 10px">Confirm Your Subscription</h1>
<div style="width:60px;height:3px;border-radius:3px;background:linear-gradient(90deg,#00e1ff,#6366f1,#a855f7);margin:0 auto 26px"></div>
<p style="color:#8a95a8;font-size:14px;line-height:1.75;margin:0 0 32px">You asked to get ${what}. Click below to confirm.</p>
<a href="${confirmUrl}" style="display:inline-block;padding:15px 44px;color:#06080f;font-weight:700;font-size:12px;text-decoration:none;letter-spacing:1.5px;text-transform:uppercase;font-family:${mono};border-radius:10px;background:linear-gradient(135deg,#00e1ff,#6366f1)">CONFIRM SUBSCRIPTION</a>
<p style="color:#475569;font-size:11px;margin:28px 0 0">If you didn't request this, you can safely ignore this email.</p>
</td></tr></table>
<p style="color:#334155;font-size:11px;margin:24px 0 0;font-family:${mono};letter-spacing:1px">© ${new Date().getFullYear()} AMR ELHARONY</p>
</td></tr></table></body></html>`;
}
