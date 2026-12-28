// He passes the time with the visitor: he turns a crank while something is sent, spins the ring of a search, hauls up
// the next articles, shows that a button does not move yet, and mends one that says Try again.
import { HIGH } from '../work.js?v=fb-portrait-15';

/** Something that lies on the element and goes with it. The element may get wider or narrower meanwhile. */
function skin(T, html) {
  const { element, box, way } = T, thing = T.make(`${way > 0 ? `left:auto;right:${-T.x(box.r)}` : `left:${T.x(box.r)}`}px;top:${T.y(box.t)}px;overflow:hidden;border-radius:${getComputedStyle(element).borderRadius}`, html, 'under');
  const mover = T.mover(thing, [way, -1]);
  return { thing, follow() {
    thing.style.width = element.offsetWidth + 'px'; thing.style.height = element.offsetHeight + 'px';
    if (T.main) mover.to(T.main.now, Math.min(42, T.ms * .8));
  } };
}
/** A breath of dust that leaves a place of the drawing and goes `far` to the side. */
function puff(T, x, y, far) {
  for (const [size, up, share] of [[.05, .02, .6], [.07, 0, 1], [.045, -.03, .8]]) {
    const thing = T.make(`width:${size * T.high}px;height:${size * T.high}px;border-radius:50%;background:var(--sub);opacity:0`);
    T.at(thing, x, y, { o: 0 });
    thing.animate([{ transform: 'scale(.3)', opacity: .5 }, { transform: `translate(${T.x(far * share)}px,${T.y(up)}px) scale(1.3)`, opacity: 0 }], { duration: 480, easing: 'ease-out' });
  }
}

/** How much of one push is done in each picture of a turn of the crank: he presses it down in 9 to 14. */
const DOWN = [0, .05, .2, .4, .6, .8, .95, 1, 1, 1, 1, 1];
/** The ring as large as he holds it. */
const RING = .36;

export const jobs = {
  // A line along the lower edge of the button gets longer with every push, from his side on. How long it takes nobody knows, so it is
  // full only when the answer is there, and never if it `failed`.
  crank: {
    stays: true, room: [.6, .45, 1.02, .05], slip: .4,
    begin(T) {
      T.line = skin(T, `<i style="position:absolute;inset:auto 0 0;height:3px;background:#e8ac28;transform-origin:${T.way > 0 ? 'right' : 'left'};scale:0 1;transition:scale .09s linear,opacity .2s"></i>`);
    },
    paint(T, n, scene) {
      T.line.follow();
      const line = T.line.thing.firstChild;
      line.style.scale = `${n < 7 ? 0 : n > 18 && !scene.failed ? 1 : 1 - .6 ** (scene.rounds + (DOWN[n - 7] ?? 1))} 1`;
      line.style.opacity = n > 21 || scene.failed ? 0 : 1;
      if (n === 21) puff(T, -.17, .7, -.2);
    }
  },
  // The field that he points at lights up. `field` comes with the scene (components/errands/waits.ts).
  stuck: {
    align: 'top', room: [.65, .4, 1.02, .05], slip: .4,
    paint(T, n, { field }) {
      if (n !== 20 || !field?.isConnected || field.value) return;
      const thing = T.make('', '', 'under'), from = thing.getBoundingClientRect(), box = field.getBoundingClientRect();
      thing.style.cssText += `left:${box.left - from.left}px;top:${box.top - from.top}px;width:${box.width}px;height:${box.height}px;border-radius:${getComputedStyle(field).borderRadius};box-shadow:0 0 0 2px var(--accent),0 0 0 7px color-mix(in srgb,var(--accent) 20%,transparent);opacity:0`;
      thing.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1000 });
    }
  },
  // The wrench holds the upper corner beside him, whatever size the button has.
  mend: {
    align: 'top', room: [.6, .45, 1.02, .05], slip: .4,
    paint(T, n) {
      if (n === 18) T.magic.ring(...T.window(T.box.r - .02, T.box.t), 26, .9);
    }
  },
  // On a wide button he leaves the words in the middle free, and on a narrow one he stands close to its end.
  haul: {
    align: 'top', stays: true, room: [.5, .5, 1.05, .35], then: 'hopoff',
    place: (box, way) => [(way > 0 ? box.right : box.left) - way * HIGH * (box.width > HIGH * 5 ? 1.25 : .5), box.top],
    // On Thoughts the button is nothing but words, so it gets a frame for as long as he pulls on it.
    begin(T) {
      if (getComputedStyle(T.element).borderTopStyle !== 'none') return;
      T.frame = skin(T, '<i style="position:absolute;inset:0;border:1px solid var(--border);border-radius:9px;transition:opacity .2s"></i>');
      T.frame.thing.animate([{ opacity: 0 }, { opacity: 1 }], 250);
    },
    // When the new cards are there he stands on the edge of the first one, which is not quite where that of the button was.
    go(n, T) {
      if (!T.gone || T.card !== undefined) return null;
      const card = document.elementFromPoint(...T.window(0, -.15))?.closest('.lb-card-v2, .blog-post'), around = card?.offsetParent;
      T.card = around ? T.mover(card, [0, 1]) : null;
      return around && [0, (T.window(0, 0)[1] - around.getBoundingClientRect().top - around.clientTop - card.offsetTop) / HIGH];
    },
    // The rope goes down behind the upper edge of the button, and only his shoes are in front of it.
    paint(T, n) {
      const [, middle,, high] = T.drawn(0), y = middle + high / 2, a = n === 20 ? .1 : n > 20 || n < 4 ? -.18 : -.327, b = n > 19 ? .34 : .225;
      T.cut([[-3, y], [3, y], [3, 3], [-3, 3]], [[a, y + .002], [b, y + .002], [b, -.4], [a, -.4]]);
      if (n === 19) for (const x of [-.34, .33]) puff(T, x, .02, x);
      if (T.frame) {
        T.frame.follow();
        T.frame.thing.firstChild.style.opacity = T.gone ? 0 : 1;
      }
      // The new card gives way as the button did.
      T.card?.to({ y: T.y(y) }, Math.min(42, T.ms * .8));
    }
  },
  // He is sent to what the ring of the search lies in, because the ring itself is gone as soon as the answer is there.
  // He plays with one of his own, which takes its place, its look and its turning.
  spin: {
    align: 'middle', room: [.6, .4, 1.5, .02], real: false, pieces: { 'ring between his palms': { none: true }, 'ring again': { none: true } }, ring: '.lb-search-spinner',
    place(box, way, element) {
      const ring = element.querySelector(this.ring)?.getBoundingClientRect();
      return ring?.width ? [ring.left + ring.width / 2 + way * .37 * HIGH, ring.top + ring.height / 2 + .8 * HIGH] : null;
    },
    begin(T) {
      const real = T.element.querySelector(this.ring), wide = RING * T.high;
      T.small = (real?.offsetWidth || 16) / wide;
      if (real) T.hide(real);
      T.ring = T.mover(T.make(`width:${wide}px;height:${wide}px;left:${T.x(-.37) - wide / 2}px;top:${T.y(.8) - wide / 2}px`, '<i style="position:absolute;inset:0;border:4px solid var(--accent);border-top-color:color-mix(in srgb,var(--accent) 25%,transparent);border-radius:50%;animation:lb-spin .7s linear infinite"></i>', 'under'));
      // Clapped flat it is seen from its edge, and only what looks out below his hands.
      T.flat = T.make(`width:3px;height:${.135 * T.high}px;margin-left:-1px;top:${T.y(.47)}px;border-radius:0 0 3px 3px;background:var(--accent);opacity:0`, '', 'over');
    },
    paint(T, n) {
      const soon = Math.min(42, T.ms * .8), put = ([x, y, w, h], size, o = 1, ms = soon) => T.ring.to({ x: T.x(x + .37), y: T.y(y - .8), sx: w / RING * size, sy: h / RING * size, o }, ms);
      T.flat.style.opacity = n === 21 ? 1 : 0;
      if (n < 21) put(T.drawn(0), n === 1 ? T.small : n === 2 ? (1 + T.small) / 2 : 1, 1, n === 1 ? 1 : soon);
      else if (n > 21) put(T.drawn(2), [1, .7, T.small][n - 22], [1, .8, 0][n - 22], n === 22 ? 1 : soon);
      else T.ring.to({ ...T.ring.now, o: 0 }, 1);
    }
  }
};
