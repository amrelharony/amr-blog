import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import "./overview.css";
import Engraving from "@/components/Engraving";
import Again from "@/components/admin/Again";
import Icon from "@/components/admin/Icon";
import Trend from "@/components/admin/Trend";
import When from "@/components/admin/When";
import Today from "@/components/admin/Today";
import { Card, Delta, Empty, PageHead, Skeleton, Stats, Status, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { Check } from "@/lib/admin/health";
import { health, orNull, serviceOrNull } from "@/lib/admin/health-read";
import { ARTICLE_STATE, THOUGHT_STATE, articleState, thoughtState, type Timed } from "@/lib/admin/status";
import { briefing, todos, unchecked, visitsSay, type Work } from "@/lib/admin/overview";
import { INCOMPLETE } from "@/lib/admin/articles";
import { period, topArticles, viewRows } from "@/lib/admin/views";
import { logDays, type Entry } from "@/lib/admin/activity-list";
import { describeActivity } from "@/lib/admin/activity-words";
import { unanswered, type Asked } from "@/lib/admin/comments";
import { nameOf } from "@/lib/admin/thought-form";
import { count, dayName, utcDay } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

interface Named extends Timed { id: string; title: string }
interface Short extends Timed { id: string; content: string; poll: { question: string } | null }

// Null when it could not be read. The client reports a failure and does not throw, so a
// plain `count ?? 0` would show it as a zero.
const amount = (q: PromiseLike<{ count: number | null; error: unknown }>) => orNull(q.then((r) => (r.error ? null : r.count ?? 0)));
const list = <T,>(q: PromiseLike<{ data: unknown; error: unknown }>) => orNull(q.then((r) => (r.error ? null : (r.data ?? []) as T[])));

interface Judged { work: Work; checks: Promise<Check[] | null> }

async function Briefing({ work, checks, last }: Judged & { last: Parameters<typeof briefing>[1] }) {
  return briefing(work, last, await checks);
}

async function Attention({ work, checks: reading }: Judged) {
  const checks = await reading, items = todos(work, checks), unknown = unchecked(checks);
  if (!items.length) {
    return unknown
      ? <Empty icon="unknown" title="Nothing waits for you" action={<Link className={btn()} href="/admin/health">Open site health</Link>}>{unknown}</Empty>
      : <Empty icon="live" tone="ok" title="All clear">Every automatic job is running and nothing waits for a decision.</Empty>;
  }
  return (
    <ul className="adm-list ov-todo">
      {items.map((t) => (
        <li key={t.id} className={t.tone}>
          <Icon name={t.icon ?? (t.tone === "bad" ? "bad" : "warn")} size={19} />
          <p>{t.says}{t.why && <small>{t.why}</small>}</p>
          {t.href ? <Link className="adm-link" href={t.href}>{t.label}</Link> : <Again>{t.label}</Again>}
        </li>
      ))}
      {unknown && <li><Icon name="unknown" size={19} /><p>{unknown}</p><Link className="adm-link" href="/admin/health">See the details</Link></li>}
    </ul>
  );
}

const twoWeeksAgo = () => new Date(Date.now() - 14 * 86_400_000).toISOString();
const Unread = ({ children }: { children: string }) => <p className="adm-row-s">{children} could not be read just now.</p>;
/** How many rows a list shows at least, for overview.css. */
const rows = (n: number, least: number) => ({ "--n": Math.min(n, least) }) as CSSProperties;
const figure = (n: number | null) => n?.toLocaleString("en") ?? <span aria-label="Could not be read">–</span>;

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
    service ? orNull(viewRows(service)) : null,
    list<Named>(sb.from("longform_articles").select("id,title,published,scheduled_at").eq("published", false).not("scheduled_at", "is", null).order("scheduled_at").limit(6)),
    list<Short>(sb.from("microblog").select("id,content,poll,published,scheduled_at").eq("published", true).gt("scheduled_at", new Date().toISOString()).order("scheduled_at").limit(6)),
    list<{ id: string; title: string; updated_at: string }>(sb.from("longform_articles").select("id,title,updated_at").eq("published", false).is("scheduled_at", null).order("updated_at", { ascending: false }).limit(4)),
    list<Entry>(sb.from("activity_log").select("*").order("created_at", { ascending: false }).limit(30)),
    list<Asked>(sb.from("article_comments").select("id,parent_id,author_id,created_at").eq("status", "approved").gte("created_at", twoWeeksAgo()).order("created_at", { ascending: false }).limit(500)),
  ]);
  const work: Work = { live, drafts, scheduled, commentsWaiting, unanswered: said && unanswered(said), uncategorised, incomplete };
  const checks = health(sb).catch(() => null);

  const month = visits?.length ? period(visits, 30) : null;
  const say = month && visitsSay(month);
  const before = month && say?.share != null ? month.before : null; // as in the analytics: no line without a fair comparison
  const top = visits ? topArticles(visits, 7).slice(0, 12) : [];
  const names = top.length ? await list<{ id: string; title: string; slug: string; category: string | null }>(sb.from("longform_articles").select("id,title,slug,category").in("id", top.map((t) => t.id))) ?? [] : [];
  const next = [
    ...(coming ?? []).map((a) => ({ id: a.id, title: a.title || "Untitled", at: a.scheduled_at!, href: `/admin/write/${a.id}`, state: ARTICLE_STATE[articleState(a)] })),
    ...(soon ?? []).map((t) => ({ id: t.id, title: nameOf(t), at: t.scheduled_at!, href: "/admin/thoughts?show=scheduled", state: { ...THOUGHT_STATE[thoughtState(t)], label: "Thought" } })),
  ].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 6);
  const last = month && { ...month.now[month.now.length - 1], missed: month.gaps.some((g) => g.to === month.now[month.now.length - 1].day) };

  const lines = logDays(recent ?? []).flatMap((d) => d.lines); // saving one article five times is one change
  const changes = !recent ? <Card title="Latest changes" className="ov-changes"><Unread>The latest changes</Unread></Card> : !lines.length ? (
    <Card title="Latest changes" className="ov-changes"><p className="adm-row-s">Nothing yet. What you publish, change or delete in this console is listed here.</p></Card>
  ) : (
    <Card title="Latest changes" className="ov-changes ov-fill" action={<Link className="adm-link" href="/admin/activity">All activity</Link>}>
      <div className="ov-rows few" style={rows(lines.length, 3)}>
        <ul className="adm-list">
          {lines.map(({ row: r }) => {
            const w = describeActivity(r);
            return (
              <li key={r.id}>
                <div className="adm-row">
                  <Icon name={w.icon} size={18} />
                  <span className="grow"><span className="adm-clip two">{w.says}</span><span className="adm-row-s"><When at={r.created_at} as="ago" /></span></span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
  // The columns end together: the last card in each shows as many rows as there is room for
  // (overview.css), and the changes go where there is less.
  const long = lines.length > 0 && next.length + (open?.length ?? 0) > 3;

  return (
    <>
      <PageHead title={<Today />} sub={<Suspense fallback={live != null && `${count(live, "article")} live.`}><Briefing work={work} checks={checks} last={last} /></Suspense>}>
        <Link className={btn()} href="/admin/thoughts#new"><Icon name="thoughts" size={18} />Post a thought</Link>
        <Link className={btn("primary")} href="/admin/write"><Icon name="write" size={18} />Write an article</Link>
      </PageHead>

      <div className="ov">
        <div className="adm-stack">
          <Card title="Visits" action={<Link className="adm-link" href="/admin/analytics">Open analytics</Link>}>
            {month && say ? (
              <div className="ov-visits">
                <div className="ov-lead">
                  <div><b>{month.total.toLocaleString("en")}</b><span>in the 30 days to {dayName(last!.day)}</span></div>
                  <div>
                    {say.share != null && <Delta now={1 + say.share} before={1} />}
                    {say.note} {count(month.today, "visit")} so far on {dayName(utcDay())}, counted in UTC.
                  </div>
                </div>
                <Trend points={month.now} before={before} gaps={month.gaps} beforeGaps={month.beforeGaps} name="Visits per day, last 30 days" height={236} />
                {before && <div className="adm-legend"><span><i />Last 30 days</span><span className="was"><i />The 30 days before</span></div>}
              </div>
            ) : !service ? <Empty icon="chart" title="Visits can’t be read">The site needs its service key to read them. Site health says how to add it.</Empty>
              : visits ? <Empty icon="chart" title="No visits to show yet">They appear here the day after the first reader opens an article.</Empty>
                : <Empty icon="warn" title="The visits could not be read" action={<Again>Try again</Again>} />}
          </Card>

          <Stats items={[
            { label: "Live articles", value: figure(live), href: "/admin/articles?status=live" },
            { label: "Thoughts", value: figure(thoughts), href: "/admin/thoughts" },
            { label: "Comments", value: figure(comments), note: commentsWaiting ? `${commentsWaiting} waiting` : undefined, href: "/admin/comments" },
            { label: "Subscribers", value: figure(readers), note: "Confirmed", href: "/admin/subscribers" },
          ]} />

          {top.length > 0 && names.length > 0 && (
            <Card title="Most read this week" className="ov-fill">
              <div className="ov-rows" style={rows(top.length, 3)}>
                <ol className="adm-list ov-top">
                  {top.map((t) => {
                    const a = names.find((n) => n.id === t.id);
                    return a && (
                      <li key={t.id}>
                        <Link href={`/admin/write/${a.id}`}>
                          <Engraving seed={a.slug} />
                          <span className="grow">
                            <span className="adm-row-t adm-clip two">{a.title}</span>
                            <span className="adm-row-s">{a.category ?? "No category"}</span>
                          </span>
                          <b>{t.views.toLocaleString("en")}<span className="adm-vh"> visits</span></b>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </Card>
          )}

          {long && changes}
        </div>

        <div className="adm-stack">
          <Card title="Needs you" className="ov-first">
            <Suspense fallback={<div className="adm-stack"><Skeleton h={52} /><Skeleton h={52} /></div>}><Attention work={work} checks={checks} /></Suspense>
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
            ) : !coming || !soon ? <Unread>What is scheduled</Unread>
              : <p className="adm-row-s">Nothing is scheduled. An article or a thought can be given a day and an hour when you save it.</p>}
          </Card>

          {!open ? <Card title="Drafts to finish"><Unread>The drafts</Unread></Card> : open.length > 0 && (
            <Card title="Drafts to finish" action={drafts != null && drafts > open.length ? <Link className="adm-link" href="/admin/articles?status=draft">All {drafts}</Link> : undefined}>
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

          {!long && changes}
        </div>
      </div>
    </>
  );
}
