// The newsletter from the console, for the signed-in admin only.
//   POST               sends. One request reaches at most BATCH readers through the SAME
//                      runBulletinSend() as the cron job; the console asks again while
//                      readers remain. The page itself reads what it shows.
//   DELETE {id}        ends a run that stopped halfway. Writes to nobody.
//   GET ?notice=<id>   where the email about one article stands (lib/newsletter/notify.ts
//                      works after its answer is out, so the console looks here).
import { NextResponse, type NextRequest } from "next/server";
import { isAdminUser } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { serviceOrNull } from "@/lib/admin/health-read";
import { runState, type Run } from "@/lib/admin/newsletter";
import { logActivity } from "@/lib/activity";
import { runBulletinSend } from "@/lib/newsletter/send";
import { count } from "@/lib/admin/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const no = (error: string, status: number) => NextResponse.json({ error }, { status });
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export async function POST() {
  if (!(await isAdminUser())) return no("Unauthorized", 401);
  try {
    const { status, result } = await runBulletinSend();
    if (result.sent) await logActivity(await createClient(), "send", "newsletter", null, `the newsletter with ${count(result.articles ?? 0, "article")} to ${count(result.sent, "reader")}`);
    return NextResponse.json(result, { status });
  } catch (e) {
    return no((e as Error).message, 500);
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminUser())) return no("Unauthorized", 401);
  const id = ((await req.json().catch(() => null)) as { id?: unknown } | null)?.id;
  if (!isId(id)) return no("Which newsletter?", 400);
  const sb = await createClient();
  const { data, error } = await sb.rpc("get_recent_bulletins", { p_limit: 50 });
  if (error) return no(`The database said: ${error.message}`, 502);
  const run = ((data ?? []) as Run[]).find((r) => r.id === id);
  if (!run) return no("This newsletter is not in the log any more.", 404);
  const state = runState(run, Date.now());
  if (state === "sending") return no("It is being sent right now.", 409);
  if (state === "stopped" || state === "cut") {
    const service = serviceOrNull();
    if (!service) return no("SUPABASE_SERVICE_ROLE_KEY not configured", 503);
    // Whoever is left stays noted, so that the log does not say that all of them got it.
    const ended = await service.rpc("update_bulletin_log", { p_id: id, p_batch_remaining: run.batch_remaining || run.recipient_count, p_status: "sent" });
    if (ended.error) return no(`The database said: ${ended.error.message}`, 502);
    await logActivity(sb, "bulk", "newsletter", null, "Closed a newsletter that had stopped halfway");
  }
  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest) {
  if (!(await isAdminUser())) return no("Unauthorized", 401);
  const id = req.nextUrl.searchParams.get("notice"), service = serviceOrNull();
  if (!isId(id)) return no("Which email?", 400);
  if (!service) return no("SUPABASE_SERVICE_ROLE_KEY not configured", 503);
  const { data, error } = await service.from("article_notification_log").select("status,recipient_count,batch_remaining,sent_at").eq("id", id).maybeSingle();
  return error ? no(`The database said: ${error.message}`, 502) : data ? NextResponse.json(data, { headers: { "Cache-Control": "no-store" } }) : no("This email is not in the log any more.", 404);
}
