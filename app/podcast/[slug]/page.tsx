import Link from "next/link";
import { notFound } from "next/navigation";
import { pilot, chapterHref } from "@/lib/banking-decisions";
import { author, collectionMetadata, podcast, SITE } from "@/lib/community";
import { episodeId, guideHref, pilotSlugs } from "@/lib/episode-guide";
import { fmtDate } from "@/lib/format";
import styles from "../podcast.module.css";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Array.from(pilotSlugs.values(), slug => ({ slug }));
}

export async function generateMetadata({ params }: Params) {
  const match = pilot((await params).slug);
  if (!match) notFound();
  const { guide, decision } = match;
  return collectionMetadata(guideHref(guide.number), guide.guest + " on " + guide.topic, decision.exercise);
}

export default async function EpisodePage({ params }: Params) {
  const match = pilot((await params).slug);
  if (!match) notFound();
  const { guide, decision } = match;
  const id = episodeId(guide.number);
  const [hours, minutes, seconds] = guide.duration.split(":").map(Number);
  const schema = {
    "@context": "https://schema.org",
    "@type": "PodcastEpisode",
    name: guide.topic + " with " + guide.guest,
    episodeNumber: guide.number,
    url: SITE + guideHref(guide.number),
    sameAs: guide.url,
    partOfSeries: podcast,
    datePublished: guide.date,
    duration: `PT${hours}H${minutes}M${seconds}S`,
    creator: author,
    contributor: { "@type": "Person", name: guide.guest },
  };
  return (
    <main id="main-content" tabIndex={-1} className={"lb-wrap " + styles.show} data-ae-content={id}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <Link href={"/podcast#" + id}>← All podcast episodes</Link>
      <header>
        <p>Episode {guide.number} · <time dateTime={guide.date}>{fmtDate(guide.date)}</time> · {guide.duration}</p>
        <h1>{guide.topic} with <em>{guide.guest}</em></h1>
        <p>Amr Elharony in conversation with {guide.guest}. <br />Role at recording · {guide.role}</p>
        <nav aria-label="Episode actions">
          <a data-ae-action="listened" data-ae-content={id} href={guide.url}>Listen on Spotify ↗</a>
          <a data-ae-action="started" data-ae-content={id} href="#decision">Try the exercise ↓</a>
        </nav>
      </header>
      <section>
        <h2>Where to listen</h2>
        <p>Use these times in the podcast player.</p>
        <ol className={styles.marks}>
          {decision.cues.map(([time, note]) => <li key={time}><time dateTime={"PT" + time.replace(":", "M") + "S"}>{time}</time><span>{note}</span></li>)}
        </ol>
      </section>
      <section id="decision" tabIndex={-1}>
        <h2>Try a banking decision</h2>
        <p>{decision.exercise}</p>
        <p><strong>{decision.decision}</strong></p>
        <p>{decision.prompt}</p>
        <nav aria-label="Related reading">
          <Link prefetch={false} href={"/p/" + decision.slug}>{decision.article} →</Link>
          <a href={chapterHref(decision.chapter)} data-ae-content={"chapter-" + decision.chapter}>Chapter {decision.chapter} · {decision.subject} ↗</a>
        </nav>
      </section>
    </main>
  );
}
