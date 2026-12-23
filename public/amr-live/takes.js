// What Amr plays from drawn sheets instead of moving his joints: whatever needs his whole body, or
// something in his hands. A sheet holds eight figures (takes/<sheet>.webp) and knows for each pair of
// them how every part of him gets from one to the other (takes/<sheet>.json), so that they flow.

// Each beat: sheet#figure, milliseconds until the next beat, and how many of them he needs to get there.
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
  shift: ['shift#1 160', 'shift#2 1500 620', 'shift#3 900 520', 'shift#4 2200 560', 'shift#5 1900 560', 'shift#6 2300 600', 'shift#7 2100 620', 'shift#8 700 560'],
  setoff: ['setoff#1 80', 'setoff#2 100 100', 'setoff#3 100 100', 'setoff#4 110 110', 'setoff#5 110 110'],
  'setoff-left': ['setoff#6 110', 'setoff#7 120 120', 'setoff#8 120 120'],
  'arrive-left': ['setoff#7 120', 'setoff#6 180 160'],
  arrive: ['setoff#4 120', 'setoff#3 160 150', 'setoff#2 170 170', 'setoff#1 170 170']
};
/** The beat a long press keeps, and the one a lasting movement starts again from. */
export const keeps = { laugh: 3, celebrate: 4, cheer: 3, jump: 3, peek: 3, 'pickup-book': 4, watch: 1, hush: 1, microphone: 1 };
export const again = { company: 8, follow: 0, host: 0 };
/** Pictures that flow into each other although they are of different sheets. */
export const alike = new Set(['sitdown#8>sit#1', 'sit#1>sitdown#5']);

const read = new Map();
export function cue(line) {
  if (!read.has(line)) {
    const [figure, time, move] = line.split(' '), [sheet, cell] = figure.split('#');
    read.set(line, { sheet, cell: cell - 1, time: +time, move: Math.min(+time, move ? +move : 260) });
  }
  return read.get(line);
}

const sheets = new Map(), asked = new Map();
export const sheet = name => sheets.get(name);
const needs = name => [...new Set(takes[name].map(line => cue(line).sheet))];
/** Whether all of a movement's pictures are here. */
export const ready = name => Object.hasOwn(takes, name) && needs(name).every(name => sheets.has(name));
function fetchSheet(name) {
  if (!asked.has(name)) asked.set(name, (async () => {
    const at = end => new URL(`takes/${name}.${end}`, import.meta.url).href, image = new Image();
    image.decoding = 'async'; image.src = at('webp');
    const [data] = await Promise.all([fetch(at('json')).then(answer => answer.ok ? answer.json() : Promise.reject(Error(name))), image.decode()]);
    const ways = new Map();
    for (const [pair, [reach, text]] of Object.entries(data.ways)) {
      const bytes = Int8Array.from(atob(text), c => c.charCodeAt(0)), half = bytes.length / 2, net = Float32Array.from(bytes, v => v * reach / 254);
      const [a, b] = pair.split('-');
      ways.set(a + '-' + b, [net.subarray(0, half), net.subarray(half)]);
      ways.set(b + '-' + a, [net.subarray(half), net.subarray(0, half)]);
    }
    sheets.set(name, { name, image, size: data.size, cells: data.cells, net: data.net, ways });
    return true;
  })().catch(() => { asked.delete(name); return false; }));
  return asked.get(name);
}
/** Loads what a movement needs. Resolves to whether it can be played. */
export async function prepare(name) {
  return Object.hasOwn(takes, name) && (await Promise.all(needs(name).map(fetchSheet))).every(Boolean);
}
/** Loads what movements need one after the other, for later. */
export async function fetchAhead(names) {
  for (const name of names) for (const sheet of needs(name)) await fetchSheet(sheet);
}
