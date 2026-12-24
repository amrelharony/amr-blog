"use client";
// Which articles were opened: most first, what is on the way up, and the favourites of all time.
import { useState } from "react";
import Link from "next/link";
import Engraving from "@/components/Engraving";
import Icon from "@/components/admin/Icon";
import { Button, Card } from "@/components/admin/kit";
import { LEAST_GAIN, LEAST_VISITS, type Change } from "@/lib/admin/analytics";
import { count } from "@/lib/admin/time";

export interface Read {
  id: string;
  title: string;
  slug: string;
  category: string | null;
  /** In the period; null when visits per day can't be read. */
  visits: number | null;
  /** Since it was published. */
  ever: number;
  change: Change | null;
}
type Tab = "most" | "up" | "ever";
const FIRST = 10, MORE = 20;

function Line({ a, tab, days }: { a: Read; tab: Tab; days: number }) {
  const ever = tab === "ever" || a.visits == null;
  return (
    <li>
      <Link href={`/admin/write/${a.id}`}>
        <Engraving seed={a.slug} />
        <span className="what">
          <span className="adm-row-t adm-clip two">{a.title || "Untitled"}</span>
          <span className="adm-row-s"><span className={ever ? "" : "an-cat"}>{a.category ?? "No category"}{!ever && ", "}</span>{!ever && `${count(a.ever, "view")} in all`}</span>
        </span>
        <span className="figures">
          <b>{(ever ? a.ever : a.visits!).toLocaleString("en")}<span className="adm-vh"> {ever ? "views in all" : "visits"}</span></b>
          {ever ? a.visits != null && <small>{a.visits.toLocaleString("en")} in {days} days</small>
            : a.change && <small>{a.change.way !== "same" && <Icon name={a.change.way} size={13} />}{a.change.says}</small>}
        </span>
      </Link>
    </li>
  );
}

export default function Reads({ most, up, ever, days, against, className }: {
  most: Read[] | null;
  /** Null when there is no fair comparison with the days before. */
  up: Read[] | null;
  ever: Read[];
  days: number;
  /** What "more" and "fewer" are measured against. */
  against: string | null;
  className?: string;
}) {
  const [tab, setTab] = useState<Tab>(most ? "most" : "ever");
  const [shown, setShown] = useState(FIRST);
  const list = { most: most ?? [], up: up ?? [], ever }[tab];
  const pick = (t: Tab) => { setTab(t); setShown(FIRST); };
  const tabs: [Tab, string][] = [["most", "Most visits"], ["up", "Going up"], ["ever", "All time"]];
  return (
    <Card title="What was read" className={className}
      action={most && (
        <div className="adm-seg" role="group" aria-label="Which articles">
          {tabs.map(([t, label]) => <button key={t} type="button" aria-pressed={t === tab} onClick={() => pick(t)}>{label}</button>)}
        </div>
      )}
      sub={tab === "ever" ? "Views since each article was published." : against ?? undefined}>
      {list.length ? (
        <ol className="adm-list an-reads">{list.slice(0, shown).map((a) => <Line key={a.id} a={a} tab={tab} days={days} />)}</ol>
      ) : (
        <p className="adm-row-s">
          {tab === "most" ? "No article was opened in these days."
            : tab === "up" ? up ? `No article gained at least ${LEAST_GAIN} visits on the days before and reached ${LEAST_VISITS}.` : "What went up can’t be told without a fair comparison with the days before."
              : "No article has been viewed yet."}
        </p>
      )}
      {list.length > shown && (
        <Button className="an-more" onClick={() => setShown(shown + MORE)}>Show {Math.min(MORE, list.length - shown)} more</Button>
      )}
    </Card>
  );
}
