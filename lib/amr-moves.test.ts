import { describe, expect, test } from "vitest";
import { createRub, PALM, TOUCH, within } from "../public/amr-live/hand.js";
import { begin, busy, keepsAt, lasting, loopsFrom, moves, onward, OVER, strides, WAIT, WAY } from "../public/amr-live/moves.js";

type Scene = Record<string, unknown> & { name: string; n: number; last: number; rounds: number };
const lines = moves as Record<string, string[]>;
const time = (name: string, n: number) => Number(lines[name][n - 1].split(" ")[1]);

/** Plays a movement on a clock of its own. `act` can change the scene before each step, and he is stopped after `most` milliseconds. */
function play(name: string, more: Record<string, unknown> = {}, act?: (scene: Scene, at: number) => void, most = 60_000) {
  let at = 0;
  const scene = begin(name, { clock: () => at, random: () => 0.5, ...more } as object) as Scene, shown = [scene.n];
  while (at < most) {
    at += lasting(scene, time(name, scene.n));
    act?.(scene, at);
    let next = onward(scene);
    while (next === WAIT && at < most) {
      at += 80;
      act?.(scene, at);
      next = onward(scene);
    }
    if (next === OVER || next === WAIT) return { shown, at, over: next === OVER, scene };
    shown.push(next);
  }
  return { shown, at, over: false, scene };
}
const from = (first: number, last: number) => Array.from({ length: Math.abs(last - first) + 1 }, (_, i) => first + i * Math.sign(last - first || 1));

test("there are two thousand pictures in 192 sheets, and every one of them is used", () => {
  const all = new Set(Object.values(lines).flat().map((line) => line.split(" ")[0]));
  expect(all.size).toBe(2000);
  expect(new Set([...all].map((picture) => picture.split("#")[0])).size).toBe(192);
});

test("every movement goes through its pictures and ends by itself, or as soon as it is told to", () => {
  for (const name of Object.keys(lines)) {
    const { shown, over } = play(name, { over: true, landed: name === "am-lifted" });
    expect(over, name).toBe(true);
    for (const n of shown) expect(n >= 1 && n <= lines[name].length, `${name} ${n}`).toBe(true);
  }
});

test("whatever waits for it gets its turn within a second, from wherever he is", () => {
  for (const name of Object.keys(lines)) for (let n = 1; n <= lines[name].length; n++) for (const rounds of [0, 2]) {
    const { over, at } = play(name, { n, rounds, over: true, hurry: true });
    expect(over && at < 1_000, `${name} from ${n}: ${at}`).toBe(true);
  }
});

test("what lasts goes on for as long as it is wanted, and its end is whole", () => {
  const lasts: [string, number, number, number][] = [["am-read", 13, 24, 25], ["am-music", 13, 24, 25], ["am-sleep", 13, 24, 25], ["am-ledge", 13, 24, 25], ["am-fall", 7, 14, 15], ["am-gust", 9, 16, 17], ["am-peek", 8, 17, 18]];
  for (const [name, first, last, out] of lasts) {
    expect(play(name, {}, undefined, 30_000).over, name).toBe(false);
    const { shown, over } = play(name, {}, (scene, at) => { if (at > 15_000) scene.over = true; });
    expect(over && shown.length > last, name).toBe(true);
    expect(shown.slice(shown.lastIndexOf(out)), name).toEqual(from(out, lines[name].length));
    expect((loopsFrom as Record<string, number>)[name], name).toBe(first - 1);
  }
});

test("he breathes and stands about without a hurry, and can be asked for something else meanwhile", () => {
  expect(play("am-shift").shown).toEqual(from(1, 24));
  for (const name of ["am-shift", "am-rock", "am-yawn", "am-knock", "am-bow"]) expect(busy(name), name).toBe(false);
  for (const name of ["am-read", "am-type", "am-sleep", "am-lifted", "am-walk", "am-cable"]) expect(busy(name), name).toBe(true);
});

test("he walks a way of any length without sliding", () => {
  const step = WAY as number[];
  for (const way of [0.8, 1.2, 2, 3.3, 5]) {
    const { left, scale } = strides(way), { shown, over } = play("am-walk", { left });
    expect(over, `${way}`).toBe(true);
    expect(shown.reduce((sum, n) => sum + step[n - 1] * scale, 0), `${way}`).toBeCloseTo(way, 5);
    // His steps are never much shorter or longer than they are drawn.
    if (way >= 1.2) expect(scale > 0.7 && scale < 1.4, `${way}: ${scale}`).toBe(true);
  }
});

test("carried about he swings until he is let go, and falls until he is on the floor", () => {
  const { shown, over } = play("am-lifted", {}, (scene, at) => {
    if (at > 4_000) scene.over = true;
    if (at > 4_900) scene.landed = true;
  });
  expect(over).toBe(true);
  expect(shown.slice(shown.indexOf(25))).toEqual([25, 26, ...from(27, 32)]);
});

test("the breeze takes him up again if it comes back while he lands", () => {
  let landing = false;
  const { shown, over } = play("am-fall", {}, (scene, at) => {
    if (scene.n === 18) landing = true;
    scene.over = landing ? at > 6_000 : at > 2_000;
  });
  expect(over).toBe(true);
  expect(shown.slice(shown.indexOf(18), shown.indexOf(18) + 3)).toEqual([18, 3, 4]);
  expect(shown.slice(-6)).toEqual(from(19, 24));
});

describe("he types with whoever writes", () => {
  test("for as long as keys are pressed", () => {
    const { shown, over } = play("am-type", { key: 0 }, (scene, at) => { scene.key = at; }, 20_000);
    expect(over).toBe(false);
    expect(Math.max(...shown)).toBe(18);
  });
  test("looks up when nothing comes, and shuts his laptop when nothing comes at all", () => {
    const { shown, over } = play("am-type", { key: 0 }, (scene, at) => { if (at < 3_000) scene.key = at; });
    expect(over).toBe(true);
    expect(shown).toContain(21);
    expect(shown).not.toContain(25);
    expect(shown.slice(-6)).toEqual(from(31, 36));
  });
  test("presses one key when it is sent", () => {
    const { shown, over } = play("am-type", { key: 0 }, (scene, at) => {
      if (at < 3_000) scene.key = at;
      else scene.sent = true;
    });
    expect(over).toBe(true);
    expect(shown.slice(shown.indexOf(25))).toEqual(from(25, 36));
  });
});

test("he reads a few lines, never as many as the last time by rule, and turns the page for a new part", () => {
  const turned = (page: boolean) => play("am-read", {}, (scene) => { if (page && scene.n === 13) scene.page = true; }, 25_000).shown.filter((n) => n === 19).length;
  expect(turned(true)).toBeGreaterThan(turned(false));
  expect(turned(false)).toBeGreaterThan(0);
});

test("whoever sleeps gets a fright, and whoever is only nodding off does not", () => {
  const woken = (when: number) => play("am-sleep", {}, (scene, at) => { if (at > when) scene.over = true; }).shown;
  expect(Math.max(...woken(500))).toBeLessThan(8);
  expect(woken(9_000).slice(-12)).toEqual(from(25, 36));
});

test("he is caught whistling, and yawning, by someone who moves", () => {
  expect(play("am-rock", {}, (scene, at) => { scene.moved = at > 1_200; }).shown.length).toBeLessThan(play("am-rock").shown.length);
  expect(play("am-yawn", { n: 2, moved: true }).shown).toEqual([2, 22, 23, 24]);
});

test("he looks between his fingers now and then while someone writes an address", () => {
  const { shown } = play("am-peek", {}, undefined, 30_000), looks = shown.filter((n) => n === 14).length;
  expect(looks).toBeGreaterThan(1);
  expect(looks).toBeLessThan(6);
});

test("a hand that is held shakes on, and one against the glass stays there", () => {
  expect(play("am-handshake").shown.filter((n) => n === 16)).toHaveLength(1);
  expect(play("am-handshake", { held: true }, (scene, at) => { scene.held = at < 4_000; }).shown.filter((n) => n === 16).length).toBeGreaterThan(2);
  expect((keepsAt as Record<string, number>)["am-high-five"]).toBe(10);
  expect(play("am-high-five", { held: true }, (scene, at) => { scene.held = at < 4_000; }).at).toBeGreaterThan(4_000);
});

test("without a connection he holds the end of his cable until it is back", () => {
  expect(play("am-cable").over).toBe(false);
  expect(play("am-cable", { n: 16, over: true }).shown).toEqual(from(16, 24));
});

describe("a hand on him", () => {
  const rub = (times: number, wide: number, every = 16, createdFor = 1200) => {
    const feel = createRub(createdFor);
    let at = 0, most = 0;
    for (let i = 0; i < times; i++) for (let step = 0; step < 6; step++) most = Math.max(most, feel(100 + (i % 2 ? wide - wide * step / 6 : wide * step / 6), 100 + i % 3, at += every));
    return most;
  };
  test("rubs when it goes back and forth, and not when it passes by or goes round", () => {
    expect(rub(6, 40)).toBeGreaterThan(3);
    expect(rub(1, 300)).toBe(0);
    const feel = createRub(1200);
    let most = 0;
    for (let i = 0; i < 120; i++) most = Math.max(most, feel(Math.cos(i / 6) * 40, Math.sin(i / 6) * 40, i * 16));
    expect(most).toBe(0);
  });
  test("is forgotten after a while", () => {
    const feel = createRub(1000);
    for (let i = 0; i < 24; i++) feel(i % 8 < 4 ? i % 4 * 12 : 48 - i % 4 * 12, 0, i * 16);
    expect(feel(0, 0, 5_000)).toBe(0);
  });
  test("finds a part of him, and no place is two of them", () => {
    const parts = Object.values(TOUCH) as number[][];
    for (const [left, top, right, bottom] of parts) {
      const x = (left + right) / 2, y = (top + bottom) / 2;
      expect(parts.filter((part) => within(part as [number, number, number, number], x, y))).toHaveLength(1);
    }
    expect(within(PALM as [number, number, number, number], 55, 75)).toBe(true);
  });
});
