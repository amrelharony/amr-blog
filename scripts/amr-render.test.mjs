import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

// Track the horizontal projection of the canvas transform, including nested
// rotations, so the checks use the actual widths and offsets from figure.json.
async function renderer(speechHeight = 5 * 128) {
  const draws = [];
  function canvas() {
    const surface = { width: 384, height: 512, style: {}, getContext: () => pen };
    const stack = [];
    let a = 1, c = 0, e = 0, clipped = false;
    const pen = {
      canvas: surface,
      save() { stack.push([a, c, e, clipped, this.globalAlpha]); },
      restore() { [a, c, e, clipped, this.globalAlpha] = stack.pop(); },
      getTransform() { return { a, c, e }; },
      setTransform(x, b, y, d, offset) {
        if (typeof x === 'object') ({ a, c, e } = x);
        else [a, c, e] = [x, y, offset];
      },
      translate(x, y) { e += a * x + c * y; },
      scale(x, y) { a *= x; c *= y; },
      rotate(r) {
        const s = Math.sin(r), t = Math.cos(r);
        [a, c] = [a * t + c * s, c * t - a * s];
      },
      clip() { clipped = true; },
      drawImage(image, sx, sy, sw, sh, x, y, w, h) {
        const file = image.src ? new URL(image.src).pathname.split('/').pop() : 'canvas';
        const right = e + a * x + c * y + Math.max(0, a * w) + Math.max(0, c * h);
        draws.push({ surface, file, right, sx, sy, sw, sh, clipped, alpha: this.globalAlpha });
      },
    };
    for (const key of ['clearRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo']) {
      pen[key] = () => {};
    }
    return surface;
  }
  vi.spyOn(Math, 'random').mockReturnValue(.89);
  vi.stubGlobal('document', { createElement: canvas });
  vi.stubGlobal('navigator', { connection: { effectiveType: '4g' } });
  vi.stubGlobal('Image', class {
    async decode() {
      if (!this.src.includes('/speech.webp')) return;
      if (!speechHeight) throw new Error('offline');
      this.naturalHeight = speechHeight;
    }
  });
  vi.stubGlobal('fetch', async url => ({
    ok: true,
    json: async () => {
      const path = new URL(url).pathname.split('/amr-live/').pop();
      return JSON.parse(readFileSync(new URL('../public/amr-live/' + path, import.meta.url), 'utf8'));
    },
  }));
  const live = await import('../public/amr-live/live.js');
  expect(await live.open()).toBe(true);
  await Promise.all([live.turnHeads(), live.turnFaces(), live.prepare('attention')]);
  function frame(actor) {
    draws.length = 0;
    actor.paint();
    return draws;
  }
  return { live, canvas, frame };
}

test('transitions draw one opaque head, including the first frame after rest', async () => {
  const { live, canvas, frame } = await renderer();
  for (const name of ['wave', 'tell', 'listen', 'ask-you']) {
    await live.prepare(name);
    const screen = canvas(), actor = live.create(screen);
    actor.show('rest');
    actor.show(name);
    for (let ms = 0; ms <= 640; ms += 16) {
      if (ms) actor.advance(16);
      const draws = frame(actor);
      const heads = draws.filter(d => d.file.startsWith('head-') && !d.clipped);
      expect(heads, name + ' at ' + ms + 'ms').toHaveLength(1);
      expect(heads[0].surface).toBe(screen);
      const bodies = draws.filter(d => d.file.startsWith('body-'));
      expect(bodies, name + ' at ' + ms + 'ms').toHaveLength(1);
      expect(bodies[0].surface).toBe(screen);
      expect(draws.every(d => d.surface !== screen || d.alpha === 1)).toBe(true);
    }
    actor.show('rest');
    expect(frame(actor).map(d => d.file)).toEqual(['fb-attention.webp']);
  }
});

test('a wink closes only the screen-left eyelid, then restores the same portrait', async () => {
  const { live, canvas, frame } = await renderer();
  expect(await live.prepare('wink')).toBe(true);
  for (const side of [false, true]) {
    const actor = live.create(canvas());
    actor.toward(side);
    actor.show('rest');
    const [portrait] = frame(actor);
    actor.show('wink');
    for (const [step, tile] of [[16, 8], [95, 9], [130, 8], [64, -1]]) {
      actor.advance(step);
      const [face, lid, ...extra] = frame(actor);
      expect(face).toEqual(portrait);
      expect(extra).toHaveLength(0);
      if (tile < 0) expect(lid).toBeUndefined();
      else {
        expect(lid).toMatchObject({ file: 'speech.webp', sx: (tile - 8) * 232, sy: 256, sw: 116, sh: 128, alpha: 1 });
        expect(lid.right).toBeCloseTo(192);
      }
    }
    actor.show('wink', 1);
    expect(frame(actor)).toEqual([portrait]);
    actor.show('wink', 0, { still: true });
    actor.advance(120);
    expect(frame(actor)).toEqual([portrait]);
    actor.show('wink');
    actor.advance(120);
    actor.show('rest');
    expect(frame(actor)).toEqual([portrait]);
  }
});

test('phone roll leaves room for the extended hand without moving the stage origin', async () => {
  const { live, canvas, frame } = await renderer();
  for (const name of ['tell', 'inform', 'point', 'present', 'aim', 'say-down']) {
    await live.prepare(name);
    for (const roll of [-1, 1]) {
      const screen = canvas(), actor = live.create(screen, () => ({ roll, pitch: 0, yaw: 0 }));
      actor.toward(true);
      actor.show('rest');
      for (let i = 0; i <= (name === 'say-down' ? 2 : 0); i++) {
        actor.show(name, i);
        actor.advance(780);
      }
      const arm = frame(actor).find(d => d.file === 'body-arm-to-chat.webp');
      expect(arm.right, name + ' at roll ' + roll).toBeLessThan(screen.width);
      expect(screen.style.left).toBe('0%');
      actor.show('rest');
      expect(screen.width).toBe(384);
    }
  }
});

test('gaze follows screen directions on both sides while resting and speaking', async () => {
  const { live, canvas, frame } = await renderer();
  await live.prepare('say-open');
  // x, y, resting portrait frame, resting eye overlay, speaking eye overlay
  const directions = [
    [-1, -1, 11, -1, 16], [0, -1, 0, 13, 13], [1, -1, 17, -1, 17],
    [-1, 0, 9, -1, 10], [0, 0, 0, -1, -1], [1, 0, 15, -1, 11],
    [-1, 1, 0, 14, 14], [0, 1, 23, -1, 12], [1, 1, 0, 15, 15],
    [.08, -.36, 0, 13, 13], [-.08, .35, 20, -1, 12], [.45, .55, 0, 15, 15],
    [.14, 0, 0, -1, -1], [-.18, 0, 7, -1, 10], [.18, 0, 13, -1, 11],
  ];
  for (const side of [false, true]) for (const speaking of [false, true]) {
    for (const [x, y, cell, restingEye, talkingEye] of directions) {
      const actor = live.create(canvas());
      actor.toward(side);
      actor.show('rest');
      if (speaking) { actor.show('say-open'); actor.mouth('mouth-ee'); }
      actor.look(x, y, 3);
      actor.advance(650);
      const eyes = frame(actor).filter(d => d.file === 'speech.webp' && d.sy >= 256);
      const expected = speaking ? talkingEye : restingEye;
      expect(eyes.map(d => d.sx / 232 + 4 * d.sy / 128)).toEqual(expected < 0 ? [] : [expected]);
      if (!speaking) expect(actor.state().cell).toBe(cell);
    }
  }
});

test('offline diagonal looks never turn upward when the target is below', async () => {
  const { live, canvas } = await renderer(0);
  const actor = live.create(canvas());
  actor.show('rest');
  for (const x of [-1, 1]) {
    actor.look(x, 1);
    actor.advance(650);
    expect(actor.state().cell).toBe(x < 0 ? 9 : 15);
  }
});

test('a cached four-row sheet uses the correct horizontal eye instead of an empty fifth row', async () => {
  const { live, canvas, frame } = await renderer(4 * 128);
  await live.prepare('say-open');
  const actor = live.create(canvas());
  actor.show('rest');
  actor.show('say-open');
  for (const x of [-1, 1]) {
    actor.look(x, -1);
    actor.advance(650);
    const eye = frame(actor).find(d => d.file === 'speech.webp');
    expect([eye.sx, eye.sy]).toEqual([(x < 0 ? 2 : 3) * 232, 256]);
  }
});
