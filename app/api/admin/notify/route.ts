// What the console does about the email that announces a new article to instant readers.
// POST { id }: sends it for an article that was just published. Safe to double-click or
//   to publish again: runArticleNotify's DB claim (unique article_id) makes repeat calls no-ops.
// POST { pass: [ids] }: sends nothing, and marks the articles as announced. For live ones that
//   are taken offline: neither the editor nor the hourly job then mails them as new later.
// GET ?article=<id>: how the sending ended.
// Auth mirrors /api/admin/summarize.
import { NextRequest } from "next/server";
import { after } from "next/server";
import { isAdminUser } from "@/lib/auth/require-admin";
import { runArticleNotify } from "@/lib/newsletter/notify";
import { readAnnounced } from "@/lib/admin/announced";
import { serviceOrNull } from "@/lib/admin/health-read";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminUser())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const past = await readAnnounced(serviceOrNull(), req.nextUrl.searchParams.get("article") ?? "");
  return past ? Response.json(past, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "It could not be read." }, { status: 502 });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminUser())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { id?: unknown; pass?: unknown } | null;

  if (Array.isArray(body?.pass)) {
    const ids = body.pass.filter((v): v is string => typeof v === "string");
    const sb = serviceOrNull(); // without its key no announcement can go out either
    if (!sb || !ids.length) return Response.json({ ok: true });
    const sent_at = new Date().toISOString();
    const { error } = await sb.from("article_notification_log").upsert(
      ids.map((article_id) => ({ article_id, status: "sent", recipient_count: 0, sent_at })),
      { onConflict: "article_id", ignoreDuplicates: true },
    );
    return error ? Response.json({ error: error.message }, { status: 502 }) : Response.json({ ok: true });
  }

  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ error: "id required" }, { status: 400 });

  // runArticleNotify is fail-open; the catch is a backstop so a regression to
  // throwing can never surface as an unhandled rejection in the after() task.
  after(async () => {
    try {
      await runArticleNotify(id);
    } catch (e) {
      console.error("[after:admin/notify]", id, e);
    }
  });
  return Response.json({ ok: true }, { status: 202 });
}
