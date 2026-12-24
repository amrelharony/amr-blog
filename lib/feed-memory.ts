// What a list had loaded, for the way back to it. The extra cards of FeedLoadMore live in
// the page and go with it, so that Back from an article led to a short list and lost the
// reader's place. Kept in the tab, and only used after Back or Forward: a link to the same
// list starts at the top.
export interface FeedMemory<Card> {
  cards: Card[];
  offset: number;
  hasMore: boolean;
  /** Where the page was scrolled to when the reader left. */
  y: number;
}

const PREFIX = "_lb_feed:";
/** Beyond this the first screens matter less than the tab's storage. */
const MOST = 600;

let back = false;
if (typeof window !== "undefined") {
  back = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "back_forward";
  addEventListener("popstate", () => { back = true; });
  // Whatever the reader does on the page next leads forward.
  for (const type of ["pointerdown", "keydown"]) addEventListener(type, () => { back = false; }, true);
}

export function recallFeed<Card>(key: string): FeedMemory<Card> | null {
  if (!back) return null;
  try {
    const kept = JSON.parse(sessionStorage.getItem(PREFIX + key) || "null");
    return Array.isArray(kept?.cards) && Number.isInteger(kept.offset) ? kept : null;
  } catch {
    return null;
  }
}

export function rememberFeed<Card>(key: string, memory: FeedMemory<Card>) {
  if (memory.cards.length > MOST) return;
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(memory));
  } catch { /* full or blocked: Back starts at the first cards, as before */ }
}

export function forgetFeed(key: string) {
  try {
    sessionStorage.removeItem(PREFIX + key);
  } catch {}
}
