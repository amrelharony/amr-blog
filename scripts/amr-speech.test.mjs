import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';

const read = path => readFileSync(new URL('../public/amr-live/' + path, import.meta.url));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

// Exercise the real player and its frame metadata. Record which source rectangles
// reach the canvas without requiring a display server in the CI job.
async function player(decodeSpeech = () => Promise.resolve()) {
  const draws = [];
  function canvas() {
    const surface = { width: 384, height: 512, style: {}, getContext: () => pen };
    const pen = {
      canvas: surface,
      drawImage(image, ...rect) { if (image.src) draws.push([new URL(image.src).pathname.split('/').pop(), ...rect]); },
    };
    for (const key of ['save', 'restore', 'scale', 'translate', 'rotate', 'setTransform', 'getTransform',
      'clearRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'clip']) pen[key] = () => {};
    return surface;
  }
  vi.stubGlobal('document', { createElement: canvas });
  vi.stubGlobal('navigator', { connection: { effectiveType: '4g' } });
  vi.stubGlobal('Image', class {
    async decode() { if (this.src.includes('/speech.webp')) await decodeSpeech(); }
  });
  vi.stubGlobal('fetch', async url => ({
    ok: true, json: async () => JSON.parse(read(new URL(url).pathname.split('/amr-live/').pop()).toString()),
  }));
  const live = await import('../public/amr-live/live.js');
  expect(await live.open()).toBe(true);
  const actor = live.create(canvas());
  actor.show('rest');
  return { live, actor, draws };
}

test('the first speaking frame keeps the exact gesture face on both sides', async () => {
  const { live, actor, draws } = await player();
  for (const [name, source] of [['say-two', 'pocket'], ['say-three', 'pocket'], ['say-clap', 'applause'],
    ['say-point', 'pocket'], ['say-point-right', 'pocket']]) {
    actor.toward(name === 'say-point-right');
    expect(await live.prepare(name)).toBe(true);
    const { loop, hold } = live.timing(name);
    if (name.startsWith('say-point')) {
      actor.show(name, hold, { take: true });
      expect(actor.state().sheet).toBe(name === 'say-point' ? 'fb-point-left' : 'fb-point-right');
    }
    actor.show(name, loop - 1, { take: true });
    const last = draws.at(-1);
    expect(last[0]).toBe(source + '.webp');
    draws.length = 0;
    actor.show(name, loop, { take: true });
    expect(draws.at(-1)).toEqual(last);
    expect(draws.some(([file]) => file.startsWith('head-'))).toBe(false);
    expect(actor.state().at).toBe(0);
    actor.show('rest');
  }
});

test('all eight mouth shapes keep the same base portrait and fit the expression sheet', async () => {
  const { live, actor, draws } = await player();
  expect(live.ready('say-open')).toBe(false);
  await live.prepare('say-open');
  expect(live.ready('say-open')).toBe(true);
  actor.show('say-open');
  const webp = read('speech.webp');
  const { default: sharp } = await import('sharp');
  const { width, height } = await sharp(webp).metadata();
  expect([width, height]).toEqual([4 * 232, 5 * 128]);
  for (const [i, shape] of ['smile', 'eh', 'ah', 'oh', 'oo', 'ee', 'f', 'm'].entries()) {
    draws.length = 0;
    actor.mouth('mouth-' + shape, false);
    actor.paint();
    expect(draws.some(([file]) => file === 'fb-attention.webp')).toBe(true);
    const lip = draws.find(([file]) => file === 'speech.webp');
    if (i === 0) expect(lip).toBeUndefined();
    else expect(lip.slice(1, 5)).toEqual([i % 4 * 232, Math.floor(i / 4) * 128, 232, 128]);
  }
});

test('an expression sheet that loads late never swaps the face halfway through a phrase', async () => {
  const { live, actor } = await player();
  actor.show('say-open');
  expect(actor.state().speaker).toBeUndefined();
  await live.prepare('say-open');
  actor.show('say-open', 1);
  expect(actor.state().speaker).toBeUndefined();
  actor.show('rest');
  actor.show('say-open');
  expect(actor.state().speaker).toBe('fb-attention');
});

test('a failed optional download keeps the original speaker and does not retry for every cue', async () => {
  const decode = vi.fn().mockRejectedValue(new Error('offline'));
  const { live, actor } = await player(decode);
  for (const name of ['say-open', 'say-up', 'say-heart']) {
    expect(await live.prepare(name)).toBe(true);
    expect(actor.show(name)).toBe(true);
    expect(actor.state().speaker).toBeUndefined();
  }
  expect(decode).toHaveBeenCalledTimes(1);
});

test('externally timed narration can speak on beat zero even with a cached drawn gesture', async () => {
  const { live, actor, draws } = await player();
  const native = { take: false };
  const names = ['say-two', 'say-three', 'say-clap', 'say-point'];
  for (const name of names) {
    expect(await live.prepare(name, native)).toBe(true);
    expect(live.ready(name)).toBe(false);
  }
  for (const name of names) {
    expect(await live.prepare(name)).toBe(true);
    expect(live.timing(name).loop).toBeGreaterThan(0);
    expect(live.timing(name, native).loop).toBe(0);
    for (const leftDock of [true, false]) {
      actor.toward(leftDock);
      actor.show(name, 0, native);
      expect(actor.state().shown).toBe('live');
      draws.length = 0;
      actor.mouth('mouth-ah', true);
      actor.paint();
      expect(draws.some(([file]) => file === 'speech.webp')).toBe(true);
      actor.show('rest');
    }
  }
});

test('digits and unfamiliar words move the mouth while punctuation stays silent', async () => {
  const { mouths, mouthOf } = await import('../public/amr-live/acts.js');
  for (const word of ['42%', '٣', 'بخ', '銀行']) {
    const poses = mouths(word).map(shape => mouthOf(shape, false));
    expect(new Set(poses).size).toBeGreaterThan(1);
    expect(poses).not.toContain(0);
  }
  for (const pause of ['', ' ', '…', '،', '%', '—']) expect(mouths(pause)).toEqual([]);
});

