// The menu in the bar at the top, the chips of a filter, the focus of the keyboard, and the words with an explanation.
// Places are heights of him, as in work.js: from the middle of his feet, x to the right and y up.

/** The lower rail of the menu in every picture. Where the menu ends on the page it is at MENU. */
const RAIL = [3.35, 1.95, .965, .99, .953, .925, .945, .84, .72, .565, .625, .6, .6, .6, .592, .515, .875, 1.16, 1.95, 3.05, 3.35, 3.35, 3.35, 3.35], MENU = .99;
/** How far he stands from the side of the menu, and how far the rail comes out of it for his fists. */
const ASIDE = .42, OUT = .76;

/** The height of the line that he climbs along, and that of its middle between his fists in every picture. */
const LINE = 1.02;
const HELD = [1.02, 1.02, 1.02, 1.02, 1.02, 1, .945, .99, .972, .98, .988, .988, .988, .988, .988, .974, .97, .978, .986, .987, .988, .988, .984, .97, .972, .988, .982, .98, .962, 1.05, .998, 1.034, 1.012, 1.023, 1.023, 1.02];
/** One round of his hands takes him so far, and so does one of his strides with a chip. */
const ROUND = .32, STRIDES = .0264 * 12;

/** The glass of his torch from picture 5 to 18, and the middle of the light from which he aims. */
const GLASS = [[-.052, .64], [-.116, .689], [-.194, .742], [-.473, .376], [-.57, .503], [-.537, .604], [-.481, .707], [-.406, .802], [-.323, .876], [-.22, .927], [-.109, .959], [.016, .97], [-.209, .685], [-.221, .649]];
const AIM = [0, 12, 25, 38, 50, 63, 76, 90];

/** His finger tips while he pulls the dotted line, in pictures 6 to 12, and the middle of the line that swings after that. */
const TIPS = [[-.15, .011], [-.08, .144], [.015, .315], [.08, .455], [.122, .556], [.144, .568], [.164, .55]];
const SWING = { 13: .15, 14: -.12, 15: .09, 16: -.065, 17: .045, 18: -.03, 19: .017 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const svg = inside => `<svg width="1" height="1" style="display:block;overflow:visible">${inside}</svg>`;

/** Whether there is room on the right for him and a chip that he puts down there. */
const goesRight = box => box.left + box.width * 1.5 + (STRIDES + .41) * 121 + 8 < innerWidth;
/** The text of its line before and after a word, in pixels: [before, after]. */
function beside(word) {
  const block = word.closest('p,li,blockquote,dd,h2,h3') ?? word.parentElement, own = word.getClientRects()[0], text = document.createRange();
  text.selectNodeContents(block);
  const line = [...text.getClientRects()].filter(r => r.width && r.top < own.bottom - 4 && r.bottom > own.top + 4);
  return [own.left - Math.min(own.left, ...line.map(r => r.left)), Math.max(own.right, ...line.map(r => r.right)) - own.right];
}

export const jobs = {
  // The menu is a blind. Its links stay where they are: he hangs on the rail beside them, and pulls out a strip below.
  blind: {
    real: false, stays: true, above: 999, room: [.4, .42, 1.02, .02],
    place: (box, way) => [way > 0 ? box.right + ASIDE * 121 : box.left - ASIDE * 121, box.bottom + MENU * 121],
    begin(T) {
      const { box, high: H, element: menu } = T, wide = box.w * H, long = box.h * H, left = Math.min(T.x(box.l), T.x(box.r));
      T.most = (MENU - .5) * H;
      // The bar at the top cuts it off, and what lies behind the open menu is not seen.
      const blind = T.make(`left:${left}px;top:${T.y(box.t)}px;width:${wide}px;height:${long}px;clip-path:inset(0 -60px -${H}px)`, '', 'under');
      const cloth = document.createElement('span');
      cloth.style.cssText = `position:absolute;left:0;top:0;width:100%;height:${long + T.most}px;box-sizing:border-box;border:1px solid var(--border);border-radius:0 0 3px 3px;background:repeating-linear-gradient(transparent 0 11px,var(--glowS) 11px 12px) 0 100%/100% ${T.most}px no-repeat,var(--bg2)`;
      const rail = T.make(`left:${left - 5 - (T.way < 0 ? OUT * H : 0)}px;top:${T.y(box.b) - 6}px;width:${wide + 10 + OUT * H}px;height:7px;border-radius:4px;background:var(--accent);box-shadow:0 2px 4px #0a1c1c40`, '', 'under');
      blind.append(cloth);
      T.cloth = T.mover(cloth); T.rail = T.mover(rail);
      const shut = () => {
        if (T.copied || !menu.hidden && menu.isConnected) return;
        T.copied = true;
        // What rolls up is a copy, because the menu itself is gone at once.
        if (T.sheet && !T.free) { T.sheet.style.visibility = ''; T.sheet.style.top = T.most - T.down + 'px'; }
      };
      if (!menu.hidden) {
        T.sheet = T.copy(menu, 'under', true);
        T.sheet.style.left = '0px'; T.sheet.style.visibility = 'hidden';
        cloth.append(T.sheet);
        T.sheet.scrollTop = menu.scrollTop;
      }
      const closing = new MutationObserver(shut);
      closing.observe(menu, { attributes: true, attributeFilter: ['hidden'] });
      T.leave(() => closing.disconnect());
    },
    paint(T, n, scene) {
      const { high: H, ms } = T, soon = Math.min(60, ms * .8), all = T.box.h * H + 8;
      // It goes up as fast as it was drawn, and a long one so much faster that nothing is left of it in the end.
      let down = (MENU - RAIL[n - 1]) * H;
      if (n > 18 && T.copied) down = n === 19 ? -all * .62 : -all;
      if (n < 3 || !T.copied) down = Math.max(-2, down);
      T.down = down;
      T.cloth.to({ y: down - T.most, o: n > 20 ? 0 : 1 }, n === 1 ? 1 : n === 19 || n === 20 ? ms * .9 : soon);
      // It slides out of the menu for him, and up in the bar it is gone.
      T.rail.to({ y: down + (n === 20 && T.copied ? 3 : 0), o: n < 2 || n > 20 || n > 17 && !T.copied ? 0 : 1 }, n < 3 ? 1 : n === 19 || n === 20 ? ms * .9 : n === 21 ? 160 : soon);
      if (n === 5) T.magic.ring(...T.window(-.25, .97), 34, .5);
      if (n === 18 && T.copied) for (const x of [-.24, .24]) T.magic.ring(...T.window(x, 1.16), 30, .6);
      // After a while the strip goes back into the menu, and he leaves it to itself.
      if (n === 12 && !T.waiting) {
        T.waiting = true;
        T.later(8400, () => {
          if (T.copied || T.n !== 12) return;
          T.free = true;
          T.cloth.to({ y: -T.most - 2 }, 240); T.rail.to({ y: -2, o: 0 }, 240);
          T.later(260, () => { scene.since = -Infinity; scene.go?.(); });
        });
      }
    }
  },

  // The line at the lower edge of the menu is a string. It gives way where he hangs, and springs back when he lets go.
  bars: {
    real: false, above: 999, room: [.45, .45, 1.14, .02],
    place: (box, way, element) => [box.left + box.width / 2, element.closest('.fb-nav').getBoundingClientRect().bottom + LINE * 121],
    begin(T) {
      const r = T.element.closest('.fb-nav').getBoundingClientRect(), [x] = T.window(0, 0);
      T.ends = [r.left - x, r.right - x];
      T.string = T.make(`left:0;top:0;transform-origin:0 ${T.y(LINE)}px`, svg('<path fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'), 'under');
      T.string.style.opacity = 0;
      T.along = 0;
    },
    go(n, T) {
      if (n < 9 || n > 25) return null;
      // Both fists are closed when the first round begins.
      if (n === 9 && !T.climbs) { T.climbs = true; return null; }
      T.along -= .02;
      return [-.02, 0];
    },
    paint(T, n, scene) {
      const H = T.high, y = T.y(HELD[n - 1]), y0 = T.y(LINE), at = T.x(T.along), [l, r] = T.ends;
      const a = Math.max(l + 2, at - 1.7 * H), d = Math.min(r - 2, at + 1.7 * H), b = Math.max(a, at - .25 * H), c = Math.min(d, at + .25 * H);
      T.string.querySelector('path').setAttribute('d', `M${l} ${y0}L${a} ${y0}C${(a + b) / 2} ${y0} ${Math.max(a, b - .35 * H)} ${y} ${b} ${y}L${c} ${y}C${Math.min(d, c + .35 * H)} ${y} ${(c + d) / 2} ${y0} ${d} ${y0}L${r} ${y0}`);
      if (n === 2) { T.string.style.opacity = 1; T.string.animate([{ scale: '0 1' }, { scale: '1 1' }], { duration: 240, easing: 'ease-out' }); }
      if (n === 6) for (const x of [-.25, .25]) T.magic.ring(...T.window(x, 1), 26, .5);
      if (n === 33) T.string.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
      if (n !== 8 && n !== 23) return;
      // He goes on until he is under the pointer, but not for longer than nine rounds.
      const far = (scene.to - T.window(0, 0)[0]) * -T.way / H / ROUND;
      T.rounds = (T.rounds ?? 0) + 1;
      scene.quick = far > 2;
      scene.left = n === 8 ? Math.max(1, Math.round(far)) : far > .6 && T.rounds < 10 ? 2 : 1;
    }
  },

  // The chip stays in its row, and he carries a copy of it to the free end of the row, where it drops into the list.
  carry: {
    copy: 'too', over: true, takes: true, stays: true, room: [.45, .45, 1.02, .02], go: { from: 13, to: 24, x: -.0264 },
    place: (box, way) => way > 0 === goesRight(box) ? null : [box.left + box.width / 2, box.bottom],
    begin(T, scene) {
      const chip = T.main.element, own = T.element.getBoundingClientRect(), last = T.element.parentElement.lastElementChild.getBoundingClientRect();
      // Some chips are only a word with a line under it. In his hands every one is a chip.
      Object.assign(chip.style, { background: 'var(--accent)', color: 'var(--fb-action-ink)', webkitTextFillColor: 'currentcolor', borderRadius: '9px', border: '1px solid var(--accent)', justifyContent: 'center', boxShadow: '0 3px 9px #0a1c1c33' });
      // Its sign had the colour that is the ground now.
      for (const one of chip.querySelectorAll('*')) Object.assign(one.style, { color: 'inherit', webkitTextFillColor: 'inherit' });
      const wide = Math.max(64, own.width + (own.width < 110 && parseFloat(getComputedStyle(T.element).paddingLeft) < 8 ? 24 : 0));
      chip.style.width = wide + 'px'; chip.style.left = parseFloat(chip.style.left) - (wide - own.width) / 2 + 'px';
      const x = own.left + own.width / 2, half = wide / 2 + 10, reach = .41 * T.high;
      const to = T.way < 0 ? Math.min(innerWidth - half, last.right + half) - reach : half + reach;
      scene.left = clamp(Math.floor((to - x) * -T.way / T.high / STRIDES + (T.way < 0 && last.right + half < innerWidth ? .9 : 0)), 1, 4);
      scene.quick = scene.left > 2;
    },
    paint(T, n) {
      if (n === 8 || n === 29) T.magic.ring(...T.window(n === 8 ? 0 : -.36, .02), 34, .45);
      if (n !== 34) return;
      const chip = T.main.element, list = document.querySelector('.lb-search-results, .blog-feed'), r = chip.getBoundingClientRect(), falls = T.copy(chip, 'over');
      chip.style.visibility = 'hidden';
      const to = list?.isConnected ? list.getBoundingClientRect() : null, far = to ? clamp(to.top - r.top - r.height / 2, 14, 190) : 0;
      falls.animate([{ translate: '0 0', scale: 1, opacity: 1 }, { translate: '0 -7px', scale: 1.04, opacity: 1, offset: .3 }, { translate: `0 ${far}px`, scale: .5, opacity: .2 }], { duration: 270, easing: 'ease-in', fill: 'forwards' });
      T.later(265, () => {
        falls.remove();
        if (!list?.isConnected) return;
        // The upper edge of the list takes it up. That may go on when he leaves.
        const { left, top, width } = list.getBoundingClientRect(), edge = document.createElement('span');
        edge.setAttribute('aria-hidden', 'true');
        edge.dataset.amrMagic = '';
        edge.style.cssText = `position:absolute;left:${left + scrollX}px;top:${top + scrollY - 1}px;width:${width}px;height:3px;z-index:988;pointer-events:none;border-radius:2px;background:var(--accent);transform-origin:${r.left + r.width / 2 - left}px 50%`;
        document.body.append(edge);
        edge.animate([{ scale: '.05 1', opacity: 1 }, { scale: '1 1', opacity: 1, offset: .6 }, { scale: '1 1', opacity: 0 }], { duration: 480, easing: 'ease-out', fill: 'forwards' });
        setTimeout(() => edge.remove(), 500);
        [...list.children].slice(0, 4).forEach((card, i) => card.animate([{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 0' }], { duration: 230, delay: i * 45, easing: 'ease-out' }));
      });
    }
  },

  // He stays in his corner and turns the light to what has the focus (`at` in the scene), wherever that is by now.
  torch: {
    real: false, hops: false, room: [.62, .35, 1.02, .02],
    fits: host => host.offsetHeight > 120,
    place(box, way) {
      return way > 0 === box.left + box.width / 2 > innerWidth / 2 ? [box.left + box.width / 2, box.top + box.height * 247 / 256] : null;
    },
    begin(T) {
      const light = document.createElement('span'), dark = !document.documentElement.matches('.light-mode, .lb-sepia'), bright = dark ? .2 : document.documentElement.matches('.lb-sepia') ? .5 : 1;
      light.setAttribute('aria-hidden', 'true');
      light.dataset.amrMagic = '';
      // It only colours the page, so that every word in it can still be read.
      light.style.cssText = `position:fixed;left:0;top:0;z-index:988;pointer-events:none;opacity:0;transition:opacity .12s;mix-blend-mode:${dark ? 'screen' : 'multiply'}`;
      light.innerHTML = svg(`<defs><linearGradient id="amr-beam" gradientUnits="userSpaceOnUse"><stop stop-color="#ffcf4d" stop-opacity=".95"/><stop offset="1" stop-color="#ffe08a" stop-opacity=".4"/></linearGradient>
        <radialGradient id="amr-pool"><stop stop-color="#ffe794" stop-opacity=".9"/><stop offset=".7" stop-color="#ffe08a" stop-opacity=".55"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient></defs><path fill="url(#amr-beam)"/><ellipse fill="url(#amr-pool)"/>`);
      document.body.append(light);
      const [beam, pool, colour] = ['path', 'ellipse', 'linearGradient'].map(name => light.querySelector(name)), set = (e, more) => { for (const key in more) e.setAttribute(key, more[key]); };
      let frame, now = null;
      const look = () => {
        frame = requestAnimationFrame(look);
        const s = T.s, box = s.at?.isConnected && s.at.getBoundingClientRect();
        if (!box || !box.width || !T.n) return;
        const goal = [box.left + box.width / 2, box.top + box.height / 2, box.width, box.height], [ax, ay] = T.window(-.1, .56);
        const up = Math.atan2(ay - goal[1], (ax - goal[0]) * T.way) * 180 / Math.PI;
        // The rule of the movement goes from one picture of the dial to the next until it is at this one.
        s.aim = 9 + (up < -90 ? 0 : AIM.reduce((best, a, i) => Math.abs(a - up) < Math.abs(AIM[best] - up) ? i : best, 0));
        light.style.opacity = T.n > 8 && T.n < 17 && !s.over && !s.hurry ? bright : 0;
        if (T.n < 9 || T.n > 16) return;
        // The light sweeps over to the next place, and does not jump.
        now = now ? now.map((v, i) => v + (goal[i] - v) * .32) : goal;
        const [x, y] = T.window(...GLASS[T.n - 5]), [cx, cy, w, h] = now, far = Math.hypot(cx - x, cy - y) || 1, u = [(cx - x) / far, (cy - y) / far];
        const wide = clamp(h * .5 + far * .07, 24, 64), at = (along, side) => `${(x + u[0] * along - u[1] * side).toFixed(1)} ${(y + u[1] * along + u[0] * side).toFixed(1)}`;
        set(beam, { d: `M${at(0, .035 * T.high)}L${at(far, wide)}L${at(far, -wide)}L${at(0, -.035 * T.high)}Z` });
        set(colour, { x1: x, y1: y, x2: cx, y2: cy });
        set(pool, { cx, cy, rx: clamp(w * .5 + 36, wide * 1.25, 340), ry: clamp(h * .5 + 30, wide * 1.2, 220) });
      };
      look();
      T.leave(() => { cancelAnimationFrame(frame); light.remove(); });
    },
    paint(T, n) {
      const glass = GLASS[n - 5];
      if (n === 6 || n === 17) T.magic.ring(...T.window(...glass), 22, .7);
      if (n === 7) {
        const flash = T.make(`width:${1.3 * T.high}px;height:${1.3 * T.high}px;border-radius:50%;background:radial-gradient(circle,#fff 0 9%,rgb(255 240 180/.9) 17%,rgb(255 214 110/.3) 42%,transparent 66%)`);
        T.at(flash, ...glass);
        flash.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 230, fill: 'forwards' });
      }
    }
  },

  // The dotted line is one string under the whole word. He pulls it at the end of the word, and it swings like that of a guitar.
  pluck: {
    // A word that goes over two lines has no single line to pull at.
    fits: word => word.getClientRects().length < 2, room: [.35, .45, 1.02, .05],
    // He covers the words around him, so he only goes where the line ends soon after the word, or begins with it.
    place(box, way, word) {
      const [before, after] = beside(word);
      return way > 0 && after < 104 ? [box.right + .15 * 121, box.bottom + 1] : way < 0 && before < 30 ? [box.left - .15 * 121, box.bottom + 1] : null;
    },
    pieces: { line: { none: true }, 'pulled line': { none: true } },
    begin(T) {
      const word = T.main.element, look = getComputedStyle(T.element);
      Object.assign(word.style, { textDecoration: 'none', whiteSpace: 'nowrap', lineHeight: word.style.height, display: 'block' });
      T.wide = T.element.offsetWidth / T.high;
      T.string = T.make('left:0;top:0', svg(`<path fill="none" stroke="var(--bg)" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/><path fill="none" stroke="${look.textDecorationColor}" stroke-width="2" stroke-linecap="round"/><g fill="none" stroke="var(--fb-copper)" stroke-width="2" stroke-linecap="round" opacity="0"><path/><path/></g>`), 'over');
    },
    paint(T, n) {
      const [halo, dots, ...arcs] = T.string.querySelectorAll('path'), end = -.15, left = end - T.wide, y0 = .012, at = (x, y) => `${T.x(x).toFixed(1)} ${T.y(y).toFixed(1)}`, tip = TIPS[n - 6];
      let d = '';
      if (tip) {
        const drawn = T.main.now.x * T.way / T.high, far = Math.hypot(tip[0] - end - drawn, tip[1] - y0);
        d = `M${at(left + drawn * .3, y0)}L${at(end + drawn, y0)}L${at(...tip)}`;
        dots.style.strokeDasharray = `.1 ${4 + 3 * far}`;
        halo.style.opacity = far > .1 ? .7 : 0;
      } else {
        const high = SWING[n] ?? 0;
        for (let i = 0; i <= 24; i++) d += `${i ? 'L' : 'M'}${at(left + i / 24 * T.wide, y0 + high * (Math.sin(Math.PI * i / 24) + (n % 2 ? .25 : -.25) * Math.sin(Math.PI * i / 8)))}`;
        dots.style.strokeDasharray = '.1 4';
        halo.style.opacity = 0;
      }
      halo.setAttribute('d', d); dots.setAttribute('d', d);
      // It rings on the free side of the word.
      const rings = n > 12 && n < 18, x = left - .05 - (n - 13) * .025;
      arcs.forEach((arc, i) => arc.setAttribute('d', rings ? `M${at(x - i * .06, .2 + i * .04)}Q${at(x - .06 - i * .08, .08)} ${at(x - i * .06, -.04 - i * .04)}` : ''));
      T.string.querySelector('g').style.opacity = rings ? 1 - (n - 13) * .2 : 0;
      if (n === 13) T.magic.ring(...T.window(-.15, .02), 34, .6);
    }
  }
};
