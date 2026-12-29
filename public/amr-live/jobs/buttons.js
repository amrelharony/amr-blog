/** How bright a colour of the page is, from 0 to 1. Without a ground of its own the button is as bright as the page. */
function light(element) {
  for (let e = element; e; e = e.parentElement) {
    const [r, g, b, a = 1] = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    if (a > .5) return (r * .3 + g * .59 + b * .11) / 255;
  }
  return 1;
}
/** Dust and a ring under his soles. */
function lands(T, strong = 1) {
  const at = T.window(0, 0);
  T.magic.dust(...at, T.high * .34 * strong, strong);
  for (const x of [-.1, .1]) T.magic.ring(...T.window(x, 0), T.high * .36 * strong, .75 * strong);
}

/** His own picture in the shining button: turned round at its end, and only as far as the button goes. */
function mirror(T) {
  const his = T.pane.closest('[data-amr-work]').querySelector('.amr-sprite canvas');
  if (!his) return;
  T.later(20, () => {
    const [box, him] = [T.pane, his].map(e => e.getBoundingClientRect()), axis = T.way > 0 ? box.right - .02 * T.high : box.left + .02 * T.high;
    const twin = T.twin = document.createElement('canvas');
    twin.width = his.width; twin.height = his.height;
    twin.getContext('2d').drawImage(his, 0, 0);
    twin.style.cssText = `position:absolute;opacity:.5;scale:-1 1;width:${him.width}px;height:${him.height}px;left:${2 * axis - him.right - box.left}px;top:${him.top - box.top + .15 * T.high}px`;
    T.pane.prepend(twin);
  });
}

// The articles that his jump loads: they come where the button was, and he stands on the first of them.
const rows = () => [...document.querySelectorAll('main .lb-card-grid > *')];
const near = one => { const { top, bottom } = one.getBoundingClientRect(); return bottom > -40 && top < innerHeight + 40; };
/** How far his soles are below the resting edge in every picture of the stamping, in heights of him. */
const DIPS = [0, 0, 0, -.056, -.122, -.03, .075, -.05, .034, -.014, -.03, -.095, .045, -.056, .034, -.022, .01, 0, 0, -.03, .012, 0, 0, 0];
const TIPS = [0, 0, 0, .7, 1.6, .4, -1.1, .7, -.5, .2, .5, 1.5, -1.3, 1.3, -.9, .5, -.2, .1, 0, .4, -.2, 0, 0, 0];
/** The card under him gives way like the button did, and the ones around it feel it a little later and less. */
function quake(T, n) {
  T.moved ??= new Map();
  const cards = rows(), first = cards.indexOf(T.card);
  if (first < 0) return;
  for (const [step, share] of [[0, 1], [-1, .3], [1, .42], [2, .2]]) {
    const card = cards[first + step];
    if (!card || !near(card)) continue;
    if (!T.moved.has(card)) T.moved.set(card, { mover: T.mover(card), box: card.getBoundingClientRect() });
    const { mover, box } = T.moved.get(card), m = n - 1 - Math.abs(step);
    const turn = step ? 0 : TIPS[m] * Math.min(1, 6.3 * T.high / box.width), arm = Math.abs(T.window(0, 0)[0] - box.left - box.width / 2);
    // His end goes down by what the turn does, and the rest of the way the whole card goes.
    mover.to({ y: -(DIPS[m] ?? 0) * T.high * share - Math.sin(turn * Math.PI / 180) * arm, turn: turn * T.way }, Math.min(42, T.ms * .8));
  }
}
/** The cards come in from below, one after the other. They are there from the first moment, only not yet in their place. */
function comeIn(T, cards, ways, options) {
  cards.filter(near).slice(0, 5).forEach((card, i) => {
    const run = card.animate(ways, { duration: 420, delay: i * 80, easing: 'ease-out', fill: 'backwards', ...options });
    T.leave(() => run.cancel());
  });
}

export const jobs = {
  // He pushes along for as long as it is held down. Drops fly from his forehead when it is hardest, and it throws him off.
  press: {
    // The real button stays where the pointer holds it, or letting go beside the pressed one would be no click.
    align: 'top', copy: 16, room: [.5, .5, 1.1, .05], fits: (element, box) => box.height >= 40,
    begin(T) {
      T.drops = [0, 1, 2].map(() => T.make('width:5px;height:8px;border-radius:50% 50% 50% 50%/70% 70% 40% 40%;background:linear-gradient(#eefaff,#86c5dd);box-shadow:0 0 0 .5px #4d93ad99;opacity:0'));
    },
    paint(T, n) {
      const k = n - 11, on = k >= 0 && k < 4;
      T.drops.forEach((drop, i) => {
        const [x, y, u, v] = [[-.2, .66, -.09, .02], [-.1, .74, -.03, .07], [.03, .7, .08, .04]][i];
        T.at(drop, x + u * k, y + v * k - .035 * k * k, { turn: [-60, -15, 50][i], size: 1 - k * .12, o: on ? [.95, 1, .8, .4][k] : 0 });
      });
      if (n === 17) T.magic.ring(...T.window(-.2, .42), T.high * .6, .8);
      if (n === 18) T.magic.dust(...T.window(0, 0), T.high * .24, .7);
    }
  },
  // He jumps on it together with the visitor. The button is wide, so he stands on its right end.
  stomp: {
    align: 'top', joins: 6, lands: 4, room: [.45, .3, 1.45, .35], then: 'hopoff',
    stays([x, y], T) {
      T.card = rows().find(card => { const box = card.getBoundingClientRect(); return Math.abs(box.top - y) < 60 && box.left < x && box.right > x; });
      return T.card && [x, T.card.getBoundingClientRect().top];
    },
    // From when he sets off, because the articles may be here before him. His bow waits for them while the button is loading.
    start(T) {
      const list = document.querySelector('main .lb-card-grid'), look = () => { T.s.waits = !T.gone && T.element.isConnected && T.element.disabled; };
      const watch = new MutationObserver(told => {
        look();
        const fresh = told.flatMap(({ target, addedNodes }) => target === list ? [...addedNodes] : []);
        // The first one comes under his soles, so it only fades in.
        if (fresh.length) { comeIn(T, fresh.slice(0, 1), [{ opacity: .4 }, { opacity: 1 }]); comeIn(T, fresh.slice(1), [{ translate: '0 26px', opacity: 0 }, { translate: '0 0', opacity: 1 }]); }
      });
      if (list) watch.observe(list, { childList: true });
      if (T.element.parentElement) watch.observe(T.element.parentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
      T.leave(() => watch.disconnect());
    },
    begin(T, scene) { scene.waits = !T.gone && T.element.isConnected && T.element.disabled; },
    paint(T, n) {
      if (n === 4 || n === 11) lands(T, n === 4 ? 1 : .65);
      if (T.gone) quake(T, n);
      // He throws up his arms, and the new ones below him jump for joy.
      if (n === 19 && T.card) comeIn(T, rows().slice(rows().indexOf(T.card) + 1), [{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }, { translate: '0 -4px' }, { translate: '0 0' }], { composite: 'add' });
    }
  },
  // He looks around from there for a while, so he may hide nothing.
  land: { align: 'top', joins: 6, lands: 4, covers: 0, room: [.45, .3, 1.2, .35], then: 'hopoff', rests: 8000, paint(T, n) { if (n === 4) lands(T, .8); } },
  hopoff: { align: 'top', leaves: 8, flies: 9, room: [.3, .3, 1.25, .35], paint(T, n) { if (n === 8) T.magic.dust(...T.window(0, 0), T.high * .28, .8); } },
  // He breathes on it, wipes the mist away, and then it shines so much that he sees himself in it.
  polish: {
    align: 'top', room: [.45, .5, 1.02, .05],
    begin(T) {
      const { element, box, way, high: H } = T, look = getComputedStyle(element), dull = light(element) > .86;
      const [mist, gleam] = dull ? ['color-mix(in srgb,var(--sub,#506465) 34%,transparent)', 'color-mix(in srgb,var(--accent,#006b61) 22%,transparent)'] : ['rgb(255 255 255/.8)', 'rgb(255 255 255/.62)'];
      // A pane as large as the button lies on it and goes along with it, and he stands before it.
      const pane = T.pane = T.make(`left:${way > 0 ? T.x(box.l) : T.x(box.r)}px;top:${T.y(box.t)}px;width:${box.w * H}px;height:${box.h * H}px;border-radius:${look.borderRadius};overflow:hidden`, '', 'under');
      const part = css => { const e = document.createElement('i'); e.style.cssText = 'position:absolute;display:block;opacity:0;' + css; pane.append(e); return e; };
      T.gloss = part(`inset:0;background:linear-gradient(${gleam},transparent 62%)`);
      T.mist = part(`${way > 0 ? 'right' : 'left'}:${.01 * H}px;top:${-.07 * H}px;width:${.36 * H}px;height:${.28 * H}px;background:radial-gradient(closest-side,${mist},transparent)`);
      T.glint = part(`top:0;bottom:0;left:0;width:${Math.min(.5, box.w * .3) * H}px;background:linear-gradient(100deg,transparent,${gleam} 40%,${gleam} 60%,transparent)`);
      T.star = T.make(`width:${.16 * H}px;height:${.16 * H}px;opacity:0`, '<svg viewBox="-10 -10 20 20" width="100%" height="100%" style="display:block"><path d="M0-10Q1-1 10 0 1 1 0 10-1 1-10 0-1-1 0-10Z" fill="#ffd97a" stroke="#fff" stroke-width=".8"/></svg>', 'under');
      T.skin = T.mover(pane, [way, 1]);
    },
    paint(T, n) {
      T.skin.to(T.main.now, Math.min(42, T.ms * .8));
      T.mist.style.opacity = T.s.rounds ? 0 : { 5: .4, 6: 1, 7: .95, 8: .8, 9: .6, 10: .4, 11: .25, 12: .1 }[n] ?? 0;
      T.gloss.style.opacity = { 17: .3, 18: .7, 19: .8, 20: .7, 21: .6, 22: .45, 23: .3 }[n] ?? 0;
      T.at(T.star, T.box.r - .2, T.box.t - .02, { turn: { 18: -10, 19: 14 }[n] ?? 0, size: { 17: .3, 18: 1, 19: .75 }[n] ?? .3, o: { 18: 1, 19: .95 }[n] ?? 0 });
      if (n === 18) mirror(T);
      if (T.twin) { T.twin.style.opacity = { 18: .5, 19: .55, 20: .25 }[n] ?? 0; T.twin.style.translate = `0 ${({ 19: .12, 20: .3 }[n] ?? 0) * T.high}px`; }
      // The light runs over all of it, away from him.
      if (n === 20) {
        const far = T.box.w * T.high, wide = T.glint.offsetWidth, [a, b] = T.way > 0 ? [far, -wide] : [-wide, far];
        T.glint.animate([{ translate: a + 'px 0', opacity: 1 }, { translate: b + 'px 0', opacity: 1 }], { duration: 620, easing: 'ease-in-out' });
      }
    }
  },
  // His hand slips off, and he hangs on the button. Nothing is needed for it but a little dust.
  lean: { align: 'top', copy: true, room: [.45, .5, 1.02, .05], paint(T, n) { if (n === 11) T.magic.dust(...T.window(.06, 0), T.high * .22, .6); } }
};
