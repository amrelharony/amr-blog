// In an article: the contents beside the text, the reading settings, and the words that someone marked. The words
// themselves are never touched. What he paints, pumps up or pulls over them is a layer of its own or a ground of the
// text, and the page is as the visitor set it as soon as he is done or called away.
import { HIGH } from '../work.js?v=fb-portrait-15';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const middle = r => r.left + r.width / 2;
/** Where the letters of a line are, without the room around them. */
function words(element) { const range = document.createRange(); range.selectNodeContents(element); return range.getBoundingClientRect(); }

/** Small round clouds that come out of one place and fade. `far` is how wide they spread, in heights of him. */
function puffs(T, x, y, { many = 3, size = 9, far = .12, color = 'var(--sub)', up = .04 } = {}) {
  const one = T.make('', Array.from({ length: many }, () => `<i style="position:absolute;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:50%;background:${color}"></i>`).join(''), 'over');
  one.style.left = T.x(x) + 'px'; one.style.top = T.y(y) + 'px';
  [...one.children].forEach((dot, i) => {
    const side = (many > 1 ? i / (many - 1) - .5 : 0) * 2 * far * T.high;
    dot.animate([{ translate: '0 0', scale: .4, opacity: .55 }, { translate: `${side}px ${-(up + (i % 2) * .03) * T.high}px`, scale: 1, opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'both' });
  });
  T.later(440, () => one.remove());
}

/** The marks of one highlight, line by line. A word that he can explain cuts a line into pieces. */
function linesOf(mark) {
  const lines = [];
  for (const piece of document.querySelectorAll(`mark[data-id="${CSS.escape(mark.dataset.id)}"]`)) {
    for (const r of piece.getClientRects()) {
      if (r.width < 1) continue;
      let line = lines.at(-1);
      if (!line || Math.abs(line.bottom - r.bottom) > r.height / 2) lines.push(line = { left: r.left, right: r.right, bottom: r.bottom, parts: [] });
      line.left = Math.min(line.left, r.left); line.right = Math.max(line.right, r.right);
      line.parts.push([piece, r.width]);
    }
  }
  return lines;
}
const widest = lines => lines.reduce((a, b) => b.right - b.left > a.right - a.left + 1 ? b : a);
/** The tip of his marker is so far before his feet, and one round of his run is so long. */
const TIP = .34, RUN = .8;

/** One stride with the curtain, how many of them he shows, and how far before his feet his hand is. */
const STRIDE = .07, STRIDES = 16, HAND = .26;
/** The right end of what is dimmed in the window. The drawings hang out of the text there. */
function endOf(content) {
  let right = content.getBoundingClientRect().right;
  for (const block of content.children) {
    const r = block.getBoundingClientRect();
    if (r.width && r.bottom > 0 && r.top < innerHeight) right = Math.max(right, r.right);
  }
  return right;
}
/**
 * The curtain of the focus mode: it is as pale as the dimmed words, with folds in it, and what is being read is cut out.
 * `edge` puts its left edge somewhere in the window, and everything on the right of that is dimmed.
 */
function curtainOver(T) {
  const box = T.element.getBoundingClientRect(), left = box.left - 14, right = endOf(T.element) + 6, wide = right - left;
  const top = clamp(box.top - 12, 0, innerHeight), high = clamp(box.bottom + 12, 0, innerHeight) - top;
  const holes = [...T.element.querySelectorAll(':scope > [data-now]')].map(e => e.getBoundingClientRect()).map(r => `M${r.left - left - 9} ${r.top - top - 5}h${r.width + 18}v${r.height + 10}h${-r.width - 18}Z`);
  const frame = document.createElement('div'), cloth = document.createElement('div'), folds = document.createElement('div');
  frame.setAttribute('aria-hidden', 'true');
  frame.dataset.amrMagic = '';
  frame.style.cssText = `position:absolute;left:0;top:0;width:${wide}px;height:${high}px;z-index:988;overflow:hidden;pointer-events:none;clip-path:path(evenodd,'M0 0H${wide}V${high}H0Z${holes.join('')}')`;
  cloth.style.cssText = 'position:absolute;inset:0;background:color-mix(in srgb,var(--bg) 66%,transparent)';
  folds.style.cssText = 'position:absolute;inset:0;border-left:3px solid var(--accent);background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--accent) 20%,transparent) 0,color-mix(in srgb,var(--accent) 5%,transparent) 11px,color-mix(in srgb,var(--accent) 15%,transparent) 21px,color-mix(in srgb,var(--accent) 7%,transparent) 30px,color-mix(in srgb,var(--accent) 20%,transparent) 38px)';
  cloth.append(folds); frame.append(cloth);
  // Beside the text it is over the words and under the settings that are open.
  T.element.parentElement.append(frame);
  const at = frame.getBoundingClientRect();
  frame.style.translate = `${left - at.left}px ${top - at.top}px`;
  T.leave(() => frame.remove());
  const move = T.mover(cloth);
  return {
    left, right, folds,
    edge(x, ms) { move.to({ x: clamp(x, left - 4, right + 4) - left }, ms); },
    /** It is what the page shows by itself from now on. */
    away() { frame.remove(); }
  };
}

export const jobs = {
  // He slides down the thread of the contents, from the line that was the current one to the one that was pressed
  // (`to`). The page has run there meanwhile, so the way is as long as it is, and the rounds are as many as it takes.
  pole: {
    real: false, way: 1, room: [.29, .45, 1.02, .05],
    place(box, way, element) {
      const thread = element.closest('.rd-thread')?.querySelector('i')?.getBoundingClientRect();
      return !!thread && [thread.left + 1 + .1 * HIGH, words(element).top + 4];
    },
    begin(T, s) {
      const far = (words(s.to).top - words(T.element).top) / T.high;
      T.rounds = far < 1.3 ? 2 : clamp(Math.round(far / .55), 3, 7);
      T.pace = Array.from({ length: T.rounds }, (_, i) => [.6, 1][i] ?? 1.25);
      T.step = far / (T.pace.reduce((a, b) => a + b, 0) * 6 + .8);
      T.down = 0;
      // The thread is a string as long as he is on it. Above him it is as long as he needs it.
      const thread = T.element.closest('.rd-thread'), real = thread.querySelector('i'), feet = T.window(0, 0)[1], end = thread.getBoundingClientRect().bottom;
      T.hide(real);
      const line = real.parentElement.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both', pseudoElement: '::before' });
      T.leave(() => line.cancel());
      T.top = T.y(1.16); T.end = Math.max(end - feet, T.y(-far) + 6);
      const string = (color, wide) => `<svg width="80" height="1" style="position:absolute;left:-40px;top:${T.top}px;overflow:hidden"><path fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round" transform="translate(40 ${-T.top})"/></svg>`;
      T.string = T.make('', string('var(--border)', 1.5) + string('var(--accent)', 2.5) + '<i style="position:absolute;width:8px;height:8px;margin:-4px;background:var(--fb-copper);rotate:45deg"></i>', 'under');
      T.string.style.left = T.x(-.1) + 'px';
      T.string.animate([{ clipPath: 'inset(0 -60px -900px -60px)', opacity: 0 }, { clipPath: `inset(${T.top}px -60px -900px -60px)`, opacity: 1 }], { duration: 160, easing: 'ease-out' });
      T.word = T.mover(s.to, [0, -1]);
    },
    go(n, T, s) {
      const round = s.slid ?? 0;
      if (n === 12) s.over = round + 1 >= T.rounds;
      return n > 6 && n < 13 ? [0, -T.step * T.pace[Math.min(round, T.rounds - 1)]] : n === 13 ? [0, -T.step * .5] : n === 14 ? [0, -T.step * .3] : null;
    },
    paint(T, n, s) {
      const round = s.slid ?? 0;
      // In the air there is nothing under him.
      T.shade(n > 4 && n < 16 ? 0 : 1);
      T.down += n > 6 && n < 13 ? T.step * T.pace[Math.min(round, T.rounds - 1)] : n === 13 ? T.step * .5 : n === 14 ? T.step * .3 : 0;
      // It bends where his fists and his shins are, and the knot runs under his shoes.
      const [x, y, , , turn] = T.drawn('line'), at = high => T.x(x + .1 + Math.tan(turn * Math.PI / 180) * (y - high)), low = high => T.y(high - T.down);
      const y1 = low(.8), y2 = low(.22), x1 = at(.8), x2 = at(.22), part = (y2 - y1) / 3, lean = (x2 - x1) / 3, knot = low(-.03);
      const [whole, done, tip] = T.string.children;
      for (const svg of [whole, done]) {
        svg.setAttribute('height', Math.max(1, (svg === whole ? T.end : Math.min(knot, T.end)) - T.top));
        svg.firstChild.setAttribute('d', `M0 ${T.top}C0 ${(T.top + y1) / 2} ${x1 - lean} ${y1 - part} ${x1} ${y1}C${x1 + lean} ${y1 + part} ${x2 - lean} ${y2 - part} ${x2} ${y2}C${x2 + lean * .5} ${y2 + part * .5} 0 ${y2 + (T.end - y2) * .4} 0 ${Math.max(T.end, y2 + 8)}`);
      }
      tip.style.translate = `${n < 15 ? at(-.03) * .6 : 0}px ${Math.min(knot, T.end)}px`;
      if (n === 14) puffs(T, 0, .02 - T.down, { many: 3, size: 4, far: .16, up: -.05, color: 'var(--fb-copper)' });
      // The words that he lands on give way under him.
      if (n === 16) {
        const bright = s.to.animate([{ color: 'var(--accent)' }, { color: 'var(--accent)' }], { duration: 1, fill: 'both' });
        T.leave(() => bright.cancel());
      }
      if (n > 15 && n < 21) T.word.to({ y: { 16: 5, 17: -2, 18: 4, 19: 1 }[n] ?? 0 }, 45);
      if (n === 22) puffs(T, .16, .8 - T.down, { many: 2, size: 7, far: .05, up: .08 });
      if (n === 23) T.string.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'both' });
    }
  },

  // He rolls the pressed speed (`to`) as a ball from the old one to its place. The new one counts since the press.
  slider: {
    real: false, room: [.68, .42, 1.02, .05],
    place: (box, way) => [middle(box) + way * .37 * HIGH, box.bottom - 1],
    pieces: {
      knob: { takes: true, draw: 'display:grid;place-items:center;border-radius:50%;border:2px solid var(--accent);background:var(--bg);color:var(--text);font:650 13px/1 Inter,system-ui,sans-serif;box-shadow:0 2px 5px #0a1e2230' },
      label: { none: true }
    },
    begin(T, s) {
      const far = Math.abs(middle(s.to.getBoundingClientRect()) - middle(T.element.getBoundingClientRect())) / T.high;
      T.far = far;
      // One round is one speed further. For a long way he takes longer strides.
      s.left = clamp(Math.round(far / .4), 1, 3);
      T.step = far / s.left / 8;
      T.pieces.knob.element.textContent = s.to.textContent;
      T.pieces.knob.element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
    },
    go: (n, T) => n > 6 && n < 15 ? [-T.step, 0] : null,
    paint(T, n, s) {
      if (n === 16) puffs(T, -.4 - T.far, .03, { many: 4, size: 6, far: .2 });
      if (n < 23) return;
      // It goes into the button, which answers.
      T.button ??= T.mover(s.to);
      T.button.to(n === 23 ? { sx: 1.07, sy: 1.07 } : {}, 70);
      if (n === 23) T.pieces.knob.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'both' });
    }
  },

  // He pumps up the A of the button for larger text. It is a copy that grows out of the button and goes back into it.
  pump: {
    room: [.78, .44, 1.02, .05],
    place: (box, way) => [middle(box) + way * .295 * HIGH, box.bottom - 3],
    draw: 'color:var(--text)', html: '<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible;transform-origin:50% 100%"><text x="50" y="100" text-anchor="middle" font-size="150" fill="currentColor"></text></svg>',
    pieces: { hose: { front: true, draw: 'background:#1f3a38;border-radius:4px' } },
    begin(T) {
      const real = T.element.querySelector('big') ?? T.element, font = getComputedStyle(real), letter = T.main.element.firstElementChild;
      letter.firstElementChild.textContent = real.textContent.trim();
      letter.style.fontFamily = font.fontFamily;
      // The capital is two thirds of its size high, and stands on a line in the middle of the button.
      const high = parseFloat(font.fontSize) * .66, up = T.element.offsetHeight / 2 - high / 2 - 3;
      T.small = { scale: high / (.3 * T.high), up };
      T.letter = letter;
      T.hide(real);
      letter.animate([{ scale: T.small.scale, translate: `0 ${-up}px` }, { scale: 1, translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    },
    paint(T, n) {
      if (n === 9 || n === 13 || n === 16) puffs(T, n === 16 ? -.47 : -.33, .02, { many: n === 16 ? 5 : 3, size: 7, far: n === 16 ? .36 : .2 });
      if (n === 16) T.magic.ring(...T.window(-.47, .34), 70, .6);
      if (n !== 23) return;
      const now = .62 / .3;
      T.letter.animate([{ scale: 1, translate: '0 0' }, { scale: T.small.scale / now, translate: `${.16 * T.high * T.way / now}px ${-T.small.up / now}px` }], { duration: 160, easing: 'ease-in', fill: 'both' });
    }
  },

  // The focus mode dims everything but the paragraph that is read. He pulls that over the text like a curtain, two
  // rounds of strides, and then it runs on alone. It is as pale as the page makes the words itself.
  curtain: {
    real: false, way: 1, above: 1002, room: [.45, .4, 1.02, .05],
    place(box, way, element) {
      const y = Math.min(innerHeight - 46, box.bottom + 8);
      return !!element.querySelector(':scope > [data-now]') && y - box.top > 260 && [endOf(element) - HAND * HIGH, y];
    },
    start(T) {
      // The words are held bright until it is over them.
      const held = [...T.element.children].filter(e => !e.hasAttribute('data-now')).filter(e => { const r = e.getBoundingClientRect(); return r.bottom > -40 && r.top < innerHeight + 40; })
        .map(e => e.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1, fill: 'both' }));
      T.dim = () => held.splice(0).forEach(one => one.cancel());
      T.leave(T.dim);
      T.curtain = curtainOver(T);
      T.curtain.edge(T.curtain.right + 4, 1);
      T.went = 0;
    },
    go: n => n > 8 && n < 17 ? [-STRIDE, 0] : null,
    paint(T, n) {
      if (n > 8 && n < 17) T.went += STRIDE;
      if (n < 17) T.curtain.edge(T.window(0, 0)[0] + (T.drawn('curtain')[0] - 3) * T.high, T.ms * .8);
      if (n === 17) {
        T.curtain.edge(T.curtain.left - 4, 480);
        T.curtain.folds.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 200, fill: 'both' });
        T.later(620, () => { T.dim(); T.curtain.away(); });
      }
    }
  },
  // The same drawings from the end to the beginning. The page is bright since the press, and the curtain shows what it was.
  'curtain-off': {
    source: 'curtain', picture: n => 17 - n, real: false, way: 1, above: 1002, room: [.45, 1.5, 1.02, .05],
    place(box, way, element) {
      const y = Math.min(innerHeight - 46, box.bottom + 8);
      return !!element.querySelector(':scope > [data-now]') && y - box.top > 260 && [endOf(element) - (HAND + STRIDE * STRIDES) * HIGH, y];
    },
    start(T) {
      T.curtain = curtainOver(T);
      T.curtain.edge(T.curtain.left - 4, 1);
      T.curtain.folds.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
      // It comes to his hand while he is on his way.
      T.later(20, () => T.curtain.edge(endOf(T.element) - STRIDE * STRIDES * T.high, 330));
    },
    go: (n, T, s) => n < 10 && (n > 1 || s.rounds) ? [STRIDE, 0] : null,
    paint(T, n) {
      if (n < 15) T.curtain.edge(T.window(0, 0)[0] + (T.drawn('curtain')[0] - 3) * T.high, T.ms * .8);
      else if (n === 15) T.curtain.edge(T.curtain.right + 4, 120);
    }
  },

  // He runs along the widest line of a new mark, and its colour comes out of his marker. Until then it is only pale.
  // Lines above it are painted when he sets the marker down, and those below when he lifts it.
  marker: {
    real: false, way: 1, room: [.5, .6, 1.02, .05],
    place(box, way, element) {
      const lines = linesOf(element);
      if (!lines.length || getComputedStyle(element).direction === 'rtl') return false;
      const line = widest(lines);
      return line.right < innerWidth - 8 && [line.left - TIP * HIGH, line.bottom - 1];
    },
    start(T) {
      const lines = linesOf(T.element), line = widest(lines), paper = share => `color-mix(in srgb, var(--rd-tint) ${share}%, transparent)`;
      T.long = (line.right - line.left) / T.high;
      // The pale ground and the colour on it are together what the mark looks like by itself.
      const pieces = new Map(), running = new Map();
      for (const { parts } of lines) for (const [piece] of parts) pieces.set(piece, 0);
      const look = wide => ({ backgroundColor: paper(12), backgroundImage: `linear-gradient(${paper(25)}, ${paper(25)})`, backgroundRepeat: 'no-repeat', backgroundSize: `${wide.toFixed(1)}px 100%`, boxDecorationBreak: 'slice', webkitBoxDecorationBreak: 'slice' });
      const before = lines.slice(0, lines.indexOf(line)).reduce((sum, { parts }) => sum + parts.reduce((a, [, wide]) => a + wide, 0), 0);
      /** Paints so many pixels of the widest line, or all of the lines. */
      T.fill = (wide, ms = 1, all = false) => {
        let left = all ? Infinity : wide < 0 ? 0 : before + wide;
        const next = new Map([...pieces.keys()].map(piece => [piece, 0]));
        for (const { parts } of lines) for (const [piece, w] of parts) { next.set(piece, next.get(piece) + clamp(left, 0, w)); left -= w; }
        for (const [piece, w] of next) {
          const now = piece.animate([look(pieces.get(piece)), look(w)], { duration: ms, fill: 'both' });
          running.get(piece)?.cancel(); running.set(piece, now); pieces.set(piece, w);
        }
      };
      T.fill(-1);
      T.leave(() => running.forEach(one => one.cancel()));
      T.more = lines.length - 1 - lines.indexOf(line);
      T.went = 0;
    },
    begin(T, s) { s.left = clamp(Math.round(T.long / RUN), 1, 7); T.step = T.long / s.left / 8; },
    go: (n, T) => n > 8 && n < 17 ? [T.step, 0] : null,
    paint(T, n) {
      if (n > 8 && n < 17) T.went += T.step;
      if (n === 8) T.fill(3, 60);
      if (n > 8 && n < 17) T.fill(T.went * T.high, T.ms * .8);
      if (n === 17) T.fill(0, 120 * Math.max(1, T.more), true);
      if (n === 8 || n === 17) puffs(T, TIP + T.went, .02, { many: 4, size: 5, far: .13, up: .07, color: getComputedStyle(T.element).getPropertyValue('--rd-tint') });
      if (n === 20) {
        const note = T.make('color:var(--accent);font:700 17px/1 var(--fb-serif),serif', '&#9834;', 'front');
        note.animate([{ translate: `${T.x(.34)}px ${T.y(1.02)}px`, opacity: 0, rotate: '-8deg' }, { opacity: 1, offset: .3 }, { translate: `${T.x(.44)}px ${T.y(1.24)}px`, opacity: 0, rotate: '12deg' }], { duration: 620, easing: 'ease-out', fill: 'both' });
      }
    }
  }
};
