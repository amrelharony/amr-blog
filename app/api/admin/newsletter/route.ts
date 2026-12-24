// Sends the newsletter from the console (signed-in admin only). One request reaches
// at most BATCH readers through the SAME runBulletinSend() as the cron job; the
// console asks again while readers remain. The page itself reads what it shows.
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";
import { runBulletinSend } from "@/lib/newsletter/send";
import { count } from "@/lib/admin/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  if (!(await isAdminUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { status, result } = await runBulletinSend();
    if (result.sent) await logActivity(await createClient(), "send", "newsletter", null, `the newsletter with ${count(result.articles ?? 0, "article")} to ${count(result.sent, "reader")}`);
    return NextResponse.json(result, { status });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
