import { tagCounts, topicDirectory, type TopicRow } from "./archive";

export const directorySize = 220;

// Page one has just the directory URL. Reject aliases and out-of-range pages.
export function directorySlice<T>(rows: T[], rest?: string[]) {
  const page = rest?.length ? Number(rest[0]) : 1;
  const pages = Math.ceil(rows.length / directorySize);
  if (!Number.isSafeInteger(page) || page > pages ||
      (rest?.length && (rest.length !== 1 || page < 2 || String(page) !== rest[0]))) return null;
  return { rows: rows.slice((page - 1) * directorySize, page * directorySize), page, pages };
}

export function byLetter(rows: TopicRow[]) {
  const groups = new Map<string, string[]>();
  for (const { tag } of tagCounts(rows)) {
    const initial = tag.normalize("NFKD").charAt(0).toLowerCase();
    const key = /^[a-z]$/.test(initial) ? initial : "other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(tag);
  }
  return [...groups].sort(([a], [b]) => a === "other" ? 1 : b === "other" ? -1 : a.localeCompare(b));
}

export function topicPage(rows: TopicRow[], letter: string, rest?: string[]) {
  const names = byLetter(rows).find(([key]) => key === letter)?.[1] ?? [];
  const slice = directorySlice(names.sort((a, b) => a.localeCompare(b, "en")), rest);
  if (!slice) return null;
  const chosen = new Set(slice.rows);
  const topics = topicDirectory(rows.map(({ slug, tags }) => ({ slug, tags: tags?.filter(t => chosen.has(t)) ?? [] })));
  topics.shared.sort((a,b) => a.tag.localeCompare(b.tag, "en"));
  return { ...slice, topics };
}
