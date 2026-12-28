// The movements that Amr has a thousand pictures for (takes/am-<movement>-<sheet>.webp, sheets 82 to 173 of his
// drawings). Each picture shows the whole of him and stays as long as TIMES says. Each movement leaves his resting
// picture and comes back to it, so he never has to melt from one pose into another.
// This file knows how a movement goes on: which picture comes next, what he repeats for as long as something lasts,
// where he waits, and how he gets out of it. It touches no page and paints nothing, so every step can be tested.

/** Milliseconds of every picture, one string for each sheet. */
const TIMES = {
  'look-around': ['54 54 54 54 54 54 54 54 54 54 54 54', '54 54 54 54 54 54 54 54 54 54 54 54', '54 54 54 54 54 54 54 54 54 54 54 54'],
  shift: ['90 110 110 95 90 85 85 90 95 100 110 130', '80 150 110 420 150 95 85 85 85 100 100 90'],
  catch: ['90 70 70 70 70 70 75 90 240 40 150 110', '130 260 80 110 300 130 220 90 320 110 80 90'],
  'high-five': ['90 70 62 58 58 64 130 56 42 110 90 80', '70 130 62 62 62 62 70 130 95 95 80 110'],
  talk: ['110 90 85 75 75 95 90 95 125 95 100 150', '85 130 105 100 95 165 80 280 170 130 100 100'],
  walk: ['90 105 85 76 70 66 62 60', '58 58 58 58 58 58 58 58', '58 58 58 58 58 58 58 58', '60 62 66 70 76 86 115 130'],
  lifted: ['70 90 80 66 62 60 62 75', '85 85 85 85 85 85 85 85', '85 85 85 85 85 85 85 85', '50 42 42 170 85 120 130 90'],
  fall: ['40 45 50 50 55 65 100 100 100 100 100 100', '100 100 55 45 50 115 65 60 120 95 150 200'],
  knock: ['90 70 90 65 65 80 260 70 75 260 75 110', '70 95 70 110 110 75 460 75 400 75 80 70'],
  caught: ['115 90 90 90 115 90 90 90 170 800 220 120', '95 110 240 85 200 90 90 200 150 280 520 80'],
  lamp: ['90 100 110 70 65 110 110 400 95 90 80 70', '90 100 110 70 110 110 380 110 200 380 85 80'],
  read: ['100 130 80 90 80 80 70 70 75 100 160 240', '420 380 360 300 420 460 110 190 110 90 110 260', '260 320 100 130 150 190 170 90 110 90 90 140'],
  music: ['100 120 80 80 80 80 80 80 90 320 330 100', '90 90 90 90 90 90 90 90 90 90 90 90', '150 80 90 120 520 110 90 80 80 80 140 140'],
  type: ['90 150 90 80 80 80 80 90 90 80 130 170', '90 80 90 80 110 170 150 130 560 170 90 80', '110 170 140 80 220 420 110 150 90 80 100 140'],
  thumbs: ['70 64 60 56 70 70 120 330 90 62 66 90', '80 84 62 58 130 46 240 110 260 62 66 90', '70 80 58 54 120 84 100 150 66 60 64 100'],
  gust: ['66 90 80 60 60 60 55 55', '70 70 70 70 70 70 70 70', '170 50 90 110 110 130 160 80'],
  ledge: ['66 85 70 70 130 95 85 60 60 75 75 75', '90 90 90 150 90 90 90 90 90 240 90 90', '110 95 60 50 50 95 70 85 120 85 70 80'],
  leave: ['90 80 100 60 60 90 280 220 200 130 75 75', '170 85 350 85 75 145 145 150 560 85 80 80'],
  sleep: ['90 170 180 150 270 200 320 95 90 210 200 210', '330 240 210 200 220 420 220 210 220 150 190 300', '70 280 250 75 250 330 130 110 110 270 100 90'],
  tickle: ['80 60 60 62 64 64 62 62 62 62 62 62', '62 62 62 62 62 62 62 140 80 140 95 120'],
  handshake: ['80 70 66 62 62 66 90 70 84 70 84 70', '84 70 84 70 70 95 75 66 85 150 72 110'],
  hair: ['90 75 90 230 80 66 60 64 90 120 66 100', '85 66 75 70 80 70 85 190 66 85 95 110'],
  bow: ['90 120 85 85 85 85 75 85 480 95 80 85', '95 380 85 85 240 85 170 95 150 330 95 90'],
  heels: ['90 120 80 75 75 75 75 140', '60 60 65 170 85 70 60 75', '110 85 85 85 130 380 90 90'],
  dizzy: ['90 75 75 75 75 75 72 68', '66 64 62 70 90 62 58 58', '75 200 85 170 240 300 90 90'],
  tear: ['66 80 66 66 80 66 66 80 130 60 66 80', '240 90 60 66 260 120 66 66 80 110 70 80'],
  throw: ['66 90 66 80 66 110 75 75', '85 140 100 170 70 70 140 50', '45 60 75 75 190 150 70 80'],
  pay: ['70 70 66 62 66 130 66 150 80 56 110 130', '150 170 150 80 150 110 70 66 70 80 64 90'],
  plant: ['70 66 62 170 64 66 90 70 150 260 90 90', '170 84 84 90 190 130 110 300 90 70 110 90'],
  peek: ['80 110 130 66 60 56 130 160 160 160 160 110', '260 320 60 150 140 90 110 60 130 300 80 90'],
  rock: ['90 110 100 85 85 85 120 85 85 170 85 85', '95 180 85 85 120 380 95 260 90 90 95 90'],
  yawn: ['90 170 300 240 150 95 85 95 420 110 95 75', '75 130 420 80 62 62 170 80 80 85 260 110'],
  tap: ['90 70 62 64 80 160 72 64 68 80 170 60', '64 130 110 150 90 80 70 170 130 70 80 110'],
  leap: ['80 90 75 130 50 55 85 55 50 110 170 110'],
  cable: ['90 65 110 190 130 80 110 85', '80 110 85 120 220 220 90 650', '170 120 220 200 110 140 80 80'],
  coin: ['66 80 80 110 190 120 60 60 66 80 110 70', '60 70 90 260 130 200 170 90 280 150 90 66'],
  scroll: ['66 80 110 90 190 70 60 80 90 130 320 130', '110 100 150 100 220 300 150 80 80 100 90 66'],
  robot: ['90 75 80 75 75 110 110 150', '80 75 85 90 90 90 230 60', '50 130 420 95 110 90 75 110']
};
/** Those that are only some of the pictures of a movement, or go through them in another order. */
const PARTS = {
  'am-lamp-on': ['lamp', '1-12'], 'am-lamp-off': ['lamp', '13-24'],
  'am-thumb': ['thumbs', '1-12'], 'am-fist': ['thumbs', '13-24'], 'am-thumbs': ['thumbs', '25-36'],
  // A tap on his other shoulder: he looks over that one first.
  'am-tap-right': ['tap', '1 8-12 3-7 13-24'],
  // The little tree, as far as it has grown. Its pot goes back behind him.
  'am-sprout': ['plant', '1-11 6 5 4 3 2 1'], 'am-sapling': ['plant', '1-13 5 4 3 2 1']
};
/** '1-3 7' are the pictures 1, 2, 3 and 7. */
const count = words => words.split(' ').flatMap(word => {
  const [from, to = from] = word.split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
});
/** The beats of takes.js for some pictures of a movement: sheet#picture, milliseconds, and no melting. */
function beats(movement, pictures) {
  const sheets = TIMES[movement].map(line => line.split(' ')), each = sheets[0].length;
  return (pictures ?? sheets.flat().map((_, i) => i + 1)).map(n => {
    const sheet = Math.floor((n - 1) / each), cell = (n - 1) % each;
    return `am-${movement}-${sheet + 1}#${cell + 1} ${sheets[sheet][cell]} 0`;
  });
}
const inParts = new Set(Object.values(PARTS).map(([movement]) => movement).filter(movement => movement === 'lamp' || movement === 'thumbs'));
/** Every movement by its name, as rows of beats. */
export const moves = {
  ...Object.fromEntries(Object.keys(TIMES).filter(movement => !inParts.has(movement)).map(movement => [`am-${movement}`, beats(movement)])),
  ...Object.fromEntries(Object.entries(PARTS).map(([name, [movement, pictures]]) => [name, beats(movement, count(pictures))]))
};

/** There is no next picture: he is back in his resting one. Or he stays in this one until something happens. */
export const OVER = 0, WAIT = -1;
/** Where his head goes in the rows of look-around, six pictures each. */
export const LOOKS = ['up', 'up-left', 'up-right', 'down-left', 'down-right', 'nose'];
/** How far each picture of the walk takes him, in heights of the man. The shoe he stands on stays where it is. */
export const WAY = [0, 0, 0, 0, 0, .01, .023, .033, ...Array(18).fill(.038), .037, .033, .026, .014, .005, 0];
/** The whole of him in units of his 192 × 256 stage: how high he is, and how far his soles and his collar are from the top. */
export const HIGH = 234, SOLES = 247, COLLAR = SOLES - .8 * HIGH;
/** The line that his hands and thighs rest on while he sits on an edge, and the palm that he holds against the glass. */
export const SEAT = 163.5;

/** How long someone has not pressed a key when he looks up from his laptop, and when he shuts it. */
const PAUSED = 900, GONE = 4000;
const dice = s => (s.random ?? Math.random)();
const now = s => (s.clock ?? (() => performance.now()))();
const typed = s => now(s) - (s.key ?? -Infinity);

/**
 * How a movement goes on where it does not simply take the next picture. `next` gets the number of the picture that he
 * shows and the scene, and returns the next one, OVER or WAIT. `time` changes how long a picture stays. `loop` are the
 * first and the last picture of what he repeats, and `out` is the first one of how he ends it. `busy` marks what he does
 * not leave for the wind of the page or for something nobody asked for. `keep` is what a long press holds.
 *
 * What happens around him is written into the scene: `over` (it should come to its end), `moved` (the visitor did
 * something), `held` (his hand is held), and what single movements need: near, page, sent, key, landed, again, left.
 */
const rules = {
  'am-shift': { next: (n, s) => s.over && n < 9 ? n - 1 : n + 1 },
  'am-catch': { next: (n, s) => n === 9 && !s.near && now(s) - (s.since ??= now(s)) < 660 ? WAIT : n + 1 },
  'am-high-five': { keep: 11, next: (n, s) => n === 11 && s.held ? WAIT : n + 1 },
  // He speaks to the conversation once or twice, and then to the visitor.
  'am-talk': {
    loop: [7, 18], out: 19,
    next(n, s) {
      if (n !== 12 && n !== 18) return n + 1;
      if (s.over) return 19;
      s.same = n === 12 ? (s.same ?? 0) + 1 : 0;
      return n === 12 && (s.same > 1 || dice(s) < .35) ? 13 : 7;
    },
    time: (n, s, ms) => (n === 12 || n === 18) && !s.over && dice(s) < .4 ? ms + 220 : ms
  },
  'am-walk': { busy: true, loop: [9, 24], out: 25, next: (n, s) => n === 24 && (s.left = (s.left ?? 1) - 1) > 0 ? 9 : n + 1 },
  // He swings from his collar until he is let go, falls in picture 26 and is on the floor in the next.
  'am-lifted': {
    busy: true, loop: [9, 24], out: 25,
    next(n, s) {
      if (s.landed && n < 27) return 27;
      if (n === 26) return WAIT;
      if (s.over && (n < 9 || n === 17 || n === 24)) return 25;
      return n === 24 ? 9 : n + 1;
    },
    time: (n, s, ms) => s.over && n > 8 && n < 25 ? 30 : ms
  },
  // The breeze of a page that moves. If it moves on while he lands, he goes up again from where he is.
  'am-fall': {
    busy: true, loop: [7, 14], out: 15,
    next(n, s) {
      if (n > 14) return s.over ? n + 1 : [5, 5, 4, 3, 3, 3, 4, 4, 3, 1][n - 15];
      if (s.over && (n < 7 || n === 10 || n === 14)) return 15;
      return n === 14 ? 7 : n + 1;
    },
    time: (n, s, ms) => s.over && n > 6 && n < 15 ? 45 : ms
  },
  'am-gust': {
    busy: true, loop: [9, 16], out: 17,
    next: (n, s) => s.over && n < 7 ? 20 : n === 16 && !s.over ? 9 : n + 1,
    time: (n, s, ms) => s.over && n > 6 && n < 17 ? 45 : ms
  },
  // The visitor waits for the light, so he is quick to reach for it.
  'am-lamp-on': { time: (n, s, ms) => s.swift && n < 7 ? 36 : ms },
  'am-lamp-off': { time: (n, s, ms) => s.swift && n < 6 ? 36 : ms },
  'am-knock': { next: (n, s) => s.moved && n < 12 ? 20 : n + 1 },
  'am-caught': { busy: true, loop: [1, 8], next: (n, s) => n === 8 && !s.over && s.rounds < 1 ? 1 : n + 1 },
  // Two lines and a nod, a few times and never as often as the last time, and then he turns the page.
  'am-read': {
    busy: true, loop: [13, 24], out: 25,
    next(n, s) {
      if (s.over && (n === 12 || n === 18 || n === 24)) return 25;
      if (n === 18 && !s.page && (s.lines = (s.lines ?? 0) + 1) < (s.want ??= 2 + Math.floor(dice(s) * 4))) return 13;
      if (n === 18) { s.page = false; s.lines = 0; s.want = undefined; }
      return n === 24 ? 13 : n + 1;
    },
    time: (n, s, ms) => n < 13 || n > 24 ? ms : s.over ? Math.min(90, ms) : ms * (.8 + .4 * dice(s))
  },
  // One bar is one round. Now and then he stays in one of its two quiet pictures.
  'am-music': {
    busy: true, loop: [13, 24], out: 25,
    next: (n, s) => (n === 12 || n === 24) && s.over ? 25 : n === 24 ? 13 : n + 1,
    time: (n, s, ms) => n < 13 || n > 24 ? ms : s.over ? 60 : (n === 16 || n === 22) && s.rounds % 4 === 3 ? 480 : ms
  },
  // He types while the visitor does, looks up when nothing comes, and sends it off or shuts his laptop.
  'am-type': {
    busy: true, loop: [13, 24], out: 31,
    next(n, s) {
      const writing = typed(s) < PAUSED, done = s.over || typed(s) > GONE;
      if ((n === 12 || n === 18 || n === 24) && s.sent) return 25;
      if (n === 18) return s.over ? 31 : writing ? 13 : 19;
      if (n === 21) return s.sent || done || writing ? 22 : WAIT;
      if (n === 24) return writing || !done ? 13 : 31;
      return n + 1;
    }
  },
  // He comes down at once when the page moves away from under him.
  'am-ledge': {
    busy: true, loop: [13, 24], out: 25,
    next: (n, s) => s.over && n < 9 ? n - 1 : s.over && n < 25 ? 25 : n === 24 ? 13 : n + 1,
    time: (n, s, ms) => n === 22 && !s.over && s.rounds % 3 ? 1000 + 1800 * dice(s) : ms
  },
  // His hand stays up for as long as the pointer is outside.
  'am-leave': { next: (n, s) => s.over && n < 9 ? 17 : n === 21 && !s.over ? WAIT : n + 1 },
  // Whoever is only nodding off pulls himself together. Whoever sleeps gets a fright.
  'am-sleep': {
    busy: true, loop: [13, 24], out: 25,
    next: (n, s) => !s.over ? n === 24 ? 13 : n + 1 : n > 24 ? n + 1 : n > 7 ? 25 : n === 1 || n === 7 ? OVER : Math.max(6, n + 1)
  },
  'am-tickle': {
    busy: true, loop: [7, 18], out: 19,
    next: (n, s) => n === 18 && !s.over && s.rounds < 4 ? 7 : n + 1,
    time: (n, s, ms) => n > 6 && n < 19 && s.quick ? ms * .8 : ms
  },
  // Once round is two shakes. A hand that is held goes on.
  'am-handshake': { busy: true, loop: [9, 16], out: 17, next: (n, s) => n === 16 && s.held ? 9 : n + 1 },
  'am-hair': { busy: true, next: (n, s) => n === 4 && !s.over ? WAIT : n + 1 },
  'am-bow': { next: (n, s) => s.over && n < 5 ? n - 1 : n + 1 },
  'am-dizzy': { next: (n, s) => n === 7 && s.again ? (s.again = false, 2) : n + 1 },
  // His hands stay over his eyes. A look between his fingers comes after three rounds, and then every few seconds.
  'am-peek': {
    busy: true, loop: [8, 17], out: 18,
    next(n, s) {
      if (s.over && n > 6 && n < 18) return 18;
      if (n === 17) { s.seen = now(s); return 8; }
      if (n !== 11) return n + 1;
      s.sways = (s.sways ?? 0) + 1;
      return s.sways > 2 && now(s) - (s.seen ?? -Infinity) > 6000 ? 12 : 8;
    }
  },
  // Whoever moves while he whistles catches him.
  'am-rock': { loop: [8, 15], out: 18, next: (n, s) => s.moved && n > 7 && n < 18 ? 18 : n === 15 && !s.over && s.rounds < 1 ? 8 : n + 1 },
  'am-yawn': { next: (n, s) => s.moved && n > 1 && n < 5 ? 22 : n + 1 },
  'am-leap': { busy: true },
  'am-cable': { busy: true, out: 17, next: (n, s) => n === 16 && !s.over ? WAIT : n + 1 },
  // As long as it takes to see how far it has grown.
  'am-plant': { time: (n, s, ms) => n === 20 ? 1300 : ms },
  'am-sprout': { time: (n, s, ms) => n === 11 ? 1500 : n > 11 ? 50 : ms },
  'am-sapling': { time: (n, s, ms) => n === 13 ? 1500 : n > 13 ? 50 : ms }
};
const ruleOf = name => rules[name] ?? {};
/** Whether he does not leave it for the wind of the page, or for something nobody asked for. */
export const busy = name => !!ruleOf(name).busy;
/** The beat, from 0, that a lasting movement starts again from, and the one a long press keeps. */
export const loopsFrom = Object.fromEntries(Object.entries(rules).filter(([, rule]) => rule.loop).map(([name, { loop }]) => [name, loop[0] - 1]));
export const keepsAt = Object.fromEntries(Object.entries(rules).filter(([, rule]) => rule.keep).map(([name, { keep }]) => [name, keep - 1]));

/** Something else waits: he gets out of what he does within half a second, and still goes through its pictures. */
const HURRY = 42, SWIFT = 28;
function hurried(s, last) {
  const { loop, out } = ruleOf(s.name), half = loop ? loop[0] : out ?? last / 2;
  if (!s.rounds && s.n < half) return Math.max(OVER, s.n - 2);
  // How he ends it he shows whole, only faster.
  return out ? Math.max(out, s.n + 1) : s.n + 2;
}

/** A movement that begins now, at a picture of it. `last` is how many it has, if it is none of these. */
export const begin = (name, { n = 1, last = moves[name]?.length, ...more } = {}) => ({ name, n, last, rounds: 0, ...more });
/** Goes on to the next picture and returns its number, or OVER, or WAIT if he stays in this one. */
export function onward(s) {
  const { next } = ruleOf(s.name), n = s.hurry ? hurried(s, s.last) : next ? next(s.n, s) : s.n + 1;
  if (n === WAIT) return WAIT;
  if (n < 1 || n > s.last) return OVER;
  if (n < s.n && !s.over && !s.hurry) s.rounds++;
  return s.n = n;
}
/** How long the picture that he shows now stays, in milliseconds. `ms` is what it says itself. */
export const lasting = (s, ms) => s.hurry ? s.swift ? SWIFT : HURRY : ruleOf(s.name).time?.(s.n, s, ms) ?? ms;

/** How many strides take him over a way in heights of the man, and what each picture's way is multiplied by to be there. */
export function strides(way) {
  const [loop, rest] = [WAY.slice(8, 24), [...WAY.slice(0, 8), ...WAY.slice(24)]].map(list => list.reduce((a, b) => a + b, 0));
  const left = Math.max(1, Math.round((way - rest) / loop));
  return { left, scale: way / (rest + left * loop) };
}
