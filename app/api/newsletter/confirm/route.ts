// Newsletter double-opt-in — ported from api/newsletter-confirm.js.
// GET: user clicked the confirm link. POST: frontend asks us to send the confirm email (Resend).
// Token/email validation and the confirm-result decision live in
// lib/newsletter/confirm.ts, where they are unit-tested.
import { NextRequest, NextResponse } from "next/server";
import {
  isValidConfirmToken,
  isValidConfirmRequest,
  confirmationSucceeded,
} from "@/lib/newsletter/confirm";
import { createIpWindow, clientIpFrom } from "@/lib/rate-limit/ip-window";
import { logEvent } from "@/lib/log";

// The POST resends a confirmation email via Resend. Without a cap, a loop of
// (victim-email, token) pairs turns this into an inbox-bombing relay. Per-IP
// in-memory window (per-instance on Vercel — blunts the loop; Resend's own
// limits are the outer backstop). Reads/GET confirms are unaffected.
const resendLimiter = createIpWindow({ limit: 3, windowMs: 10 * 60_000 });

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
  if (!confirmationSucceeded(res.ok, body)) {
    return page("Invalid or Expired", `<div class="icon">⚠️</div><div class="title">Invalid or Expired Link</div><div class="sub">This confirmation link may have expired. Please subscribe again.</div><a class="btn" href="${SITE}">Subscribe Again</a>`);
  }
  return page("Subscription Confirmed", `<div class="icon">✅</div><div class="title">You're In!</div><div class="sub">Your subscription is confirmed. You'll receive a biweekly digest of new articles from Amr Elharony.</div><a class="btn" href="${SITE}">Read Articles</a>`);
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFrom(req.headers);
    const rl = resendLimiter.check(ip);
    if (!rl.allowed) {
      logEvent("newsletter.confirm.rate_limited", { ip });
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    // A malformed body is a client error, not ours — every sibling route in this repo
    // catches the parse separately so it returns 400 rather than 500 "Internal error".
    let payload: { email?: unknown; token?: unknown };
    try {
      payload = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    // The casts are load-bearing only for types; isValidConfirmRequest does the real
    // runtime check (typeof + shape) on the very next line and 400s anything else.
    const email = payload.email as string;
    const token = payload.token as string;
    if (!isValidConfirmRequest(email, token)) {
      return NextResponse.json({ error: "Invalid email or token" }, { status: 400 });
    }
    const validateRes = await rpc("validate_pending_subscription", { p_email: email, p_token: token });
    if (!validateRes.ok) {
      logEvent("newsletter.confirm.validate_failed", { status: validateRes.status });
      return NextResponse.json({ error: "Validation failed" }, { status: 502 });
    }
    if ((await validateRes.json()) !== true) return NextResponse.json({ ok: true }); // indistinguishable

    const RESEND_KEY = process.env.RESEND_API_KEY;
    if (!RESEND_KEY) return NextResponse.json({ error: "Email service not configured" }, { status: 500 });

    const confirmUrl = `${SITE}/api/newsletter/confirm?token=${encodeURIComponent(token)}`;
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Amr Elharony <noreply@updates.amrelharony.com>",
        to: [email],
        subject: "Confirm your subscription — Amr Elharony",
        html: confirmEmail(confirmUrl),
      }),
    });
    if (!emailRes.ok) {
      logEvent("newsletter.confirm.send_failed", { status: emailRes.status });
      return NextResponse.json({ error: "Failed to send email" }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    logEvent("newsletter.confirm.error", { message: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function confirmEmail(confirmUrl: string) {
  const sans = "'Inter',system-ui,-apple-system,sans-serif";
  const mono = "'JetBrains Mono',monospace";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#06080f;font-family:${sans}">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#06080f"><tr><td align="center" style="padding:56px 16px">
<table width="520" cellpadding="0" cellspacing="0" role="presentation" style="max-width:520px;width:100%;background:#0c1018;border-radius:18px;border:1px solid rgba(0,225,255,.15)"><tr><td style="padding:48px 40px;text-align:center">
<h1 style="color:#f0f2f5;font-size:23px;font-weight:800;margin:0 0 10px">Confirm Your Subscription</h1>
<div style="width:60px;height:3px;border-radius:3px;background:linear-gradient(90deg,#00e1ff,#6366f1,#a855f7);margin:0 auto 26px"></div>
<p style="color:#8a95a8;font-size:14px;line-height:1.75;margin:0 0 32px">You requested to join <strong style="color:#cbd5e1">Amr Elharony's</strong> biweekly digest. Click below to confirm and start receiving curated article summaries.</p>
<a href="${confirmUrl}" style="display:inline-block;padding:15px 44px;color:#06080f;font-weight:700;font-size:12px;text-decoration:none;letter-spacing:1.5px;text-transform:uppercase;font-family:${mono};border-radius:10px;background:linear-gradient(135deg,#00e1ff,#6366f1)">CONFIRM SUBSCRIPTION</a>
<p style="color:#475569;font-size:11px;margin:28px 0 0">If you didn't request this, you can safely ignore this email.</p>
</td></tr></table>
<p style="color:#334155;font-size:11px;margin:24px 0 0;font-family:${mono};letter-spacing:1px">© ${new Date().getFullYear()} AMR ELHARONY</p>
</td></tr></table></body></html>`;
}
