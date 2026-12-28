// The small things that leave Amr's pictures and go on over the page: a ring where a hand meets something, the kiss,
// the confetti, the sheet he tore off, and the pointer that he catches. Each lies over everything, is in nobody's way
// and removes itself. Places are pixels of the window.

const above = 'position:fixed;left:0;top:0;z-index:1006;pointer-events:none;';
function put(style, inside = '', tag = 'span') {
  const thing = document.createElement(tag);
  thing.setAttribute('aria-hidden', 'true');
  thing.dataset.amrMagic = '';
  thing.style.cssText = above + style;
  thing.innerHTML = inside;
  // An open window lies over the whole page, so it has to be in there.
  (document.querySelector('dialog:modal') ?? document.body).append(thing);
  return thing;
}
/** It is gone when its last movement ends, and in any case after a while. */
function away(thing, animation, most = 5000) {
  const gone = () => thing.remove();
  animation?.finished.then(gone, gone);
  setTimeout(gone, most);
  return thing;
}

/** A ring that opens where he touches the glass. */
export function ring(x, y, size, strong = 1) {
  const thing = put(`width:${size}px;height:${size}px;border-radius:50%;border:${Math.max(1.5, size * .05)}px solid rgb(255 206 92 / ${.85 * strong});box-shadow:0 0 ${size * .3}px rgb(255 206 92 / ${.5 * strong});translate:${x - size / 2}px ${y - size / 2}px`);
  away(thing, thing.animate([{ scale: .35, opacity: 1 }, { scale: 1.25, opacity: .7, offset: .45 }, { scale: 1.7, opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'forwards' }));
}

/** Dust that his soles push away to both sides when he comes down, or jumps off. */
export function dust(x, y, size, strong = 1) {
  for (const side of [-1, 1]) for (const [far, high, large] of [[1, .1, .5], [.66, .3, .36], [.36, .16, .26]]) {
    const wide = size * large, at = (share, scale) => ({ translate: `${x + side * size * (.2 + far * share) - wide / 2}px ${y - size * high * share - wide * .4}px`, scale });
    const thing = put(`width:${wide}px;height:${wide * .8}px;border-radius:50%;background:radial-gradient(closest-side,var(--sub,#8a95a8),transparent);opacity:0`);
    away(thing, thing.animate([{ ...at(0, .4), opacity: .5 * strong }, { ...at(.75, 1), opacity: .34 * strong, offset: .5 }, { ...at(1, 1.35), opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.1,.7,.4,1)' }));
  }
}

/** The kiss he blows: one small heart that comes towards the reader. */
export function heart(x, y, size, to = [innerWidth / 2, innerHeight / 2]) {
  const thing = put(`width:${size}px;height:${size}px`, '<svg viewBox="0 0 32 32" width="100%" height="100%"><path d="M16 28S3 20 3 11a7 7 0 0 1 13-3.5A7 7 0 0 1 29 11c0 9-13 17-13 17Z" fill="#f2b33d" stroke="#fff3cf" stroke-width="1.6"/></svg>');
  thing.style.filter = 'drop-shadow(0 2px 3px #0a1c1c44)';
  const far = [Math.max(-260, Math.min(260, to[0] - x)) * .7, Math.max(-260, Math.min(-90, to[1] - y))];
  const at = (share, high, scale, turn) => ({ translate: `${x - size / 2 + far[0] * share}px ${y - size / 2 + far[1] * high}px`, scale, rotate: `${turn}deg` });
  away(thing, thing.animate([{ ...at(0, 0, .3, -14), opacity: 0 }, { ...at(.16, .22, .9, 10), opacity: 1, offset: .16 }, { ...at(.5, .62, 1.5, -10), opacity: 1, offset: .55 }, { ...at(1, 1, 2.6, 6), opacity: 0 }], { duration: 1700, easing: 'ease-out', fill: 'forwards' }));
}

const PAPERS = ['#f2b33d', '#1d8f83', '#7de3ce', '#fff1cf', '#e2744a', '#6f7a1f'];
/** Confetti from where his heels meet. It falls to the floor he stands on. */
export function confetti(x, y, size, floor, random = Math.random) {
  for (let i = 0; i < 26; i++) {
    const wide = size * (.05 + random() * .05), thing = put(`width:${wide}px;height:${wide * (1 + random())}px;background:${PAPERS[i % PAPERS.length]};border-radius:${i % 4 ? 1 : 50}${i % 4 ? 'px' : '%'}`);
    const side = (random() - .5) * size * 2.6, high = size * (.35 + random() * .95), spin = (random() - .5) * 1400;
    const at = (share, dy, turn) => ({ translate: `${x + side * share}px ${dy}px`, rotate: `${turn}deg` });
    away(thing, thing.animate([{ ...at(0, y, 0), easing: 'cubic-bezier(.1,.8,.5,1)' }, { ...at(.55, y - high, spin * .4), offset: .32, easing: 'cubic-bezier(.5,0,.8,.6)' },
      { ...at(1, floor, spin), opacity: 1, offset: .86 }, { ...at(1.02, floor, spin), opacity: 0 }], { duration: 1500 + random() * 900, fill: 'forwards' }));
  }
}

/** The sheet he tore off his pad sails from his hand to the pointer, and is gone there. */
export function sheet([x, y], [toX, toY], high) {
  const wide = high * .68, thing = put(`width:${wide}px;height:${high}px;background:linear-gradient(#fbf1cc,#f4e6b4);border-radius:1px;box-shadow:0 3px 6px #0a1c1c33`);
  const at = (share, lift, turn, scale) => ({ translate: `${x - wide / 2 + (toX - x) * share}px ${y - high / 2 + (toY - y) * share - lift}px`, rotate: `${turn}deg`, scale });
  const lift = 40 + Math.abs(toX - x) * .1;
  away(thing, thing.animate([{ ...at(0, 0, 0, 1) }, { ...at(.3, lift, -24, 1.15), offset: .3 }, { ...at(.7, lift * .8, 18, 1.2), offset: .68 }, { ...at(1, 0, -6, .8), opacity: 1, offset: .93 }, { ...at(1, 0, 0, .3), opacity: 0 }],
    { duration: 1150, easing: 'ease-in-out', fill: 'forwards' }));
}

const ARROW = '<svg viewBox="0 0 20 28" width="100%" height="100%"><path d="M2 2v20l5-4.6 3.3 7.6 3.7-1.6-3.3-7.4H17Z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
/**
 * The game with the pointer: a copy of it slips between his palms, is not to be found, and jumps out again.
 * The real one is only invisible for as long as this lasts, and comes back at once when it is needed.
 */
export function snatch(where) {
  const hide = document.createElement('style');
  hide.textContent = '*,*::before,*::after{cursor:none!important}';
  document.head.append(hide);
  const copy = put('width:16px;height:22px', ARROW), stop = new AbortController();
  const from = where(), safety = setTimeout(() => give(), 3400);
  let gone = false;
  function give() {
    if (gone) return;
    gone = true;
    clearTimeout(safety); stop.abort(); hide.remove(); copy.remove();
  }
  for (const type of ['pointerdown', 'wheel', 'keydown', 'blur']) addEventListener(type, give, { capture: true, passive: true, signal: stop.signal });
  copy.style.translate = `${from.x}px ${from.y}px`;
  return {
    /** Into his palms, which are there. */
    into(x, y) { if (!gone) copy.animate([{ translate: `${from.x}px ${from.y}px` }, { translate: `${x}px ${y}px`, scale: .7 }], { duration: 60, fill: 'forwards' }).finished.then(() => { copy.style.opacity = '0'; }, () => {}); },
    /** Out again, to where the pointer of the visitor is by now. */
    out(x, y) {
      if (gone) return;
      const to = where();
      copy.style.opacity = '';
      copy.animate([{ translate: `${x}px ${y}px`, scale: .4 }, { translate: `${(x + to.x) / 2}px ${Math.min(y, to.y) - 46}px`, scale: 1.5, offset: .5 }, { translate: `${to.x}px ${to.y}px`, scale: 1 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.then(give, give);
    },
    give
  };
}
