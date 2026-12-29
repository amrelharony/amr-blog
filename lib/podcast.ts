import { parseFeed } from "htmlparser2";
import { episodeGuide, guideFor } from "./episode-guide";
import { community } from "./community";

export function episodesFromFeed(xml: string) {
  const feed = parseFeed(xml);
  if (feed?.title !== community.name) return [];
  const seen = new Set<string>();
  return feed.items.flatMap(({ title, link, pubDate, id }) => {
    if (!title || !link || !pubDate || !Number.isFinite(pubDate.getTime())) return [];
    // Only the show's own Spotify episode URLs, never HTML or external embeds.
    if (!/^https:\/\/(?:podcasters|creators)\.spotify\.com\/pod\/(?:show|profile)\/amrelharony\/episodes\/[^/?#]+$/.test(link)
        && !/^https:\/\/open\.spotify\.com\/episode\/[a-zA-Z0-9]+$/.test(link)) return [];
    if (seen.has(link)) return [];
    seen.add(link);
    return [{ title, url: link, ...(id ? { guid: id } : {}), date: pubDate.toISOString().slice(0, 10) }];
  });
}

export function withArchive(feed: ReturnType<typeof episodesFromFeed>) {
  const known = new Set(feed.map(e => guideFor(e)?.guid));
  const past = episodeGuide.filter(e => !known.has(e.guid)).map(({ guest, guid, date, url }) => ({
    title: "Fintech Bilinguals with " + guest, guid, date, url,
  }));
  return [...feed, ...past].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getEpisodes() {
  try {
    const response = await fetch(community.podcastFeed, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5500),
    });
    const episodes = response.ok ? episodesFromFeed(await response.text()) : [];
    if (episodes.length) return withArchive(episodes);
    throw new Error(`The podcast feed gave no episodes (HTTP ${response.status})`);
  } catch (error) {
    // A running site keeps the page it has, episodes included, when its refresh fails, and
    // tries again on the next visit. An empty answer would take their place for a day.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    // During a deploy the two editorial picks and platform links have to do.
  }
  return [];
}
