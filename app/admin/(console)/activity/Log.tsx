"use client";
// The log itself, cut into days where the reader is.
import Link from "next/link";
import Icon from "@/components/admin/Icon";
import { Card, Empty, btn } from "@/components/admin/kit";
import { useNow, useZone } from "@/components/admin/When";
import { describeActivity } from "@/lib/admin/activity-words";
import { dayIn, dayTitle, logDays, placeOf, sentence, type Line } from "@/lib/admin/activity-list";
import { count } from "@/lib/admin/time";
import { ACTIVITY_PAGE_SIZE, activityQueryString, type ActivityFilters, type ActivityRow } from "@/lib/queries/activity";

const hour = (at: string, zone: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(new Date(at));

function Entry({ line, zone, alive }: { line: Line; zone: string; alive: ReadonlySet<string> }) {
  const { row, times, since } = line;
  const { before, name, after } = sentence(row), place = placeOf(row, alive);
  const last = hour(row.created_at, zone), first = hour(since, zone);
  return (
    <li>
      <Icon name={describeActivity(row).icon} size={18} />
      <p>
        {before}{place && name ? <Link href={place}>{name}</Link> : name}{after}
        {times > 1 && <small>{times} times{first !== last && ` since ${first}`}</small>}
      </p>
      <time dateTime={row.created_at} suppressHydrationWarning>{last}</time>
    </li>
  );
}

export default function Log({ rows, count: total, alive, filters }: {
  rows: ActivityRow[];
  /** Everything the filters let through, on all pages. */
  count: number;
  /** Articles and thoughts that still exist. */
  alive: string[];
  filters: ActivityFilters;
}) {
  const zone = useZone();
  const now = useNow();
  const today = now ? dayIn(now, zone) : null;
  const there = new Set(alive);
  const to = (page: number) => `/admin/activity${activityQueryString(filters, page)}`;
  if (!rows.length) {
    return (
      <Card className="ac-log">
        {filters.page > 1 ? <Empty icon="activity" title="The log is shorter than that" action={<Link className={btn()} href={to(1)}>Go to the newest</Link>}>There is no page {filters.page.toLocaleString("en")}.</Empty>
          : <Empty icon="filter" title="Nothing matches">No change in the log fits what is chosen above.</Empty>}
      </Card>
    );
  }
  const first = (filters.page - 1) * ACTIVITY_PAGE_SIZE + 1;
  const pages = Math.ceil(total / ACTIVITY_PAGE_SIZE);
  return (
    <Card className="ac-log">
      {logDays(rows, zone).map((d) => (
        <section key={d.day}>
          <h2>{dayTitle(d.day, today)}</h2>
          <ol>{d.lines.map((l) => <Entry key={l.row.id} line={l} zone={zone} alive={there} />)}</ol>
        </section>
      ))}
      <nav className="adm-pager" aria-label="Pages">
        {pages > 1 && (filters.page > 1 ? <Link className={btn("", true)} href={to(filters.page - 1)}><Icon name="back" size={16} />Newer</Link> : <span />)}
        <span role="status">{pages > 1 ? `${first.toLocaleString("en")} to ${(first + rows.length - 1).toLocaleString("en")} of ${count(total, "change")}` : count(total, "change")}</span>
        {pages > 1 && (filters.page < pages ? <Link className={btn("", true)} href={to(filters.page + 1)}>Older<Icon name="next" size={16} /></Link> : <span />)}
      </nav>
    </Card>
  );
}
