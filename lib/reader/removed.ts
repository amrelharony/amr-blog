// What a reader took away on this device. The copy in Supabase can outlive a removal (a
// failed request, a page closed too early, no permission to delete), and whatever it still
// has is merged back in on the next visit. This list is what keeps it out.
const KEY = "_lb_removed";
const MOST = 1000;

function list(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}
function write(names: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(names.slice(-MOST)));
  } catch { /* private or full: the removal lasts as long as the page */ }
}

export const readName = (articleId: string) => `read:${articleId}`;
/** A highlight by its row, or by its place while the row is not known yet. */
export const noteName = (articleId: string, item: { cloudId?: string; start: number; end: number }) =>
  item.cloudId ? `note:${item.cloudId}` : `note:${articleId}:${item.start}:${item.end}`;

export function setRemoved(...names: string[]) {
  write([...list().filter((name) => !names.includes(name)), ...names]);
}
export function unsetRemoved(...names: string[]) {
  const before = list(), after = before.filter((name) => !names.includes(name));
  if (after.length < before.length) write(after);
}
export function removedNames(): Set<string> {
  return new Set(list());
}
