"use client";
// Categories and tags: how much each is read, and how much an article with it is read.
// Two amounts of different size, so each has its own row of bars and its own scale.
import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Card } from "@/components/admin/kit";
import { categoryByLabel } from "@/lib/categories";
import { LEAST_ARTICLES, eachLabel, topTags, type Group } from "@/lib/admin/analytics";
import { count } from "@/lib/admin/time";

const Bar = ({ value, most, second }: { value: number; most: number; second?: boolean }) =>
  value > 0 && <i className={second ? "second" : ""} style={{ "--w": `${(value / most) * 100}%` } as CSSProperties} />;

function Amounts({ groups, caption, first, link }: {
  groups: Group[];
  caption: string;
  /** Over the first column. */
  first: string;
  /** Makes the name, with what stands under it, lead somewhere. */
  link: (g: Group, inside: ReactNode) => ReactNode;
}) {
  const visits = Math.max(...groups.map((g) => g.visits)), each = Math.max(...groups.map((g) => g.each));
  return (
    <table className="an-groups">
      <caption className="adm-vh">{caption}</caption>
      <thead><tr><th scope="col">{first}</th><th scope="col">Visits</th><th scope="col">Visits per article</th></tr></thead>
      <tbody>
        {groups.map((g) => (
          <tr key={g.name ?? ""}>
            <th scope="row">{link(g, <>{g.name ?? "No category"}<small>{count(g.articles, "live article")}</small></>)}</th>
            <td>{g.visits.toLocaleString("en")}<Bar value={g.visits} most={visits} /></td>
            <td>{g.articles ? eachLabel(g.each) : "None"}<Bar value={g.each} most={each} second /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Names the group whose articles are read most, if it stands out from an average article. */
function bestSay(best: Group | undefined, average: number, days: number, on: string): string | undefined {
  if (!best?.name || !average || best.each < average * 1.2) return undefined;
  const times = best.each / average;
  return `An article ${on} ${best.name} had ${eachLabel(best.each)} visits in these ${days} days, ${times >= 1.95 ? `${eachLabel(times)} times as many as` : "more than"} an average article.`;
}

export function Categories({ groups, average, days }: { groups: Group[]; average: number; days: number }) {
  const best = groups.filter((g) => g.name && g.articles >= LEAST_ARTICLES).sort((a, b) => b.each - a.each)[0];
  return (
    <Card title="By category" sub={bestSay(best, average, days, "in")}>
      <Amounts groups={groups} first="Category" caption="Visits by category, and visits per live article in each"
        link={(g, inside) => (g.name === null ? <Link href="/admin/articles?status=live&needs=category">{inside}</Link>
          : categoryByLabel(g.name) ? <Link href={`/admin/articles?status=live&category=${encodeURIComponent(g.name)}`}>{inside}</Link> : inside)} />
    </Card>
  );
}

export function Tags({ groups, average, days }: { groups: Group[]; /** Visits an average live article had. */ average: number; days: number }) {
  const [by, setBy] = useState<"visits" | "each">("visits");
  const shown = topTags(groups, by, 16); // analytics.css shows as many as there is room for
  const [top] = shown;
  return (
    <Card title="By tag"
      action={
        <div className="adm-seg" role="group" aria-label="Order of the tags">
          <button type="button" aria-pressed={by === "visits"} onClick={() => setBy("visits")}>Most visits</button>
          <button type="button" aria-pressed={by === "each"} onClick={() => setBy("each")}>Most per article</button>
        </div>
      }
      sub={by === "visits" ? "An article counts for each of its tags."
        : [bestSay(top, average, days, "on"), `Tags with at least ${LEAST_ARTICLES} live articles.`].filter(Boolean).join(" ")}>
      {shown.length ? (
        <div className="an-fill" style={{ "--n": Math.min(shown.length, 8) } as CSSProperties}>
          <Amounts groups={shown} first="Tag" caption={by === "visits" ? "The tags with the most visits" : `The tags with the most visits per article, of those with at least ${LEAST_ARTICLES} articles`}
            link={(g, inside) => <a href={`/tag/${encodeURIComponent(g.name!)}`} target="_blank" rel="noopener">{inside}<span className="adm-vh"> (opens the site)</span></a>} />
        </div>
      ) : <p className="adm-row-s">{by === "visits" ? "No article with a tag was opened in these days." : `No tag with at least ${LEAST_ARTICLES} live articles was read in these days.`}</p>}
    </Card>
  );
}
