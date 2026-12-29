// The forms of the page: the letter box, the stamp, the lens, the brush, the broom and the striker of a fair.
// Places are heights of him, as in work.js: from the middle of his feet, x to the right and y up.
import { HIGH } from '../work.js?v=fb-portrait-15';

/** How high the upper edge of the element is at x in this picture, turned and squeezed as it is. */
function edgeOf(T, x) {
  const { y, turn } = T.main?.now ?? { y: 0, turn: 0 };
  return T.box.t - y / T.high + (T.box.r - x) * Math.tan(turn * T.way * Math.PI / 180);
}
/** What was drawn on the page stays for a moment when he goes, and fades. */
function linger(T, thing, ms = 900) {
  T.leave(() => {
    if (!T.element.isConnected || thing.style.opacity === '0') return;
    const { left, top } = thing.parentElement.getBoundingClientRect(), rest = document.createElement('span');
    rest.setAttribute('aria-hidden', 'true');
    rest.dataset.amrMagic = '';
    rest.style.cssText = `position:absolute;left:${left + scrollX}px;top:${top + scrollY}px;z-index:988;pointer-events:none`;
    rest.append(thing);
    (T.element.closest('dialog') ?? document.body).append(rest);
    rest.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => rest.remove(), ms);
  });
}
/** Little clouds of dust from a place, away to one side. */
function dust(T, x, y, side = -1, many = 4) {
  for (let i = 0; i < many; i++) {
    const wide = 5 + i % 3 * 2, puff = T.make(`width:${wide}px;height:${wide}px;border-radius:50%;background:var(--sub);opacity:0`, '', 'over');
    const at = (far, up) => `${T.x(x + side * far) - wide / 2}px ${T.y(y + up) - wide / 2}px`, far = .1 + i * .07;
    puff.animate([{ translate: at(0, 0), opacity: .32, scale: .6 }, { translate: at(far, .05 + i % 2 * .07), opacity: 0, scale: 1.5 }], { duration: 300 + i * 50, easing: 'ease-out', fill: 'both' });
    T.later(520, () => puff.remove());
  }
}

/** The way of the brush in its pictures 6 to 10, and how much of the tick is painted after each of them. */
const TICK = [[-.37, .52], [-.29, .37], [-.24, .49], [-.19, .62], [-.13, .75]], PAINTED = [.04, .34, .55, .78, 1];
/** Where the emoji is from the blow until it is back in the button, one place for each picture from 11 on. */
const FLIGHT = [.37, .85, 1.45, 2.05, 2.35, 1.65, 1.02], PALM = { 18: [-.41, .72], 19: [-.37, .53], 20: [-.34, .68], 21: [-.385, .42] };

/** Where the middle of the bristles is in the pictures 10 to 13. */
const BRISTLES = [.17, -.12, -.34, -.4];
const WRONG = '#ef4444';

/** Where the words of a field end in the window, or begin if there are none. */
function endOf(field, box) {
  const look = getComputedStyle(field), pen = document.createElement('canvas').getContext('2d');
  pen.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
  return box.left + parseFloat(look.borderLeftWidth) + parseFloat(look.paddingLeft) + pen.measureText(field.value).width + (parseFloat(look.letterSpacing) || 0) * field.value.length + (field.value ? 2 : -3);
}
/** A finger taps here. */
function tap(T, x, y) {
  const ring = T.make(`width:${.34 * T.high}px;height:${.34 * T.high}px;box-sizing:border-box;border:2px solid ${WRONG};border-radius:50%`, '', 'over');
  T.at(ring, x, y);
  ring.animate([{ scale: .25, opacity: 1 }, { scale: 1, opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'both' });
  T.later(420, () => ring.remove());
}

export const jobs = {
  // The button is the letter box. What is below its upper edge of the envelope is inside it.
  letter: {
    align: 'top', room: [.62, .28, 1.12, .04],
    paint(T, n) {
      if (n < 8 || n > 15) T.cut();
      else {
        const l = -.364, r = n < 11 ? -.122 : -.113, deep = n < 11 ? .1 : n < 15 ? .17 : .24, [a, b] = [edgeOf(T, l), edgeOf(T, r)];
        T.cut([[-3, -1], [3, -1], [3, 3], [-3, 3]], [[l, a], [r, b], [r, b - deep], [l, b - deep]]);
      }
      if (n === 13 || n === 15) dust(T, -.24, T.box.t - .02, -1, n === 15 ? 5 : 3);
      if (n === 16) T.magic.ring(...T.window(-.24, T.box.t), 44, .7);
    }
  },
  // The print is beside the last letter, and moves with the button while that springs back. A comment has no frame and is
  // wide, so he stands behind its name and date, and it only gives way a little.
  stamp: {
    align: 'top', room: [.55, .3, 1.25, .04], slip: .12,
    place(box, way, element) {
      if (!element.matches('.lb-comment')) return null;
      const end = (element.querySelector('.lb-comment-time') ?? element).getBoundingClientRect().right;
      return way > 0 && [end + .35 * HIGH, box.top + .42 * HIGH];
    },
    pieces: { button: { of: T => T.element.matches('.lb-comment') ? null : T.element } },
    begin(T) {
      if (!T.main) T.gives = T.mover(T.element);
      T.print = T.make(`width:${.175 * T.high}px;height:${.175 * T.high}px;box-sizing:border-box;border:2px solid;border-radius:50%;opacity:0`,
        '<svg viewBox="0 0 24 24" width="100%" height="100%" style="display:block"><path d="M6.5 12.6l3.6 3.7 7.4-8.2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'over');
      linger(T, T.print, 1600);
    },
    paint(T, n) {
      if (n === 12) { T.magic.ring(...T.window(-.21, T.box.t - .1), 54, .9); dust(T, -.36, T.box.t - .16); }
      T.gives?.to({ y: { 12: 6, 13: 3, 14: 4, 15: 4, 16: 6, 17: -3 }[n] ?? 0 }, Math.min(42, T.ms * .8));
      if (n < 17) return;
      const { y, turn, sy } = (T.main ?? T.gives).now;
      T.print.style.color = `var(${T.main && !T.element.disabled ? '--fb-action-ink' : '--accent'})`;
      T.at(T.print, -.214, T.box.t - y / T.high - Math.min(T.box.h / 2, .2) * sy, { turn: turn * T.way - 9, size: n === 17 ? 1.25 : n === 18 ? .92 : 1 });
    }
  },
  // He looks along the field from the right, and finds the spot where the words end. There a mark blinks in the colour of
  // an error, and a ring runs out from his finger when he taps on it.
  missing: {
    way: 1, room: [.8, .35, 1.02, .04],
    place: (box, way, element) => [Math.min(endOf(element, box), box.right - .4 * HIGH) + .5 * HIGH, box.bottom],
    begin(T) {
      const { fontSize } = getComputedStyle(T.element);
      T.mark = T.make(`width:2.5px;height:${parseFloat(fontSize) * 1.4}px;border-radius:2px;background:${WRONG};opacity:0`, '', 'over');
      T.mark.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: .15, offset: .55 }, { opacity: .15 }], { duration: 560, iterations: Infinity });
    },
    paint(T, n) {
      const { x, y } = T.main?.now ?? { x: 0, y: 0 };
      T.mark.style.display = n < 15 || n > 21 ? 'none' : '';
      T.at(T.mark, -.5 + x * T.way / T.high, (T.box.t + T.box.b) / 2 - y / T.high);
      if (n === 17 || n === 19) tap(T, -.49, .35);
    }
  },
  // The tick is painted where the tip of the brush is, over a small box, and at the end of a wider one, whose words stay free.
  tick: {
    way: 1, room: [.5, .4, 1.1, .04],
    place: box => [(box.width > .45 * HIGH ? box.right + .05 * HIGH : box.left + box.width / 2) + .26 * HIGH, box.top + box.height / 2 + .47 * HIGH],
    begin(T) {
      const way = TICK.map(([x, y]) => `${T.x(x).toFixed(1)} ${T.y(y).toFixed(1)}`).join('L'), line = (colour, wide) => `<path pathLength="1" d="M${way}" fill="none" stroke="var(${colour})" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 2" stroke-dashoffset="1.05"/>`;
      // On a chip of the same colour it has a light edge.
      T.paint = T.make('left:0;top:0', `<svg width="1" height="1" style="display:block;overflow:visible">${T.box.w > .45 ? line('--bg', 12) : ''}${line('--accent', 8)}</svg>`, 'over');
      T.paint.style.opacity = 0;
      linger(T, T.paint);
    },
    paint(T, n) {
      if (n < 6 || n > 12) return;
      T.paint.style.opacity = 1;
      for (const line of T.paint.querySelectorAll('path')) {
        line.style.transition = `stroke-dashoffset ${T.ms}ms linear`;
        line.style.strokeDashoffset = 1 - (PAINTED[n - 6] ?? 1);
      }
    }
  },
  // The words that were in the field stand there until the bristles come, the ones next to them first. `state` has them:
  // `old` is what components/errands/forms.ts laid over the field, a ground and a line of single letters, and `from` and
  // `wide` tell where they begin and how long they are, in pixels from the left edge.
  broom: {
    way: 1, room: [.65, .5, 1.1, .04],
    place: (box, way, element, { from = 0, wide = 0 }) => [Math.min(box.left + from + wide + .18 * HIGH, box.right - .15 * HIGH), box.bottom],
    begin(T, { old }) {
      // Whoever writes again at once has taken it away.
      if (!old?.isConnected) return;
      const left = T.window(0, 0)[0];
      T.letters = [...old.lastChild.children].map(one => ({ one, x: (one.getBoundingClientRect().left - left) / T.high }));
      T.ground = old.firstChild;
      T.old = T.mover(old);
    },
    paint(T, n, { rounds = 0, many }) {
      if (n > 10 && n < 14) dust(T, BRISTLES[n - 10] - .06, .03, -1, 3);
      if (!T.old) return;
      const { x, y } = T.main?.now ?? { x: 0, y: 0 }, last = !many || rounds > 0;
      T.old.to({ x, y }, Math.min(42, T.ms * .8));
      if (n !== 10) return;
      // The first sweep takes the second half of many words.
      const middle = many ? T.letters[Math.floor(T.letters.length / 2)].x : -Infinity;
      for (const letter of T.letters) {
        if (letter.swept || !last && letter.x < middle) continue;
        letter.swept = true;
        // The bristles are there after so many milliseconds, and what they do not reach goes with the rest, one after the other.
        const { one, x } = letter, wait = x > BRISTLES[0] ? 0 : x > BRISTLES[2] ? (BRISTLES[0] - x) * 220 : 114 + (BRISTLES[2] - x) * 170, wild = Math.random();
        one.animate([{ translate: '0 0', rotate: '0deg', opacity: 1 }, { translate: `${-40 - 40 * wild}px ${-16 - 26 * wild}px`, rotate: `${-60 - 80 * wild}deg`, opacity: 1, offset: .4 }, { translate: `${-95 - 80 * wild}px ${-4 - 10 * wild}px`, rotate: `${-150 - 160 * wild}deg`, opacity: 0 }],
          { duration: 420 + 180 * wild, delay: wait, easing: 'ease-out', fill: 'both' });
      }
      if (last) T.ground.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 100% 0 0)' }], { duration: 380, delay: 60, easing: 'ease-in-out', fill: 'both' });
    }
  },
  // The emoji of the button flies up, rings where it turns round, and comes down into his hand.
  striker: {
    room: [.6, .45, 1.1, .04],
    pieces: { heart: { none: true } },
    begin(T) {
      const emoji = T.element.firstChild?.textContent.trim() ?? '';
      T.flyer = T.mover(T.make(`font-size:${.19 * T.high}px;line-height:1;opacity:0`, '', 'over'));
      T.flyer.element.textContent = emoji;
    },
    paint(T, n) {
      if (n === 11) { T.magic.ring(...T.window(-.39, .2), 60, .9); dust(T, -.62, .05, -1, 3); dust(T, -.16, .05, 1, 3); }
      if (n === 15) T.magic.ring(...T.window(-.39, 2.35), 70);
      if (n < 11 || n > 22) return;
      const { offsetWidth: w, offsetHeight: h } = T.flyer.element, put = ([x, y], ms, turn = 0) => T.flyer.to({ x: T.x(x) - w / 2, y: T.y(y) - h / 2, turn }, ms);
      T.flyer.element.style.opacity = n < 22 ? 1 : 0;
      if (n > 17) { if (PALM[n]) put(PALM[n], 40); return; }
      // In every picture it is where it was drawn, and it is on its way to the next one.
      put([-.39, FLIGHT[n - 11]], 1);
      put(n === 17 ? PALM[18] : [-.39, FLIGHT[n - 10]], T.ms);
    }
  }
};
