// Sends the next newsletter to the signed-in admin alone, with "[Test]" in front of the
// subject. The address comes from the session, never from the request. Leaves no trace
// in bulletin_log, so the real newsletter's dates and articles stay as they are.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminId } from "@/lib/auth/is-admin";
import { createIpWindow } from "@/lib/rate-limit/ip-window";
import { logActivity } from "@/lib/activity";
import { logEvent } from "@/lib/log";
import { FROM } from "@/lib/newsletter/send";
import { previewBulletin } from "@/lib/newsletter/preview";
import { maskEmail } from "@/lib/admin/subscribers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const presses = createIpWindow({ limit: 1, windowMs: 20_000 });
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST() {
  const sb = await createClient();
  const user = await sb.auth.getUser().then((r) => r.data.user, () => null);
  if (!user || !isAdminId(user.id)) return no("Unauthorized", 401);
  if (!user.email) return no("Your account has no email address to send to.", 409);
  const key = process.env.RESEND_API_KEY;
  if (!key) return no("Email isn’t set up on the site.", 503);
  const turn = presses.check(user.id);
  if (!turn.allowed) return no(`A test went out just now. Wait ${turn.retryAfterSec} seconds before the next one.`, 429);
  try {
    const letter = await previewBulletin();
    if (!letter.html) return no("There is no live article to put in it.", 409);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [user.email], subject: `[Test] ${letter.subject}`, html: letter.html }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const said = (await res.json().catch(() => null)) as { message?: string } | null;
      logEvent("newsletter.test.refused", { status: res.status });
      return no(`The mail service refused it (${res.status})${said?.message ? `: ${said.message}` : "."}`, 502);
    }
    await logActivity(sb, "test", "newsletter", null, "the newsletter");
    return NextResponse.json({ ok: true, to: maskEmail(user.email) });
  } catch (e) {
    logEvent("newsletter.test.failed", { message: (e as Error).message });
    return no("The newsletter could not be put together or sent. Try again in a moment.", 500);
  }
}
