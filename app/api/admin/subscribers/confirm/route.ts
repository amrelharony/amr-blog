// Sends the "confirm your subscription" message again, to one person who signed up and
// never confirmed. Admin only. The request names a row; the address and the link come
// from the database, so nothing can be sent to anyone who did not sign up.
import { NextRequest, NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";
import { sendConfirmation } from "@/lib/newsletter/confirmation";
import { ASK_AGAIN_HOURS, askedLately, isInstant } from "@/lib/admin/subscribers";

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
    sb.from("newsletter_subscribers").select("email,confirmed,unsubscribed_at,confirmation_token,frequency").eq("id", id).maybeSingle(),
    // Each sending is in the activity log under the person's id, which makes the guard hold on every server.
    sb.from("activity_log").select("created_at").eq("entity_type", "subscriber").eq("action", "send").eq("entity_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (person.error || last.error) return no("The list could not be read. Nothing was sent.", 502);
  const row = person.data as { email: string; confirmed: boolean | null; unsubscribed_at: string | null; confirmation_token: string | null; frequency: string | null } | null;
  if (!row) return no("This person is no longer on the list.", 404);
  if (row.confirmed) return no("This person has confirmed in the meantime.", 409);
  if (row.unsubscribed_at) return no("This person has unsubscribed.", 409);
  if (askedLately(last.data?.created_at, Date.now())) return no(`It went out less than ${ASK_AGAIN_HOURS === 1 ? "an hour" : `${ASK_AGAIN_HOURS} hours`} ago. Give it time to arrive.`, 429);

  // Someone still waiting can always confirm with the token on their row, which is all that
  // confirm_newsletter() asks for.
  if (!row.confirmation_token) return no("This sign-up has no link to confirm with, so nothing was sent. They have to sign up again.", 409);
  if (!(await sendConfirmation(row.email, row.confirmation_token, isInstant(row) ? "instant" : "digest"))) return no("The mail service did not take it. Try again in a moment.", 502);
  await logActivity(sb, "send", "subscriber", id, "the confirmation to 1 subscriber again");
  return NextResponse.json({ ok: true });
}
