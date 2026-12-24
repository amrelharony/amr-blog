import { Suspense } from "react";
import Link from "next/link";
import "./overview.css";
import Engraving from "@/components/Engraving";
import Icon from "@/components/admin/Icon";
import Trend from "@/components/admin/Trend";
import When from "@/components/admin/When";
import Today from "@/components/admin/Today";
import { Card, Delta, Empty, PageHead, Skeleton, Stats, Status, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { health, serviceOrNull } from "@/lib/admin/health-read";
import { ARTICLE_STATE, THOUGHT_STATE, articleState, thoughtState, type Timed } from "@/lib/admin/status";
import { briefing, todos, visitsSay, type Work } from "@/lib/admin/overview";
import { INCOMPLETE } from "@/lib/admin/articles";
import { period, topArticles, viewRows } from "@/lib/admin/views";
import { describeActivity } from "@/lib/admin/activity-words";
import { unanswered, type Asked } from "@/lib/admin/comments";
import { nameOf } from "@/lib/admin/thought-form";
import { count } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

type Client = Awaited<ReturnType<typeof createClient>>;
interface Named extends Timed { id: string; title: string }
interface Short extends Timed { id: string; content: string; poll: { question: string } | null }

const amount = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0, () => 0);
const list = <T,>(q: PromiseLike<{ data: unknown }>) => Promise.resolve(q).then((r) => (r.data ?? []) as T[], () => [] as T[]);

async function Briefing({ sb, work, yesterday }: { sb: Client; work: Work; yesterday: number | null }) {
  return briefing(work, yesterday, todos(work, await health(sb).catch(() => [])).length);
}

async function Attention({ sb, work }: { sb: Client; work: Work }) {
  const items = todos(work, await health(sb).catch(() => []));
  if (!items.length) return <Empty icon="live" tone="ok" title="All clear">Every automatic job is running and nothing waits for a decision.</Empty>;
  return (
    <ul className="adm-list ov-todo">
      {items.map((t) => (
        <li key={t.id} className={t.tone}>
          <Icon name={t.icon ?? (t.tone === "bad" ? "bad" : "warn")} size={19} />
          <p>{t.says}{t.why && <small>{t.why}</small>}</p>
          <Link className="adm-link" href={t.href}>{t.label}</Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Overview() {
  await requireAdmin();
  const sb = await createClient();
  const service = serviceOrNull();
  const head = { count: "exact" as const, head: true };
  const articles = () => sb.from("longform_articles").select("id", head);
  const [live, drafts, scheduled, commentsWaiting, uncategorised, incomplete, readers, comments, thoughts, visits, coming, soon, open, recent, said] = await Promise.all([
    amount(articles().eq("published", true)),
    amount(articles().eq("published", false).is("scheduled_at", null)),
    amount(articles().eq("published", false).not("scheduled_at", "is", null)),
    amount(sb.from("article_comments").select("id", head).eq("status", "pending")),
    amount(articles().eq("published", true).is("category", null)),
    amount(articles().eq("published", true).or(INCOMPLETE)),
    amount(sb.from("newsletter_subscribers").select("id", head).eq("confirmed", true).is("unsubscribed_at", null)),
    amount(sb.from("article_comments").select("id", head)),
    amount(sb.from("microblog").select("id", head)),
    service ? viewRows(service).catch(() => null) : null,
    list<Named>(sb.from("longform_articles").select("id,title,published,scheduled_at").eq("published", false).not("scheduled_at", "is", null).order("scheduled_at").limit(6)),
    list<Short>(sb.from("microblog").select("id,content,poll,published,scheduled_at").eq("published", true).gt("scheduled_at", new Date().toISOString()).order("scheduled_at").limit(6)),
    list<{ id: string; title: string; updated_at: string }>(sb.from("longform_articles").select("id,title,updated_at").eq("published", false).is("scheduled_at", null).order("updated_at", { ascending: false }).limit(4)),
    list<{ id: string; action: string; entity_type: string | null; entity_id: string | null; summary: string | null; created_at: string }>(sb.from("activity_log").select("*").order("created_at", { ascending: false }).limit(6)),
    list<Asked>(sb.from("article_comments").select("id,parent_id,author_id,created_at").eq("status", "approved").gte("created_at", new Date(Date.now() - 14 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(500)),
  ]);
  const work: Work = { live, drafts, scheduled, commentsWaiting, unanswered: unanswered(said), uncategorised, incomplete };

  const month = visits?.length ? period(visits, 30) : null;
  const say = month && visitsSay(month);
  const top = visits ? topArticles(visits, 7).slice(0, 5) : [];
  const names = top.length ? await list<{ id: string; title: string; slug: string; category: string | null }>(sb.from("longform_articles").select("id,title,slug,category").in("id", top.map((t) => t.id))) : [];
  const next = [
    ...coming.map((a) => ({ id: a.id, title: a.title || "Untitled", at: a.scheduled_at!, href: `/admin/write/${a.id}`, state: ARTICLE_STATE[articleState(a)] })),
    ...soon.map((t) => ({ id: t.id, title: nameOf(t), at: t.scheduled_at!, href: "/admin/thoughts?show=scheduled", state: { ...THOUGHT_STATE[thoughtState(t)], label: "Thought" } })),
  ].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 6);
  const yesterday = month ? month.now[month.now.length - 1].views : null;

  return (
    <>
      <PageHead title={<Today />} sub={<Suspense fallback={`${count(live, "article")} live.`}><Briefing sb={sb} work={work} yesterday={yesterday} /></Suspense>}>
        <Link className={btn()} href="/admin/thoughts#new"><Icon name="thoughts" size={18} />Post a thought</Link>
        <Link className={btn("primary")} href="/admin/write"><Icon name="write" size={18} />Write an article</Link>
      </PageHead>

      <div className="ov">
        <div className="adm-stack">
          <Card title="Visits" action={<Link className="adm-link" href="/admin/analytics">Open analytics</Link>}>
            {month && say ? (
              <div className="ov-visits">
                <div className="ov-lead">
                  <div><b>{month.total.toLocaleString("en")}</b><span>in the 30 days to yesterday</span></div>
                  <div>
                    {say.share != null && <Delta now={1 + say.share} before={1} />}
                    {say.note} {count(month.today, "visit")} so far today.
                  </div>
                </div>
                <Trend points={month.now} before={month.before} gaps={month.gaps} beforeGaps={month.beforeGaps} name="Visits per day, last 30 days" height={236} />
                {month.before && <div className="adm-legend"><span><i />Last 30 days</span><span className="was"><i />The 30 days before</span></div>}
              </div>
            ) : (
              <Empty icon="chart" title={service ? "No visits to show yet" : "Visits can't be read"}>
                {service ? "They appear here the day after the first reader opens an article." : "The site needs its service key to read them. Site health says how to add it."}
              </Empty>
            )}
          </Card>

          {top.length > 0 && (
            <Card title="Most read this week">
              <ol className="adm-list ov-top">
                {top.map((t) => {
                  const a = names.find((n) => n.id === t.id);
                  return a && (
                    <li key={t.id}>
                      <Link href={`/admin/write/${a.id}`}>
                        <Engraving seed={a.slug} />
                        <span className="grow" style={{ flex: 1, minWidth: 0 }}>
                          <span className="adm-row-t adm-clip two">{a.title}</span>
                          <span className="adm-row-s">{a.category ?? "No category"}</span>
                        </span>
                        <b>{t.views.toLocaleString("en")}</b>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </Card>
          )}

          {recent.length > 0 && (
            <Card title="Latest changes" action={<Link className="adm-link" href="/admin/activity">All activity</Link>}>
              <ul className="adm-list">
                {recent.map((r) => {
                  const w = describeActivity(r);
                  return (
                    <li key={r.id} className="adm-row">
                      <Icon name={w.icon} size={18} />
                      <span className="grow"><span className="adm-clip two">{w.says}</span></span>
                      <span className="adm-row-s"><When at={r.created_at} as="ago" /></span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>

        <div className="adm-stack">
          <Card title="Needs you" className="ov-first">
            <Suspense fallback={<div className="adm-stack"><Skeleton h={52} /><Skeleton h={52} /></div>}><Attention sb={sb} work={work} /></Suspense>
          </Card>

          <Card title="Coming up" action={<Link className="adm-link" href="/admin/articles?status=scheduled">Schedule</Link>}>
            {next.length ? (
              <ul className="adm-list">
                {next.map((n) => (
                  <li key={n.id}><Link className="adm-row" href={n.href}>
                    <span className="grow"><span className="adm-row-t adm-clip two">{n.title}</span><span className="adm-row-s"><When at={n.at} as="moment" /></span></span>
                    <Status tone={n.state.tone} icon={n.state.icon}>{n.state.label}</Status>
                  </Link></li>
                ))}
              </ul>
            ) : <p className="adm-row-s">Nothing is scheduled. An article or a thought can be given a day and an hour when you save it.</p>}
          </Card>

          {open.length > 0 && (
            <Card title="Drafts to finish" action={drafts > open.length ? <Link className="adm-link" href="/admin/articles?status=draft">All {drafts}</Link> : undefined}>
              <ul className="adm-list">
                {open.map((d) => (
                  <li key={d.id}><Link className="adm-row" href={`/admin/write/${d.id}`}>
                    <span className="grow"><span className="adm-row-t adm-clip two">{d.title || "Untitled"}</span><span className="adm-row-s">Edited <When at={d.updated_at} as="ago" /></span></span>
                    <Icon name="next" size={17} />
                  </Link></li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <Stats items={[
          { label: "Live articles", value: live.toLocaleString("en"), href: "/admin/articles?status=live" },
          { label: "Thoughts", value: thoughts.toLocaleString("en"), href: "/admin/thoughts" },
          { label: "Comments", value: comments.toLocaleString("en"), note: commentsWaiting ? `${commentsWaiting} waiting` : undefined, href: "/admin/comments" },
          { label: "Subscribers", value: readers.toLocaleString("en"), note: "Confirmed", href: "/admin/subscribers" },
        ]} />
      </div>
    </>
  );
}
