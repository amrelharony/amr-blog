import type { Metadata } from "next";
import Link from "next/link";
import "@/app/thoughts.css";
import "./thoughts.css";
import Icon from "@/components/admin/Icon";
import Again from "@/components/admin/Again";
import { Card, Empty, Notice, PageHead, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { thoughtState, type ThoughtState } from "@/lib/admin/status";
import { PER_PAGE, readShow, stateFilter, type Show, type ThoughtRow } from "@/lib/admin/thought-form";
import NewThought from "./NewThought";
import Tabs from "@/components/admin/Tabs";
import ThoughtList from "./ThoughtList";

export const metadata: Metadata = { title: "Thoughts" };
export const dynamic = "force-dynamic";

const TABS: { show: Show; label: string }[] = [
  { show: "all", label: "All" }, { show: "live", label: "Live" }, { show: "scheduled", label: "Scheduled" }, { show: "draft", label: "Drafts" }, { show: "stuck", label: "Never went out" },
];
const NONE: Record<Exclude<Show, "all">, { title: string; says: string }> = {
  live: { title: "Nothing is live", says: "Readers see no thoughts at the moment. Publish a draft or write a new one." },
  scheduled: { title: "Nothing is scheduled", says: "Choose Later under a thought to give it a day and an hour." },
  draft: { title: "No drafts", says: "A thought you save without publishing waits here." },
  stuck: { title: "None left", says: "Every thought that missed its time has been dealt with." },
};

const address = (show: Show, page = 1) => {
  const q = new URLSearchParams({ ...(show !== "all" && { show }), ...(page > 1 && { page: String(page) }) }).toString();
  return `/admin/thoughts${q ? `?${q}` : ""}`;
};

export default async function ThoughtsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const show = readShow(params.show);
  const sb = await createClient();
  const now = new Date(), iso = now.toISOString();

  const amount = (state: ThoughtState) => sb.from("microblog").select("id", { count: "exact", head: true }).or(stateFilter(state, iso));
  const [live, scheduled, draft, stuck] = await Promise.all([amount("live"), amount("scheduled"), amount("draft"), amount("stuck")]);
  const counts: Record<Show, number> = { live: live.count ?? 0, scheduled: scheduled.count ?? 0, draft: draft.count ?? 0, stuck: stuck.count ?? 0, all: 0 };
  counts.all = counts.live + counts.scheduled + counts.draft + counts.stuck;

  const pages = Math.max(1, Math.ceil(counts[show] / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.page)) || 1));
  let list = sb.from("microblog").select("id,content,created_at,pinned,likes,reactions,views,poll,published,scheduled_at");
  if (show !== "all") list = list.or(stateFilter(show, iso));
  // Live ones stand as on the site, pinned first; scheduled ones in the order they will go out.
  if (show === "live") list = list.order("pinned", { ascending: false, nullsFirst: false });
  const { data, error } = await list.order(show === "scheduled" ? "scheduled_at" : "created_at", { ascending: show === "scheduled" }).order("id").range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  const failed = error ?? live.error ?? scheduled.error ?? draft.error ?? stuck.error;
  const rows = ((data ?? []) as Omit<ThoughtRow, "state">[]).map((t) => ({ ...t, state: thoughtState(t, now.getTime()) }));

  return (
    <>
      <PageHead title="Thoughts" sub="Short posts of up to 500 characters, on a page of their own.">
        <a className={btn()} href="/thoughts" target="_blank" rel="noopener"><Icon name="out" size={18} />See them on the site</a>
      </PageHead>

      <div className="adm-stack">
        <NewThought />

        <section className="th-all" id="your-thoughts" aria-label="Your thoughts">
          {counts.all > 0 && (
            <Tabs label="Which thoughts" open={show} tabs={TABS.filter((t) => t.show !== "stuck" || counts.stuck || show === "stuck").map((t) => ({ key: t.show, label: t.label, count: counts[t.show], href: address(t.show) }))} />
          )}
          {failed ? (
            <Notice tone="bad" title="Your thoughts can’t be read" action={<Again />}>{failed.message || "The database did not answer."}</Notice>
          ) : rows.length ? (
            <>
              {show === "stuck" && (
                <div className="th-why"><Notice tone="warn" title="Their time came, but they were never published">The old console saved them in a way that nothing picks up. Publish them now or give them a new time.</Notice></div>
              )}
              <ThoughtList rows={rows} />
              {pages > 1 && (
                <nav className="adm-pager" aria-label="Pages">
                  {page > 1 ? <Link className={btn("", true)} href={address(show, page - 1)}><Icon name="back" size={16} />Newer</Link> : <span />}
                  <span className="num">Page {page} of {pages}</span>
                  {page < pages ? <Link className={btn("", true)} href={address(show, page + 1)}>Older<Icon name="next" size={16} /></Link> : <span />}
                </nav>
              )}
            </>
          ) : (
            <Card>
              {show === "all"
                ? <Empty icon="thoughts" title="No thoughts yet">The first one you publish appears on the Thoughts page of the site, and here with its views, reactions and votes.</Empty>
                : <Empty icon={show === "scheduled" ? "clock" : show === "draft" ? "draft" : "thoughts"} title={NONE[show].title}>{NONE[show].says}</Empty>}
            </Card>
          )}
        </section>
      </div>
    </>
  );
}
