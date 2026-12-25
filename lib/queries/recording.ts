import { recordingFile, type Recording } from "@/lib/reader/recording";
import { script } from "@/lib/reader/script";

export type ArticleRecording = Pick<Recording, "voice" | "lines"> & { url: string };

/** The recording of an article, unless there is none or the article has changed since. */
export async function getRecording(slug: string, html: string): Promise<ArticleRecording | null> {
  try {
    const wanted = script(html).text;
    // Asked for by what it should say, so that a changed text is not answered with the
    // old reading from Next's cache. Match the article fallback so this fetch cannot shorten it.
    const response = await fetch(`${recordingFile(slug, "json")}?v=${wanted}`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return null;
    const { voice, text, lines } = await response.json() as Recording;
    if (!lines?.length || text !== wanted) return null;
    // The address changes with the text, so that no cache keeps an old reading of it.
    return { voice, lines, url: `/api/voice/${encodeURIComponent(slug)}?v=${text}` };
  } catch {
    // Without it the reader's own device reads the article aloud.
    return null;
  }
}
