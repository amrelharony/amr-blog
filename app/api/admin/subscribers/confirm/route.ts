// Sends the "confirm your subscription" message again, to one person who signed up and
// never confirmed. Admin only. The request names a row; the address and the link come
// from the database, so nothing can be sent to anyone who did not sign up.
import { NextRequest, NextResponse } from "next/server";
import { POST as sendConfirmation } from "@/app/api/newsletter/confirm/route";
import { isAdminUser } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";
import { ASK_AGAIN_HOURS, askedLately } from "@/lib/admin/subscribers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const no = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  if (!(await isAdminUser())) return no("Unauthorized", 401);
  if (!process.env.RESEND_API_KEY) return no("Email isn’t set up on the site.", 503);
  const id = ((await req.json().catch(() => null)) as { id?: unknown } | null)?.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return no("Say who it is for.", 400);

  const sb = await createClient();
  const [person, last] = await Promise.all([
    sb.from("newsletter_subscribers").select("email,confirmed,unsubscribed_at,confirmation_token").eq("id", id).maybeSingle(),
    // Each sending is in the activity log under the person's id, which makes the guard hold on every server.
    sb.from("activity_log").select("created_at").eq("entity_type", "subscriber").eq("action", "send").eq("entity_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (person.error || last.error) return no("The list could not be read. Nothing was sent.", 502);
  const row = person.data as { email: string; confirmed: boolean | null; unsubscribed_at: string | null; confirmation_token: string | null } | null;
  if (!row) return no("This person is no longer on the list.", 404);
  if (row.confirmed) return no("This person has confirmed in the meantime.", 409);
  if (row.unsubscribed_at) return no("This person has unsubscribed.", 409);
  if (askedLately(last.data?.created_at, Date.now())) return no(`It went out less than ${ASK_AGAIN_HOURS === 1 ? "an hour" : `${ASK_AGAIN_HOURS} hours`} ago. Give it time to arrive.`, 429);

  // Whether the link in the message will still work. The route below asks as well, but
  // answers "ok" either way, so that strangers can't test addresses with it.
  const valid = await sb.rpc("validate_pending_subscription", { p_email: row.email, p_token: row.confirmation_token });
  if (valid.error) return no("The sign-up could not be checked. Nothing was sent.", 502);
  if (valid.data !== true) return no("The link of this sign-up no longer works, so nothing was sent. They have to sign up again.", 409);

  const res = await sendConfirmation(new NextRequest(new URL("/api/newsletter/confirm", req.url), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: row.email, token: row.confirmation_token }),
  }));
  if (!res.ok) return no("The mail service did not take it. Try again in a moment.", 502);
  await logActivity(sb, "send", "subscriber", id, "the confirmation to 1 subscriber again");
  return NextResponse.json({ ok: true });
}
