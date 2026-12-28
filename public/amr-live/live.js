// Amr as he was drawn. Every picture of him is shown whole and is never bent: a movement is a row of
// pictures (figure/body-*.webp) that he goes through forwards and back, and his head (figure/head-*.webp)
// is a picture of its own that lies on it and turns, speaks and blinks by itself.
// amr-sprite.js decides what he does and when, acts.js which pictures that takes, and this file shows them.
// Measures are units of the 192 × 256 stage. Left and right are those of the screen.
import { takes, keeps, again, cue, whole as drawnWhole, sheet as drawn, known as movement, has, ready as sheetsReady, prepare as fetchTake } from './takes.js?v=fb-portrait-14';
import { acts, alias, beat, bodyFor, find, free, gallery, headFor, holds, loops, mouthOf, mouths } from './acts.js?v=fb-portrait-14';
export * from './wind.js?v=fb-portrait-14';
export * from './moves.js?v=fb-portrait-14';
export * from './hand.js?v=fb-portrait-14';
export * as magic from './magic.js?v=fb-portrait-14';
export { retain, freshen } from './takes.js?v=fb-portrait-14';
/** What he needs to work at the page itself. It comes only when it is asked for. */
export const workshop = () => import('./work.js?v=fb-portrait-14').then(async shop => await shop.load() && shop);
export { acts, alias, beat, gallery, mouths };
/** Where he holds on to an edge while he climbs, as a share of the height of his stage. And where these files are. */
export const LEDGE = 3 / 256, HERE = import.meta.url;

const MIDDLE = 94, FLOOR = 248, STAGE = [0, 0, 192, 256];
const rad = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const any = list => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);
const spring = (x = 0) => ({ x, v: 0, to: x });
function pull(s, stiff, damp, dt) { s.v += ((s.to - s.x) * stiff - s.v * damp) * dt; s.x += s.v * dt; }
/** Goes to a place like a hand does: it gathers speed, and slows down before it is there. */
function glide(s, to, dt, top, push) {
  const left = to - s.x, want = Math.sign(left) * Math.min(top, Math.sqrt(1.7 * push * Math.abs(left)));
  s.v += clamp(want - s.v, -push * dt * 1.4, push * dt * 1.4);
  const next = s.x + s.v * dt;
  if (Math.abs(left) < .03 || (to - next) * left <= 0) { s.x = to; s.v = 0; } else s.x = next;
}

let figure, opening, retrySpeechAt = 0;
const files = new Map(), asked = new Map();
/** Loads a file of his pictures, once. Resolves to whether it is here. */
function fetchFile(name) {
  if (name === 'speech' && Date.now() < retrySpeechAt) return Promise.resolve(false);
  if (!asked.has(name)) asked.set(name, (async () => {
    const image = new Image();
    image.decoding = 'async'; image.src = new URL(name === 'speech' ? 'speech.webp?v=fb-portrait-14' : `figure/${name}.webp`, HERE).href;
    await image.decode();
    files.set(name, image);
    return true;
  })().catch(() => {
    // Multiple replies can be rehearsed at once. Don't retry the same missing file for every word.
    if (name === 'speech') retrySpeechAt = Date.now() + 30000;
    asked.delete(name);
    return false;
  }));
  return asked.get(name);
}
/** What he needs to stand there, look about, blink and nod. */
const FIRST = ['body-weight', 'head-face'], SOON = ['head-turns', 'body-hands-folded', 'body-open-hands', 'walk'];
/** Loads what he needs to begin with. Resolves to whether he can be shown. */
export function open() {
  return opening ??= (async () => {
    const [data, ...first] = await Promise.all([fetch(new URL('figure.json', HERE).href).then(answer => answer.ok ? answer.json() : Promise.reject(Error('figure'))), ...FIRST.map(fetchFile)]);
    if (!first.every(Boolean) || !document.createElement('canvas').getContext('2d')) return false;
    read(data);
    // The small poster stays visible while his matching full-body gaze sheet loads.
    if (!navigator.connection?.saveData && !/2g|3g/.test(navigator.connection?.effectiveType ?? '')) await fetchTake('attention');
    // On a slow connection the rest comes when it is needed.
    if (!/2g|3g/.test(navigator.connection?.effectiveType ?? '')) Promise.all(SOON.map(fetchFile));
    return true;
  })().catch(() => { opening = undefined; return false; });
}
/** The pictures of his heads by name, and of his bodies by how far each is into its movement. */
function read(data) {
  const heads = new Map(), rows = new Map();
  for (const [file, sets] of Object.entries(data.heads)) for (const [set, { side, head, neck }] of Object.entries(sets)) {
    rows.set(set, head.map(([at]) => at));
    for (const [at, ...cell] of head) heads.set(`${set}:${at}`, { key: `${set}:${at}`, file: `head-${file}`, cell, side: side[Math.floor(at)], neck: neck[Math.floor(at)].slice(1) });
  }
  figure = { ...data, faces: heads, rows };
}

// The complete drawings include hand and face transitions. A crossfade would show two poses at once.
const completeDrawing = name => name.startsWith('fb-') || name.startsWith('am-') || name === 'voice' || name === 'pocket' || name === 'applause';
const bodyFile = clip => `body-${clip}`;
const HEAD_FILES = { turnr: 'turns', turnl: 'turns', eyes: 'face', smile: 'face', nod: 'face', talk: 'talk', talkr: 'talk', talkl: 'talk', talkd: 'talk-down', talkdl: 'talk-down', talkdr: 'talk-down', lookr: 'feel', lookl: 'feel', think: 'think', upl: 'think' };
/** The files that a movement needs, and what it would like to have for his face. */
function wants(name, useTake = has(name)) {
  const act = useTake ? takes[name].filter(line => !drawnWhole(line)) : find(name), need = new Set(), nice = new Set();
  if (act) for (const right of [true, false]) for (const line of act) {
    const { body, head } = beat(line);
    if (body !== '.') { const [clip] = bodyFor(body, right); need.add(bodyFile(clip)); if (clip === 'wave') need.add(bodyFile('arm-up')); }
    if (head !== '.') { const [rail, , set] = headFor(head, right); for (const one of [rail, set]) if (one) nice.add(`head-${HEAD_FILES[one]}`); }
  }
  if (/^(say|with)-/.test(name)) nice.add('head-talk');
  return { need: [...need], nice: [...nice] };
}
const known = new Map();
const wanted = name => { if (!known.has(name)) known.set(name, wants(name)); return known.get(name); };
const bodiesReady = name => wanted(name).need.every(file => files.has(file));
const drawnReady = name => sheetsReady(name) && bodiesReady(name);
export const supports = name => name === 'walk' || find(name) !== null || drawnReady(name);
/** Whether a movement is made of pictures of its own, which have to be loaded. */
export const played = name => name === 'wink' || has(name) || isSpeech(name) || wanted(name).need.some(file => file !== 'body-weight');
/** Whether all of them are here. */
export const ready = name => name === 'wink' ? sheetsReady('attention') && files.has('speech') :
  (!isSpeech(name) || files.has('speech')) && (has(name) ? drawnReady(name) : find(name) !== null && bodiesReady(name));
/** Loads what a movement needs. Resolves to whether it can be played. */
export async function prepare(name, options = {}) {
  if (name === 'wink') return (await Promise.all([fetchTake('attention'), fetchFile('speech')])).every(Boolean);
  const useTake = options.take !== false && has(name);
  if (!useTake && find(name) === null) return false;
  const { need, nice } = !useTake && has(name) ? wants(name, false) : wanted(name);
  // The original talking heads remain available if the small expression atlas is unavailable.
  const speech = isSpeech(name) ? fetchFile('speech') : null;
  nice.forEach(fetchFile);
  const loaded = await Promise.all([...need.map(fetchFile), ...useTake ? [fetchTake(name)] : []]);
  await speech;
  return loaded.every(Boolean);
}
/** Loads what movements need one after the other, for later. */
export async function fetchAhead(names) { for (const name of names) await prepare(name); }
/** Loads the heads that feel something, and the ones that speak. */
export const turnHeads = () => Promise.all(['head-turns', 'head-feel', 'head-think'].map(fetchFile));
export const turnFaces = () => Promise.all(['head-talk', 'head-talk-down', 'speech'].map(fetchFile));
/** How long each beat lasts, the beat that a long press keeps and the one a lasting movement starts again from. */
export function timing(name, options = {}) {
  if (name === 'walk') return { times: [900], hold: 0, loop: 0 };
  if (options.take !== false && drawnReady(name)) { const own = movement(name), lines = takes[own]; return { times: lines.map(line => (drawnWhole(line) ? cue : beat)(line).time), hold: keeps[own] ?? lines.length - 1, loop: again[own] ?? -1, take: true }; }
  const act = find(name);
  return act && { times: act.map(line => beat(line).time), hold: holds[name] ?? 0, loop: loops[name] ?? (/^(say|with)-/.test(name) ? 0 : -1) };
}
/** Where his open palm is, in units of his stage, for what floats over it. */
export function palm(name, index, right = true, scale) {
  if (!name.startsWith('with-') || !bodiesReady(name)) return null;
  const line = acts.with[Math.min(index, acts.with.length - 1)], word = beat(line).body;
  const [, at] = bodyFor(word === '.' ? 'palm' : word, right);
  const [x, y] = right ? at > 6 ? [154, 103] : [152, 115] : at > 6 ? [46, 126] : [42, 140];
  const place = scale ? [96 + (x - MIDDLE) * scale, 247 + (y - FLOOR) * scale] : [x, y];
  return { place, time: 420 };
}

// Each of the three entry poses has its own collar height, face size and eye line.
// Keep the exact head that ended the gesture. Only the eyes and lips change tiles.
const SPEAKERS = {
  pocket: { cell: 6, collar: 173, eyes: 102, mouth: 150, scale: .423, body: .945 },
  applause: { cell: 0, collar: 153, eyes: 91, mouth: 132, scale: .375, body: 1 },
  'fb-attention': { cell: 0, collar: 178, eyes: 105, mouth: 153, scale: .423, body: .945 }
};
const isSpeech = name => /^(say|with)-/.test(name);
function speakerFrom(take, clock) {
  const sheet = SPEAKERS[take?.sheet.name] ? take.sheet : drawn('fb-attention');
  if (!sheet || !files.has('speech')) return null;
  const pose = SPEAKERS[sheet.name];
  return { sheet, pose, start: clock };
}

// The resting and speaking portraits use the same eye line. Never overlay
// these front-facing eyes on a turned head.
function expression(pen, pose, tile, cy, wink = false) {
  // The two eyelids have separate masks. Keep the screen-right eye untouched.
  const k = pose.scale / 2, width = wink ? 116 : 232;
  pen.drawImage(files.get('speech'), (tile % 4) * 232, Math.floor(tile / 4) * 128, width, 128, 96 - 116 * k, cy / 2 - 64 * k, width * k, 128 * k);
}
function drawSpeaker(pen, speaker, eyes, mouth, at, roll, down, strength) {
  const { sheet, pose, origin } = speaker;
  const [x, y, w, h, left, top] = sheet.cells[pose.cell];
  const center = pose.collar / 2;
  pen.save();
  pen.translate(at[0], at[1] + down * strength);
  pen.rotate(roll * strength);
  pen.scale(1 / pose.body, 1 / pose.body);
  pen.translate(-origin[0], -origin[1]);
  // Follow the line of the jaw above the new collar.
  pen.beginPath();
  pen.moveTo(54, 0); pen.lineTo(138, 0);
  pen.lineTo(138, center); pen.lineTo(109, center);
  pen.quadraticCurveTo(96, center + 13, 83, center);
  pen.lineTo(54, center); pen.closePath(); pen.clip();
  pen.drawImage(sheet.image, x, y, w, h, left / 2, top / 2, w / 2, h / 2);
  if (mouth > 0) expression(pen, pose, mouth, pose.mouth);
  if (eyes >= 0) expression(pen, pose, 8 + eyes, pose.eyes);
  pen.restore();
}

const actors = new Set();
let ticking = 0, last = 0;
function tick(now) {
  ticking = 0;
  const dt = clamp((now - last) / 1000, .001, .05);
  last = now;
  for (const actor of actors) actor(now, dt);
  if (actors.size) ticking = requestAnimationFrame(tick);
}
function run(actor, on) {
  if (on) actors.add(actor); else actors.delete(actor);
  if (actors.size && !ticking) { last = performance.now(); ticking = requestAnimationFrame(tick); }
}

/** How far he gets with a whole turn of his legs, in units. Where they are when he sets off, and when he stops. */
export const STRIDE = 178, OFF = .25, HALT = .25;
const STEPS = 16;
/** Up to where two movements look alike, so that he can go over from one to the other there. */
const ALIKE = { 'open-hands shrug': 6, 'arm-to-chat palm': 3, 'chin hands-folded': 2, 'arm-up finger-up': 2, 'arm-up heart': 2, 'finger-up heart': 3 };
const alikeTo = (a, b) => ALIKE[[a, b].sort().join(' ')] ?? 1;
/** The mouths, the closed eyes and the way to each place where his head can stay. */
const PLACES = {
  front: ['', 0, 'talk', ['eyes', 3]], right: ['turnr', 7, 'talkr', ['lookr', 6]], left: ['turnl', 4, 'talkl', ['lookl', 6]],
  down: ['nod', 5, 'talkd', ['talkd', 6]], 'down-right': ['turnr', 5, 'talkdr', null], 'down-left': ['turnl', 4, 'talkdl', ['talkdl', 6]]
};
/** How much of his neck is seen on both sides, from his ears down to his collar: more on the side of his nape, and most when he bows to the right. */
const COLLAR = [-100, -66, -44, -28, -14, 14], NARROW = [44, 38, 34, 31, 29, 26], NAPE = [66, 58, 45, 35, 30, 26], BOWED = [66, 64, 54, 50, 38, 26], TURNED = [[74, 66, 58, 50, 44, 40], [20, 16, 13, 11, 9, 8]];

/** A stage with room for both of these. */
function widest(a, b) {
  const left = Math.min(a[0], b[0]), top = Math.min(a[1], b[1]);
  return [left, top, Math.max(a[0] + a[2], b[0] + b[2]) - left, Math.max(a[1] + a[3], b[1] + b[3]) - top];
}
/** Makes a canvas ready to be drawn on, as large as it has to be. */
function clear({ canvas, pen }, width, height) {
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1; pen.globalCompositeOperation = 'source-over';
  pen.clearRect(0, 0, width, height); pen.imageSmoothingEnabled = true; pen.imageSmoothingQuality = 'high';
}

/** One Amr on one canvas. `feel` tells how the phone is tilted: roll, pitch and yaw from -1 to 1. */
export function create(canvas, feel = () => null) {
  const main = { canvas, pen: canvas.getContext('2d') };
  let name = 'rest', shown = 'live', still = false, started = false, clock = Math.random() * 60, right = true, flipped = false, leftward = false;
  let stage = STAGE, fine = canvas.height, lookedAt = 0, hiddenNow = false, tilt = null;
  // His body: how far he is into which movement, and what he looked like when he went over to it.
  const body = { clip: 'weight', x: 0, v: 0, goal: ['weight', 0], from: null, t: 1, pace: 1 };
  // The drawn turns already include intermediate poses. Always show just one face.
  const head = { rail: '', x: 0, v: 0, goal: ['', 0], shown: null };
  let entry = -1;
  const roll = spring(), bob = spring(), sway = spring(), air = { x: 0, v: 0 }, crouch = spring(), swing = spring();
  let want = ['', 0], wag = '', wagged = 0, nods = 0, nodding = 0, hopping = 0, blinking = -1, blinkAt = clock + 1.5;
  let look = null, lookUntil = 0, wander = null, glanceAt = clock + 3, shiftAt = clock + 5, lip = null, stress = 0, faceless = false;
  let steps = 0, pace = 0, portrait = null, take = null;
  let activeSheets = null;
  // Undefined until the first spoken beat. Null keeps a slow connection on the original talking heads for this phrase.
  let speaker;

  /** As many pixels as the 256 units of his height get. */
  function size(pixels) { if (fine !== pixels) { fine = pixels; fit(stage, true); if (started) paint(); } }
  /** Shows more of what is around him, or only him again. */
  function fit(next, anew) {
    if (!anew && next.every((v, i) => v === stage[i])) return;
    stage = next;
    canvas.width = Math.round(stage[2] * fine / 256); canvas.height = Math.round(stage[3] * fine / 256);
    canvas.style.left = stage[0] / 1.92 + '%'; canvas.style.top = stage[1] / 2.56 + '%';
    canvas.style.width = stage[2] / 1.92 + '%'; canvas.style.height = stage[3] / 2.56 + '%';
  }

  // Each row contains complete photographs. Move through adjacent poses and
  // come back to the common forward pose before turning in another direction.
  // Rows 0 to 3 are fb-attention: a blink, left, right, down. The others are am-look-around: up, the corners, his nose.
  let gazeRow = 0, gazeStep = 0, nextCell = 0, gazeEyes = -1, winkAt = -1;
  /** The rows by their direction, clockwise from the right in eighths of a circle. */
  const AROUND = [2, 8, 3, 7, 1, 5, 4, 6], CORNERS = 'am-look-around';
  /** Which row looks at a place, how far he goes into it, and what only his eyes do. */
  function rowFor(at) {
    if (!at) return [0, 0, -1];
    const { x, y } = at, far = Math.abs(x);
    if (sheetsReady(CORNERS)) {
      if (at.nose) return [9, 6, -1];
      const strength = Math.hypot(x, y);
      if (strength < (gazeRow ? .14 : .2)) return [0, 0, -1];
      const eighth = (at.angle / (Math.PI / 4) + 8) % 8, now = AROUND.indexOf(gazeRow), off = Math.abs((eighth - now + 12) % 8 - 4);
      // He stays with a direction until the pointer is clearly in the next one.
      const row = gazeRow && gazeStep && now >= 0 && off < .66 ? gazeRow : AROUND[Math.round(eighth) % 8];
      return [row, row === 3 ? Math.min(5, Math.ceil(y * 5)) : row < 3 ? Math.min(3, Math.ceil(far * 3)) : strength < .45 ? 2 : strength < .8 ? 4 : 6, -1];
    }
    const vertical = far < .3, up = y < -.34, down = y > .23 && (vertical || y > .42);
    const overlay = up && vertical ? 5 : down && !vertical ? 6 + Number(x > 0) : -1, eyes = files.has('speech') ? overlay : -1;
    const row = eyes >= 0 ? 0 : down && vertical ? 3 : far < .16 ? 0 : x < 0 ? 1 : 2;
    return [row, row === 3 ? Math.min(5, Math.ceil(y * 5)) : row ? (up ? 5 : Math.min(3, Math.ceil(far * 3))) : 0, eyes];
  }
  function attention() {
    if (clock < nextCell || still) return;
    if (winkAt >= 0) {
      const elapsed = clock - winkAt;
      if (elapsed < .28) {
        const lid = elapsed < .05 || elapsed >= .225 ? 0 : 1;
        if (gazeEyes !== lid) { gazeEyes = lid; paint(); }
        return;
      }
      winkAt = -1;
    }
    if (clock >= lookUntil) look = null;
    const [row, goal, eyes] = rowFor(look);
    if (!gazeStep) gazeRow = row;
    if (gazeRow) {
      gazeStep += Math.sign((row === gazeRow ? goal : 0) - gazeStep);
      nextCell = clock + .054;
    } else if (gazeStep || clock >= blinkAt) {
      gazeStep = (gazeStep + 1) % 6;
      nextCell = clock + .034;
      blinkAt = clock + between(3.5, 7);
    }
    let sheet = drawn('fb-attention'), cell = gazeStep ? gazeRow * 6 + gazeStep : 0;
    if (gazeRow > 3 && gazeStep) {
      const picture = (gazeRow - 4) * 6 + gazeStep - 1;
      sheet = drawn(`${CORNERS}-${Math.floor(picture / 12) + 1}`); cell = picture % 12;
    }
    const tile = !gazeStep ? eyes : -1;
    if (cell !== take.cell || sheet !== take.sheet || tile !== gazeEyes) { gazeEyes = tile; take = { sheet, cell }; paint(); }
  }
  function show(next, index = 0, options = {}) {
    if (!isSpeech(next) || (next !== name && speaker === null)) speaker = undefined;
    if (name !== next || options.take === false) activeSheets = null;
    if (next === 'walk') { name = next; fetchFile('walk'); walk(STRIDE); flipped = false; return true; }
    still = !!options.still;
    if (['rest', 'gaze', 'blink', 'follow', 'wink'].includes(next) && sheetsReady('attention')) {
      if (shown !== 'attention' || still || next === 'wink' || name === 'wink') {
        gazeRow = gazeStep = nextCell = 0;
        gazeEyes = -1;
        winkAt = next === 'wink' && index === 0 && !still && files.has('speech') ? clock : -1;
        take = { sheet: drawn('fb-attention'), cell: 0 };
        shown = 'attention'; started = true; portrait = null; look = null;
        flipped = false; blinkAt = clock + between(2, 5);
      }
      name = next;
      if (next === 'blink') blinkAt = clock;
      paint();
      return true;
    }
    // A second player can fill the shared cache during a lead-in. Keep this player's
    // drawings until the action ends, including sheets needed after a transition.
    const mixed = options.take !== false && (activeSheets !== null || drawnReady(next));
    if (mixed && !activeSheets) {
      activeSheets = new Map();
      for (const line of takes[movement(next)]) if (drawnWhole(line)) {
        const key = cue(line).sheet;
        if (!activeSheets.has(key)) activeSheets.set(key, drawn(key));
      }
    }
    const act = mixed ? takes[movement(next)] : find(next);
    if (!act) return false;
    if (mixed && drawnWhole(act[Math.min(index, act.length - 1)])) { playTake(next, act[Math.min(index, act.length - 1)]); flipped = false; return true; }
    // After a drawing he goes on from the body that is most like it, and not from the start.
    const onward = mixed && shown === 'take';
    const startingSpeech = isSpeech(next) && speaker === undefined;
    if (startingSpeech) {
      speaker = speakerFrom(onward ? take : null, clock);
      if (speaker) { blinking = -1; blinkAt = clock + between(1.5, 4); }
    }
    if (shown !== 'live' || flipped) enter();
    flipped = false;
    const fresh = name !== next || !started, at = Math.min(index, act.length - 1);
    name = next; started = true;
    if (next === 'gaze') { paint(); return true; }
    const { more, ...now } = beat(act[at]);
    // Someone who wants no movement sees one picture, which has to be complete.
    if (still) for (const key of ['body', 'head']) for (let i = at; now[key] === '.' && i >= 0; i--) now[key] = beat(act[i])[key];
    if (now.body !== '.') { const [clip, to] = bodyFor(now.body, right); body.goal = files.has(bodyFile(clip)) ? [clip, to] : ['weight', body.clip === 'weight' && body.x < 3 ? 5 : 0]; }
    if (now.head !== '.') { want = headFor(now.head, right); wander = null; if (!free.has(next)) look = null; }
    body.pace = more.fast ? 1.6 : 1;
    roll.to = more.roll ?? 0; sway.to = more.sway ?? 0;
    wag = still ? '' : more.wag ?? ''; wagged = 0;
    if (still) { settle(); paint(); return true; }
    if (onward || (startingSpeech && speaker)) {
      // The drawn hands end at his sides. Let the normal movement lift them into the first word.
      [body.clip, body.x] = speaker ? [body.goal[0], 0] : body.goal;
      head.rail = want[0]; head.x = want[1];
    }
    if (more.hop) { crouch.v += 60; hopping = more.hop; }
    if (more.nod) { nods = more.nod; nodding = 0; }
    // People blink when they turn to something else.
    if (!(startingSpeech && speaker) && blinking < 0 && (more.blink || fresh && Math.random() < .6)) blinking = 0;
    if (next === 'rest') { shiftAt = Math.max(shiftAt, clock + 2.5); glanceAt = Math.max(glanceAt, clock + 1.2); }
    paint();
    return true;
  }
  /** Back on his own feet, after something that was drawn as a whole. */
  function enter() {
    entry = shown === 'attention' && !still && !speaker ? clock : -1;
    shown = 'live'; portrait = take = null;
    Object.assign(body, { clip: 'weight', x: 0, v: 0, from: null, t: 1 });
    // The resting drawing smiles. Start at that expression instead of
    // flashing the neutral head on the way to a wave or a turn.
    Object.assign(head, { rail: entry >= 0 ? 'smile' : '', x: entry >= 0 ? 4 : 0, v: 0, shown: null });
    air.x = air.v = hopping = 0;
  }
  /** Everything where it is going, at once. */
  function settle() {
    [body.clip, body.x] = body.goal; body.v = 0; body.t = 1; body.from = null;
    head.rail = want[0]; head.x = want[1]; head.v = 0; head.shown = null;
    for (const s of [roll, sway, crouch, bob]) { s.x = s.to; s.v = 0; }
    air.x = air.v = hopping = 0; entry = -1; blinking = -1; look = wander = null; nods = 0;
  }
  function playTake(next, picture) {
    speaker = undefined;
    const line = cue(picture);
    const sheet = activeSheets.get(line.sheet);
    const same = shown === 'take' && take.sheet === sheet;
    if (same && take.cell === line.cell && !flipped) { name = next; return; }
    // His weight comes down with him.
    if (!same && !still && !completeDrawing(line.sheet)) crouch.v += 16;
    shown = 'take'; portrait = null; name = next; started = true; nods = 0;
    take = { sheet, cell: line.cell };
    paint();
  }
  /** Walks at a speed in units a second, or puts him at a place of his stride, for a page that moves him. */
  function walk(speed, at) {
    activeSheets = null; speaker = undefined;
    const first = shown !== 'walk';
    if (first) { shown = 'walk'; started = true; portrait = take = null; steps = STRIDE * OFF; }
    pace = speed;
    if (at !== undefined) steps = at;
    if (first) paint();
  }
  /** A cell of a sheet that shows the whole of him. */
  function whole(image, cell, { still: quiet = false } = {}) {
    if (portrait?.image === image && portrait.cell.join() === cell.join()) return;
    still = quiet;
    speaker = undefined;
    portrait = { image, cell }; take = null; shown = 'film'; started = true;
    paint();
  }

  /** The time between his answers: he shifts his weight and looks about. */
  function linger() {
    if (clock > shiftAt) {
      const now = body.goal[0] === 'weight' ? body.goal[1] : 0;
      if (files.has('body-hands-folded') && Math.random() < .22) { body.goal = ['hands-folded', 7]; shiftAt = clock + between(5, 9); }
      else { body.goal = ['weight', now > 3 ? 0 : any([5, 6, 7])]; shiftAt = clock + between(3.5, 8); }
      body.pace = .42; roll.to = body.goal[1] && body.goal[0] === 'weight' ? between(0, 2.5) : between(-1.5, 1.5);
    }
    if (!look && clock > glanceAt) {
      wander = wander ? null : any([['', 0, 'eyes', 4], ['', 0, 'eyes', 5], ['', 0, 'eyes', 6], headFor('half', right), headFor('to', right), headFor('away', right), ['smile', 3]]);
      glanceAt = clock + (wander ? between(.7, 2) : between(2.2, 5.5));
      if (Math.random() < .5 && blinking < 0) blinking = 0;
    }
  }

  function live(now, dt) {
    // Nobody sees him: the page has hidden him, or he is on his way out.
    if (now > lookedAt + 400 && (lookedAt = now, hiddenNow = canvas.checkVisibility ? !canvas.checkVisibility({ visibilityProperty: true }) : false) || hiddenNow) return;
    clock += dt;
    if (shown === 'attention') { attention(); return; }
    // A whole visitor frame is already painted by show(). Don't repaint a static image at 60 Hz.
    if (shown === 'take' && completeDrawing(take.sheet.name)) return;
    tilt = feel();
    if (shown === 'walk') steps += pace * dt;
    if (shown === 'live') {
      if (name === 'rest' || name === 'gaze' || name === 'blink') linger();
      if (look && clock > lookUntil) { look = null; glanceAt = clock + between(1, 3); }
      stepBody(dt); stepHead(dt);
      stress = Math.max(0, stress - dt * 2.4);
    }
    pull(roll, 70, 13, dt); pull(sway, 34, 9, dt); pull(bob, 160, 17, dt); pull(crouch, 210, 19, dt);
    // Carried, he swings from where he is held.
    pull(swing, 60, 4.5, dt);
    if (hopping && crouch.x > 1.6) { air.v = Math.sqrt(2 * 900 * hopping); hopping = 0; crouch.to = 0; }
    // He is in the air for as long as gravity takes, and gives in the knees when he lands.
    if (air.x > 0 || air.v > 0) { air.v -= 900 * dt; air.x += air.v * dt; if (air.x <= 0) { crouch.v += Math.min(60, -air.v * .5); air.x = air.v = 0; } }
    paint();
  }
  /** His body goes back to where two movements look alike, goes over to the other one there, and on. */
  function stepBody(dt) {
    if (body.t < 1) body.t = Math.min(1, body.t + dt / .06);
    let [clip, to] = body.goal, push = 62 * body.pace, top = 15 * body.pace;
    if (wag === 'wave' && body.clip === 'wave' && clip === 'wave') { wagged += dt; to = 3.6 + 3.2 * Math.cos(wagged * 8.6); body.x += (to - body.x) * Math.min(1, dt * 16); body.v = 0; return; }
    const over = next => { body.from = { clip: body.clip, x: body.x }; body.clip = next; body.t = 0; body.v = 0; };
    if (body.clip !== clip) {
      if (clip === 'wave' && body.clip === 'arm-up') { if (body.x > 6.6) { over('wave'); body.x = 4; wagged = .13; } else to = 7; }
      else if (body.clip === 'wave') { if (Math.abs(body.x - 4) < .4) { over('arm-up'); body.x = 7; to = clip === 'arm-up' ? to : 0; } else to = 4; }
      else {
        const next = clip === 'wave' ? 'arm-up' : clip, near = alikeTo(body.clip, next);
        if (body.x <= near + .01) over(next); else to = 0;
        if (body.clip === next && next !== clip) to = 7;
      }
    }
    if (body.clip === 'weight') { push *= .5; top *= .55; }
    glide(body, to, dt, top, push);
  }
  /** Where his head should be now: what he looks at comes before what he does, and what he says after. */
  function aimed() {
    const seen = look ? sightOf(look) : wander;
    let goal = seen ?? want;
    if (tilt && !look && Math.abs(tilt.yaw) + Math.abs(tilt.pitch) > .25) goal = sightOf({ x: tilt.yaw, y: tilt.pitch }) ?? goal;
    // Turned to the page he can look back at us, but not over his other shoulder.
    if (body.clip === 'turn' && body.x > 2 && goal[0] === 'turnl' && !goal[2]) goal = ['', 0];
    return goal;
  }
  /** Which head looks at a place, from -1 to 1. */
  function sightOf({ x, y }) {
    const far = Math.abs(x);
    if (y > .23 && far < .3) return ['nod', clamp(y * 7, 3, 6)];
    if (y > .42) return x > 0 ? ['turnr', 5, 'talkdr', 0] : ['turnl', 4, 'talkdl', 0];
    if (y < -.34) return far < .3 ? ['', 0, 'eyes', 6] : x > 0 ? ['think', clamp(far * 9, 3, 7)] : ['turnl', 4, 'upl', 0];
    if (far < .16) return ['', 0];
    if (far < .3) return ['', 0, 'eyes', x > 0 ? 4 : 5];
    return [x > 0 ? 'turnr' : 'turnl', clamp(Math.round(far * 16) / 2, 2, 7)];
  }
  /** The place from which he speaks, for where his head is going. */
  function placeOf([rail, x, set]) {
    if (set === 'talkdr') return PLACES['down-right'];
    if (set === 'talkdl') return PLACES['down-left'];
    if (rail === 'nod' && x > 2.5) return PLACES.down;
    if (rail === 'turnr' && x > 3 || rail === 'think' && x > 3) return PLACES.right;
    if (rail === 'turnl' && x > 1.5) return PLACES.left;
    return PLACES.front;
  }
  function stepHead(dt) {
    let goal = aimed(), nod = 0;
    if (speaker) speaker.gaze = goal;
    const speaking = lip !== null, place = placeOf(goal);
    if (speaking && files.has('head-talk')) goal = [place[0], place[1], place[2], mouthOf(lip, place[2].startsWith('talkd') && place[2] !== 'talkdr')];
    if (nods > 0) {
      nodding += dt;
      nod = Math.sin(Math.min(1, nodding / .46) * Math.PI);
      if (nodding > .46) { nods--; nodding = 0; }
    }
    if (blinking >= 0 && (blinking += dt) > .19) { blinking = -1; blinkAt = clock + (Math.random() < .14 ? .16 : between(2, 6)); }
    if (blinking < 0 && clock > blinkAt) blinking = 0;
    const atFront = goal[0] === '' && head.x < .3;
    if (nod && atFront && !speaking && !goal[2]) goal = ['nod', 0];
    head.goal = goal;
    const [rail, x] = goal, other = head.rail !== rail && head.x > 0, to = other || rail === '' ? 0 : x;
    if (!other && head.rail !== rail) { head.rail = rail; head.x = 0; }
    if (nod && rail === 'nod' && goal[1] === 0) { head.x = nod * 4.2; head.v = 0; }
    else glide(head, to, dt, other ? 34 : 26, 190);
    // Where he has no nod of his own, his whole head goes down a little.
    bob.to = (nod && !(rail === 'nod') ? nod * 2.6 : 0) + (speaking ? stress * 1.6 : 0);
    head.shown = picture(goal, speaking);
  }
  /** The picture of his head for where it is now. */
  function picture(goal, speaking) {
    const there = head.rail === goal[0] && Math.abs(head.x - goal[1]) < .6, [, , set, face] = goal, get = (set, at) => files.has(`head-${HEAD_FILES[set]}`) ? figure.faces.get(`${set}:${at}`) : null;
    const place = placeOf([head.rail, head.x, there ? set : undefined]), shut = place[3], near = Math.abs(head.x - place[1]) < 1.2 && head.rail === place[0];
    if (blinking >= 0 && near && !speaking) {
      const closed = blinking > .045 && blinking < .13;
      if (closed && shut) { const eyes = get(...shut); if (eyes) return eyes; }
      if (!closed && place === PLACES.front && head.x < .3 && !set) return get('eyes', blinking < .03 || blinking > .16 ? 1 : 2);
    }
    if (there && set) { const own = get(set, face); if (own) return own; }
    if (!head.rail || head.x < .25) return get('eyes', 0);
    const row = figure.rows.get(head.rail), at = row.reduce((best, one) => Math.abs(one - head.x) < Math.abs(best - head.x) ? one : best, 0);
    return get(head.rail, at) ?? get('eyes', 0);
  }

  function paint() {
    if (!figure || !canvas.width) return;
    // The arm reaches the right edge before phone roll is applied. Enlarge
    // the drawing area through the return stroke without moving the feet.
    const reaching = shown === 'live' && tilt && (body.clip === 'arm-to-chat' || (body.t < 1 && body.from?.clip === 'arm-to-chat'));
    const room = shown === 'take' ? widest(STAGE, take.sheet.stage) : air.x > 2 || hopping ? [0, -40, 192, 296] : STAGE;
    fit(reaching ? widest(room, [0, 0, 204, 256]) : room);
    clear(main, canvas.width, canvas.height);
    draw(main.pen);
  }
  function draw(pen) {
    const k = fine / 256;
    pen.setTransform(k, 0, 0, k, -stage[0] * k, -stage[1] * k);
    if (shown === 'film') {
      const { image, cell } = portrait, over = swing.x * 9 * rad;
      pen.translate(MIDDLE, 60); pen.rotate(over); pen.translate(-MIDDLE, -60);
      pen.drawImage(image, ...cell, 0, 0, 192, 256);
    } else if (shown === 'take' || shown === 'attention') {
      const { image, cells, stage: [left, top] } = take.sheet, [x, y, w, h, dx, dy, large = 1] = cells[take.cell];
      // Keep the exported shoe baseline and embedded facial motion intact.
      if (completeDrawing(take.sheet.name)) {
        pen.drawImage(image, x, y, w, h, left + dx / 2, top + dy / 2, w * large / 2, h * large / 2);
        if (shown === 'attention' && gazeEyes >= 0) {
          const pose = SPEAKERS['fb-attention'];
          expression(pen, pose, 8 + gazeEyes, pose.eyes, winkAt >= 0);
        }
        return;
      }
      // He breathes and gives in the knees here too, but as one picture.
      pen.translate(MIDDLE, FLOOR);
      if (!still) pen.rotate((name === 'fall' ? Math.sin(clock * 5.2) * 2.6 : Math.sin(clock * .83) * .25) * rad);
      pen.scale(1, 1 + (still ? 0 : Math.sin(clock * (name === 'breathless' ? 7 : 1.75)) * (name === 'breathless' ? .007 : .0028)) - clamp(crouch.x, -2, 8) * .006);
      pen.translate(-MIDDLE, -FLOOR);
      pen.translate(MIDDLE, 60); pen.rotate(swing.x * 6 * rad); pen.translate(-MIDDLE, -60);
      pen.drawImage(image, x, y, w, h, left + dx / 2, top + dy / 2, w / 2, h / 2);
    } else if (shown === 'walk') drawWalk(pen);
    else drawLive(pen);
  }
  const place = (pen, file, [x, y, w, h, dx, dy]) => {
    const { unit, at: [mx, my] } = figure;
    pen.drawImage(files.get(file), x, y, w, h, MIDDLE + (dx - mx) / unit, FLOOR + (dy - my) / unit, w / unit, h / unit);
  };
  function drawWalk(pen) {
    if (!files.has('walk')) { drawLive(pen); return; }
    const phase = ((steps / STRIDE) % 1 + 1) % 1 * STEPS, { cells } = figure.walk;
    let best = cells[0];
    for (const cell of cells) if (cell[0] <= phase + .25) best = cell;
    if (!leftward) { pen.translate(2 * MIDDLE, 0); pen.scale(-1, 1); }
    place(pen, 'walk', best.slice(1));
  }
  /** Pick a single drawing at the midpoint between authored hand positions. */
  function bodyCell({ clip, x }) {
    const { cells } = figure.bodies[clip];
    let i = 0;
    while (i < cells.length - 2 && cells[i + 1][0] <= x) i++;
    const a = cells[i], b = cells[i + 1];
    return x < (a[0] + b[0]) / 2 ? a : b;
  }
  function neckOf({ clip, x }) {
    const { neck } = figure.bodies[clip], i = Math.min(6, Math.floor(x)), f = x - i;
    return neck[i].map((v, k) => mix(v, neck[i + 1][k], f));
  }
  function speakerEyes() {
    if (!speaker.gaze || clock - speaker.start < .08) return -1;
    if (blinking >= 0) return blinking > .045 && blinking < .13 ? 1 : 0;
    const [rail, turn, set, index] = speaker.gaze;
    if (set === 'eyes' && index === 3) return 1;
    if (set === 'eyes' && index >= 6) return index === 6 ? 5 : 4;
    if (set === 'eyes' && (index === 4 || index === 5)) return index === 4 ? 3 : 2;
    if (rail === 'nod' && turn > 2) return 4;
    if (rail === 'think' || set === 'upl') {
      // A cached four-row sheet can still show a horizontal glance.
      const sheet = files.get('speech');
      return ((sheet.naturalHeight || sheet.height) >= 640 ? 8 : 2) + Number(rail === 'think');
    }
    const left = rail === 'turnl', right = rail === 'turnr';
    if ((left || right) && turn > 1.5) {
      const low = set === 'talkdl' || set === 'talkdr';
      return (low ? 6 : 2) + Number(right);
    }
    return -1;
  }
  function drawLive(pen) {
    if (!files.has(bodyFile(body.clip))) { body.clip = 'weight'; body.x = 0; }
    if (!head.shown) head.shown = picture(want, false);
    const past = body.t < 1 && body.from ? body.from : null, s = step(0, 1, body.t), { unit, at: [mx, my] } = figure;
    let neck = neckOf(body), turned = body.clip === 'turn' ? body.x / 7 : 0;
    if (past) { neck = neckOf(past).map((v, i) => mix(v, neck[i], s)); turned = mix(past.clip === 'turn' ? past.x / 7 : 0, turned, s); }
    // All of him moves as one: he breathes, sways over his feet, and gives in the knees.
    const breath = still ? 0 : Math.sin(clock * 1.75), drift = still ? 0 : Math.sin(clock * .83) * .32 + Math.sin(clock * .37 + 1) * .22, talk = still || lip === null ? 0 : Math.sin(clock * 4.1) * .35;
    const settleIn = speaker ? step(0, .36, clock - speaker.start) : 1;
    if (speaker) {
      // Anchor the shoes to the 384 x 512 gesture drawings, whose baseline is 494.
      pen.translate(96, 247 - air.x);
      pen.scale(speaker.pose.body, speaker.pose.body);
    } else if (clock - entry < .25) {
      // Match the resting portrait's scale on entry without ever compositing
      // a second face. Gradually ease into the native pose's proportions.
      const t = step(0, .25, clock - entry), k = mix(.98, 1, t);
      pen.translate(mix(96, MIDDLE, t), mix(247, FLOOR, t) - air.x);
      pen.scale(k, k);
    } else pen.translate(MIDDLE, FLOOR - air.x);
    pen.rotate((drift + sway.x * 3.2 + (tilt ? tilt.roll * -3 : 0) + talk * .5) * rad * settleIn);
    pen.scale(1, 1 + (breath * .0028 - clamp(crouch.x, -2, 8) * .006) * settleIn);
    pen.translate(-MIDDLE, -FLOOR);
    const at = [MIDDLE + (neck[0] - mx) / unit, FLOOR + (neck[1] - my) / unit], lean = (neck[2] + roll.x + (still ? 0 : Math.sin(clock * .61) * .5) + talk + (look ? look.x * 1.4 : 0)) * rad, down = bob.x + (still ? 0 : -breath * .22);
    if (speaker) {
      speaker.origin ??= [96 + (at[0] - MIDDLE) * speaker.pose.body, 247 + (at[1] - FLOOR) * speaker.pose.body];
    } else if (!faceless) drawNeck(pen, at, lean, down, turned);
    // The neck eases between clips. Drawing both bodies gives Amr two sets of hands.
    const pose = past && s < .5 ? past : body;
    place(pen, bodyFile(pose.clip), bodyCell(pose).slice(1));
    if (!faceless) {
      if (speaker) {
        const mouth = lip ? mouthOf(lip, false) : 0;
        drawSpeaker(pen, speaker, speakerEyes(), mouth, at, lean, down, settleIn);
      } else drawHead(pen, head.shown, head.shown.cell, at, lean, down);
      const front = figure.bodies[pose.clip].front;
      // His fingers are in front of his chin.
      if (front && pose.x > 6.5) place(pen, bodyFile(pose.clip), front);
    }
  }
  function drawHead(pen, { file }, [x, y, w, h, dx, dy], [ax, ay], lean, down) {
    const { scale, neck: [nx, ny] } = figure.head, s = scale / figure.unit;
    pen.save();
    pen.translate(ax, ay + down); pen.rotate(lean); pen.scale(s, s); pen.translate(-nx, -ny);
    pen.drawImage(files.get(file), x, y, w, h, dx, dy, w, h);
    pen.restore();
  }
  function drawNeck(pen, at, lean, down, turned) {
    const { unit } = figure, side = head.shown.side, nape = head.shown.key.startsWith('talkdr') ? BOWED : NAPE, l = COLLAR.map((_, i) => mix(side > 0 ? nape[i] : NARROW[i], TURNED[0][i], turned)), r = COLLAR.map((_, i) => mix((side < 0 ? nape[i] : NARROW[i]) - 2, TURNED[1][i], turned));
    pen.save();
    pen.beginPath();
    COLLAR.forEach((y, i) => pen.lineTo(at[0] - l[i] / unit, at[1] + y / unit));
    for (let i = COLLAR.length - 1; i >= 0; i--) pen.lineTo(at[0] + r[i] / unit, at[1] + COLLAR[i] / unit);
    pen.closePath(); pen.clip();
    drawHead(pen, head.shown, head.shown.neck, at, lean, down);
    pen.restore();
  }

  return {
    show, paint, size, walk,
    palm(index) { return palm(name, index, right, speaker?.pose.body); },
    /** Whether the page or the conversation is to the right of him. */
    toward(on) { right = on; },
    /** The next pose starts on the other side. */
    flip() { flipped = true; },
    /** How many milliseconds it takes until his hand is where it is going: first back from what it does now. */
    reach() {
      const [clip, to] = body.goal;
      if (still || shown !== 'live') return 0;
      return (body.clip === clip ? Math.abs(to - body.x) : Math.max(0, body.x - alikeTo(body.clip, clip)) + to) / 14 * 1000 * .8 + 60;
    },
    /** Whether he walks to the left. */
    leftward(on) { leftward = on; },
    /** How far his legs swing out while he is carried, from -1 to 1. */
    sway(value) { swing.to = value; },
    picture: whole,
    /** A shape of his mouth, or null when he has said it. A new word gets a nod now and then. */
    mouth(shape, word) {
      lip = shape || null;
      if (lip) fetchFile('head-talk');
      if (word && Math.random() < .5) stress = between(.4, 1);
    },
    /** Where the pointer is from his eyes, from -1 to 1. His head follows it. */
    look(x, y, time = 1.6, { angle = Math.atan2(y, x), nose = false } = {}) {
      if (shown !== 'attention' && !free.has(name) && !name.startsWith('say-') && !name.startsWith('with-') || !Number.isFinite(x + y)) return;
      if (shown === 'attention' && !still && (y < -.34 || y > .42) && !sheetsReady(CORNERS)) {
        if (!files.has('speech')) fetchFile('speech');
        // A finger only shows him where to look for a moment. For that his eyes are enough.
        if (!/2g|3g/.test(navigator.connection?.effectiveType ?? '') && !navigator.connection?.saveData && globalThis.matchMedia?.('(hover: hover)').matches !== false) fetchTake(CORNERS);
      }
      const jump = !look || Math.hypot(look.x - x, look.y - y) > .9;
      look = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), angle, nose }; lookUntil = clock + time; wander = null;
      if (jump && Math.random() < .35 && blinking < 0) blinking = 0;
    },
    /** What his hand shows, in units of his stage, or null. His head goes there. */
    aim(x, y) { if (x !== null && Number.isFinite(x + y) && name === 'aim') { look = { x: clamp((x - MIDDLE) / 170, -1, 1), y: clamp((y - 60) / 220, -1, 1) }; lookUntil = clock + 1.2; } },
    /** The visitor pressed something: his knees and his eyelids feel it at once, whatever he does. */
    dip() {
      if (still || shown !== 'live') return;
      crouch.v += 26; bob.v += 14;
      if (blinking < 0) blinking = 0;
    },
    /** For the tools that make his pictures: paints his body without his head. */
    bare(on) { faceless = on; paint(); },
    run(on) { run(live, on); },
    /** For tests: moves his time on without waiting for it, and tells where he is. */
    advance(ms) { for (let rest = ms; rest > 0; rest -= 16) live(0, Math.min(16, rest) / 1000); },
    state: () => ({ name, shown, sheet: take?.sheet.name, cell: take?.cell, clip: body.clip, at: body.x, speaker: speaker?.sheet.name, head: head.shown?.key, rail: head.rail, turn: head.x }),
    destroy() { run(live, false); }
  };
}
