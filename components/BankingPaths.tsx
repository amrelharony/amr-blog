import Link from "next/link";
import { episodeGuide, episodeId, guideHref } from "@/lib/episode-guide";
import styles from "./BankingPaths.module.css";

import { decisions as paths, chapterHref } from "@/lib/banking-decisions";

export default function BankingPaths() {
  return (
    <section className={styles.bank} aria-labelledby="case-title">
      <h2 id="case-title" style={{ marginBottom: 20 }}>Three decisions in banking</h2>
      <div className={styles.grid}>
        {paths.map(path => {
          const guest = episodeGuide.find(row => row.number === path.number)!;
          return <article key={path.id} id={path.id}>
            <h3>{path.title}</h3>
            <Link href={"/p/" + path.slug} prefetch={false}>{path.article}</Link>
            <Link href={guideHref(guest.number)} data-ae-content={episodeId(guest.number)}>Episode with {guest.guest} →</Link>
            <a href={chapterHref(path.chapter)}
              data-ae-content={"chapter-" + path.chapter} data-ae-action="read">Ch. {path.chapter} · {path.subject}</a>
            <p><strong>Try it. </strong>{path.exercise}</p>
          </article>;
        })}
      </div>
      <p className={styles.more}>Discuss the case with your team. <a href="https://amrelharony.com/speaker-kit">Explore Amr’s speaker kit</a> or <a href="https://amrelharony.com/mentoring">prepare for a fintech interview</a>.</p>
    </section>
  );
}
