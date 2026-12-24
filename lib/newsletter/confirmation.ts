// The message that asks a new subscriber to confirm. Sent when somebody signs up, and
// again from the console's Subscribers page.
import { logEvent } from "@/lib/log";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://fintechbilinguals.amrelharony.com";

/** Whether the mail service took it. Never throws. */
export async function sendConfirmation(email: string, token: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Amr Elharony <noreply@updates.amrelharony.com>",
        to: [email],
        subject: "Confirm your subscription — Amr Elharony",
        html: confirmEmail(`${SITE}/api/newsletter/confirm?token=${encodeURIComponent(token)}`),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) logEvent("newsletter.confirm.send_failed", { status: res.status });
    return res.ok;
  } catch (e) {
    logEvent("newsletter.confirm.send_failed", { message: e instanceof Error ? e.message : String(e) });
    return false;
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
