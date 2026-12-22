import { collectionMetadata } from "@/lib/community";
import type { Metadata } from "next";
import "@/app/thoughts.css";
import { getThoughts } from "@/lib/queries/microblog";
import Engraving from "@/components/Engraving";
import ThoughtsFeed from "@/components/ThoughtsFeed";

export const revalidate = 300;

export const metadata: Metadata = {
  ...collectionMetadata("/thoughts", "Notes on fintech, agile teams and data",
    "Read short notes from Amr Elharony on the everyday decisions behind fintech products, agile delivery and data teams."),
};

export default async function ThoughtsPage() {
  const initial = await getThoughts(15, 0);

  return (
    <div className="thoughts-page">
      <header className="thoughts-head">
        <Engraving className="fb-plate-notes" seed="thoughts" motif="talk" focus={0.5} />
        <h1>Thoughts</h1>
        <p className="blog-subtitle">Short notes on agile teams, fintech and data by <a href="https://amrelharony.com/" rel="author">Amr Elharony</a>.</p>
      </header>
      <main id="main-content" tabIndex={-1}>
        <ThoughtsFeed initial={initial} />
      </main>
    </div>
  );
}
