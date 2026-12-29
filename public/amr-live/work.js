// He leaves his corner and works at the page itself: he hops to a button, a field or a card, and the real element
// moves under his hands, picture by picture, as it was drawn. amr-sprite.js decides when he goes and shows his
// pictures. This file knows where he has to stand, carries him there and back, and moves the element.
//
// Measures: heights of the man (121 pixels on every window), from the middle of his feet when he has arrived, x to the
// right and y up. takes/pieces.json tells for every picture where the drawn element is: [x, y, width, height, turn],
// x and y are its middle, and 0 stands for a picture without it. A movement may be mirrored (`way` is -1).
//
// The element is only moved with animations of `translate`, `rotate` and `scale`. Its style, its place in the page and
// its clicks stay as they are, and everything is as before once he is gone.
import { jobs as buttons } from './jobs/buttons.js?v=fb-portrait-15';
import { jobs as waits } from './jobs/waits.js?v=fb-portrait-15';
import { jobs as forms } from './jobs/forms.js?v=fb-portrait-15';
import { jobs as cards } from './jobs/cards.js?v=fb-portrait-15';
import { jobs as menus } from './jobs/menus.js?v=fb-portrait-15';
import { jobs as reader } from './jobs/reader.js?v=fb-portrait-15';
import { jobs as keepsakes } from './jobs/keepsakes.js?v=fb-portrait-15';
import { jobs as chat } from './jobs/chat.js?v=fb-portrait-15';
import * as magic from './magic.js?v=fb-portrait-15';

/**
 * What the site does in each movement, besides showing the pictures:
 * - align: the edge of the element that lies on the same edge of the drawn one: 'bottom' (default), 'top' or 'middle'.
 *   The side is that of the drawing (pieces.json, edge). `edge` replaces it.
 * - way: 1 if it may not be mirrored, -1 if it always is. Without it he takes the side with more room.
 * - room: how much of the window he needs around his feet, [left, right, up, down].
 * - comes: the element may still be on its way into the window, and hidden until then.
 * - slip: how far he may stand in front of the element if there is no room beside it.
 * - covers: how much he may hide if nobody asked for him: 1 for a piece of text and 4 for a button (3).
 * - dx, dy: moves his place. base: the picture whose element lies on the real one (the first), or its place in the drawing.
 * - place(box, way, element, state): his feet in the window, if none of this says it, or false if there is no room. `state`
 *   is what the scene knows from the beginning.
 * - real: false if the element itself does not move. flat: it only moves up and down. copy: a copy of it moves, and the
 *   real one is only invisible meanwhile, or stays as it is with copy: 'too'. It can be pressed where it always is. With a number the real one
 *   moves again after that picture. over: that copy is in front of him. ratio: it is scaled as drawn, not by as
 *   many pixels as drawn.
 * - pieces: { name: { of(T), copy, takes, over, ratio, draw } } for the other pieces of pieces.json. `of` finds an element,
 *   `draw` is the style of one that the site draws itself, and `html` what is in it.
 * - behind: he stands behind the element, and only his fingers come over its upper edge. He jumps down behind it and up
 *   again, so it goes with joins: 8 and leaves: 5. A number is how far his soles are below that edge if he only stands there,
 *   and `fingers` is false if none of his fingers come over it. T.edge is where it is in this picture.
 * - go: { from, to, x, y } how far every one of these pictures takes him, or go(n, T). takes: the element goes along.
 * - stays: if the element leaves its place all at once, or is gone, he stays where he is on the page. T.gone tells so.
 *   A function gets his feet in the window and T then, and returns where he stands from now on, such as the edge of what came there.
 * - above: the z-index of his place. Without it he is over the panel that the element lies in.
 * - hops: false if he is there already. joins: the picture of his leap after which the movement takes over in the air
 *   (6 or 9), and lands: its own picture in which his soles are down. leaves: the picture of the leap he goes on with,
 *   and flies: its own picture in which he is in the air and on his way home already.
 * - then: the movement that follows on the same spot, and rests: how long he stands there before it.
 * - start(T): he has just set off, and T.s is the `state` he was sent with. What has to be ready when he arrives is done
 *   here, and undone with T.leave.
 * - begin(T), paint(T, n, scene), end(T): anything else. T is described at `open`.
 */
export const jobs = { ...buttons, ...waits, ...forms, ...cards, ...menus, ...reader, ...keepsakes, ...chat };

/** His height in pixels wherever he works, and that of his stage. In his corner on a phone he is smaller. */
export const STAGE = 132, HIGH = STAGE * 234 / 256, SOLE = STAGE * 247 / 256;
/** Where the pieces are in every picture, once load() is through. */
let drawn = {};
let loading;
export const load = () => loading ??= fetch(new URL('takes/pieces.json?v=fb-portrait-15', import.meta.url))
  .then(answer => answer.ok ? answer.json() : Promise.reject(Error('pieces'))).then(data => { drawn = data; return true; }, () => { loading = undefined; return false; });
/** The drawings a movement has its pieces from: am-curtain-off shows those of the curtain backwards. */
const sourceOf = name => jobs[name]?.source ?? name;
/** Everything he needs besides the pictures of the movement itself. */
export const needs = name => [...(jobs[name]?.hops === false ? [] : ['am-leap']), 'am-' + name, ...(jobs[name]?.then ? needs(jobs[name].then) : [])];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SIDE = { l: -1, c: 0, r: 1 }, EDGE = { top: 1, middle: 0, bottom: -1 };
const piecesOf = name => drawn[sourceOf(name)]?.pieces ?? [];
const baseOf = (piece, base) => Array.isArray(base) ? base : piece?.at[(base ?? 0) - 1] || piece?.at.find(Boolean);

/** What can be pressed or read, in his way: the first counts four times. */
const PRESSED = 'a,button,input,textarea,select,label,summary,video,audio,iframe,[role=button],[role=tab],[role=slider]';
function inTheWay([x, y], element) {
  let count = 0;
  for (let up = .1; up < 1; up += .2) for (const side of [-.2, 0, .2]) {
    const at = document.elementsFromPoint(x + side * HIGH, y - up * HIGH).find(e => !e.closest('.amr-launcher,[data-amr-work]'));
    if (!at || at.contains(element) || element.contains(at)) continue;
    if (at.closest(PRESSED)) count += 4;
    else if ([...at.childNodes].some(node => node.nodeType === 3 && node.data.trim())) count++;
  }
  return count;
}

/**
 * Where he would stand for a movement at an element, on the side with more room and less in his way, or null if there is
 * no place for him. `from` is where his feet are now, `side` takes one of the two sides (1 as drawn, -1 mirrored), and
 * with `clear` he does not go where he would cover something that is pressed or read.
 */
export function plan(name, element, { from = [0, 0], side, clear = false, state = {} } = {}) {
  const def = jobs[name], main = piecesOf(name)[0];
  if (!def || !element?.isConnected) return null;
  const box = element.getBoundingClientRect();
  if (!box.width || !box.height || !def.comes && getComputedStyle(element).visibility === 'hidden') return null;
  if (def.fits && !def.fits(element, box)) return null;
  const [left, right, up, down] = def.room ?? [.4, .4, 1.02, .02], ways = def.way ? [def.way] : side ? [side] : [1, -1];
  let best = null;
  for (const way of ways) for (const slip of def.slip ? [0, def.slip / 2, def.slip] : [0]) {
    const spot = def.place?.(box, way, element, state) ?? stand(def, main, box, way);
    if (!spot) continue;
    spot[0] -= slip * way * HIGH * (SIDE[def.edge ?? main?.edge] || 1);
    const [x, y] = spot, [l, r] = way > 0 ? [left, right] : [right, left];
    if (x - l * HIGH < 4 || x + r * HIGH > innerWidth - 4 || y - up * HIGH < 2 || y + down * HIGH > innerHeight - 2) continue;
    const covered = inTheWay(spot, element);
    if (clear && covered > (def.covers ?? 3)) continue;
    const cost = covered * 40 + slip * 200 + Math.hypot(x - from[0], y - from[1]) * .1;
    if (!best || cost < best.cost) best = { name, def, element, way, spot, state, cost };
  }
  return best;
}
function stand(def, main, box, way) {
  const b = baseOf(main, def.base);
  if (!b) return null;
  const ax = SIDE[def.edge ?? main.edge], ay = EDGE[def.align ?? 'bottom'];
  return [box.left + (ax * way + 1) / 2 * box.width - way * (b[0] + ax * b[2] / 2 + (def.dx ?? 0)) * HIGH,
    box.top + (1 - ay) / 2 * box.height + (b[1] + ay * b[3] / 2 - (def.dy ?? 0)) * HIGH];
}

/** How long he is in the air for a way in pixels, in milliseconds. */
export const airTime = far => Math.round(clamp(200 + far * .42, 245, 620));

/** An element that follows the drawing: from its resting place by so many pixels, turned and scaled around one point. */
function mover(element, [ax, ay]) {
  const origin = `${(ax + 1) * 50}% ${(1 - ay) * 50}%`, REST = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, o: 1 };
  const frame = s => ({ translate: `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`, rotate: `${s.turn}deg`, scale: `${s.sx.toFixed(4)} ${s.sy.toFixed(4)}`, transformOrigin: origin, ...(s.o < 1 || now.o < 1 ? { opacity: s.o } : {}) });
  let now = REST, running;
  return {
    element, get now() { return now; },
    to(next, ms = 40) {
      const from = now;
      now = { ...REST, ...next };
      // Within one millisecond is at once: not one frame shows it where it was.
      const fresh = element.animate([frame(ms > 1 ? from : now), frame(now)], { duration: ms, easing: 'linear', fill: 'both' });
      running?.cancel(); running = fresh;
    },
    /** Back in its place, and nothing of this is left on it. */
    end(ms = 0) {
      const last = running, still = JSON.stringify(now) === JSON.stringify(REST);
      if (!last) return;
      running = null;
      if (!ms || still) { last.cancel(); return; }
      const back = element.animate([frame(now), frame(REST)], { duration: ms, easing: 'ease-out' });
      last.cancel();
      now = REST;
      return back;
    }
  };
}
/** What there is to know about the look of a menu. To read everything takes long if there are many elements in it. */
const LOOKS = ['display', 'box-sizing', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'width', 'height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top', 'border-right', 'border-bottom', 'border-left', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius', 'overflow-x', 'overflow-y',
  'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-items', 'align-self', 'justify-content', 'place-items', 'column-gap', 'row-gap', 'grid-template-columns', 'grid-column-start', 'grid-column-end',
  'background-color', 'background-image', 'box-shadow', 'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'text-decoration-line', 'white-space', 'text-overflow',
  'opacity', 'visibility', 'vertical-align', 'transform', 'list-style-type', 'fill', 'stroke', 'stroke-width'];
/**
 * A copy with the colours, the words and the size of an element, for what leaves its place. Nobody reads or presses it.
 * `names` are the properties that it takes along, if not all of them are needed.
 */
export function copyOf(element, names) {
  const copy = element.cloneNode(true), from = [element, ...element.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((one, i) => {
    const look = getComputedStyle(one);
    let css = '';
    for (const key of names ?? look) css += `${key}:${look.getPropertyValue(key)};`;
    to[i].style.cssText = css;
    for (const name of ['id', 'name', 'href', 'for']) to[i].removeAttribute(name);
    if (one.tagName === 'CANVAS') { try { to[i].width = one.width; to[i].height = one.height; to[i].getContext('2d').drawImage(one, 0, 0); } catch { /* a picture of another site */ } }
  });
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.style.cssText += `;position:absolute;left:0;top:0;margin:0;width:${element.offsetWidth}px;height:${element.offsetHeight}px;box-sizing:border-box;transition:none;animation:none;pointer-events:none;translate:none;rotate:none;scale:none`;
  return copy;
}
/** Invisible for as long as a copy of it is on its way, and still there for the pointer, the keyboard and a screen reader. */
const hidden = element => { const fade = element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }); return () => fade.cancel(); };

/** The outline of an arm along its joints in pixels, as thick as his is at the shoulder, elbow, wrist and finger tips. */
const limb = joints => joints.map(([x, y], i) => {
  const thick = [.046, .043, .036, .023].slice(-joints.length).map(r => r * HIGH), r = thick[i], ball = `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;
  if (!i) return ball;
  const [a, b] = joints[i - 1], q = thick[i - 1], far = Math.hypot(x - a, y - b) || 1, u = (y - b) / far, v = (a - x) / far;
  return ball + `M${a + u * q} ${b + v * q}L${x + u * r} ${y + v * r}L${x - u * r} ${y - v * r}L${a - u * q} ${b - v * q}z`;
}).join('');

/** The place of an element in the window without the movements that it is given here. */
function layout(element) {
  const parent = element.offsetParent;
  // What is fixed itself does not go with the page.
  if (!parent && element.isConnected && getComputedStyle(element).position === 'fixed') return [element.offsetLeft, element.offsetTop];
  if (!parent) { const r = (element.parentElement ?? element).getBoundingClientRect(); return [r.left, r.top]; }
  const r = parent.getBoundingClientRect(), page = parent === document.body || parent === document.documentElement;
  return [r.left + element.offsetLeft + parent.clientLeft - (page ? 0 : parent.scrollLeft), r.top + element.offsetTop + parent.clientTop - (page ? 0 : parent.scrollTop)];
}
/** The z-index of the panel or the header that it lies in, or 0. */
function highest(element) {
  let most = 0;
  for (let e = element; e && e !== document.body; e = e.parentElement) most = Math.max(most, parseInt(getComputedStyle(e).zIndex) || 0);
  return most;
}
/** Whether it stays in the window while the page moves. */
function stuck(element) {
  for (let e = element; e && e !== document.documentElement; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return true;
  return false;
}

/**
 * Sets up his place at an element. `figure` is the picture of him, `inline` that he stays where he is (in the chat), and
 * `lost` is called when the element is gone or he has left the window with it.
 *
 * T, which the movements above get:
 * - T.n, T.s: the picture and the scene (moves.js). T.ms: how long this picture stays. T.way, T.high: 1 or -1, his height in pixels.
 * - T.element, T.box: the real element, and where it was when he set off, in heights of him: { l, r, t, b, w, h }.
 * - T.gone: the element is not there any more (see `stays`).
 * - T.main, T.pieces[name]: what moves an element. `to({ x, y, turn, sx, sy, o }, ms)` in pixels of the screen.
 * - T.drawn(name): where the drawing has a piece (or 0 for the first) in this picture, as in pieces.json, and T.drawn(name, true) its resting place.
 * - T.track(n, i): the same for picture n of all of them. `i` counts the pieces, and 0 is the element itself.
 * - T.make(css, html, layer): something of its own, in the layer 'front' (before him), 'back' (behind him), 'over' or 'under'.
 *   The first two walk along with him, the other two stay with the element. T.at(thing, x, y, { turn, size, o }) puts its middle there.
 * - T.copy(element, layer, few): a copy of something, over its place. `few` is for one with many elements in it.
 * - T.x(x), T.y(y): the same place in pixels of a layer. T.window(x, y): in the window.
 * - T.cut(path): shows only this part of him (an SVG path in heights, [[x, y], …] lists), T.cut() all of him again.
 * - T.arms(line, …): what he holds in the layer 'over' lies behind these arms of his: [[x, y], …] from the shoulder or the
 *   elbow to the finger tips. T.arms() for none.
 * - T.shade(0 to 1): his shadow on the ground. T.later(ms, run): dropped when he leaves. T.leave(run): called when he does.
 * - T.magic: ring, heart, confetti (magic.js), for places in the window.
 */
export function open({ name, def, element, way, spot, state = {} }, { figure, shadow, inline = false, lost = () => {} }) {
  const dialog = element.closest('dialog'), fixed = !inline && stuck(element);
  const all = drawn[sourceOf(name)] ?? {}, H = inline ? figure.offsetHeight * 234 / 256 : HIGH;
  const layer = (parent, css = '') => { const e = document.createElement('span'); e.style.cssText = 'position:absolute;display:block;left:0;top:0;width:0;height:0;pointer-events:none;' + css; e.setAttribute('aria-hidden', 'true'); parent.append(e); return e; };
  const above = Math.max(989, def.above ?? highest(element) + 1);
  // Beside the edge of a phone he would make the page wider, and everything on it would move. So it ends for him where it ends.
  const pane = inline || dialog || fixed ? null : layer(document.body, `width:100%;overflow-x:clip;z-index:${above}`);
  const place = layer(inline ? figure.parentElement : dialog ?? pane ?? document.body, inline ? `left:50%;top:${247 / 2.56}%;z-index:1` : `position:${fixed ? 'fixed' : 'absolute'};z-index:${above}`);
  place.dataset.amrWork = name;
  place.dir = 'ltr';
  // In the chat the figure is not in here, so what belongs behind him has a place of its own before the figure.
  const behind = inline ? layer(figure.parentElement, `left:50%;top:${247 / 2.56}%`) : place;
  if (inline) figure.before(behind);
  const under = layer(behind), walker = layer(place), back = layer(inline ? behind : walker);
  const box = inline ? figure : layer(walker, `left:${-STAGE * 78 / 264}px;top:${-SOLE}px;width:${STAGE * 78 / 132}px;height:${STAGE}px`);
  const front = layer(walker), over = layer(place), layers = { under, back, front, over };
  if (inline) place.style.zIndex = '';
  else box.append(figure);

  const r = place.getBoundingClientRect(), origin = [r.left, r.top], scrolled = [scrollX, scrollY];
  const start = layout(element), size = [element.offsetWidth, element.offsetHeight], breadth = innerWidth;
  if (inline) spot = origin;
  let at = inline ? [0, 0] : [...spot], travelled = [0, 0], flight = null, waits = false, hides = false, stood = null, shifted = null, frame, closed = false, gone = false;
  const timers = new Set(), leaving = [], movers = [];
  let twin;
  /** The feet in the window while he works: where the element has gone he goes too. */
  function here() {
    if (inline) return [0, 0];
    if (!def.stays) return beside();
    if (!T.gone) {
      const [x, y] = element.isConnected && element.getClientRects().length ? beside() : [NaN], now = [x + scrollX, y + scrollY];
      if (!stood || Math.hypot(now[0] - stood[0], now[1] - stood[1]) < 60) stood = now;
      else {
        T.gone = true; T.main?.end();
        const from = [stood[0] - scrollX, stood[1] - scrollY], to = typeof def.stays === 'function' && def.stays(from, T);
        if (to) shifted = { by: [to[0] - from[0], to[1] - from[1]], began: performance.now() };
      }
    }
    const k = shifted ? clamp((performance.now() - shifted.began) / 120, 0, 1) : 0;
    return [stood[0] - scrollX + k * (shifted?.by[0] ?? 0), stood[1] - scrollY + k * (shifted?.by[1] ?? 0)];
  }
  function beside() {
    const now = layout(element), ax = SIDE[def.edge ?? all.pieces?.[0]?.edge] ?? 0, ay = EDGE[def.align ?? 'bottom'];
    const wider = def.place ? 0 : (element.offsetWidth - size[0]) * (ax * way + 1) / 2, higher = def.place ? 0 : (element.offsetHeight - size[1]) * (1 - ay) / 2;
    return [spot[0] + now[0] - start[0] + wider, spot[1] + now[1] - start[1] + higher];
  }
  function put([x, y], large = 1) {
    at = [x, y];
    const page = fixed || inline ? [0, 0] : [scrollX - scrolled[0], scrollY - scrolled[1]];
    place.style.translate = inline ? '' : `${(x - origin[0] + page[0]).toFixed(1)}px ${(y - origin[1] + page[1]).toFixed(1)}px`;
    walker.style.scale = large === 1 ? '' : large.toFixed(3);
  }
  const reach = () => { const r = inline ? place.getBoundingClientRect() : null, [x, y] = r ? [r.left, r.top] : at; return [x + travelled[0], y + travelled[1]]; };
  function follow() {
    if (closed) return;
    frame = requestAnimationFrame(follow);
    if (flight) {
      const mine = flight, { from, to, began, ms, high, grow, then, screened } = mine, t = clamp((performance.now() - began) / ms, 0, 1);
      const [ax, ay] = from(), [bx, by] = to(), up = high * 4 * t * (1 - t);
      put([ax + (bx - ax) * t, ay + (by - ay) * t - up], grow[0] + (grow[1] - grow[0]) * t);
      if (screened) { const e = (at[1] - screened.edge()) / H; if (screened.when(t)) T.cut([[-3, e], [3, e], [3, 3], [-3, 3]]); else T.cut(); }
      // At the end he waits in the air if his pictures are not that far yet.
      if (t < 1 || then?.() === false) return;
      if (flight === mine) flight = null;
      return;
    }
    if (inline || gone || waits) return;
    // There is no copy of what is gone before he begins, and a place that he has measured himself is not there any more when
    // the window is turned.
    if (!T.gone && !def.stays && (!element.isConnected || !element.offsetWidth && !element.getClientRects().length) ||
      def.copy && !T.n && !element.isConnected || def.place && innerWidth !== breadth) { gone = true; lost(false); return; }
    put(here());
    const [x, y] = reach();
    if (x < -20 || x > innerWidth + 20 || y < 10 || y > innerHeight + HIGH * .7) { gone = true; lost(true); }
  }

  const T = {
    name, def, element, way, high: H, n: 0, s: state, ms: 60, magic, inline,
    x: x => x * way * H, y: y => -y * H, track: (n, i = 0) => all.pieces?.[i]?.at[n - 1],
    window: (x, y) => [reach()[0] + x * way * H, reach()[1] - y * H],
    make(css, html = '', where = 'front') { const e = layer(layers[where], 'width:auto;height:auto;' + css); e.innerHTML = html; return e; },
    at(thing, x, y, { turn = 0, size = 1, o = 1 } = {}) {
      thing.style.translate = `calc(${T.x(x).toFixed(1)}px - 50%) calc(${T.y(y).toFixed(1)}px - 50%)`;
      thing.style.rotate = turn * way + 'deg'; thing.style.scale = size; thing.style.opacity = o;
    },
    cut(...shapes) {
      const [dx, dy] = inline ? [box.offsetWidth / 2, box.offsetHeight * 247 / 256] : [STAGE * 78 / 264, SOLE];
      box.style.clipPath = shapes.length ? `path('${shapes.map(points => 'M' + points.map(([x, y]) => `${(dx + x * way * H).toFixed(1)} ${(dy - y * H).toFixed(1)}`).join('L') + 'Z').join('')}')` : '';
    },
    arms(...arms) {
      const canvas = figure.querySelector('canvas');
      if (!arms.length || !canvas || inline) { if (twin) twin.style.display = 'none'; return; }
      // A second picture of him, of which only the arms are seen.
      twin ??= T.make(`left:${-STAGE * 78 / 264}px;top:${-SOLE}px;width:${STAGE * 78 / 132}px;height:${STAGE}px`, '<span><canvas></canvas></span>', 'over');
      const copy = twin.querySelector('canvas');
      copy.width = canvas.width; copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      copy.style.cssText = canvas.style.cssText;
      copy.parentElement.style.cssText = canvas.parentElement.style.cssText + ';filter:none';
      twin.style.display = 'block';
      over.append(twin);
      twin.style.clipPath = `path('${arms.map(arm => limb(arm.map(([x, y]) => [STAGE * 78 / 264 + x * way * H, SOLE - y * H]))).join('')}')`;
    },
    shade(o) { if (shadow) shadow.style.opacity = o === 1 ? '' : o; },
    later(ms, run) { const id = setTimeout(() => { timers.delete(id); run(); }, ms); timers.add(id); return id; },
    leave(run) { leaving.push(run); },
    copy(what, where = 'front', few = false) { const copy = copyOf(what, few ? LOOKS : undefined), r = what.getBoundingClientRect(), o = layers[where].getBoundingClientRect(); copy.style.left = r.left - o.left + 'px'; copy.style.top = r.top - o.top + 'px'; layers[where].append(copy); return copy; },
    hide(what) { const show = hidden(what); leaving.push(show); return show; },
    mover: (what, anchor = [0, 0]) => { const one = mover(what, anchor); movers.push(one); return one; }
  };
  const b0 = element.getBoundingClientRect(), rel = (x, y) => [(x - spot[0]) * way / H, (spot[1] - y) / H];
  { const [a, t] = rel(b0.left, b0.top), [c, b] = rel(b0.right, b0.bottom); T.box = { l: Math.min(a, c), r: Math.max(a, c), t, b, w: Math.abs(c - a), h: t - b }; }

  // The pieces of the drawing, and what on the page is moved like them.
  const pieces = (all.pieces ?? []).map((piece, i) => ({ ...piece, ...(i ? {} : { of: () => element, copy: def.copy, over: def.over, takes: def.takes, ratio: def.ratio, real: def.real, draw: def.draw, html: def.html }), ...def.pieces?.[piece.name], first: !i, base: baseOf(piece, def.pieces?.[piece.name]?.base ?? (i ? undefined : def.base)) }));
  T.pieces = {};
  T.drawn = (name, base) => { const p = pieces.find((p, i) => p.name === name || i === name); return base ? p?.base : p?.at[(def.picture?.(T.n) ?? T.n) - 1]; };
  function setUp() {
    const copied = new Map();
    for (const p of pieces) {
      if (p.real === false || p.none) continue;
      const anchor = [SIDE[p.side ?? (p.first ? def.edge : undefined) ?? p.edge] * way, EDGE[p.align ?? (p.first ? def.align : undefined) ?? 'bottom']];
      let what;
      if (p.draw !== undefined) {
        what = T.make(`width:${p.base[2] * H}px;height:${p.base[3] * H}px;box-sizing:border-box;left:${T.x(p.base[0]) - p.base[2] * H / 2}px;top:${T.y(p.base[1]) - p.base[3] * H / 2}px;${p.draw}`, typeof p.html === 'function' ? p.html(T) : p.html ?? '', p.over ?? p.front ? 'over' : 'under');
        p.size = [p.base[2] * H, p.base[3] * H];
      } else {
        const real = p.of?.(T);
        if (!real) continue;
        p.size = [real.offsetWidth || real.getBoundingClientRect().width, real.offsetHeight || real.getBoundingClientRect().height];
        if (p.copy || getComputedStyle(real).display === 'inline') { what = T.copy(real, p.over ?? p.front ? 'over' : 'under'); if (p.copy !== 'too') copied.set(real, [...copied.get(real) ?? [], what]); if (p.copy > 0) p.gives = real; } else what = real;
      }
      p.mover = T.mover(what, anchor); p.anchor = anchor; p.shown = p.draw === undefined;
      // What the site draws is not there before its first picture.
      if (!p.shown) p.mover.to({ o: 0 }, 1);
      T.pieces[p.name] = p.mover;
      if (p.first) T.main = p.mover;
      if (p.first && T.gone) p.mover = null;
    }
    // Only now, because there may be more than one copy of it.
    for (const [real, copies] of copied) {
      const show = T.hide(real);
      for (const p of pieces) if (p.gives === real) p.show = show;
      // A copy does not show that it has the focus, so whoever comes to it with the keyboard sees the real one again.
      const seen = () => { if (real.matches(':focus-visible')) { show(); for (const copy of copies) copy.style.visibility = 'hidden'; } };
      real.addEventListener('focus', seen);
      T.leave(() => real.removeEventListener('focus', seen));
    }
  }
  /** The real element goes on from where its copy is. */
  function giveBack(p) {
    const last = p.mover;
    p.mover = T.pieces[p.name] = T.mover(p.gives, p.anchor);
    if (p.first) T.main = p.mover;
    p.mover.to(last.now, 1);
    last.element.remove(); p.show(); p.gives = null;
  }
  /** How far the anchor of a piece has gone from its resting place, how it is turned, and how much of its size is left. */
  function where(p, q) {
    const [ax, ay] = [p.anchor[0] * way, p.anchor[1]], corner = ([x, y, w, h, turn]) => {
      const a = turn * Math.PI / 180, u = ax * w / 2, v = -ay * h / 2;
      return [x + u * Math.cos(a) - v * Math.sin(a), y - u * Math.sin(a) - v * Math.cos(a)];
    };
    const now = corner(q), rest = corner(p.base), b = p.base;
    const way2 = p.takes ? travelled : [0, 0];
    return { x: (p.first && def.flat ? 0 : (now[0] - rest[0]) * way * H) + way2[0], y: -(now[1] - rest[1]) * H + way2[1],
      // What is longer than its drawing turns less, so that its far end does not swing about.
      turn: q[4] * way * (p.ratio || p.turns ? 1 : Math.min(1, Math.max(b[2], b[3]) * H / Math.max(...p.size))),
      sx: p.ratio ? q[2] / b[2] : 1 + (q[2] - b[2]) * H / p.size[0], sy: p.ratio ? q[3] / b[3] : 1 + (q[3] - b[3]) * H / p.size[1], o: 1 };
  }
  /** One picture of the movement is on the screen: the element goes where the drawing has it. */
  function show(n, scene, ms) {
    if (closed) return;
    if (!T.n) { setUp(); def.begin?.(T, scene); }
    T.n = n; T.s = scene; T.ms = ms;
    const go = typeof def.go === 'function' ? def.go(n, T, scene) : def.go && n >= def.go.from && n <= def.go.to ? [def.go.x ?? 0, def.go.y ?? 0] : null;
    if (go) {
      travelled = [travelled[0] + go[0] * way * H, travelled[1] - go[1] * H];
      walker.style.translate = `${travelled[0].toFixed(1)}px ${travelled[1].toFixed(1)}px`;
      if (inline) figure.style.translate = back.style.translate = walker.style.translate;
    }
    const soon = Math.min(42, ms * .8);
    for (const p of pieces) {
      if (!p.mover || T.gone && p.first) continue;
      if (p.gives && p.copy !== true && n > p.copy) giveBack(p);
      const q = p.at[(sourceOf(name) === name ? n : def.picture(n)) - 1];
      if (!q) { p.mover.to({ ...p.mover.now, o: 0 }, 1); p.shown = false; continue; }
      p.mover.to(where(p, q), p.shown ? soon : 1);
      p.shown = true;
    }
    if (def.behind) screen(n);
    def.paint?.(T, n, scene);
  }
  // He stands behind it: nothing of him is seen below its upper edge, and only his bent fingers come over it.
  function screen(n) {
    const q = pieces[0].at[n - 1] || pieces[0].base, edge = T.box.t + (q[1] + q[3] / 2) - (pieces[0].base[1] + pieces[0].base[3] / 2);
    T.edge = edge;
    const lines = [[[-3, edge], [3, edge], [3, 3], [-3, 3]]];
    if (def.fingers !== false) for (const [x, y] of all.palms?.[n - 1] ?? []) if (Math.abs(y - edge) < .1) lines.push([[x - .06, edge + .001], [x + .06, edge + .001], [x + .06, edge - .045], [x - .06, edge - .045]]);
    T.cut(...lines);
  }

  try { def.start?.(T); } catch (error) { console.error(error); }
  frame = requestAnimationFrame(follow);
  return {
    T, name, way, def, spot,
    /** The picture he is on for amr-sprite.js. */
    show,
    feet: reach,
    /** Through the air in one bow from a place of the window to another. Both are asked for in every frame, because the page can move. */
    fly(from, to, ms, { grow = [1, 1], then } = {}) {
      travelled = [0, 0]; walker.style.translate = '';
      let screened, higher = 0;
      // If that is gone by now, nothing hides him any more.
      if (def.behind && (!hides || element.getClientRects().length)) {
        // He goes over its upper edge before he is behind it, and is gone at the end. On his way back it is the other way round.
        const edge = () => element.getBoundingClientRect().top, down = place => () => [place()[0], edge() + HIGH * (def.behind === true ? 1.2 : def.behind)], t = .7;
        if (hides) from = down(from); else to = down(to);
        screened = { edge, when: hides ? now => now < 1 - t : now => now > t };
        const [[, y0], [, y1]] = [from(), to()], k = hides ? 1 - t : t;
        higher = (y0 + (y1 - y0) * k - edge() + 6) / (4 * k * (1 - k));
        hides = !hides;
      }
      const [ax, ay] = from(), [bx, by] = to();
      waits = false;
      flight = { from, to, ms, grow, then, screened, began: performance.now(), high: Math.max(higher, clamp(26 + Math.abs(bx - ax) * .16, 30, 120) + Math.max(0, (ay - by) * .08)) };
      put(from(), grow[0]);
    },
    /** To the element, wherever it is by then. */
    here,
    /** Puts him somewhere in the window. With `still` he stays there until he flies, and otherwise he follows the element. */
    put(spot, large, still = false) { waits = still; travelled = [0, 0]; walker.style.translate = ''; put(spot, large); },
    /** He lets go of everything. What he moved goes back to its place, at once or in a moment. */
    release(ms = 0) {
      for (const id of timers) clearTimeout(id);
      timers.clear();
      try { if (T.n) def.end?.(T); } catch (error) { console.error(error); }
      for (const one of movers) one.end(ms);
      for (const run of leaving.splice(0)) run();
      box.style.clipPath = '';
      if (inline) figure.style.translate = '';
      T.shade(1);
      for (const e of [under, back, front, over]) e.replaceChildren();
      twin = undefined;
      pieces.length = 0;
      T.n = 0;
    },
    close() {
      if (closed) return;
      this.release();
      closed = true;
      cancelAnimationFrame(frame);
      place.remove();
      pane?.remove();
      behind.remove();
    }
  };
}
