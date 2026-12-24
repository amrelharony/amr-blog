import type { Metadata } from "next";
import Link from "next/link";
import "./activity.css";
import Again from "@/components/admin/Again";
import Icon from "@/components/admin/Icon";
import { Card, Empty, Notice, PageHead, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { choices } from "@/lib/admin/activity-list";
import { fetchActivityFacets, fetchActivityPage, parseActivityFilters, type ActivityRow } from "@/lib/queries/activity";
import Download from "./Download";
import Filters from "./Filters";
import Log from "./Log";

export const metadata: Metadata = { title: "Activity" };
export const dynamic = "force-dynamic";

type Client = Awaited<ReturnType<typeof createClient>>;
const orNull = <T,>(p: Promise<T>): Promise<T | null> => p.catch((e: unknown) => { console.error("[admin/activity]", e); return null; });

/** Which of the articles and thoughts in these rows can still be opened. When that can't be told, none is a link. */
async function stillThere(sb: Client, rows: ActivityRow[]): Promise<string[]> {
  const of = (kind: string) => [...new Set(rows.flatMap((r) => (r.entity_type === kind && r.entity_id ? [r.entity_id] : [])))];
  const find = async (table: "longform_articles" | "microblog", ids: string[]) => {
    if (!ids.length) return [];
    const { data } = await sb.from(table).select("id").in("id", ids);
    return ((data ?? []) as { id: string }[]).map((r) => r.id);
  };
  return (await Promise.all([find("longform_articles", of("article")), find("microblog", of("thought"))])).flat();
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const f = parseActivityFilters(await searchParams);
  const sb = await createClient();
  const [page, found] = await Promise.all([orNull(fetchActivityPage(sb, f)), orNull(fetchActivityFacets(sb))]);
  const alive = page ? await stillThere(sb, page.rows) : [];
  const filtered = !!(f.action || f.entity || f.from || f.to);
  const never = page?.count === 0 && !filtered && f.page === 1;
  return (
    <>
      <PageHead title="Activity" sub="What was done in this console, newest first.">
        {!!page?.count && <Download filters={f} />}
      </PageHead>
      {never ? (
        <Card>
          <Empty icon="activity" title="Nothing is written down yet" action={<Link className={btn("primary")} href="/admin/write"><Icon name="write" size={18} />Write an article</Link>}>
            From now on, each article or thought you publish, change or delete, each comment you decide on and each newsletter you send is noted here with its day and hour.
          </Empty>
        </Card>
      ) : (
        <>
          <Filters filters={f} actions={choices(found?.actions ?? [], f.action, "action")} kinds={choices(found?.entities ?? [], f.entity, "kind")} />
          {page ? <Log rows={page.rows} count={page.count} alive={alive} filters={f} />
            : <Notice tone="bad" title="The activity did not load" action={<Again>Try again</Again>}>Nothing is lost. The database did not answer this time.</Notice>}
        </>
      )}
    </>
  );
}
