// The movements that Amr has two thousand pictures for (takes/am-<movement>-<sheet>.webp, sheets 82 to 273 of his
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
  robot: ['90 75 80 75 75 110 110 150', '80 75 85 90 90 90 230 60', '50 130 420 95 110 90 75 110'],
  // At the buttons, fields, cards and menus of the page itself (work.js, sheets 174 to 273).
  press: ['90 110 75 85 190 55 60 80 60 65 240 75', '65 85 150 55 60 75 95 230 170 150 80 90'],
  stomp: ['45 60 40 45 95 45 50 70 130 55 45 85', '85 95 110 75 70 95 80 120 240 90 75 90'],
  land: ['60 50 45 45 110 55 70 110 110 110 95 90'],
  hopoff: ['60 110 130 110 60 95 45 50 75 110 60 60'],
  polish: ['90 130 95 190 110 340 90 140 95 85 75 80', '95 85 95 110 120 390 330 150 110 430 120 90'],
  lean: ['110 140 80 85 80 130 620 130 60 55 60 85', '480 100 110 85 75 120 95 280 330 170 95 90'],
  door: ['80 130 100 90 120 110 330 150', '260 60 80 260 200 90 340 280', '280 120 140 60 400 110 110 80'],
  striker: ['90 100 180 70 100 70 180 80', '190 55 95 55 65 170 360 90', '65 80 130 260 110 180 80 90'],
  letter: ['70 90 90 90 360 110 90 90 100 260 420 150', '110 150 130 110 120 160 420 300 120 110 80 90'],
  stamp: ['70 90 90 90 110 200 130 110 170 80 300 110', '80 150 150 260 80 120 420 360 90 80 80 90'],
  broom: ['70 110 90 80 120 190 90 160', '80 60 54 54 130 80 80 72', '110 150 130 360 80 80 90 80'],
  missing: ['70 110 90 110 80 85 85 120', '130 100 260 170 240 100 260 240', '80 130 80 380 90 85 80 90'],
  tick: ['70 90 110 90 190 80 90 56', '50 60 150 420 240 90 80 90'],
  crank: ['90 120 110 260 80 140 85 80 70 60 60 85', '130 110 80 80 85 90 120 130 300 110 80 90'],
  stuck: ['90 100 150 120 240 65 220 120', '270 90 130 210 60 120 370 180', '350 70 70 140 430 290 80 90'],
  mend: ['90 170 90 120 250 75 290 90 260 140 160 100', '120 400 75 380 130 60 240 90 100 100 380 90'],
  haul: ['70 130 75 110 190 150 85 70', '65 120 75 85 70 65 150 75', '190 80 70 90 130 340 95 90'],
  blind: ['70 150 120 50 110 95 100 110 65 170 140 90', '80 120 170 130 45 100 60 340 230 140 100 90'],
  bars: ['80 110 80 130 50 55 90 80 60 60 60 60', '60 60 60 60 60 60 60 60 60 60 60 60', '70 95 190 95 150 50 48 60 130 85 190 110'],
  rope: ['90 110 85 95 85 85 85 85', '85 85 85 85 85 85 85 85', '75 80 120 85 300 120 190 120'],
  over: ['90 170 190 130 120 80 170 90 290 80 90 330', '240 100 230 170 170 45 430 190 330 170 110 90'],
  carry: ['90 120 90 80 90 75 170 260 170 55 70 110', '52 52 52 52 52 52 52 52 52 52 52 52', '80 85 80 95 60 95 230 110 70 95 190 110'],
  marker: ['66 90 95 75 190 55 95 130', '58 58 58 58 58 58 58 58', '80 75 150 240 75 120 95 80'],
  ribbon: ['66 90 100 75 85 85 110 85 70 100 120 190', '75 110 95 80 130 75 170 240 170 110 85 80'],
  dj: ['66 100 120 62 90 150 170 60 120 170 70 95', '110 90 85 95 90 90 95 110 190 230 80 80'],
  curtain: ['66 95 90 85 170 210 140 75', '72 72 72 72 72 72 72 72', '95 320 170 190 130 150 85 80'],
  chatopen: ['60 80 60 60 90 130 320 55', '75 120 330 240 130 70 90 170', '170 90 110 200 90 420 110 90'],
  chattap: ['40 60 50 150 110 300 120 90', '40 80 45 150 90 280 110 90', '40 75 65 150 110 130 190 90'],
  chatdeal: ['70 150 140 110 80 80 260 120', '80 95 45 60 70 65 210 130', '45 220 150 230 360 260 90 90'],
  chatlean: ['80 140 100 160 130 260 210 170 250 150 200 260', '230 240 150 260 160 200 190 85 190 150 130 90'],
  push: ['70 130 120 90 120 210 95 95', '95 95 95 95 95 95 130 60', '75 140 210 110 100 95 90 90'],
  lift: ['120 130 180 90 80 75 130 80 75 140 80 110', '75 80 140 75 140 170 190 330 230 140 95 90'],
  pole: ['80 90 85 120 60 75 72 72 72 72 72 72', '80 130 55 120 75 150 90 190 110 170 120 110'],
  torch: ['80 130 100 80 90 240 190 120', '110 110 110 110 110 110 110 110', '150 240 70 150 240 100 110 80'],
  pluck: ['80 130 100 80 80 150 90 80 90 120 480 130', '60 70 220 240 260 150 170 130 110 90 80 80'],
  corner: ['80 130 150 80 110 170 80 80 110 220 170 110', '220 330 90 420 60 140 110 110 120 170 90 80'],
  pump: ['66 95 100 75 75 95 95 48 85 56 95 48', '85 56 130 85 150 320 300 170 190 170 80 80'],
  slider: ['66 95 90 90 110 150 75 75', '75 75 75 75 75 75 90 85', '280 75 150 140 190 150 85 80'],
  sling: ['66 110 130 70 150 95 80 130', '95 80 110 520 45 60 85 120', '320 150 95 150 200 95 80 80'],
  parcel: ['66 120 75 85 65 85 90 55 230 110 160 80', '150 170 90 120 330 75 110 170 95 95 80 80'],
  spin: ['66 100 130 95 130 70 80 80 80 80 80 80', '80 80 90 75 75 80 62 150 170 95 80 80'],
  fold: ['66 110 85 95 140 110 75 130 130 150 95 190', '240 130 190 260 130 110 130 80 130 90 85 80']
};
/** Those that are only some of the pictures of a movement, or go through them in another order. */
const PARTS = {
  'am-lamp-on': ['lamp', '1-12'], 'am-lamp-off': ['lamp', '13-24'],
  'am-thumb': ['thumbs', '1-12'], 'am-fist': ['thumbs', '13-24'], 'am-thumbs': ['thumbs', '25-36'],
  // A tap on his other shoulder: he looks over that one first.
  'am-tap-right': ['tap', '1 8-12 3-7 13-24'],
  // The little tree, as far as it has grown. Its pot goes back behind him.
  'am-sprout': ['plant', '1-11 6 5 4 3 2 1'], 'am-sapling': ['plant', '1-13 5 4 3 2 1'],
  // He presses a question of the chat at three heights.
  'am-ask-high': ['chattap', '1-8'], 'am-ask-middle': ['chattap', '9-16'], 'am-ask-low': ['chattap', '17-24'],
  // The curtain is opened again.
  'am-curtain-off': ['curtain', '16-1']
};
/** '1-3 7' are the pictures 1, 2, 3 and 7, and '3-1' goes backwards. */
const count = words => words.split(' ').flatMap(word => {
  const [from, to = from] = word.split('-').map(Number);
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + (to < from ? -i : i));
});
/** The beats of takes.js for some pictures of a movement: sheet#picture, milliseconds, and no melting. */
function beats(movement, pictures) {
  const sheets = TIMES[movement].map(line => line.split(' ')), each = sheets[0].length;
  return (pictures ?? sheets.flat().map((_, i) => i + 1)).map(n => {
    const sheet = Math.floor((n - 1) / each), cell = (n - 1) % each;
    return `am-${movement}-${sheet + 1}#${cell + 1} ${sheets[sheet][cell]} 0`;
  });
}
const inParts = new Set(['lamp', 'thumbs', 'chattap']);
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
 * not leave for the wind of the page or for something nobody asked for. `keep` is what a long press holds. `forth` is for
 * what he can't go back in: he came into it from the air.
 *
 * What happens around him is written into the scene: `over` (it should come to its end), `moved` (the visitor did
 * something), `held` (his hand is held), and what single movements need: near, page, sent, key, landed, again, left.
 * `left` is how many rounds of the loop are still to come, and `pressed` tells that the button he is at was pressed.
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
  // On his way to something on the page he can be in the air for longer (`air`, all four pictures of it), and `until` is
  // the last picture before the movement there takes over in the middle of the flight.
  'am-leap': {
    busy: true, forth: true,
    next: (n, s) => n === s.until ? OVER : n + 1,
    time: (n, s, ms) => n > 4 && n < 9 && s.air ? s.air / 4 : !s.swift ? ms : n < 5 ? 38 : n > 8 ? 52 : ms
  },
  'am-cable': { busy: true, out: 17, next: (n, s) => n === 16 && !s.over ? WAIT : n + 1 },
  // As long as it takes to see how far it has grown.
  'am-plant': { time: (n, s, ms) => n === 20 ? 1300 : ms },
  'am-sprout': { time: (n, s, ms) => n === 11 ? 1500 : n > 11 ? 50 : ms },
  'am-sapling': { time: (n, s, ms) => n === 13 ? 1500 : n > 13 ? 50 : ms },

  // At the buttons, fields, cards and menus of the page itself (work.js).
  // For as long as the button is held down. It throws him off when it is let go. If that was before he came, he reaches out all the same.
  'am-press': {
    busy: true, loop: [9, 16], out: 17,
    next: (n, s) => s.over && n < 3 && !s.seen ? n + 1 : s.over && n < 6 ? (s.seen = true, n - 1) : s.over && n < 17 ? 17 : n === 16 ? 9 : n + 1,
    time: (n, s, ms) => n === 11 && !s.over ? 150 + 250 * dice(s) : ms
  },
  // His bow waits for the new cards, but not for long.
  'am-stomp': { busy: true, forth: true, next: (n, s) => n === 21 && s.waits && now(s) - (s.since ??= now(s)) < 1000 ? WAIT : n + 1 },
  'am-land': { busy: true, forth: true },
  'am-hopoff': { busy: true, forth: true, next: (n, s) => s.quick && n < 4 ? 5 : n + 1 },
  // Two rounds of the cloth, or a few more for as long as the pointer stays. A press ends it at once.
  'am-polish': {
    busy: true, loop: [9, 16], out: 17,
    next: (n, s) => s.pressed && n > 5 && n < 20 ? 20 : (s.over || s.pressed) && n < 6 ? n - 1 : s.over && n > 8 && n < 17 ? 17 : n === 16 && s.rounds < (s.rubs ?? 1) ? 9 : n + 1
  },
  // Whoever comes back while he is still cool does not see it. Once his hand has slipped there is no way back.
  'am-lean': {
    busy: true, next: (n, s) => s.moved && n < 8 ? n - 1 : n + 1,
    time: (n, s, ms) => s.moved && n < 8 ? 60 : n === 7 ? 600 + 1400 * dice(s) : n === 13 ? 400 + 250 * dice(s) : ms
  },
  // The door stays open for as long as the pointer rests on the card, or until the article is there.
  'am-door': {
    busy: true, out: 17,
    next(n, s) {
      if (s.pressed && n < 9) return 9;
      if (s.over && !s.pressed && n < 17) return n < 5 ? n - 1 : 17;
      if (n !== 16) return n + 1;
      const been = now(s) - (s.since ??= now(s));
      if (been > (s.pressed ? 6000 : 9000)) return 17;
      if (been < 3000 * ((s.looks ??= 0) + 1)) return WAIT;
      s.looks++;
      return 15;
    }
  },
  'am-striker': { busy: true },
  'am-letter': { busy: true },
  'am-stamp': { busy: true },
  // One round for a short word, two for more.
  'am-broom': { busy: true, loop: [9, 16], out: 17, next: (n, s) => s.over && n > 8 && n < 17 ? 17 : n === 16 && s.rounds < (s.many ? 1 : 0) ? 9 : n + 1 },
  'am-missing': { busy: true, out: 20, next: (n, s) => !s.over || n > 19 ? n + 1 : n < 6 ? n - 1 : 20 },
  'am-tick': { busy: true },
  // Full turns until what was sent has arrived. After eight of them he gets tired.
  'am-crank': {
    busy: true, loop: [7, 18], out: 19,
    next: (n, s) => s.over && n < 6 ? n - 1 : n === 18 ? s.over ? 19 : 7 : n + 1,
    time: (n, s, ms) => n < 7 || n > 18 ? ms : s.over ? ms / 2 : s.rounds > 7 ? ms * 1.33 : ms
  },
  'am-stuck': { busy: true, out: 17, next: (n, s) => !s.over || n > 16 ? n + 1 : n < 4 ? n - 1 : 17 },
  'am-mend': { busy: true, out: 18, next: (n, s) => s.pressed && n < 18 ? 18 : n + 1 },
  'am-haul': { busy: true, loop: [7, 16], out: 17, next: (n, s) => n === 16 ? s.over ? 17 : 7 : n + 1, time: (n, s, ms) => s.over && n > 6 && n < 17 ? ms * .7 : ms },
  // He stands beside the open menu, and rolls it up when it closes. After a while he leaves it to itself.
  'am-blind': {
    busy: true, forth: true, out: 13,
    // A menu that is closed goes up at once: he lands if he still hangs on it, and pulls without a look at it first.
    next: (n, s) => s.over && n < 12 ? n < 4 ? OVER : n < 9 ? 9 : n < 10 ? 10 : 16 : n !== 12 ? n + 1 : s.over ? 15 : now(s) - (s.since ??= now(s)) < 9000 ? WAIT : OVER,
    time: (n, s, ms) => n < 6 ? ms / 2 : s.over && n < 17 ? ms * .6 : ms
  },
  'am-bars': { busy: true, loop: [9, 24], out: 25, next: (n, s) => n === 24 && !s.over && (s.left = (s.left ?? 1) - 1) > 0 ? 9 : n + 1, time: (n, s, ms) => s.quick && n > 8 && n < 25 ? 45 : ms },
  'am-rope': { busy: true, loop: [5, 16], out: 17, next: (n, s) => n === 16 && !s.over && (s.left = (s.left ?? 1) - 1) > 0 ? 5 : n + 1, time: (n, s, ms) => s.quick && n > 4 && n < 17 ? 60 : ms },
  // A fright takes him down at once, and then he does not come up again to look.
  'am-over': {
    busy: true, out: 17,
    next: (n, s) => s.over && n < 9 ? n - 1 : s.over && n < 17 ? 17 : s.over && n === 19 ? 23 : n === 16 && s.near && !s.waved ? (s.waved = true, 14) : n + 1,
    time: (n, s, ms) => s.over && n === 19 ? 300 : ms
  },
  'am-carry': {
    busy: true, loop: [13, 24], out: 25,
    next: (n, s) => s.over && n > 11 && n < 28 ? 28 : n === 12 && !(s.left > 0) ? 25 : n === 24 && --s.left > 0 ? 13 : n + 1,
    time: (n, s, ms) => s.over ? 40 : s.quick && n > 12 && n < 25 ? 38 : ms
  },
  'am-marker': { busy: true, loop: [9, 16], out: 17, next: (n, s) => n === 16 && !s.over && (s.left = (s.left ?? 1) - 1) > 0 ? 9 : n + 1 },
  'am-ribbon': { busy: true },
  // Three or four beats, and then the record goes into the button.
  'am-dj': { busy: true, loop: [13, 18], out: 19, next: (n, s) => n === 18 && !s.over && s.rounds < 2 ? 13 : n + 1 },
  'am-curtain': { busy: true, loop: [9, 16], out: 17, next: (n, s) => n === 16 && !s.over && s.rounds < 1 ? 9 : n + 1 },
  'am-curtain-off': { busy: true, loop: [1, 8], out: 9, next: (n, s) => n === 8 && !s.over && s.rounds < 1 ? 1 : n + 1 },
  // He never goes back in it, because the window would leave again. While something in the window is held down, all of it keeps still.
  'am-chatopen': { busy: true, forth: true, next: (n, s) => s.held ? WAIT : n + 1, time: (n, s, ms) => n === 22 && s.waits ? 1000 : ms },
  'am-ask-high': { busy: true, time: (n, s, ms) => n === 6 && s.over ? 90 : ms },
  'am-ask-middle': { busy: true, time: (n, s, ms) => n === 6 && s.over ? 90 : ms },
  'am-ask-low': { busy: true },
  // One round for every question but the last. He gets quicker, and before he has shown the cards he can put them away again.
  'am-chatdeal': {
    busy: true, loop: [9, 14], out: 15,
    next: (n, s) => s.over && n < 6 ? n - 1 : n === 8 && !(s.left > 0) ? 15 : n === 14 && !s.over && --s.left > 0 ? 9 : n + 1,
    time: (n, s, ms) => n > 8 && n < 15 && s.rounds ? ms * .62 : ms
  },
  // He breathes at the edge of the window and looks at the visitor in every second round.
  'am-chatlean': {
    busy: true, loop: [7, 18], out: 19,
    next: (n, s) => s.over && n < 4 ? n - 1 : s.over && n > 5 && n < 19 ? 19 : n === 12 && (s.looks = (s.looks ?? 0) + 1) % 2 ? 7 : n === 18 ? 7 : n + 1,
    time: (n, s, ms) => s.over ? ms / 2 : n === 8 ? 1000 + 2000 * dice(s) : ms
  },
  // With his hands on the card he waits for the press, and then he pushes until the next page is there.
  'am-push': {
    busy: true, loop: [7, 14], out: 15,
    next: (n, s) => n < 7 && s.over && !s.pressed ? n - 1 : n === 6 && !s.pressed ? WAIT : n === 14 && !s.over && s.rounds < 1 ? 7 : n + 1
  },
  'am-lift': { busy: true, forth: true, loop: [11, 16], out: 17, next: (n, s) => n === 16 && s.waits && !s.over && s.rounds < 2 ? 11 : n + 1 },
  'am-pole': { busy: true, loop: [7, 12], out: 13, next: (n, s) => n !== 12 ? n + 1 : (s.slid = (s.slid ?? 0) + 1) < 2 || !s.over && s.slid < 9 ? 7 : 13, time: (n, s, ms) => n < 7 ? 45 : ms },
  // Pictures 9 to 16 are a dial: he goes to the one that points where `aim` says, and stays there until that changes.
  'am-torch': {
    busy: true, loop: [9, 16], out: 17,
    next: (n, s) => n < 9 ? s.over && n < 6 ? n - 1 : n + 1 : n > 16 ? n + 1 : s.over ? n === 9 ? 17 : n - 1 : n === (s.aim ?? 9) ? WAIT : n + Math.sign(s.aim - n),
    time: (n, s, ms) => n > 8 && n < 17 ? 40 : ms
  },
  'am-pluck': { busy: true, next: (n, s) => s.over && n < 6 ? n - 1 : n + 1 },
  'am-corner': { busy: true, next: (n, s) => s.over && n < 5 ? n - 1 : n + 1 },
  'am-pump': { busy: true, loop: [7, 14], out: 15, next: (n, s) => n === 14 && s.more > 0 ? (s.more--, 7) : n + 1 },
  'am-slider': { busy: true, loop: [7, 14], out: 15, next: (n, s) => n === 14 && !s.over && (s.left = (s.left ?? 1) - 1) > 0 ? 7 : n + 1 },
  'am-sling': { busy: true },
  // He stands under the button until the file is there. If it does not come he goes home.
  'am-parcel': { busy: true, next: (n, s) => n > 1 || !s.waits ? n + 1 : !s.over && now(s) - (s.since ??= now(s)) < 8000 ? WAIT : OVER },
  // It turns on his finger for as long as the search takes.
  'am-spin': { busy: true, loop: [7, 18], out: 19, next: (n, s) => s.over && n === 6 ? 20 : s.over && (n === 8 || n === 11 || n === 18) ? 19 : n === 18 ? 7 : n + 1 },
  'am-fold': { busy: true }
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
  const { loop, out, forth } = ruleOf(s.name), half = loop ? loop[0] : out ?? last / 2;
  if (!s.rounds && s.n < half && !forth) return Math.max(OVER, s.n - 2);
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
