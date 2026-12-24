// The figures of the analytics page as a file for a spreadsheet: visits per day, or
// visits per article, for the range that is shown. For the signed-in admin only.
import type { NextRequest } from "next/server";
import { isAdminUser } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { serviceOrNull } from "@/lib/admin/health-read";
import { articlesCsv, daysCsv, fairPeriod, movedArticles, readDays } from "@/lib/admin/analytics";
import { viewRows } from "@/lib/admin/views";
import { allPages, type Named } from "@/lib/queries/admin-analytics";

export const dynamic = "force-dynamic";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

export async function GET(req: NextRequest) {
  if (!(await isAdminUser())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const service = serviceOrNull();
  if (!service) return Response.json({ error: "The service key is not set" }, { status: 503 });
  const ask = req.nextUrl.searchParams;
  const days = readDays(ask.get("days") ?? undefined), perArticle = ask.get("what") === "articles";
  try {
    const sb = await createClient();
    const [rows, named] = await Promise.all([
      viewRows(service),
      perArticle ? allPages<Named>((from, to, first) => sb.from("longform_articles").select("id,title,slug,category,views", first ? { count: "exact" } : undefined).order("id").range(from, to)) : [],
    ]);
    const p = fairPeriod(rows, days);
    const text = perArticle ? articlesCsv(movedArticles(rows, p), new Map(named.map((a) => [a.id, a])), p, SITE || req.nextUrl.origin) : daysCsv(p);
    return new Response(text, {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": `attachment; filename="visits-per-${perArticle ? "article" : "day"}-${days}-days.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[admin/analytics/export]", e);
    return Response.json({ error: "The figures could not be read" }, { status: 500 });
  }
}
