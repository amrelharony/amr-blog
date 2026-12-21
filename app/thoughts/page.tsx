import type { Metadata } from "next";
import "@/app/thoughts.css";
import { getThoughts } from "@/lib/queries/microblog";
import ThoughtsFeed from "@/components/ThoughtsFeed";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Thoughts",
  description: "Short-form thoughts on Agile, FinTech, and Data by Amr Elharony.",
  alternates: { canonical: "/thoughts" },
};

export default async function ThoughtsPage() {
  const initial = await getThoughts(15, 0);

  return (
    <div className="thoughts-page">
      <header className="thoughts-head">
        <h1>Thoughts</h1>
        <p className="blog-subtitle">Short notes on agile teams, fintech and data.</p>
      </header>
      <main id="main-content" tabIndex={-1}>
        <ThoughtsFeed initial={initial} />
      </main>
    </div>
  );
}
