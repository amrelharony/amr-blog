"use client";
import { useState } from "react";
import Link from "next/link";
import { episodeGuide, guestId } from "@/lib/episode-guide";
import styles from "./podcast.module.css";

const exercises = {
  payments: ["Payment review exercise", "/review-capacity"],
  oversight: ["Data quality exercise", "#data-quality"],
  delivery: ["Release decision exercise", "/#delivery"],
};

export default function EpisodeList({ episodes }: { episodes: { title: string; url: string; date: string }[] }) {
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = episodes.flatMap(e => {
    const guest = e.title.replace(/^Fintech Bilinguals with /i, "");
    // New feed entries remain visible before they have editorial notes.
    const guide = episodeGuide.find(note => note.guest === guest && note.date === e.date);
    const searchable = [guest, e.date, guide?.path, guide?.topic, guide?.role, guide?.prompt].join(" ").toLowerCase();
    return terms.every(term => searchable.includes(term)) ? [{ ...e, guest, guide }] : [];
  });
  return <>
    <label className={styles.search}>Search by decision, topic or guest
      <input type="search" value={query} placeholder="Try payment security, AI or release"
        onChange={event => setQuery(event.target.value)} />
    </label>
    <p role="status">{results.length} {results.length === 1 ? "episode" : "episodes"}{!results.length && " · Try a shorter phrase or clear the search."}</p>
    <ul className={styles.list}>
      {results.map(({ guest, date, url, guide }) => <li key={url} id={guide ? guestId(guide.guest) : undefined}>
        <time dateTime={date}>{new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })}</time>
        <h3>{guide?.topic ?? guest}</h3>
        {guide && <>
          <p><strong>{guest}</strong> · {guide.role}</p>
          <p>{guide.prompt}</p>
        </>}
        <div>
          <a href={guide?.url ?? url} data-ae-action="listened" data-ae-content={guide ? guestId(guide.guest) : "podcast"}>Listen with {guest} ↗</a>
          {guide && <Link href={exercises[guide.path][1]}>{exercises[guide.path][0]}</Link>}
        </div>
      </li>)}
    </ul>
  </>;
}
