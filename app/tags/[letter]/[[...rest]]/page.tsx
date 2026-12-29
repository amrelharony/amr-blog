import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPublishedTagRows } from "@/lib/queries/articles";
import { topicPage } from "@/lib/directory";
import { collectionMetadata } from "@/lib/community";
import { TopicLinks } from "@/components/DiscoveryLinks";
import { DirectoryPages } from "@/components/DirectoryPages";

// Build only the directories that readers visit. Publishing invalidates these
// route patterns alongside the existing archive and topic roots.
export const dynamic = "force-static";
export const revalidate = 3600;

type Params = { params: Promise<{ letter: string; rest?: string[] }> };

async function details({ params }: Params) {
  const { letter, rest } = await params;
  if (!/^([a-z]|other)$/.test(letter)) notFound();
  const name = letter === "other" ? "Other topics" : "Topics beginning with " + letter.toUpperCase();
  return { letter, rest, name, base: "/tags/" + letter };
}

export async function generateMetadata(props: Params) {
  const { rest, name, base } = await details(props);
  return collectionMetadata(base + (rest ? "/" + rest[0] : ""), name + (rest ? " · Page " + rest[0] : ""),
    name + " from Fintech Bilinguals.");
}

export default async function LetterPage(props: Params) {
  const { letter, rest, name, base } = await details(props);
  const slice = topicPage(await getAllPublishedTagRows(), letter, rest);
  if (!slice) notFound();
  return (
    <main id="main-content" className="lb-wrap lb-topics" style={{ maxWidth: 900 }}>
      <Link className="lb-nav-back" href="/tags">← All topics</Link>
      <h1>{name}</h1>
      <p>Page {slice.page} of {slice.pages} · Filter the topics on this page or <Link href="/tags">search all topics</Link>.</p>
      <TopicLinks shared={slice.topics.shared} direct={slice.topics.direct} />
      <DirectoryPages base={base} page={slice.page} pages={slice.pages} />
    </main>
  );
}
