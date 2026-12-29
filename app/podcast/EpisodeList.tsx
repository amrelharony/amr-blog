"use client";
import { useState } from "react";
import Link from "next/link";
import { episodeId, guideFor, guideHref, pilotSlugs } from "@/lib/episode-guide";
import { guestKeywords, guideWords } from "@/lib/guide-search";
import styles from "./podcast.module.css";

const exercises = {
  payments: ["Payment review exercise", "/review-capacity"],
  oversight: ["Data quality exercise", "#data-quality"],
  delivery: ["Release decision exercise", "/#delivery"],
};

export default function EpisodeList({ episodes }: { episodes: { title: string; url: string; date: string; guid?: string }[] }) {
  const [query, setQuery] = useState("");
  const terms = guideWords(query).split(/\s+/);
  const results = episodes.flatMap(e => {
    const guest = e.title.replace(/^Fintech Bilinguals with /i, "");
    // New feed entries remain visible before they have editorial notes.
    const guide = guideFor(e);
    const searchable = guideWords([guest, e.date, guide && guestKeywords(guide.number), guide?.path, guide?.topic, guide?.role, guide?.prompt].join(" "));
    return terms.every(term => searchable.includes(term)) ? [{ ...e, guest, guide }] : [];
  });
  return <>
    <label className={styles.search}>Search by decision, topic or guest
      <input type="search" value={query} placeholder="Try payment security, AI or release"
        onChange={event => setQuery(event.target.value)} />
    </label>
    <p role="status">{results.length} {results.length === 1 ? "episode" : "episodes"}{!results.length && " · Try a shorter phrase or clear the search."}</p>
    <ul className={styles.list}>
      {results.map(({ guest, date, url, guide, guid }) => <li key={guid || url} id={guide ? episodeId(guide.number) : undefined}>
        <time dateTime={date}>{new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })}</time>{guide && <span className={styles.runtime}> · {guide.duration}</span>}
        <h3>{guide?.topic ?? guest}</h3>
        {guide && <>
          <p><strong>{guest}</strong> · {guide.role}</p>
          <p>{guide.prompt}</p>
        </>}
        <div>
          <a href={guide?.url ?? url} data-ae-action="listened" data-ae-content={guide ? episodeId(guide.number) : "podcast"}>Listen with {guest} ↗</a>
          {guide && pilotSlugs.has(guide.number) && <Link href={guideHref(guide.number)} data-ae-content={episodeId(guide.number)}>Episode guide and exercise →</Link>}
          {guide && !pilotSlugs.has(guide.number) && <Link href={exercises[guide.path][1]}>{exercises[guide.path][0]}</Link>}
        </div>
      </li>)}
    </ul>
  </>;
}
