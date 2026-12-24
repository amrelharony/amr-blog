import type { Metadata } from "next";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import "./analytics.css";
import Engraving from "@/components/Engraving";
import Again from "@/components/admin/Again";
import Trend from "@/components/admin/Trend";
import { Card, Delta, Empty, Notice, PageHead, Skeleton, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { serviceOrNull } from "@/lib/admin/health-read";
import {
  FEW_READINGS, MEASURED_SINCE, asked, byCategory, byTopic, changeOf, comingBack, dayLabel, dayName, duration, fairPeriod, goingUp, loved,
  movedArticles, overall, readDays, spanOf, visitsBetween, weekdays, weekdaysSay, type Asked, type Days, type Fact, type FairPeriod, type Question, type Weekday,
} from "@/lib/admin/analytics";
import { visitsSay } from "@/lib/admin/overview";
import { count, dateLabel } from "@/lib/admin/time";
import { viewRows, type ViewRow } from "@/lib/admin/views";
import { articleFacts, articleNames, askedQuestions, readingTotals, type Named } from "@/lib/queries/admin-analytics";
import ChartCard from "./ChartCard";
import Columns from "./Columns";
import { Categories, Topics } from "./Groups";
import Range from "./Range";
import Reads, { type Read } from "./Reads";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

type Client = Awaited<ReturnType<typeof createClient>>;
interface Visits { rows: ViewRow[]; p: FairPeriod }
/** Read once for the whole page. Null when it could not be read. */
interface Readings { visits: Promise<Visits | null>; facts: Promise<Fact[] | null> }

const seenIn = ({ rows, p }: Visits) => visitsBetween(rows, p.now[0].day, p.now[p.now.length - 1].day);
const orNull = <T,>(p: Promise<T>): Promise<T | null> => p.catch((e: unknown) => { console.error("[admin/analytics]", e); return null; });
const Unread = ({ title, children }: { title: string; children: ReactNode }) => <Card title={title}><Notice tone="warn" title={children} action={<Again>Try again</Again>} /></Card>;

async function VisitsCard({ visits, days, hasKey }: { visits: Readings["visits"]; days: Days; hasKey: boolean }) {
  const read = await visits;
  if (!read) {
    return hasKey ? <Unread title="Visits">The visits did not load.</Unread>
      : <Card title="Visits"><Empty icon="chart" title="Visits per day can’t be read" action={<Link className={btn()} href="/admin/health">Open site health</Link>}>The site needs its service key to read them, and to count the questions to Ask Amr. Site health says how to add it.</Empty></Card>;
  }
  const { p } = read;
  if (!read.rows.length) return <Card title="Visits"><Empty icon="chart" title="No visits to show yet">They appear here the day after the first reader opens an article.</Empty></Card>;
  const say = visitsSay(p), before = p.fair ? p.before : null;
  const lost = days - p.counted;
  const missed = (day: string, gaps: FairPeriod["gaps"]) => gaps.some((g) => day >= g.from && day <= g.to);
  return (
    <ChartCard title="Visits"
      lead={
        <div className="an-lead">
          <div className="an-big"><b>{p.total.toLocaleString("en")}</b><span>in the {days} days to yesterday</span></div>
          <div className="an-say">
            {say.share != null && <Delta now={1 + say.share} before={1} />}
            <p>{p.before || days < 60 ? say.note : "Visits per day are kept for about 60 days, so the 60 days before can’t be compared."}</p>
          </div>
          <dl className="an-facts">
            <div><dt>{lost ? "Per counted day" : "On an average day"}</dt><dd>{Math.round(p.perDay).toLocaleString("en")}</dd></div>
            {p.best && <div><dt>Best day, {dayLabel(p.best.day)}</dt><dd>{p.best.views.toLocaleString("en")}</dd></div>}
            <div><dt>Today so far</dt><dd>{p.today.toLocaleString("en")}</dd></div>
          </dl>
        </div>
      }
      chart={<Trend points={p.now} before={before} gaps={p.gaps} beforeGaps={p.beforeGaps} name={`Visits per day, last ${days} days`} height={270} />}
      foot={before && <div className="adm-legend an-legend"><span><i />Last {days} days</span><span className="was"><i />The {days} days before</span></div>}
      table={{
        caption: `Visits per day, last ${days} days, newest first`,
        head: ["Day", "Visits", ...(before ? [`${days} days earlier`] : [])],
        rows: p.now.map((d, i) => [
          dayLabel(d.day), missed(d.day, p.gaps) ? "Not counted" : d.views,
          ...(before ? [missed(before[i].day, p.beforeGaps) ? "Not counted" : before[i].views] : []),
        ]).reverse(),
      }} />
  );
}

async function ReadsCard({ visits, facts, days, sb }: Readings & { days: Days; sb: Client }) {
  const [read, all] = await Promise.all([visits, facts]);
  const moved = read && movedArticles(read.rows, read.p);
  const most = moved?.slice(0, 50) ?? null;
  const up = moved && read.p.fair ? goingUp(moved).slice(0, 20) : null;
  const ever = [...(all ?? [])].filter((f) => f.views).sort((a, b) => b.views! - a.views! || a.id.localeCompare(b.id)).slice(0, 50);
  if (!most && !all) return <Unread title="What was read">The articles did not load.</Unread>;
  const names = await orNull(articleNames(sb, [...(most ?? []), ...(up ?? []), ...ever].map((a) => a.id)));
  if (!names) return <Unread title="What was read">The titles of the articles did not load.</Unread>;
  const inPeriod = new Map(moved?.map((m) => [m.id, m]));
  const line = ({ id }: { id: string }): Read[] => {
    const a = names.get(id), m = inPeriod.get(id);
    return a ? [{ id, title: a.title, slug: a.slug, category: a.category, ever: a.views ?? 0, visits: moved ? m?.views ?? 0 : null, change: m ? changeOf(m) : null }] : [];
  };
  const uneven = read && read.p.gaps.length + read.p.beforeGaps.length > 0;
  return <Reads most={most?.flatMap(line) ?? null} up={up?.flatMap(line) ?? null} ever={ever.flatMap(line)} days={days}
    against={read?.p.fair ? `Changes are against the ${days} days before${uneven ? ", over as many counted days" : ""}.` : null} />;
}

function WeekCard({ week, days }: { week: Weekday[]; days: Days }) {
  const say = (n: number) => count(Math.round(n), "visit");
  return (
    <ChartCard title="Day of the week" sub={weekdaysSay(week)}
      chart={<Columns name={`Average visits on each day of the week, last ${days} days`} height={200}
        bars={week.map((d) => ({ key: d.name, label: d.name.slice(0, 3), value: d.average, full: `${d.name}, on average`, says: say(d.average), note: d.best ? `${d.best.views.toLocaleString("en")} on the best, ${dayName(d.best.day)}` : undefined }))} />}
      table={{ caption: "Average visits on each day of the week", head: ["Day", "Average", "Days counted"], rows: week.map((d) => [d.name, Math.round(d.average), d.days]) }} />
  );
}

async function HowTheyRead({ sb, hasKey }: { sb: Client; hasKey: boolean }) {
  const r = await orNull(readingTotals(sb));
  if (!r) return <Unread title="How they read">The reading totals did not load.</Unread>;
  if (!r.reads) return <Card title="How they read"><p className="adm-row-s">How far readers get in an article, and how long they stay, appears here with the first reader.</p></Card>;
  const share = (n: number) => ({ "--w": `${Math.min(100, Math.max(0, n))}%` } as CSSProperties);
  const end = (r.finished / r.reads) * 100;
  return (
    <Card title="How they read" sub={hasKey ? "All time, whatever days are chosen above." : "All time."}>
      <dl className="an-facts an-two">
        <div><dt>Readers</dt><dd>{r.readers.toLocaleString("en")}</dd></div>
        <div><dt>Time on an article</dt><dd>{duration(r.seconds)}</dd></div>
      </dl>
      <ul className="adm-bars an-shares">
        <li><span>Share of an article read, on average</span><span>{Math.round(r.progress)}%</span><i style={share(r.progress)} /></li>
        <li><span>Read to the end</span><span>{r.finished.toLocaleString("en")} of {r.reads.toLocaleString("en")}</span><i style={share(end)} /></li>
      </ul>
      <p className="an-note">{comingBack(r)}{r.reads < FEW_READINGS && ` With only ${count(r.reads, "reading")}, a few people can move these figures.`} Readings from before {dateLabel(MEASURED_SINCE)} were measured over the whole page rather than the text, so they can’t be compared with later ones.</p>
    </Card>
  );
}

async function CategoriesCard({ visits, facts, days }: Readings & { days: Days }) {
  const [read, all] = await Promise.all([visits, facts]);
  if (!read) return null; // the first card says why
  if (!all) return <Unread title="By category">The articles did not load.</Unread>;
  const seen = seenIn(read);
  return <Categories groups={byCategory(all, seen)} average={overall(all, seen).each} days={days} />;
}

async function TopicsCard({ visits, facts, days }: Readings & { days: Days }) {
  const [read, all] = await Promise.all([visits, facts]);
  if (!read || !all) return null;
  const seen = seenIn(read);
  // Only what a list can show travels to the browser: the site has thousands of topics.
  return <Topics groups={byTopic(all, seen).filter((g) => g.visits)} average={overall(all, seen).each} days={days} />;
}

function Questions({ a, days }: { a: Asked; days: Days }) {
  const lead = (
    <dl className="an-facts an-two an-asked">
      <div><dt>Questions in {days} days</dt><dd>{a.total.toLocaleString("en")}</dd></div>
      <div><dt>People who asked</dt><dd>{a.people.toLocaleString("en")}</dd></div>
    </dl>
  );
  const sub = `The chat on the site. ${count(a.ever.total, "question")} from ${count(a.ever.people, "person", "people")} since ${dateLabel(a.ever.since)}.`;
  if (!a.total) return <Card title="Ask Amr" sub={sub}>{lead}<p className="an-note">Nobody asked anything in these {days} days.</p></Card>;
  return (
    <ChartCard title="Ask Amr" sub={sub} lead={lead}
      chart={<Columns name={`Questions per day, last ${days} days`} height={180}
        bars={a.points.map((p) => ({ key: p.day, label: days === 7 ? dayLabel(p.day).split(" ")[0] : dayLabel(p.day).replace(/^\w+ /, ""), value: p.views, full: dayLabel(p.day), says: count(p.views, "question") }))} />}
      table={{ caption: `Questions per day, last ${days} days, newest first`, head: ["Day", "Questions"], rows: a.points.map((p) => [dayLabel(p.day), p.views]).reverse() }} />
  );
}

async function AskCard({ questions, days, hasKey }: { questions: Promise<Question[] | null>; days: Days; hasKey: boolean }) {
  if (!hasKey) return null; // the first card says why
  const rows = await questions;
  if (!rows) return <Unread title="Ask Amr">The questions did not load.</Unread>;
  if (!rows.length) return <Card title="Ask Amr"><Empty icon="comments" title="No questions yet">When readers ask something in the chat on the site, how many do and how often appears here.</Empty></Card>;
  return <Questions a={asked(rows, days)} days={days} />;
}

async function LovedCard({ facts, sb }: { facts: Readings["facts"]; sb: Client }) {
  const l = loved(await facts ?? []);
  if (!l.total) return null;
  const names = await orNull(articleNames(sb, l.top.map((t) => t.id))) ?? new Map<string, Named>();
  return (
    <Card title="Reactions" sub={`${count(l.total, "reaction")} on ${count(l.articles, "article")}, all time: ${l.kinds.map((k) => `${k.name}\u00a0${k.n.toLocaleString("en")}`).join(", ")}.`}>
      <ol className="adm-list an-reads">
        {l.top.map((t) => {
          const a = names.get(t.id);
          return a && (
            <li key={t.id}>
              <Link href={`/admin/write/${a.id}`}>
                <Engraving seed={a.slug} />
                <span className="what"><span className="adm-row-t adm-clip two">{a.title || "Untitled"}</span></span>
                <span className="figures"><b>{t.n.toLocaleString("en")}<span className="adm-vh"> reactions</span></b></span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** One of two cards, by whether the days of the week can be told. It keeps the columns about even. */
async function ByWeek({ week, told, untold }: { week: Promise<Weekday[] | null>; told?: (week: Weekday[]) => ReactNode; untold?: () => ReactNode }) {
  const w = await week;
  return w ? told?.(w) : untold?.();
}

const Wait = ({ h, children }: { h: number; children: ReactNode }) => <Suspense fallback={<div aria-busy="true"><Skeleton h={h} /></div>}>{children}</Suspense>;

export default async function Analytics({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const days = readDays((await searchParams).days);
  const sb = await createClient();
  const service = serviceOrNull(), hasKey = !!service;
  // Everything starts at once; each card waits only for what it shows.
  const visits: Readings["visits"] = service ? orNull(viewRows(service).then((rows) => ({ rows, p: fairPeriod(rows, days) }))) : Promise.resolve(null);
  const facts = orNull(articleFacts(sb));
  const questions = service ? orNull(askedQuestions(service)) : Promise.resolve(null);
  const week = visits.then((v) => (v?.p.total ? weekdays(v.p.now, v.p.gaps) : null));
  const { from, to } = spanOf(days);
  const reactions = () => <LovedCard facts={facts} sb={sb} />;
  const ask = () => <AskCard questions={questions} days={days} hasKey={hasKey} />;
  return (
    <>
      <PageHead title="Analytics" sub={hasKey ? `${dayName(from)} to ${dayName(to)}, whole days in UTC. Today is counted apart.` : "What readers open, and how far they get."}>
        {hasKey && <Range days={days} />}
      </PageHead>
      <div className="adm-stack an">
        <Wait h={430}><VisitsCard visits={visits} days={days} hasKey={hasKey} /></Wait>
        <div className="an-split wide">
          <Wait h={760}><ReadsCard visits={visits} facts={facts} days={days} sb={sb} /></Wait>
          <div className="adm-stack">
            <Wait h={310}><ByWeek week={week} told={(w) => <WeekCard week={w} days={days} />} /></Wait>
            <Wait h={380}><HowTheyRead sb={sb} hasKey={hasKey} /></Wait>
            <Suspense fallback={null}><ByWeek week={week} told={reactions} untold={ask} /></Suspense>
          </div>
        </div>
        <div className="an-split even">
          <div className="adm-stack">
            <Wait h={400}><CategoriesCard visits={visits} facts={facts} days={days} /></Wait>
            <Suspense fallback={null}><ByWeek week={week} told={ask} untold={reactions} /></Suspense>
          </div>
          <Wait h={840}><TopicsCard visits={visits} facts={facts} days={days} /></Wait>
        </div>
      </div>
    </>
  );
}
