// What Amr plays from sheets that show the whole of him, head and all: whatever he does sitting, climbing or
// flying, or with something in his hands. A sheet holds eight pictures or more (takes/<sheet>.webp), and
// takes/sheets.json says where each one is and where it stands.

// Each beat: sheet#picture, milliseconds until the next beat, and how many of them it takes to melt into it.
// One that begins with its milliseconds is a beat of his own body, as in acts.js. Only words that are the same for
// both sides can stand there, because the whole movement is turned round for a page on his other side.
export const takes = {
  company: ['sitdown#1 200', 'sitdown#2 230', 'sitdown#3 230', 'sitdown#4 260', 'sitdown#5 520 340', 'sitdown#6 460 320', 'sitdown#7 420 300', 'sitdown#8 500',
    'sit#1 3000', 'sit#2 2600 700', 'sit#3 380 340', 'sit#4 400 360', 'sit#5 460 380', 'sit#1 3400 420', 'sit#8 1700 420', 'sit#1 2900 420', 'sit#7 1500 460', 'sit#2 3200 520', 'sit#6 1000 260', 'sit#7 1300 380', 'sit#1 2600 460'],
  turn: ['sit#2 160', 'sit#3 340 300', 'sit#4 380 340', 'sit#5 440 380', 'sit#1 900 420'],
  chuckle: ['sit#7 1300 380', 'sit#8 1300 420'],
  standup: ['sitdown#5 110', 'sitdown#4 150 150', 'sitdown#3 150 150', 'sitdown#2 160 160', 'sitdown#1 200 180'],
  follow: ['study#1 2300', 'study#2 2100 700', 'study#1 1900 600', 'study#8 2200 600', 'study#1 1800 500', 'study#2 2300 700'],
  leaf: ['study#3 300 260', 'study#4 340 300', 'study#5 420 360', 'study#1 700 380'],
  leafback: ['study#5 300 260', 'study#4 340 300', 'study#3 360 320', 'study#1 600 340'],
  lookup: ['study#3 300 260', 'study#4 340 300', 'study#5 420 340', 'study#6 1300 340'],
  gasp: ['study#7 1300 200', 'study#8 700 340'],
  glasses: ['study#6 1300 260', 'study#8 700 340'],
  write: ['note#1 620', 'note#2 560 340', 'note#3 460 260', 'note#2 420 240', 'note#4 620 280'],
  note: ['note#2 520', 'note#3 440 260', 'note#2 380 220', 'note#4 520 260', 'note#5 900 380', 'note#6 700 380', 'note#3 500 260'],
  noted: ['note#6 420', 'note#7 1500 380', 'note#8 800 380'],
  highlight: ['note#2 420', 'note#3 480 260', 'note#4 480 260', 'note#5 700 380', 'note#6 420 320', 'note#7 1200 360'],
  quote: ['note#6 500', 'note#7 1700 380'],
  lens: ['lens#1 900', 'lens#2 1100 380', 'lens#3 620 320', 'lens#4 1000 280'],
  explain: ['lens#5 1000', 'lens#6 900 380', 'lens#7 1200 360', 'lens#8 700 360'],
  search: ['search#1 760', 'search#2 420 340', 'search#3 760 340', 'search#4 900 320', 'search#5 1000 380'],
  'look-around': ['search#1 700', 'search#2 420 340', 'search#3 800 340'],
  puzzled: ['search#6 1900'],
  eureka: ['search#6 380', 'search#7 760 240', 'search#8 1300 300'],
  trick: ['cards#1 420', 'cards#2 360 260', 'cards#3 400 240', 'cards#2 300 220', 'cards#3 400 240', 'cards#4 460 320', 'cards#5 760 320', 'cards#6 900 340'],
  drawn: ['cards#6 300', 'cards#7 520 280', 'cards#8 5000 340'],
  hush: ['calm#1 200', 'calm#2 1000 280', 'calm#3 1000 260'],
  phew: ['calm#5 1100', 'calm#4 460 340', 'calm#8 700'],
  hurry: ['calm#5 160', 'calm#6 1100 340', 'calm#7 900 360'],
  watch: ['calm#5 160', 'calm#6 1200 340', 'calm#7 700 360'],
  calculate: ['tablet#1 460', 'tablet#2 520 300', 'tablet#3 640 340', 'tablet#2 420 300', 'tablet#4 900 320', 'tablet#5 760 340', 'tablet#6 1000 320'],
  tapping: ['tablet#1 420', 'tablet#2 420 280', 'tablet#3 560 320', 'tablet#2 420 280', 'tablet#4 900 320'],
  unsure: ['tablet#4 800', 'tablet#7 1500 420'],
  result: ['tablet#5 620', 'tablet#6 1000 320', 'tablet#8 1300 400'],
  compare: ['weigh#1 340', 'weigh#2 800 340', 'weigh#3 800 380', 'weigh#4 260 260', 'weigh#5 1000 360', 'weigh#6 520 320', 'weigh#7 700 300', 'weigh#8 1000 360'],
  'weigh-left': ['weigh#2 420 300', 'weigh#3 1500 360'],
  'weigh-right': ['weigh#4 240 240', 'weigh#5 1500 340'],
  'pull-left': ['pull#1 300', 'pull#2 420 300', 'pull#3 420 320', 'pull#4 420 340'],
  'pull-right': ['pull#5 300', 'pull#6 460 320', 'pull#7 480 320', 'pull#8 800 340'],
  microphone: ['podcast#2 500', 'podcast#3 900 320', 'podcast#4 900 320', 'podcast#5 1200 380', 'podcast#6 1000 300', 'podcast#7 1000 360', 'podcast#8 900 400'],
  host: ['podcast#1 900', 'podcast#2 600 380', 'podcast#3 1300 340', 'podcast#4 1200 340', 'podcast#5 1700 380', 'podcast#6 1200 320', 'podcast#7 1300 380'],
  'pickup-book': ['books#1 620', 'books#2 700 280', 'books#3 480 340', 'books#4 520 280', 'books#8 1000 360'],
  sign: ['books#7 700', 'books#8 1100 320'],
  wobble: ['books#4 200', 'books#5 620 260', 'books#6 700 260', 'books#7 900 340'],
  typing: ['laptop#1 260', 'laptop#2 190 130', 'laptop#3 180 130', 'laptop#2 170 120', 'laptop#3 190 130', 'laptop#2 180 120', 'laptop#1 200 140', 'laptop#2 170 120', 'laptop#3 170 120', 'laptop#4 1000 280', 'laptop#5 260 220', 'laptop#3 180 140'],
  sent: ['laptop#5 200', 'laptop#6 380 240', 'laptop#7 620 280', 'laptop#8 1400 360'],
  celebrate: ['joy#1 260', 'joy#2 170 170', 'joy#3 190 170', 'joy#4 120 120', 'joy#5 250 150', 'joy#6 130 130', 'joy#7 260 150', 'joy#8 900 300'],
  cheer: ['joy#2 170', 'joy#3 180 160', 'joy#4 120 120', 'joy#5 240 150', 'joy#6 130 130', 'joy#7 240 150', 'joy#8 700 300'],
  jump: ['joy#2 170', 'joy#3 200 160', 'joy#4 120 120', 'joy#5 270 150', 'joy#6 130 130', 'joy#7 280 150', 'joy#8 600 300'],
  laugh: ['laugh#1 180', 'laugh#2 420 260', 'laugh#3 340 220', 'laugh#4 420 260', 'laugh#5 480 300', 'laugh#4 360 280', 'laugh#5 420 280', 'laugh#6 420 300', 'laugh#7 760 300', 'laugh#8 800 340'],
  joke: ['laugh#2 700', 'laugh#3 380 220', 'laugh#4 620 260', 'laugh#3 340 240', 'laugh#7 760 340', 'laugh#8 700 340'],
  peek: ['peek#1 260', 'peek#2 230 230', 'peek#3 280 260', 'peek#4 800 300', 'peek#5 900 260', 'peek#6 800 320', 'peek#7 700 340', 'peek#8 300 280'],
  pointdown: ['peek#3 160', 'peek#5 500 280', 'peek#6 1000 300', 'peek#7 900 340'],
  // The page moves him as if it were wind.
  glide: ['umbrella#1 100', 'umbrella#2 120 110', 'umbrella#3 90 90', 'umbrella#4 300 110', 'umbrella#5 950 700', 'umbrella#6 1050 900'],
  soar: ['balloons#1 120', 'balloons#2 170 110', 'balloons#3 130 120', 'balloons#4 420 150', 'balloons#5 1100 420', 'balloons#6 1300 850'],
  rocket: ['jetpack#1 110', 'jetpack#2 130 120', 'jetpack#3 120 110', 'jetpack#4 560 150', 'jetpack#5 800 420', 'jetpack#6 850 750'],
  fly: ['flybook#1 120', 'flybook#2 180 110', 'flybook#3 260 170', 'flybook#4 620 260', 'flybook#5 850 650', 'flybook#6 900 800'],
  // And how each of these ends.
  'close-umbrella': ['umbrella#7 220 170', 'umbrella#8 640 240'],
  'wave-off': ['balloons#7 260 200', 'balloons#8 950 190'],
  'cool-down': ['jetpack#7 240 180', 'jetpack#8 950 260'],
  'step-off': ['flybook#7 420 260', 'flybook#8 380 280'],
  // Held by the collar, let go, and back on his feet.
  dangle: ['carried#1 380', 'carried#2 560 420', 'carried#1 170 170', 'carried#3 560 420', 'carried#1 170 170'],
  dropped: ['carried#4 160', 'carried#5 420 150', 'carried#4 420 400'],
  landed: ['carried#6 90', 'carried#7 280 90', 'carried#6 130 130', 'carried#8 760 260'],
  fall: ['moments#1 1240 80'],
  duck: ['moments#2 1500 80'],
  touchdown: ['moments#3 300 60', '260 open grin', '420 rest smile'],
  skid: ['moments#4 460 70', '300 soft wow', '320 rest smile'],
  breathless: ['moments#5 1900 110', '300 soft smile', '300 rest smile'],
  run: ['runleft#1 65 65', 'runleft#2 55 55', 'runleft#3 60 60', 'runleft#4 80 75', 'runleft#5 65 65', 'runleft#6 55 55', 'runleft#7 60 60', 'runleft#8 80 75'],
  'run-back': ['runright#1 65 65', 'runright#2 55 55', 'runright#3 60 60', 'runright#4 80 75', 'runright#5 65 65', 'runright#6 55 55', 'runright#7 60 60', 'runright#8 80 75'],
  // To what is at the top or at the bottom of the window, and to someone who comes close.
  tiptoe: ['190 lift up', 'moments#7 1300 100', '240 lift grin', '260 rest smile'],
  kneel: ['160 lean down', 'moments#8 1500 100', '260 lean down'],
  'lean-in': ['160 lean smile', 'moments#6 1800 110', '260 lean smile'],
  // Something is dragged across the page: he helps.
  push: ['drag#1 90', 'drag#2 240 160', 'drag#3 460 330', 'drag#2 380 340'],
  haul: ['drag#5 90', 'drag#6 240 160', 'drag#7 500 360', 'drag#6 400 360'],
  'let-go': ['drag#4 620 200'],
  'let-go-haul': ['drag#8 760 240'],
  // Something is sent off. Before the last but one picture the plane leaves his hand (amr-sprite.js lets it fly on).
  'paper-plane': ['plane#1 420', 'plane#2 380 220', 'plane#3 420 240', 'plane#4 480 240', 'plane#5 280 200', 'plane#6 110 80', 'plane#7 1100 140', 'plane#8 900 240'],
  // Up to the edge of something on the page, a look over it, and down again.
  climb: ['climb#1 700', 'climb#2 300 200', 'climb#3 420 150', 'climb#4 400 300', 'climb#5 1900 320', 'climb#6 1500 280', 'climb#5 2100 300', 'climb#6 1300 280'],
  'climb-down': ['climb#7 560 300', 'climb#8 760 170'],
  // The page is left on his skateboard, and the next one is reached on it.
  'skate-left': ['skateleft#1 90', 'skateleft#2 110 100', 'skateleft#3 170 110', 'skateleft#4 120 110', 'skateleft#5 280 140', 'skateleft#6 460 280', 'skateleft#5 420 380'],
  'skate-right': ['skateright#1 90', 'skateright#2 110 100', 'skateright#3 170 110', 'skateright#4 120 110', 'skateright#5 280 140', 'skateright#6 460 280', 'skateright#5 420 380'],
  'roll-in-left': ['skateleft#6 380', 'skateleft#5 480 380', 'skateleft#7 420 260', 'skateleft#8 420 220'],
  'roll-in-right': ['skateright#6 380', 'skateright#5 480 380', 'skateright#7 420 260', 'skateright#8 420 220'],
  // Time goes by.
  floor: ['sitdown#1 180', 'sitdown#2 210', 'sitdown#3 210', 'sitdown#4 240', 'sitdown#5 420 300', 'sitdown#6 400 300', 'sitdown#7 420 300', 'sit#1 2500', 'sit#2 1900 600', 'sit#3 380 340', 'sit#4 400 360', 'sit#5 460 380', 'sit#1 2600 420', 'sit#7 1500 460',
    'sitdown#6 300 260', 'sitdown#5 300 260', 'sitdown#4 180 170', 'sitdown#3 170 160', 'sitdown#2 170 160', 'sitdown#1 200 180'],
  slip: ['moments#9 620 60', '300 soft wow', '420 rest grin'],
  coffee: ['coffee#1 420 200', 'coffee#2 380 320', 'coffee#3 420 340', 'coffee#4 900 340', 'coffee#5 1200 380', 'coffee#6 480 380', 'coffee#7 900 340', 'coffee#1 700 520'],
  doze: ['asleep#1 420 200', 'asleep#2 1100 520', 'asleep#3 2400 900', 'asleep#4 1500 900', 'asleep#5 1300 700', 'asleep#4 900 560'],
  wake: ['asleep#6 700 150', 'asleep#7 900 380', 'asleep#8 900 420'],
};
/** The beat a long press keeps, and the one a lasting movement starts again from. */
export const keeps = {
  glide: 4, soar: 4, rocket: 3, fly: 3, 'close-umbrella': 1, 'wave-off': 1, 'cool-down': 1, 'step-off': 0, dangle: 1, dropped: 1, landed: 1,
  'paper-plane': 3, climb: 4, 'climb-down': 0, fall: 0, duck: 0, touchdown: 0, skid: 0, breathless: 0, run: 3, 'run-back': 3, tiptoe: 1, kneel: 1,
  'lean-in': 1, push: 2, haul: 2, 'skate-left': 4, 'skate-right': 4, 'roll-in-left': 1, 'roll-in-right': 1,
  floor: 7, slip: 0, laugh: 3, celebrate: 4, cheer: 3, jump: 3, peek: 3, 'pickup-book': 4, watch: 1, hush: 1, microphone: 1,
  coffee: 6, doze: 2, wake: 1
};
export const again = {
  company: 8, follow: 0, host: 0, glide: 4, soar: 4, rocket: 4, fly: 3, dangle: 1, dropped: 1, fall: 0, duck: 0, run: 0, 'run-back': 0, push: 2,
  haul: 2, 'skate-left': 5, 'skate-right': 5, doze: 2
};

const read = new Map();
export function cue(line) {
  if (!read.has(line)) {
    const [figure, time, move] = line.split(' '), [sheet, cell] = figure.split('#');
    read.set(line, { sheet, cell: cell - 1, time: +time, move: Math.min(+time, move ? +move : 260) });
  }
  return read.get(line);
}

export const known = name => name;
export const has = name => Object.hasOwn(takes, name);
const sheets = new Map(), asked = new Map();
let places;
export const sheet = name => sheets.get(name);
/** Whether a beat shows a drawn picture of the whole of him, and not his own body. */
export const whole = line => line.includes('#');
const needs = name => [...new Set(takes[name].filter(whole).map(line => cue(line).sheet))];
/** Whether all of a movement's pictures are here. */
export const ready = name => has(name) && needs(name).every(name => sheets.has(name));
function fetchSheet(name) {
  if (!asked.has(name)) asked.set(name, (async () => {
    const at = file => new URL(`takes/${file}`, import.meta.url).href, image = new Image();
    image.decoding = 'async'; image.src = at(name + '.webp');
    // Where every picture of every sheet is, and where it stands: [x, y, width, height, left, top], two pixels to a unit.
    places ??= fetch(at('sheets.json')).then(answer => answer.ok ? answer.json() : Promise.reject(Error('sheets'))).catch(problem => { places = undefined; throw problem; });
    const [data] = await Promise.all([places, image.decode()]);
    sheets.set(name, { name, image, stage: [0, 0, 192, 256], ...data[name] });
    return true;
  })().catch(() => { asked.delete(name); return false; }));
  return asked.get(name);
}
/** Loads what a movement needs. Resolves to whether it can be played. */
export async function prepare(name) {
  return has(name) && (await Promise.all(needs(name).map(fetchSheet))).every(Boolean);
}
