// The page is the wind that Amr stands in. This reads a scroll as that wind and tells him what it does to
// him: a breeze blows through his jacket, a storm carries him off, and he comes down when it stops.
// It touches no page and keeps no time of its own, so every rule can be tested (lib/amr-live.test.ts).

/** Screens per second from which the wind is a breeze, carries him off, and makes him run after the page. */
const BREEZE = .8, STORM = 2.4, CHASE = 4.5;
/** It has to blow for this long, and move this much of the page. */
const FELT = 100, ENOUGH = .3;
/** Someone who reads scrolls all the time, and must not be bothered by that. */
const READING = { breeze: 1.8, enough: 1.1, rest: 10_000 };
/** As long as this it has to be a storm before he runs. */
const CHASED = 450;
/** No movement is given up before this. */
const KEPT = 420;
/** How long the page may stand still until the wind is over. */
export const CALM = 160;

/** What he does in each wind, the best first. Each storm takes the next one that he has at hand. */
const WAYS = {
  down: { breeze: ['am-fall', 'fall'], storm: ['am-gust', 'glide', 'fly', 'am-fall', 'fall'], chase: ['run'] },
  up: { breeze: ['duck'], storm: ['am-gust', 'soar', 'rocket', 'duck'], chase: ['run-back'] }
};
/** In these he is still near the ground, and a storm can take him. */
const LOW = ['am-fall', 'fall', 'duck'];
/** They hold him in the wind and end in a landing of their own (moves.js). */
const OWN = ['am-fall', 'am-gust'];
/** How far above the ground each takes him, in hundredths of his height. */
export const HEIGHTS = { fall: 9, glide: 26, fly: 30, soar: 40, rocket: 46 };
/** How each flight ends. */
const LANDINGS = { glide: 'close-umbrella', soar: 'wave-off', rocket: 'cool-down', fly: 'step-off' };
export const blown = name => Object.values(WAYS).some(way => Object.values(way).some(names => names.includes(name)));

export function createWind() {
  let last = null, speed = 0, way = 0, since = 0, stormy = 0, doing = '', began = 0, started = 0, from = '', over = -Infinity;
  const flights = { up: 0, down: 0 };
  /**
   * A scroll event. `y` is where the page is, `high` the height of the window, `reading` whether it is a text,
   * and `can` tells whether he has the pictures for a movement. Returns the movement that begins now, or nothing.
   */
  function feel(y, now, { high, reading = false, can }) {
    const gap = last ? now - last.at : Infinity, step = last ? (y - last.y) / high : 0;
    if (last && gap < 4) return '';
    last = { y, at: now };
    if (gap > CALM) { speed = way = stormy = 0; since = now; return ''; }
    speed += (step / gap * 1000 - speed) * (1 - Math.exp(-gap / 60));
    if (step * way < 0) { way = stormy = 0; since = now; }
    way += step;
    const fast = Math.abs(speed), breeze = reading ? READING.breeze : BREEZE;
    if (fast > STORM) stormy ||= now; else if (fast < STORM * .7) stormy = 0;
    if (now - since < FELT || Math.abs(way) < (reading ? READING.enough : ENOUGH)) return '';
    if (!doing && (fast < breeze || reading && now - over < READING.rest)) return '';
    if (doing && now - began < KEPT) return '';
    const direction = way > 0 ? 'down' : 'up', turned = doing && direction !== from;
    const force = fast > CHASE && stormy && now - stormy > CHASED ? 'chase' : fast > STORM ? 'storm' : 'breeze';
    // Whoever hangs on to a pole does so whichever way the storm blows.
    if (doing === 'am-gust') { from = direction; return ''; }
    // It may drop for a moment. What he does then goes on, and only a stronger wind changes it.
    if (doing && !turned && !(force === 'chase' && !doing.startsWith('run') || force === 'storm' && LOW.includes(doing))) return '';
    const ways = WAYS[direction], choice = (force === 'chase' ? [...ways.chase, ...ways.storm] : ways[force]).filter(can);
    if (!choice.length) return '';
    // Every flight is another one, as long as there is another one.
    const flying = choice.filter(name => !LOW.includes(name)), next = force === 'storm' && flying.length ? flying[flights[direction]++ % flying.length] : choice[0];
    if (next === doing) return '';
    if (next === 'am-gust') flights.up = flights.down = 1;
    from = direction; doing = next; began = now;
    started ||= now;
    return next;
  }
  /** The page stands still. Returns what he does now, one after the other. Nothing if he only has to end what he does. */
  function stop(now) {
    if (!doing) return [];
    const was = doing, long = now - started;
    doing = ''; started = 0; over = now; stormy = way = speed = 0;
    if (OWN.includes(was)) return [];
    if (was.startsWith('run')) return long > 1900 ? ['skid', 'breathless'] : ['skid'];
    return was === 'duck' ? ['smooth'] : [LANDINGS[was] ?? 'touchdown'];
  }
  /** Something else took him. */
  function leave() { doing = ''; started = 0; }
  return { feel, stop, leave, doing: () => doing };
}
