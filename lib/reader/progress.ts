// How far a reader is, measured on the article's own text. The page goes on for several
// screens after it (read next, author, discussion), which nobody has to scroll through
// to have read the article.

/** 0 before the first line reaches the middle of the screen, 1 once the last line is in view. */
export function readShare(top: number, height: number, viewport: number): number {
  const start = viewport * 0.6;
  const end = viewport * 0.85 - height;
  if (height <= 0 || viewport <= 0) return 0;
  // Text shorter than the distance between the two lines is read once it is all in view.
  if (end >= start) return top <= end ? 1 : 0;
  return Math.min(1, Math.max(0, (start - top) / (start - end)));
}

/** Index of the last block that starts above the reading line, or -1. `tops` ascend. */
export function blockAt(tops: readonly number[], line: number): number {
  let low = 0, high = tops.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (tops[middle] <= line) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

/** Whether to offer a returning reader the place they left, not the start or the end. */
export function worthResuming(entry: { at?: number; completed?: boolean; progress?: number } | undefined, blocks: number): boolean {
  const at = entry?.at;
  return typeof at === "number" && Number.isInteger(at) && at >= 2 && at < blocks - 1 && !entry?.completed;
}
