const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Warm light, as in the rings of magic.js. It is the same by day and by night. */
const WARM = '255 206 92';
/** The dust of the page is a little darker than the page itself, in every theme. */
const DUST = 'border-radius:50%;filter:blur(1.2px);background:color-mix(in srgb, var(--sub) 48%, var(--bg));opacity:0;';

/** How many of these places in the window show words, a picture or something to press that is not part of the element. */
const taken = (points, element) => points.filter(([x, y]) => {
  const at = document.elementsFromPoint(x, y).find(e => !e.closest('.amr-launcher,[data-amr-work]'));
  return at && !at.contains(element) && !element.contains(at) &&
    (at.matches('canvas,img,video,button,input,textarea,select,svg,i') || [...at.childNodes].some(node => node.nodeType === 3 && node.data.trim()));
}).length;
/**
 * How far a door is open, in radians, whose free edge is seen `gap` of its width nearer to the hinge. It opens towards
 * the reader, so at first this edge goes a little outward.
 */
const NEAR = .16;
function opened(gap) {
  let low = Math.asin(NEAR), high = 1.5;
  for (let i = 0; i < 24; i++) { const a = (low + high) / 2; if (Math.cos(a) / (1 - NEAR * Math.sin(a)) > 1 - gap) low = a; else high = a; }
  return low;
}
const freeEdge = (T, n) => { const [x, , width] = T.track(n); return x + width / 2; };
/** How high he holds the bar above his soles while he pushes the lines apart (the lower edge of it in pieces.json). */
const LOW = [.72, .725, .69, .736, .796, .86, .765, .865, .933, .993, .937, .953, .925, .947, .93, .954, .865, 1.046, 1.015, 1.021, 1.021, 1.042, 1.013, 1.021];
const low = n => LOW[n - 1];
/** The picture in which he leaps with his arms up, and lets go of the lines. */
const LEAPS = 18;
/** Wide open, for whoever has pressed the card. */
const WIDE = 1.34;

export const jobs = {
  // The picture of a card is a door. It turns around its far edge, so the words of the card can still be read. Behind it
  // is warm light with the first words of the article. A press opens it wide, and then the page itself takes over.
  door: {
    real: false, room: [.5, .48, 1.05, .05],
    begin(T) {
      const { element, way, high } = T, box = element.getBoundingClientRect(), card = element.closest('a') ?? element, frame = card.getBoundingClientRect();
      const [x, y] = T.window(0, 0), left = box.left - x, top = box.top - y, round = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
      // Where the picture lies in a corner of the card it is as round as the card.
      const at = [[box.left - frame.left, box.top - frame.top], [frame.right - box.right, box.top - frame.top], [frame.right - box.right, frame.bottom - box.bottom], [box.left - frame.left, frame.bottom - box.bottom]];
      const corners = at.map(([a, b]) => a < 3 && b < 3 ? `${Math.max(0, round - 1)}px` : '0').join(' '), side = way > 0 ? 'right' : 'left', back = way > 0 ? 'left' : 'right';
      T.wide = box.width;
      T.ray = T.make(`left:${way > 0 ? left + box.width : left - high * 1.15}px;top:${top - high * .1}px;width:${high * 1.15}px;height:${box.height + high * .2}px;opacity:0;filter:blur(2px);
        background:linear-gradient(to ${side},rgb(${WARM} / .55),rgb(${WARM} / .16) 55%,transparent);clip-path:polygon(${way > 0 ? '0 9%,100% 0,100% 100%,0 91%' : '100% 9%,0 0,0 100%,100% 91%'})`, '', 'under');
      T.room = T.make(`left:${left}px;top:${top}px;width:${box.width}px;height:${box.height}px;box-sizing:border-box;overflow:hidden;visibility:hidden;border-radius:${corners};
        background:radial-gradient(ellipse at ${way > 0 ? 82 : 18}% 45%,#fffdf4 0,#fff1c4 34%,rgb(${WARM}) 100%);box-shadow:inset 0 0 14px rgb(140 90 10 / .35);
        padding:${Math.min(18, box.height * .09)}px 14px;font:400 17px/1.42 var(--fb-serif);color:#3d2c10;text-align:start`, '<span style="display:block"></span>', 'under');
      const words = card.querySelector('[class*=excerpt],[class*=snippet]')?.textContent || card.querySelector('[class*=title]')?.textContent || '';
      Object.assign(T.room.firstChild, { textContent: words, dir: 'auto' });
      T.room.firstChild.style.maxWidth = Math.min(420, box.width - 28) + 'px';
      // Beside a wide picture the words stand where the door opens.
      if (way > 0) T.room.firstChild.style.cssText += ';width:fit-content;margin-inline-start:auto;text-align:end';
      T.leaf = T.copy(element, 'under');
      T.leaf.style.borderRadius = corners;
      T.leaf.style.transformOrigin = `${back} 60%`;
      T.hide(element);
      T.dust = [...Array(7)].map((_, i) => T.make(`${DUST}width:${7 + i % 3 * 4}px;height:${7 + i % 3 * 4}px`, '', 'under'));
    },
    paint(T, n, scene) {
      const wide = scene.pressed && n > 11 && n < 17, gap = freeEdge(T, 1) - freeEdge(T, n), share = gap * T.high / T.wide, a = wide ? WIDE : gap > .03 ? opened(share) : 0, ms = wide ? 460 : n === 17 && T.was ? 180 : Math.min(42, T.ms * .8);
      const light = Math.min(1, a / .55);
      T.was = wide;
      T.leaf.style.transition = `transform ${ms}ms ${wide ? 'cubic-bezier(.3,.7,.3,1)' : 'linear'}, box-shadow ${ms}ms`;
      // While it only creaks, and when it trembles at the end, it gives a little to him.
      T.leaf.style.transform = a ? `perspective(${(T.wide / NEAR).toFixed(0)}px) rotateY(${(a * T.way * -1).toFixed(4)}rad)` : `scaleX(${(1 - share).toFixed(4)})`;
      T.leaf.style.boxShadow = a > .05 ? `${-6 * T.way}px 8px 22px rgb(40 25 0 / .28)` : '';
      T.room.style.visibility = a ? 'visible' : 'hidden';
      T.ray.style.transition = `opacity ${ms}ms`;
      T.ray.style.opacity = light;
      T.dust.forEach((one, i) => {
        const k = n - 20, high = T.box.b + (i + .5) / 7 * T.box.h;
        T.at(one, -.17 + (.04 + .07 * k) * (1 + i % 3 * .5), high + .03 * k, { size: 1 + .5 * k, o: k < 0 || k > 2 ? 0 : [.9, .5, .2][k] });
      });
    }
  },
  // He stands on the upper edge of a card as on a line. Only its height follows him, and it tips around his feet.
  rope: {
    real: false, align: 'top', room: [.62, .62, 1.12, .05],
    // He sets off a little behind the pointer, and has at least one stride in front of him.
    place(box, way, element, { to = box.left + box.width / 2 }) {
      const H = 121, x = clamp(to + way * H * .55, box.left + H * (way > 0 ? .8 : .4), box.right - H * (way > 0 ? .4 : .8));
      return box.width > H * 1.6 && [x, box.top + 1];
    },
    begin(T) {
      const box = T.element.getBoundingClientRect();
      T.from = T.window(0, 0)[0];
      T.line = T.mover(T.element, [(T.from - box.left) / box.width * 2 - 1, 1]);
    },
    go(n, T, scene) {
      if (n < 5 || n > 16) return null;
      // On he goes until he is at the pointer, or where the card ends.
      if (n === 5) {
        const [x] = T.window(0, 0), box = T.element.getBoundingClientRect(), left = T.way > 0 ? x - box.left : box.right - x, far = ((scene.to ?? x) - x) * -T.way;
        scene.left = Math.min(far, left - T.high * .4) > T.high * .5 ? 2 : 1;
      }
      return [-.028, 0];
    },
    paint(T, n) {
      const [, y, width, , tilt] = T.track(n), turn = tilt * T.way * Math.min(1, width * T.high / T.element.offsetWidth);
      // It tips around the place where he came down, so where he is by now it is a little higher or lower.
      T.line.to({ y: -(y - T.track(1)[1]) * T.high - Math.sin(turn * Math.PI / 180) * (T.window(0, 0)[0] - T.from), turn }, Math.min(42, T.ms * .8));
    }
  },
  // He is behind the card and looks over its upper edge, where he hides the fewest words.
  over: {
    align: 'top', edge: 'r', behind: true, joins: 8, leaves: 5, room: [.4, .4, .48, -.55],
    place(box, way, element) {
      const H = 121, y = box.top;
      let best = null;
      for (const share of [.72, .5, .86, .3]) {
        const x = clamp(box.left + box.width * (way > 0 ? share : 1 - share), box.left + H * .45, box.right - H * .45);
        const count = taken([.06, .2, .36].flatMap(up => [-.22, 0, .22].map(side => [x + side * H, y - up * H])), element);
        if (!best || count < best.count) best = { x, count };
      }
      return best.count < 3 && [best.x, y + .6 * H];
    }
  },
  // His hands are on the end of the card. When it is pressed he walks it off, and it slides on alone and is gone.
  push: {
    // Always to the left. Out of the right edge of the window the card would make the page wider.
    way: 1, align: 'bottom', takes: true, room: [.4, .45, 1.02, .05],
    go: { from: 7, to: 14, x: -.081 },
    paint(T, n) {
      if (n !== 18) return;
      const fade = T.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
      T.leave(() => { fade.cancel(); T.away = true; });
    },
    // The next page was not there in time, so the card comes in again from the other side.
    end(T) {
      if (T.n > 17) T.element.animate([{ translate: `${40 * T.way}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: 'ease-out' });
    }
  },
  // He pushes the bar and the line below it apart, and the text comes out between them. The section is open from the
  // beginning. For two or three seconds it is only shown as high as he holds it, which is more than anyone reads by then,
  // and all of it at once if somebody wants to go on.
  lift: {
    real: false, pieces: { text: { none: true } }, room: [.42, .42, 1.3, .4],
    fits: element => element.open && element.lastElementChild.getBoundingClientRect().bottom - element.querySelector('summary').getBoundingClientRect().bottom > 118,
    // In the empty space beside the text, never on a word.
    place(box, way, element) {
      const H = 121, bar = element.querySelector('summary').getBoundingClientRect(), range = document.createRange();
      range.selectNodeContents(element);
      const lines = [...range.getClientRects()].filter(line => line.width > 2 && line.bottom > bar.bottom + 2 && line.top < bar.bottom + H * 1.1 && line.width < box.width - 1);
      const text = way > 0 ? Math.max(...lines.map(line => line.right)) : Math.min(...lines.map(line => line.left));
      return Number.isFinite(text) && [text + way * H * .46, bar.bottom + low(1) * H];
    },
    start(T) {
      const { element, high } = T, bar = element.querySelector('summary').getBoundingClientRect(), head = bar.bottom - element.getBoundingClientRect().top;
      // Where the text goes on below his line it fades out, so that no word is cut in half.
      const shown = height => ({ height: height + 'px', boxSizing: 'border-box', overflow: 'clip', maskImage: 'linear-gradient(#000 calc(100% - 30px), transparent calc(100% - 6px))' });
      let held;
      T.hold = (gap, ms) => {
        const from = held ? T.held : element.offsetHeight, next = T.held = Math.round(head + gap * high);
        const fresh = element.animate([shown(from), shown(next)], { duration: ms, fill: 'both' });
        held?.cancel(); held = fresh;
      };
      T.free = () => {
        if (!held) return;
        const from = element.offsetHeight;
        held.cancel(); held = null;
        element.animate([shown(from), shown(element.offsetHeight)], { duration: 260, easing: 'ease-out' });
      };
      T.leave(T.free);
      // Somebody comes to a link in it with the keyboard, or presses something there.
      const read = event => { if (!T.freed && !event.target.closest('summary')) { T.freed = true; T.free(); } };
      for (const type of ['focusin', 'pointerdown']) { element.addEventListener(type, read); T.leave(() => element.removeEventListener(type, read)); }
      // The errand has held it like this since the press (components/errands/cards.ts).
      const until = element.getAnimations();
      T.hold(low(1), 1);
      for (const one of until) one.cancel();
    },
    begin(T) {
      // The two lines that he has between his hands and his shoes.
      const [x] = T.window(0, 0), box = T.element.getBoundingClientRect(), left = Math.min(box.left, x - T.high * .42), right = Math.max(box.right, x + T.high * .42);
      const css = `left:${left - x}px;width:${right - left}px;height:2px;border-radius:2px;background:var(--accent);transition:opacity .2s;opacity:0;`;
      T.lines = [T.make(css, '', 'under'), T.make(css, '', 'back')];
      T.lines[1].style.top = '0px';
    },
    // The bar stays where it is, and he goes down with the line under his shoes.
    go(n, T) { const before = T.low ?? low(1); T.low = low(n); return [0, before - T.low]; },
    paint(T, n, scene) {
      T.lines[0].style.top = -low(1) * T.high - 1 + 'px';
      for (const line of T.lines) line.style.opacity = n < LEAPS && !T.freed ? .75 : 0;
      // With his last leap all of the text springs open. Whoever scrolls or presses wants to read on, and does not wait for it.
      if (!T.freed) { if (scene.over || n >= LEAPS) { T.freed = true; T.free(); } else T.hold(low(n), Math.min(42, T.ms * .8)); }
      if (n === LEAPS) T.magic.ring(...T.window(0, low(n)), 34, .6);
    }
  },
  // He rolls the corner up like a carpet. The picture itself stays as it is. What lies under it and the roll of paper are
  // drawn over it, behind him. In the dark somebody looks back at him.
  corner: {
    real: false, room: [.5, .38, 1.05, .04],
    begin(T) {
      const paper = (share, ink) => `<stop offset="${share}" style="stop-color:color-mix(in srgb, #fffaf0 ${ink}%, #7d7358)"/>`;
      T.sheet = T.make('', `<svg width="1" height="1" style="overflow:visible;display:block"><defs><linearGradient id="amr-roll" gradientUnits="userSpaceOnUse">${paper(0, 10)}${paper(.22, 68)}${paper(.55, 100)}${paper(.8, 86)}${paper(1, 45)}</linearGradient>
        <radialGradient id="amr-under" cx=".75" cy=".8" r="1"><stop offset="0" stop-color="#071614"/><stop offset="1" stop-color="#12413a"/></radialGradient></defs>
        <path data-dark fill="url(#amr-under)"/><g data-eyes></g><path data-shade fill="#00261f" opacity=".22" style="filter:blur(5px)"/><path data-roll fill="url(#amr-roll)" stroke="#8d8468" stroke-width=".8"/><g data-end fill="none" stroke="#8d8468"></g></svg>`, 'under');
      T.round = Math.min(18, parseFloat(getComputedStyle(T.element).borderBottomRightRadius) || 0) + 1;
      T.dust = [...Array(10)].map((_, i) => T.make(`${DUST}width:${8 + i % 3 * 4}px;height:${8 + i % 3 * 4}px`, '', i % 2 ? 'front' : 'under'));
    },
    paint(T, n) {
      const { way, high: H } = T, part = name => T.sheet.querySelector(`[data-${name}]`), all = -T.track(n)[4] * Math.PI / 180, rise = Math.sin(all);
      // After the bang only the very corner stands up by itself.
      const small = n > 18, end = .02, begin = end - (small ? .42 : 1), a = small ? Math.atan(rise / .42) : all, open = rise > .008;
      T.sheet.style.visibility = open ? '' : 'hidden';
      if (open) {
        const [c, s] = [Math.cos(a), Math.sin(a)], wide = end - begin, thick = small ? .022 : .014 + .052 * Math.sqrt(s), long = wide / c + .035;
        const at = (x, y) => `${T.x(x).toFixed(1)} ${T.y(y).toFixed(1)}`, along = (t, out) => [begin + t * c - out * s, t * s + out * c];
        const bulge = t => thick * Math.min(1, .12 + 1.5 * Math.sqrt(Math.max(0, t / long))), steps = [0, .1, .2, .35, .5, .7, .85, 1].map(v => v * long);
        const tube = k => 'M' + steps.map(t => at(...along(t, bulge(t) * 2 * k))).join('L') + 'L' + steps.toReversed().map(t => at(...along(t, -bulge(t) * .25))).join('L') + 'Z';
        const r = T.round / H;
        part('dark').setAttribute('d', `M${at(begin, 0)}L${at(end - r, 0)}Q${at(end, 0)} ${at(end, r)}L${at(end, Math.max(r, Math.tan(a) * wide))}Z`);
        part('roll').setAttribute('d', tube(.9));
        part('shade').setAttribute('d', tube(1.5));
        const light = T.sheet.querySelector('#amr-roll'), [from, to] = [along(.9 * long, -.25 * thick), along(.9 * long, 1.8 * thick)];
        for (const [key, value] of Object.entries({ x1: T.x(from[0]), y1: T.y(from[1]), x2: T.x(to[0]), y2: T.y(to[1]) })) light.setAttribute(key, value);
        const [u, v] = along(long, .78 * thick), [cx, cy] = [T.x(u), T.y(v)];
        part('end').innerHTML = [1, .66, .34].map((k, i) => `<ellipse cx="${cx}" cy="${cy}" rx="${.42 * thick * k * H}" ry="${1.02 * thick * k * H}" transform="rotate(${-a * way * 180 / Math.PI} ${cx} ${cy})"${i ? '' : ' fill="#e9dfc2"'}/>`).join('');
        // Two small eyes. They grow wide when they see him, and close again.
        const wideOpen = [1, 1.35, 1.35, .35][n - 12] ?? 0;
        part('eyes').innerHTML = wideOpen ? [-.4, -.33].map(x => `<ellipse cx="${T.x(x)}" cy="${T.y(.135)}" rx="3.6" ry="${3.9 * wideOpen}" fill="#fff"/><circle cx="${T.x(x) + 1.3 * way}" cy="${T.y(.14)}" r="${Math.min(1.7, 3.4 * wideOpen)}" fill="#071614"/>`).join('') : '';
      }
      T.dust.forEach((one, i) => {
        const k = n - 18, side = i % 2 ? 1 : -1, far = i >> 1;
        T.at(one, (side > 0 ? .08 : -.28) + side * (.05 + .055 * far) * (1 + .45 * k) - .05 * k, .02 + .035 * (far % 3) + (.05 + .03 * (far % 2)) * k, { size: 1.05 + .4 * k, o: k < 0 || k > 3 ? 0 : [.9, .55, .3, .12][k] });
      });
    }
  }
};
