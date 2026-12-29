import { HIGH } from '../work.js?v=fb-portrait-15';

// The parcel that a file comes in, like the one in his arms.
const PARCEL = `<svg viewBox="0 0 58 56" width="100%" height="100%" style="display:block;overflow:visible"><rect x=".5" y="7.5" width="57" height="48" rx="2" fill="#bb9159" stroke="#8f6a3c"/><path d="M1 8h56v5H1z" fill="#d2ab74"/>
  <g fill="none" stroke="#f3e6c4" stroke-width="1.7" stroke-linecap="round"><path d="M29 8v47M1 31h56"/><path d="M29 8c-5-7-14-7-12-2 1 3 8 3 12 2 4 1 11 1 12-2 2-5-7-5-12 2Zm0 0-9 5m9-5 9 5" stroke-width="1.5"/></g></svg>`;
/** His right arm while he pulls the band, over what lies in it. */
const PULLS = {
  8: [[.155, .569], [.251, .491], [.253, .509], [.191, .559]], 9: [[.126, .598], [.244, .561], [.22, .508], [.145, .549]], 10: [[.168, .578], [.291, .56], [.308, .487], [.227, .521]],
  11: [[.201, .528], [.323, .534], [.388, .439], [.307, .469]], 12: [[.232, .43], [.359, .432], [.453, .354], [.372, .384]]
};
/** His hands, or both arms, over the window that he folds in front of him. */
const FOLDS = {
  7: [[[-.263, .498], [-.251, .578]], [[.263, .498], [.251, .578]]], 8: [[[-.267, .609], [-.259, .688]], [[.257, .643], [.249, .723]]],
  9: [[[-.022, .618], [-.127, .572], [-.227, .534], [-.19, .597]], [[.161, .585], [.123, .536], [.01, .588], [-.076, .61]]],
  10: [[[-.062, .383], [.027, .387]], [[.062, .571], [-.027, .565]]], 11: [[[-.125, .512], [-.1, .575]], [[.125, .512], [.1, .575]]]
};
/** The blank back of it. The fresh fold is a darker line. */
const BACKS = {
  8: 'linear-gradient(#d9d2bd,#f4f1e6 5%,#fffdf6 16%,#fffdf6 92%,#e4dcc6)', 9: 'linear-gradient(90deg,#d8cfb4,#fbf6e4 12%,#fbf6e4 90%,#e6dcc0)',
  10: 'linear-gradient(#d2c7a6,#f7efd6 16%,#f7efd6)', 11: 'linear-gradient(90deg,#e4d9b8,#f4eace 18%,#f4eace)'
};

export const jobs = {
  // The ribbon itself belongs to the card (app/amr.css). It hangs beside the word on the button, which he nods to.
  ribbon: {
    way: 1, room: [.38, .4, 1.1, .03], fits: card => !!card.querySelector('.lb-bookmark-btn'),
    place: (box, way, card) => [card.querySelector('.lb-bookmark-btn').getBoundingClientRect().right + .27 * HIGH, box.top + .98 * HIGH],
    pieces: { save: { of: T => T.element.querySelector('.lb-bookmark-btn') }, bookmark: { none: true } },
    paint(T, n) {
      if (n === 17) T.magic.ring(...T.window(-.2, .95), 40, .8);
      if (n === 18) T.element.dataset.ribbon = '';
    }
  },

  // He stands behind the player. In front of its upper edge are only the record that lies on it and the hand that presses.
  // The player goes up and down as a whole, so that its buttons keep their shape. On a phone it still comes up from below the
  // window when he sets off.
  dj: {
    way: 1, align: 'top', dx: .24, behind: .38, fingers: false, leaves: 5, real: false, comes: true, room: [.45, .38, 1.05, -1.5],
    begin(T) { T.player = T.mover(T.element, [1, 1]); },
    paint(T, n) {
      const turn = T.drawn(0)[4], up = T.edge - T.box.t, spins = n > 11 && n < 19;
      T.player.to({ y: -up * T.high, turn: turn * .15 }, Math.min(42, T.ms * .8));
      if (n === 12) T.magic.ring(...T.window(-.12, T.edge), 44, .6);
      if (n === 20) T.magic.ring(...T.window(-.1, T.edge), 34, .6);
      if (!spins && n !== 20) return;
      const [a, b, wide, tall] = spins ? [-.115 + [0, -.04, .02, .075, .045, -.02, -.07][n - 12], T.edge + .028, .15, .054] : [-.105, .343, .055, .05];
      T.cut([[-3, T.edge], [3, T.edge], [3, 3], [-3, 3]], Array.from({ length: 24 }, (_, i) => [a + wide * Math.cos(i * Math.PI / 12), b + tall * Math.sin(i * Math.PI / 12)]));
    }
  },

  // Copies of the icon lie in his hand and in the band, and the last one flies on to the edge of the window.
  sling: {
    copy: true, room: [.62, .55, 1.05, .05],
    pieces: { 'share icon in the band': { of: T => T.element, copy: true, base: [.345, .165, .33, .33, 0] }, 'the new icon': { of: T => T.element, copy: true, base: 23 } },
    paint(T, n, scene) {
      T.arms(...PULLS[n] ? [PULLS[n]] : []);
      if (n === 13) scene.shot?.();
      if (n === 14) shoot(T);
    }
  },

  // The parcel comes out from under the button, falls into his arms, and at the end out of the window.
  parcel: {
    // The copy of a link in a text is in front, because behind it all is cut off that is above the parcel. One over two lines he leaves alone.
    over: true, fits: link => link.getClientRects().length < 2, room: [.42, .42, 1.42, .03],
    pieces: { 'the falling parcel': { draw: 'overflow:visible', html: PARCEL } },
    paint(T, n) {
      // Nothing of it is seen above the lower edge of the button, wherever that is by now.
      const box = T.pieces['the falling parcel'].element, { turn, y } = T.main.now, b = T.box.b - y / T.high, tilt = -Math.tan(turn * T.way * Math.PI / 180);
      if (n < 8) box.parentElement.style.clipPath = `path('M${T.x(-1)} ${T.y(b - tilt)}L${T.x(1)} ${T.y(b + tilt)}L${T.x(1)} ${T.high}L${T.x(-1)} ${T.high}Z')`;
      if (n === 8) T.magic.ring(...T.window(0, .5), 54, .6);
      if (n !== 20) return;
      const last = T.make(`width:${.25 * T.high}px;height:${.235 * T.high}px;left:${-.125 * T.high}px;top:${-.215 * T.high}px`, PARCEL, 'over'), far = Math.max(40, innerHeight - T.window(0, 0)[1] + .3 * T.high);
      last.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `0 ${far}px`, rotate: `${16 * T.way}deg` }], { duration: Math.sqrt(far) * 24, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
    }
  },

  // The window that was closed is a picture of it by now (components/errands/keepsakes.ts), as large as in his hands. He
  // takes it by its corners behind him, throws it over his head and folds it in front of him.
  fold: {
    real: false, stays: true, room: [.5, .5, 1.24, .01],
    begin(T) {
      const wide = T.high, high = 1.2 * T.high;
      const sheet = T.sheet = T.make(`left:${-wide / 2}px;top:${-high}px;width:${wide}px;height:${high}px`, '', 'under');
      sheet.append(...T.element.children);
      T.back = document.createElement('span');
      T.back.style.cssText = 'position:absolute;inset:0;border-radius:2px;opacity:0;box-shadow:0 1px 3px #0a1c1c40';
      sheet.append(T.back);
      T.window2 = T.mover(sheet, [0, -1]);
    },
    paint(T, n) {
      const q = T.drawn(0) || T.drawn(1), arms = FOLDS[n] ?? [];
      if (n === 7) T.make('', '', 'over').append(T.sheet);
      if (q) {
        const [x, y, w, h, turn] = q, a = turn * Math.PI / 180;
        T.window2.to({ x: (x - h / 2 * Math.sin(a)) * T.way * T.high, y: -(y - h / 2 * Math.cos(a)) * T.high, sx: w, sy: h / 1.2, turn: turn * T.way }, Math.min(50, T.ms * .8));
      } else T.sheet.style.display = 'none';
      if (BACKS[n]) { T.back.style.background = BACKS[n]; T.back.style.opacity = 1; }
      T.arms(...arms);
    }
  }
};

/** What he shot flies straight on from the band to the edge of the window, small and turning, and is gone there in a ring. */
function shoot(T) {
  const from = T.window(-1.02, 1.27), rest = T.window(.345, .165), side = T.way > 0 ? 16 : innerWidth - 16;
  const share = Math.min(Math.abs(side - from[0]) / .58, Math.max(0, from[1] - 16) / .43), to = [from[0] - .58 * share * T.way, from[1] - .43 * share], ms = 160 + share * .75;
  const at = ([x, y]) => `${x - rest[0]}px ${y - rest[1]}px`, icon = T.pieces['share icon in the band'].element, flier = icon.cloneNode(true);
  icon.parentElement.append(flier);
  flier.animate([{ translate: at(from), rotate: `${22 * T.way}deg`, scale: '1.1 .94' }, { translate: at(to), rotate: `${-300 * T.way}deg`, scale: .35 }], { delay: T.ms, duration: ms, fill: 'both', easing: 'cubic-bezier(.2,.6,.6,1)' })
    .finished.then(() => { flier.remove(); T.magic.ring(...to, 34, .8); }, () => {});
  flier.style.opacity = 0;
  T.later(T.ms, () => { flier.style.opacity = 1; });
  // Its trail.
  for (let i = 1; i < 5; i++) {
    const size = 7 - i, dot = T.make(`left:${rest[0] - T.window(0, 0)[0] - size / 2}px;top:${rest[1] - T.window(0, 0)[1] - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:var(--accent,#1d8f83);opacity:0`, '', 'over');
    dot.animate([{ translate: at(from), opacity: .6 - i * .1 }, { translate: at(to), opacity: 0 }], { delay: T.ms + i * 34, duration: ms, easing: 'cubic-bezier(.2,.6,.6,1)' });
  }
}
