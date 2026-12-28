// What the hand of a visitor does on Amr or close to him, read from nothing but where the pointer is and when.
// It touches no page and keeps no time of its own, so every rule can be tested.

/** The parts of him that can be touched, in units of his 192 × 256 stage. */
export const TOUCH = { hair: [66, 10, 126, 46], face: [66, 46, 126, 92], belly: [60, 116, 132, 156], left: [48, 90, 82, 120], right: [112, 90, 146, 120] };
/** The palm he waves with in fb-hello, from picture 8 to 16. */
export const PALM = [36, 46, 78, 100];
export const within = ([left, top, right, bottom], x, y) => x >= left && x <= right && y >= top && y <= bottom;

/** Turning back is a change of direction as sharp as this. A circle never has one. */
const BACK = -.25;
/** Counts how often the pointer turned back in the last `time` milliseconds, in moves of at least so many pixels. */
export function createRub(time, least = 5) {
  let from = null, way = null, turns = [];
  return (x, y, at) => {
    if (!from || at - from.at > 300) { from = { x, y, at }; way = null; }
    const dx = x - from.x, dy = y - from.y, far = Math.hypot(dx, dy);
    if (far >= least) {
      const next = [dx / far, dy / far];
      if (way && way[0] * next[0] + way[1] * next[1] < BACK) turns.push(at);
      way = next; from = { x, y, at };
    } else if (!way) from.at = at;
    turns = turns.filter(turn => at - turn < time);
    return turns.length;
  };
}
