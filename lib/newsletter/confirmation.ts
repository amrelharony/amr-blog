// The email that asks a new subscriber to confirm. Used by the sign-up form
// (app/api/newsletter/confirm) and wherever the owner sends it again.
import { logEvent } from "@/lib/log";
import type { Signup } from "@/lib/newsletter/subscribe";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://fintechbilinguals.amrelharony.com";
const RESEND_TIMEOUT_MS = 10_000;

/** Emails the confirmation link for `token`. Answers whether the email service took it, and never throws. */
export async function sendConfirmation(email: string, token: string, frequency: Signup["frequency"] = "digest"): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    logEvent("newsletter.confirm.not_configured", {});
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Amr Elharony <noreply@updates.amrelharony.com>",
        to: [email],
        subject: "Confirm your subscription — Amr Elharony",
        html: confirmEmail(`${SITE}/api/newsletter/confirm?token=${encodeURIComponent(token)}`, frequency),
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });
    if (!res.ok) logEvent("newsletter.confirm.send_failed", { status: res.status });
    return res.ok;
  } catch (e) {
    logEvent("newsletter.confirm.send_failed", { message: e instanceof Error ? e.message : String(e) });
    return false;
  }
}

function confirmEmail(confirmUrl: string, frequency: Signup["frequency"]) {
  const what =
    frequency === "instant"
      ? "an email for every new article from <strong style=\"color:#cbd5e1\">Amr Elharony</strong>"
      : "<strong style=\"color:#cbd5e1\">Amr Elharony's</strong> digest on the 1st and 15th, only if there are new articles";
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
