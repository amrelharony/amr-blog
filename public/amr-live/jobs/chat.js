// In the window "Ask Amr" he stands beside the conversation and is four times as large as on the page. He keeps his
// place, so these movements have no leap, and what he works at is the window itself or a question in it.

/** From the middle of his feet to the edge of the window beside him, as it was drawn, in heights of him. */
const EDGE = .445;
const own = { hops: false, edge: 'l' };

/**
 * The window lies in one box with him, so its parts are moved one by one, all like the panel behind them. On a low
 * screen he is smaller and stands a little further from it: `gap` is what is missing then.
 */
function open(T) {
  const sheet = T.element.closest('.amr-sheet'), panel = sheet.querySelector('.amr-panel'), pivot = T.element.getBoundingClientRect();
  T.tile = sheet.querySelector('.amr-tile');
  T.wide = !!panel.offsetWidth;
  T.gap = T.wide ? (panel.offsetLeft - T.tile.offsetLeft - T.tile.offsetWidth / 2) / T.high - EDGE : 0;
  T.parts = T.element !== panel ? [] : [...sheet.querySelectorAll('.amr-top > :not(.amr-tile), .amr-scroll, .amr-status')].flatMap(part => {
    const r = part.getBoundingClientRect();
    return r.width && r.height ? [T.mover(part, [2 * (pivot.left - r.left) / r.width - 1, 1 - 2 * (pivot.bottom - r.top) / r.height])] : [];
  });
  T.leave(() => T.ground?.cancel());
}
const along = T => { for (const part of T.parts) part.to(T.main.now, Math.min(42, T.ms * .8)); };
/** Puts him so far from his place, with the shadow that the window draws under him. */
function step(T, x, y = 0) {
  const by = [x - (T.far?.[0] ?? 0), y - (T.far?.[1] ?? 0)];
  if (!by[0] && !by[1]) return null;
  T.far = [x, y];
  T.ground?.cancel();
  const under = { backgroundPosition: `${x * T.high}px ${-y * T.high}px, 0 0`, backgroundRepeat: 'no-repeat' };
  T.ground = T.wide ? T.tile.animate([under, under], { duration: 1, fill: 'both' }) : null;
  return by;
}

/** He presses a question together with the visitor. `finger` is how high the tip of it is, and `first` the first picture. */
const press = (first, finger) => ({
  ...own, source: 'chattap', real: false, picture: n => n + first - 1,
  begin(T) {
    open(T);
    // Three heights are drawn. For a question between two of them he goes down or up a little, and it comes to his finger.
    const { t, b, h } = T.box, tip = Math.min(t - .024, Math.max(b + .024, finger));
    T.lift = Math.min(.05, Math.max(-.05, tip - finger));
    T.meets = (tip - finger - T.lift) * T.high;
    T.question = T.mover(T.element, [-1, 2 * (tip - b) / h - 1]);
  },
  go: (n, T) => step(T, n > 1 && n < 8 ? T.gap : 0, T.lift * (SHARE[n] ?? 0)),
  paint(T, n) {
    // It gives way under the finger and springs back.
    T.question.to({ y: T.meets * Math.min(1, (n - 1) / 2), ...{ 4: { x: .018 * T.high, sy: .72 }, 5: { sy: 1.14 }, 6: { sy: .96 } }[n] }, 42);
    if (n === 4) T.magic.ring(...T.window(.508, finger), T.high * .09, .7);
    // The answer is below it by now.
    if (n === 6) T.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' });
  }
});
const SHARE = [0, 0, .5, 1, 1, 1, .5];

export const jobs = {
  // The window comes in from the right and gets stuck, and he pulls it to its place.
  chatopen: {
    ...own, base: 24,
    begin(T) {
      open(T);
      for (const part of [T.main, ...T.parts]) part.to({ x: .805 * T.high }, 1);
      T.light = T.make(`width:${T.high * .008}px;height:${T.high * .24}px;border-radius:9px;opacity:0;background:linear-gradient(transparent,#ffe9a8,transparent)`);
    },
    go: (n, T) => step(T, n > 4 && n < 21 ? T.gap : 0),
    paint(T, n) {
      along(T);
      // He has wiped its edge, and it shines.
      if (n === 19) T.light.animate([{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: 0 }], 420);
      T.at(T.light, EDGE, .585, { o: 0 });
    }
  },
  'ask-high': press(1, .8),
  'ask-middle': press(9, .54),
  'ask-low': press(17, .227),
  // He deals the questions. The real buttons are there from the beginning, only pale until their card has come.
  chatdeal: {
    ...own,
    begin(T, scene) {
      open(T);
      const sheet = T.element.closest('.amr-sheet'), floor = sheet.querySelector('.amr-scroll').getBoundingClientRect().bottom;
      const all = [...sheet.querySelectorAll('.amr-prompts button')].map(button => ({ button, place: T.mover(button, [-1, 0]) }));
      for (const { place } of all) place.to({ o: PALE }, 1);
      // What is further down than the window shows comes with the last one.
      T.deck = all.filter(({ button }) => button.getBoundingClientRect().bottom <= floor);
      T.rest = all.slice(T.deck.length);
      scene.left = T.deck.length - 1;
    },
    paint(T, n, scene) {
      along(T);
      if (n === 13) deal(T, T.deck.shift(), .452, .661);
      if (n === 18) deal(T, T.deck.shift(), .484, .614);
      if (scene.all || n >= 18) for (const { place } of [...T.deck.splice(0), ...T.rest.splice(0)]) place.to({}, 120);
    }
  },
  // He leans at the edge of the window, which is nearer than he stands, so he goes there while his shoe is in the air.
  chatlean: {
    ...own,
    begin: open,
    go: (n, T) => step(T, n < 3 || n > 22 ? 0 : (n === 3 || n === 20 ? .1 : n > 20 ? .035 : .245) + T.gap),
    // His own shadow would lie on the window. The one that the window draws under him is enough.
    paint(T, n) { along(T); T.shade(n > 3 && n < 20 ? 0 : 1); }
  }
};

/** A question that is still to come can be read, and pressed. */
const PALE = .45;
/** One card leaves his hand, turns a little in the air and becomes the button in the list. */
function deal(T, card, x, y) {
  if (!card || T.s.hurry || !card.button.isConnected) return;
  const { button, place } = card, fly = T.copy(button), r = button.getBoundingClientRect(), [hx, hy] = T.window(x, y);
  const [dx, dy] = [hx - r.left - r.width / 2, hy - r.top - r.height / 2], small = .11 * T.high / r.width, high = .05 * T.high / r.height;
  Object.assign(fly.style, { opacity: 1, transformOrigin: '50% 50%', background: 'var(--amr-panel)', boxShadow: '0 6px 16px #04121a33' });
  fly.animate([
    { translate: `${dx}px ${dy}px`, scale: `${small} ${high}`, rotate: '-10deg', easing: 'ease-out' },
    { translate: `${dx * .45}px ${dy * .45 - .06 * T.high}px`, scale: `${(1 + small) / 2} ${(1 + high) / 2}`, rotate: '12deg', offset: .5, easing: 'ease-in' },
    { translate: `${.02 * T.high}px 0px`, scale: '1.02 1.06', rotate: '0deg' }
  ], { duration: FLIGHT, fill: 'both' });
  T.later(FLIGHT, () => {
    fly.remove();
    place.to({ x: .02 * T.high, sx: 1.02, sy: 1.06 }, 1);
    place.to({}, 110);
  });
}
const FLIGHT = 190;
