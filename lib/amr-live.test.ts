import { describe, expect, test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { BODIES, bodyFor, find, HEADS, headFor, holds, loops, mouthOf, SIDES } from "../public/amr-live/acts.js";
import { acts, alias, beat, gallery, mouths, palm, supports, timing } from "../public/amr-live/live.js";
import { again, cue, has, keeps, ready, takes, whole } from "../public/amr-live/takes.js";
import { blown, CALM, createWind, HEIGHTS } from "../public/amr-live/wind.js";
import { THINGS } from "./companion/things";

/** [how far it is into its movement, x, y, width, height, left, top] */
type Cell = number[];
type Heads = Record<string, { side: number[]; head: Cell[]; neck: Cell[] }>;
type Figure = { unit: number; at: [number, number]; bodies: Record<string, { cells: Cell[]; neck: [number, number, number][]; front?: number[] }>; heads: Record<string, Heads>; walk: { cells: Cell[] } };

const file = (path: string) => readFileSync(new URL(`../public/amr-live/${path}`, import.meta.url));
const script = readFileSync(new URL("../public/amr-sprite.js", import.meta.url)).toString();
const figure: Figure = JSON.parse(file("figure.json").toString());
const sets: Heads = Object.assign({}, ...Object.values(figure.heads));

const { say, with: holding, ...rest } = acts as unknown as Record<string, string[]> & { say: Record<string, string[]> };
const all: [string, string[]][] = [...Object.entries(rest), ["with", holding], ...Object.entries(say).map(([name, lines]): [string, string[]] => [`say-${name}`, lines])];

/** The width and height of a picture, which has to have a transparent background. */
function sizeOf(path: string): [number, number] {
  const data = file(path);
  expect(data.toString("ascii", 8, 16), path).toBe("WEBPVP8X");
  expect(data[20] & 16, `${path} needs transparency`).toBeTruthy();
  return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
}
const inside = ([wide, high]: [number, number], [x, y, w, h]: number[]) => x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= wide && y + h <= high;

test("every picture of him lies inside its own transparent sheet, and no sheet is left over", () => {
  const files = readdirSync(new URL("../public/amr-live/figure/", import.meta.url)).sort();
  expect(files).toEqual([...Object.keys(figure.bodies).map((name) => `body-${name}.webp`), ...Object.keys(figure.heads).map((name) => `head-${name}.webp`), "walk.webp"].sort());
  for (const [name, { cells, front }] of Object.entries(figure.bodies)) {
    const size = sizeOf(`figure/body-${name}.webp`);
    for (const [at, ...cell] of cells) expect(inside(size, cell), `${name} ${at}`).toBe(true);
    if (front) expect(inside(size, front), name).toBe(true);
  }
  for (const [name, parts] of Object.entries(figure.heads)) {
    const size = sizeOf(`figure/head-${name}.webp`);
    for (const [set, { head, neck }] of Object.entries(parts)) for (const [at, ...cell] of [...head, ...neck]) expect(inside(size, cell), `${set} ${at}`).toBe(true);
  }
  const size = sizeOf("figure/walk.webp");
  for (const [at, ...cell] of figure.walk.cells) expect(inside(size, cell), `walk ${at}`).toBe(true);
});

test("a movement has all of the drawn pictures, in their order, and he stays on the ground in them", () => {
  for (const [name, { cells, neck }] of Object.entries(figure.bodies)) {
    const places = cells.map(([at]) => at);
    expect(places, name).toEqual([...places].sort((a, b) => a - b));
    expect(places.filter(Number.isInteger), name).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(neck, name).toHaveLength(8);
    // His soles are on the floor in every one, and his head never jumps.
    for (const [at, , , , h, , top] of cells) expect(Math.abs(top + h - figure.at[1]), `${name} ${at}`).toBeLessThan(7);
    neck.slice(1).forEach(([x, y], i) => expect(Math.hypot(x - neck[i][0], y - neck[i][1]), name).toBeLessThan(8));
  }
  expect(figure.walk.cells.map(([at]) => at).filter(Number.isInteger)).toEqual(Array.from({ length: 16 }, (_, i) => i));
  for (const [set, { head, neck, side }] of Object.entries(sets)) {
    expect(head.map(([at]) => at).filter(Number.isInteger), set).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([neck.length, side.length], set).toEqual([8, 8]);
  }
});

test("every beat only asks for bodies and heads that there are", () => {
  expect(all.length).toBeGreaterThan(140);
  for (const [name, lines] of all) for (const line of lines) {
    const { time, body, head, more } = beat(line);
    // Zero is for as long as nothing else happens.
    expect(time === 0 || time >= 120, `${name}: ${line}`).toBe(true);
    for (const right of [true, false]) {
      if (body !== ".") {
        const [clip, at] = bodyFor(body, right);
        expect(figure.bodies[clip as string] && (at as number) <= 7, `${name}: ${body}`).toBe(true);
      }
      if (head !== ".") {
        const [rail, at, set, face] = headFor(head, right) as [string, number, string?, number?];
        expect(rail === "" || rail in sets && at <= 7, `${name}: ${head}`).toBe(true);
        if (set) expect(sets[set].head.some(([one]) => one === face), `${name}: ${head}`).toBe(true);
      }
    }
    expect(Object.keys(more).filter((key) => !["roll", "hop", "nod", "sway", "wag", "fast", "blink"].includes(key)), name).toEqual([]);
  }
  for (const [word, both] of Object.entries(SIDES)) for (const one of both) expect(one in HEADS, `${word}: ${one}`).toBe(true);
});

test("he turns to the side that the page is on", () => {
  const turnOf = (word: string, right: boolean) => headFor(word, right)[0];
  for (const word of ["to", "half", "down-to"]) expect([turnOf(word, true), turnOf(word, false)], word).toEqual(["turnr", "turnl"]);
  expect([turnOf("away", true), turnOf("away", false)]).toEqual(["turnl", "turnr"]);
  // His arm and his body are only drawn towards the right. For a page on the left he opens both hands.
  for (const [word, [, , other]] of Object.entries(BODIES)) if (["chat", "palm", "offer", "give", "turn"].includes(word)) expect(["open-hands", "hands-folded"], word).toContain(other);
});

test("a reaction starts with a movement and a look of its own", () => {
  for (const [name, [first]] of all) {
    if (["rest", "gaze", "blink", "wink", "nod"].includes(name)) continue;
    const { body, head } = beat(first);
    expect(body !== "." && head !== ".", name).toBe(true);
  }
});

test("no reaction falls back on his older drawings, except for being carried and falling", () => {
  const table = script.slice(script.indexOf("const clips = {"), script.indexOf("// What only his moving figure"));
  const names = [...table.matchAll(/^    '?([\w-]+)'?: \[/gm)].map(([, name]) => name)
    .concat(table.match(/for \(const \[i,name\] of \[([^\]]+)\]/)![1].match(/[\w-]+/g)!, [...table.matchAll(/clips\.([\w-]+) = /g)].map(([, name]) => name));
  expect(names.length).toBeGreaterThan(60);
  expect(names.filter((name) => !supports(name)).sort()).toEqual(["carried", "land", "tumble"]);
});

test("what only the drawn sheets show is something close to it in the browsers that can't show him move", () => {
  const table = script.match(/const alike = \{([^}]+)\}/)![1], known = script.slice(script.indexOf("const clips = {"), script.indexOf("const alike = {"));
  const pairs = [...table.matchAll(/'?([\w-]+)'?:'([\w-]+)'/g)].map(([, name, other]) => [name, other]);
  expect(pairs.length).toBeGreaterThan(10);
  for (const [name, other] of pairs) {
    expect(name in takes || supports(name), name).toBe(true);
    expect(new RegExp(`\\b${other}\\b`).test(known), other).toBe(true);
  }
  // What he does with his own body has no picture in that table, and must not be looked up there.
  expect(script).toMatch(/clips\[name\] \?\? clips\.rest/);
});

test("every other name leads to a reaction, and so does everything he can hold up", () => {
  for (const name of [...Object.keys(alias), ...gallery, ...THINGS.map((thing) => `with-${thing}`), "walk"]) expect(supports(name), name).toBe(true);
  for (const [name, other] of Object.entries(alias)) expect(find(other), name).not.toBeNull();
  expect(supports("no-such-thing")).toBe(false);
  expect(supports("toString")).toBe(false);
});

test("what lasts comes round again, and nothing else does", () => {
  for (const name of ["headphones", "say-open", "with-card", "listen"]) expect(timing(name)!.loop, name).toBe(0);
  for (const name of ["wave", "approve", "think"]) expect(timing(name)!.loop, name).toBe(-1);
  for (const [name, index] of [...Object.entries(holds), ...Object.entries(loops)]) expect(find(name)?.[index], name).toBeDefined();
});

test("a word gives his mouth something to do", () => {
  for (const word of ["Fintech", "banking", "customer", "مرحبا"]) {
    const shapes: string[] = mouths(word);
    expect(shapes.length, word).toBeGreaterThan(1);
    for (const shape of shapes) {
      expect(sets.talk.head.some(([at]) => at === mouthOf(shape, false)), shape).toBe(true);
      expect(mouthOf(shape, true), shape).toBeLessThan(6);
    }
  }
  expect(mouthOf("mouth-rest", false)).toBe(0);
});

test("nothing floats over his palm before he can hold it out", () => {
  expect(palm("with-card", 0, true)).toBeNull();
  expect(palm("wave", 0, true)).toBeNull();
});

describe("the drawn sheets", () => {
  type Sheet = { cells: number[][]; stage?: number[] };
  const drawn = takes as Record<string, string[]>;
  const sheets: Record<string, Sheet> = JSON.parse(file("takes/sheets.json").toString());

  test("each has its figures inside a transparent picture, and none is left over", () => {
    const used = [...new Set(Object.values(drawn).flat().filter(whole).map((line) => cue(line).sheet))].sort();
    expect(Object.keys(sheets).sort()).toEqual(used);
    expect(readdirSync(new URL("../public/amr-live/takes/", import.meta.url)).sort()).toEqual([...used.map((name) => `${name}.webp`), "pieces.json", "sheets.json"].sort());
    for (const [name, { cells, stage: [, , wide, high] = [0, 0, 192, 256] }] of Object.entries(sheets)) {
      const size = sizeOf(`takes/${name}.webp`);
      expect(cells.length, name).toBeGreaterThanOrEqual(8);
      for (const [x, y, w, h, left, top, large = 1] of cells) {
        expect(inside(size, [x, y, w, h]) && left >= 0 && top >= 0 && left + w * large <= wide * 2 + 1 && top + h * large <= high * 2 + 1, name).toBe(true);
        // Every one is as large as his resting picture, give or take what the drawing needed.
        expect(large > .7 && large < 1.45, `${name}: ${large}`).toBe(true);
      }
    }
  });

  test("every beat shows a picture that there is, for long enough to see it", () => {
    for (const [name, lines] of Object.entries(drawn)) for (const line of lines.filter(whole)) {
      const { sheet, cell, time, move } = cue(line);
      expect(sheets[sheet as string].cells[cell as number], `${name}: ${line}`).toBeDefined();
      // The small steps of moves.js melt into nothing, so they can be shorter.
      expect(time >= (name.startsWith("am-") ? 40 : 50) && move <= time, `${name}: ${line}`).toBe(true);
    }
  });

  test("the beats of his own body in between are the same for both sides", () => {
    const mixed = Object.entries(drawn).filter(([, lines]) => !lines.every(whole));
    expect(mixed.length).toBeGreaterThan(5);
    for (const [name, lines] of mixed) for (const line of lines.filter((one) => !whole(one))) {
      const { time, body, head } = beat(line);
      expect(time, `${name}: ${line}`).toBeGreaterThanOrEqual(120);
      expect(bodyFor(body, true), `${name}: ${line}`).toEqual(bodyFor(body, false));
      expect(headFor(head, true), `${name}: ${line}`).toEqual(headFor(head, false));
      expect(bodyFor(body, true)[0] as string in figure.bodies && headFor(head, true)[0] !== undefined, `${name}: ${line}`).toBe(true);
    }
  });

  test("a long press and what lasts find their beat", () => {
    for (const [name, beat] of [...Object.entries(keeps), ...Object.entries(again)]) expect(drawn[name]?.[beat as number], name).toBeDefined();
  });

  test("he does something alike with his own body for as long as they are not here", () => {
    for (const name of Object.keys(drawn)) {
      expect(has(name) && !ready(name), name).toBe(true);
      expect(timing(name)?.times.length, name).toBeGreaterThan(0);
    }
    expect(has("toString")).toBe(false);
  });
});

describe("the wind of a page", () => {
  /** Scrolls for a while at a speed in screens a second, and tells what he does meanwhile. */
  function scroll(wind: ReturnType<typeof createWind>, from: { y: number; at: number }, speed: number, ms: number, options: { reading?: boolean; can?: (name: string) => boolean } = {}) {
    const does: string[] = [];
    for (const end = from.at + ms; from.at < end;) {
      from.at += 16;
      from.y += speed * 900 * 0.016;
      const next = wind.feel(from.y, from.at, { high: 900, can: () => true, ...options });
      if (next) does.push(next);
    }
    return does;
  }
  const start = () => ({ y: 5_000, at: 1_000 });

  test("a little scrolling leaves him alone, more of it blows at him, and he comes down when it stops", () => {
    const wind = createWind(), page = start();
    expect(scroll(wind, page, 0.4, 3_000)).toEqual([]);
    page.at += 1_000;
    expect(scroll(wind, page, 1.4, 900, { can: (name) => name !== "am-fall" })).toEqual(["fall"]);
    expect(wind.stop(page.at + CALM)).toEqual(["touchdown"]);
    page.at += 1_000;
    expect(scroll(wind, page, -1.4, 900)).toEqual(["duck"]);
    expect(wind.stop(page.at + CALM)).toEqual(["smooth"]);
    expect(wind.stop(page.at + 2 * CALM)).toEqual([]);
  });

  test("a storm carries him off, each time on something else", () => {
    const wind = createWind(), page = start(), rides: string[] = [], landings: string[] = [];
    for (let i = 0; i < 4; i++) {
      rides.push(scroll(wind, page, i % 2 ? -3.5 : 3.5, 1_500).at(-1)!);
      landings.push(...wind.stop(page.at));
      page.at += 1_000;
    }
    // The first one of a visit has his pole. He gets back on his feet by himself after that.
    expect(rides).toEqual(["am-gust", "soar", "glide", "rocket"]);
    expect(landings).toEqual(["wave-off", "close-umbrella", "cool-down"]);
    expect(scroll(createWind(), start(), 3.5, 1_500, { can: (name) => name === "fall" })).toEqual(["fall"]);
    expect(scroll(createWind(), start(), 3.5, 1_500, { can: () => false })).toEqual([]);
  });

  test("he runs after a page that will not stop, brakes, and is out of breath", () => {
    const wind = createWind(), page = start();
    expect(scroll(wind, page, 7, 2_800, { can: (name) => name !== "am-gust" }).at(-1)).toBe("run");
    expect(wind.stop(page.at)).toEqual(["skid", "breathless"]);
  });

  test("whoever holds on to his pole stays there, whatever the storm does", () => {
    const wind = createWind(), page = start();
    expect(scroll(wind, page, 3.5, 900)).toEqual(["am-gust"]);
    expect([...scroll(wind, page, 7, 2_000), ...scroll(wind, page, -4, 2_000)]).toEqual([]);
    expect(wind.stop(page.at)).toEqual([]);
    expect(wind.doing()).toBe("");
  });

  test("turning round turns him round", () => {
    const wind = createWind(), page = start();
    expect(scroll(wind, page, 1.4, 900)).toEqual(["am-fall"]);
    expect(scroll(wind, page, -1.4, 1_200)).toEqual(["duck"]);
  });

  test("in a text it takes more, and he rests in between", () => {
    const wind = createWind(), page = start(), reading = { reading: true };
    expect(scroll(wind, page, 1.4, 2_000, reading)).toEqual([]);
    page.at += 1_000;
    expect(scroll(wind, page, 3, 1_200, reading).length).toBeGreaterThan(0);
    wind.stop(page.at);
    page.at += 1_000;
    expect(scroll(wind, page, 3, 1_200, reading)).toEqual([]);
    page.at += 10_000;
    expect(scroll(wind, page, 3, 1_200, reading).length).toBeGreaterThan(0);
  });

  test("whatever it does to him is one of his movements", () => {
    for (const name of ["am-fall", "am-gust", "fall", "glide", "fly", "duck", "soar", "rocket", "run", "run-back"]) expect(blown(name) && name in takes, name).toBe(true);
    for (const name of [...Object.keys(HEIGHTS), "touchdown", "close-umbrella", "wave-off", "step-off", "cool-down", "skid", "breathless"]) expect(name in takes, name).toBe(true);
    expect(blown("wave")).toBe(false);
  });
});
