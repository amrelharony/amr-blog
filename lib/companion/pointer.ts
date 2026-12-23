// What the hand of a visitor does with the pointer, read from nothing but where it is and when.

/** So many full circles in a row, each of them quick, make him dizzy. */
const ROUNDS = 3, PAUSE = 260;

/** Tells when the pointer has gone round and round. */
export function createCircling() {
  let last: { x: number; y: number; at: number; way?: number } | null = null, turned = 0;
  return (x: number, y: number, at: number): boolean => {
    if (!last || at - last.at > PAUSE) {
      last = { x, y, at };
      turned = 0;
      return false;
    }
    const dx = x - last.x, dy = y - last.y;
    if (Math.hypot(dx, dy) < 9) return false;
    const way = Math.atan2(dy, dx), before = last.way;
    last = { x, y, at, way };
    if (before === undefined) return false;
    const turn = Math.atan2(Math.sin(way - before), Math.cos(way - before));
    // A zigzag turns back each time, and a straight line does not turn at all.
    if (Math.abs(turn) > 2.2 || turn * turned < 0) turned = 0;
    turned += turn;
    if (Math.abs(turned) < ROUNDS * 2 * Math.PI) return false;
    turned = 0;
    return true;
  };
}

/** Tells when there were this many presses within this time. */
export function createClatter(presses = 7, within = 2200) {
  let times: number[] = [];
  return (at: number): boolean => {
    times = [...times.filter((time) => at - time < within), at];
    if (times.length < presses) return false;
    times = [];
    return true;
  };
}
