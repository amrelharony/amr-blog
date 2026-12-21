import { parseFeed } from "htmlparser2";
import { community } from "./community";

export function episodesFromFeed(xml: string) {
  const feed = parseFeed(xml);
  if (feed?.title !== community.name) return [];
  const seen = new Set<string>();
  return feed.items.flatMap(({ title, link, pubDate }) => {
    if (!title || !link || !pubDate || !Number.isFinite(pubDate.getTime())) return [];
    // Only the show's own Spotify episode URLs, never HTML or external embeds.
    if (!/^https:\/\/(?:podcasters|creators)\.spotify\.com\/pod\/(?:show|profile)\/amrelharony\/episodes\/[^/?#]+$/.test(link)
        && !/^https:\/\/open\.spotify\.com\/episode\/[a-zA-Z0-9]+$/.test(link)) return [];
    if (seen.has(link)) return [];
    seen.add(link);
    return [{ title, url: link, date: pubDate.toISOString().slice(0, 10) }];
  });
}

export async function getEpisodes() {
  try {
    const response = await fetch(community.podcastFeed, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5500),
    });
    if (response.ok) return episodesFromFeed(await response.text());
  } catch {
    // The two editorial picks and platform links remain usable during an outage.
  }
  return [];
}
