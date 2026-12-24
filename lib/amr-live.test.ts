import { describe, expect, test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { acts, alias, beat, decks, gallery, mouths, supports, timing } from "../public/amr-live/live.js";
import { again, cue, has, keeps, ready, takes, through } from "../public/amr-live/takes.js";
import { around, feeling, LID, LOW, spoken } from "../public/amr-live/heads.js";
import { blown, CALM, createWind, HEIGHTS } from "../public/amr-live/wind.js";
import { THINGS } from "./companion/things";

const file = (path: string) => readFileSync(new URL(`../public/${path}`, import.meta.url));
const live: { size: [number, number]; parts: Record<string, number[]>; joints: Record<string, number[]> } = JSON.parse(file("amr-live/live.json").toString());
const { sprites: faces, speech }: { sprites: Record<string, unknown>; speech: Record<string, string> } = JSON.parse(file("amr-279/parts.json").toString());

const { say, with: holding, ...rest } = acts as unknown as Record<string, string[]> & { say: Record<string, string[]> };
const all: [string, string[]][] = [...Object.entries(rest), ["with", holding], ...Object.entries(say).map(([name, lines]): [string, string[]] => [`say-${name}`, lines])];

test("his pictures are transparent and all lie inside their sheet", () => {
  for (const [name, size] of [["live", live.size], ["poster", null], ["face", null]] as const) {
    const data = file(`amr-live/${name}.webp`);
    expect(data.toString("ascii", 8, 15), name).toBe("WEBPVP8");
    if (data.toString("ascii", 12, 16) === "VP8X") expect(data[20] & 16, `${name} needs transparency`).toBeTruthy();
    if (size) expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual(size);
  }
  expect(Object.keys(live.parts).length).toBeGreaterThanOrEqual(100);
  for (const [name, [x, y, w, h]] of Object.entries(live.parts)) {
    expect(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= live.size[0] && y + h <= live.size[1], name).toBe(true);
  }
});

test("every arm has a shoulder, an elbow, a wrist and a hand", () => {
  const arms = Object.keys(live.parts).filter((name) => /^[lr]:/.test(name));
  expect(arms.length).toBeGreaterThanOrEqual(80);
  for (const name of arms) {
    expect(live.joints[name], name).toHaveLength(9);
    expect(live.joints[name].every(Number.isFinite), name).toBe(true);
  }
});

test("every beat only asks for arms, looks and cards that there are", () => {
  expect(all.length).toBeGreaterThan(140);
  const missing: string[] = [];
  for (const [name, lines] of all) {
    for (const line of lines) {
      const { time, pose, eyes, brows, mouth, more } = beat(line);
      // Zero is for as long as nothing else happens.
      expect(time === 0 || time >= 180, `${name}: ${line}`).toBe(true);
      for (const arm of pose === "." || pose === "sit" ? [] : pose.split(/[+/]/)) {
        expect(!!(live.parts[`l:${arm}`] ?? live.parts[`r:${arm}`]), `${name}: arm ${arm}`).toBe(true);
      }
      for (const [kind, look] of [["eyes", eyes], ["brows", brows], ["mouth", mouth]]) {
        if (look !== "." && !(`${kind}-${look}` in faces)) missing.push(`${name}: ${kind} ${look}`);
      }
      if (more.deck) expect(Object.keys(decks), name).toContain(more.deck);
    }
  }
  expect(missing).toEqual([]);
});

test("a reaction starts with a movement and a look of its own", () => {
  for (const [name, [first]] of all) {
    if (["rest", "gaze", "blink", "wink"].includes(name)) continue;
    const { eyes, brows, mouth } = beat(first);
    expect([eyes, brows, mouth].filter((look) => look !== ".").length, name).toBeGreaterThanOrEqual(2);
  }
});

test("no reaction falls back on his older drawings, except for being carried and falling", () => {
  const script = file("amr-sprite.js").toString();
  const table = script.slice(script.indexOf("const clips = {"), script.indexOf("// What only the figure on joints"));
  const names = [...table.matchAll(/^    '?([\w-]+)'?: \[/gm)].map(([, name]) => name)
    .concat(table.match(/for \(const \[i,name\] of \[([^\]]+)\]/)![1].match(/[\w-]+/g)!, [...table.matchAll(/clips\.([\w-]+) = /g)].map(([, name]) => name));
  expect(names.length).toBeGreaterThan(60);
  expect(names.filter((name) => !supports(name)).sort()).toEqual(["carried", "land", "tumble"]);
});

test("what only the drawn sheets show is something close to it where he can't be drawn on joints", () => {
  const script = file("amr-sprite.js").toString();
  const table = script.match(/const alike = \{([^}]+)\}/)![1], known = script.slice(script.indexOf("const clips = {"), script.indexOf("const alike = {"));
  const pairs = [...table.matchAll(/'?([\w-]+)'?:'([\w-]+)'/g)].map(([, name, other]) => [name, other]);
  expect(pairs.length).toBeGreaterThan(10);
  for (const [name, other] of pairs) {
    expect(name in takes, name).toBe(true);
expect(new RegExp(`\\b${other}\\b`).test(known), other).toBe(true);
  }
  // What he does on joints alone has no picture in that table, and must not be looked up there.
  expect(script).toMatch(/clips\[name\] \?\? clips\.rest/);
});

test("every other name leads to a reaction, and so does everything he can hold up", () => {
  for (const name of [...Object.keys(alias), ...gallery, ...THINGS.map((thing) => `with-${thing}`), "walk"]) expect(supports(name), name).toBe(true);
  expect(supports("no-such-thing")).toBe(false);
  expect(supports("toString")).toBe(false);
});

test("what lasts comes round again, and nothing else does", () => {
  expect(timing("headphones")!.loop).toBeGreaterThan(0);
  expect(timing("say-open")!.loop).toBe(0);
  expect(timing("wave")!.loop).toBe(-1);
  for (const name of ["wave", "high-five", "bird", "watch"]) expect(timing(name)!.hold).toBeLessThan(timing(name)!.times.length);
});

test("a word gives his mouth something to do", () => {
  const shapes = mouths("Fintech", speech);
  expect(shapes.length).toBeGreaterThan(2);
  for (const shape of shapes) expect(shape in faces, shape).toBe(true);
});

describe("the drawn sheets", () => {
  type Sheet = { size: [number, number]; cells: (number[] | null)[]; net: [number, number]; stage?: number[]; ways: Record<string, [number, string]>; heads?: (number[] | null)[]; front?: Record<string, number[]>; palms?: [number, number][] };
  const drawn = takes as Record<string, string[]>;
  const sheets = new Map([...new Set(Object.values(drawn).flat().map((line) => cue(line).sheet))]
    .map((name): [string, Sheet] => [name, JSON.parse(file(`amr-live/takes/${name}.json`).toString())]));

  test("each has its figures inside a transparent picture, and none is left over", () => {
    const files = readdirSync(new URL("../public/amr-live/takes/", import.meta.url));
    expect(files.sort()).toEqual([...sheets.keys()].flatMap((name) => [`${name}.json`, `${name}.webp`]).sort());
    for (const [name, { size, cells, stage: [, , wide, high] = [0, 0, 192, 256] }] of sheets) {
      const data = file(`amr-live/takes/${name}.webp`);
      expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], name).toEqual(size);
      expect(data[20] & 16, `${name} needs transparency`).toBeTruthy();
      expect(cells.filter(Boolean).length, name).toBeGreaterThanOrEqual(5);
      for (const [x, y, w, h, left, top] of cells.filter((cell) => cell !== null)) {
        expect(x >= 0 && y >= 0 && x + w <= size[0] && y + h <= size[1] && left >= 0 && top >= 0 && left + w <= wide * 2 && top + h <= high * 2, name).toBe(true);
      }
    }
  });

  test("each figure is in some movement", () => {
    const shown = new Set(Object.values(drawn).flat().map((line) => line.split(" ")[0]));
    // A figure that he does not need keeps its number, but not its picture.
    for (const [name, { cells }] of sheets) for (const [i, cell] of cells.entries()) expect(shown.has(`${name}#${i + 1}`), `${name}#${i + 1}`).toBe(cell !== null);
  });

  test("every figure flows into the one that follows it", () => {
    for (const [name, lines] of Object.entries(drawn)) {
      const beats = lines.map(cue);
      if (name in again) beats.push(beats[(again as Record<string, number>)[name]]);
      for (const [i, { sheet, cell, time, move }] of beats.entries()) {
        const { cells, ways, net } = sheets.get(sheet)!, before = beats[i - 1];
        expect(cell in cells && time >= 50 && move <= time, `${name} ${i}`).toBe(true);
        if (!before || before.sheet !== sheet || before.cell === cell) continue;
        const way = ways[[before.cell, cell].sort((a, b) => a - b).join("-")];
        expect(way, `${name}: ${sheet}#${before.cell + 1} to ${sheet}#${cell + 1}`).toBeDefined();
        // Two numbers for each corner of the net, there and back.
        expect(Buffer.from(way[1], "base64").length).toBe((net[0] + 1) * (net[1] + 1) * 4);
      }
    }
  });

  test("where only his body is drawn, his own head has a place on every figure and a look for every beat", () => {
    const bodies = [...sheets].filter(([, { heads }]) => heads);
    expect(bodies).toHaveLength(18);
    for (const [name, { cells, heads, front = {}, ways, net, stage }] of bodies) {
      expect([net, stage], name).toEqual([[28, 32], [-16, 0, 224, 256]]);
      for (const [i, cell] of cells.entries()) {
        if (!cell) { expect(heads![i], `${name}#${i + 1}`).toBeNull(); continue; }
        const [x, y, roll, across, down] = heads![i]!;
        expect(Math.abs(x) < 24 && Math.abs(y) < 16 && Math.abs(roll) < 40 && Math.abs(across) <= 1 && Math.abs(down) <= 1, `${name}#${i + 1}`).toBe(true);
        // From any gesture into any other one, he goes by way of how he stands.
        expect(ways[`r-${i}`], `${name}#${i + 1}`).toBeDefined();
      }
      for (const i of Object.keys(front)) expect(cells[Number(i)], `${name} front ${i}`).toBeTruthy();
    }
    for (const [name, lines] of Object.entries(drawn)) for (const line of lines) {
      const { sheet, eyes, brows, mouth } = cue(line);
      if (!sheets.get(sheet)!.heads) { expect(eyes, `${name}: ${line}`).toBeUndefined(); continue; }
      for (const look of [`eyes-${eyes}`, `brows-${brows}`, `mouth-${mouth}`]) expect(look in faces, `${name}: ${look}`).toBe(true);
    }
  });

  test("what floats over his palm has a place in every beat", () => {
    const { palms, cells } = sheets.get("say-hold")!;
    expect(palms).toHaveLength(cells.length);
    expect(has("with-card") && has("say-open")).toBe(true);
    expect(has("with") && has("toString")).toBe(false);
  });

  test("two ways after each other are one way", () => {
    const flat = (x: number, y: number) => Float32Array.from({ length: 18 }, (_, i) => i % 2 ? y : x), net = [2, 2], stage = [0, 0, 16, 16];
    const from = { name: "a", net, stage, ways: new Map([["0-r", [flat(3, 1), flat(-3, -1)]]]) }, to = { name: "b", net, stage, ways: new Map([["r-1", [flat(2, -4), flat(-2, 4)]]]) };
    const [there, back] = through(from, 0, to, 1)!;
    expect([...there.slice(0, 2), ...back.slice(0, 2)]).toEqual([5, -3, -5, 3]);
    expect(through(from, 1, to, 1)).toBeNull();
  });

  test("a long press and what lasts find their beat", () => {
    for (const [name, beat] of [...Object.entries(keeps), ...Object.entries(again)]) expect(drawn[name]?.[beat], name).toBeDefined();
  });

  test("he does something alike on his joints for as long as they are not here", () => {
    // How he holds something up is a movement only once it is known what.
    for (const name of Object.keys(drawn).filter((name) => name !== "with")) {
      expect(ready(name), name).toBe(false);
      expect(timing(name)?.times.length, name).toBeGreaterThan(0);
    }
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
    expect(scroll(wind, page, 1.4, 900)).toEqual(["fall"]);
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
    expect(rides).toEqual(["glide", "soar", "fly", "rocket"]);
    expect(landings).toEqual(["close-umbrella", "wave-off", "step-off", "cool-down"]);
    expect(scroll(createWind(), start(), 3.5, 1_500, { can: (name) => name === "fall" })).toEqual(["fall"]);
    expect(scroll(createWind(), start(), 3.5, 1_500, { can: () => false })).toEqual([]);
  });

  test("he runs after a page that will not stop, brakes, and is out of breath", () => {
    const wind = createWind(), page = start();
    expect(scroll(wind, page, 7, 2_800).at(-1)).toBe("run");
    expect(wind.stop(page.at)).toEqual(["skid", "breathless"]);
  });

  test("turning round turns him round", () => {
    const wind = createWind(), page = start();
    expect(scroll(wind, page, 1.4, 900)).toEqual(["fall"]);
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
    for (const name of ["fall", "glide", "fly", "duck", "soar", "rocket", "run", "run-back"]) expect(blown(name) && name in takes, name).toBe(true);
    for (const name of [...Object.keys(HEIGHTS), "touchdown", "close-umbrella", "wave-off", "step-off", "cool-down", "skid", "breathless"]) expect(name in takes, name).toBe(true);
    expect(blown("wave")).toBe(false);
  });
});

describe("the heads he turns to", () => {
  type Heads = { size: [number, number]; first: number; order: number[]; front: number[]; heads: Record<string, { place: [number, number]; at: [number, number, number, number]; knots: number[]; uv: number[] }> };
  const { size, order, front, heads }: Heads = JSON.parse(file("amr-live/heads.json").toString());

  test("all have the same knots, and every knot lies on its own picture", () => {
    const data = file("amr-live/heads.webp");
    expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual(size);
    expect(Object.keys(heads)).toHaveLength(13);
    expect(Math.max(...order)).toBeLessThan(front.length / 2);
    for (const [name, { at: [x, y, w, h], knots, uv }] of Object.entries(heads)) {
      expect([knots.length, uv.length], name).toEqual([front.length, front.length]);
      expect(x >= 0 && y >= 0 && x + w <= size[0] && y + h <= size[1], name).toBe(true);
      const outside = uv.filter((v, i) => i % 2 ? v < y - 12 || v > y + h + 12 : v < x - 12 || v > x + w + 12);
      expect(outside.length, name).toBeLessThan(uv.length * 0.02);
      // The upper lid lies over the lower one.
      for (const [up, low] of LID) expect(knots[up * 2 + 1], `${name} ${up}`).toBeLessThan(knots[low * 2 + 1] + 1.5);
    }
  });

  test("where he looks decides how much there is of each, and it is always one whole head", () => {
    expect(around(0, 0)).toEqual([["", 1]]);
    for (const [name, { place: [x, y] }] of Object.entries(heads)) expect(around(x, y), name).toEqual([[name, 1]]);
    for (let x = -1.2; x <= 1.2; x += 0.1) for (let y = -1.2; y <= 1.2; y += 0.1) {
      const among = around(x, y);
      expect(among.length).toBeLessThanOrEqual(4);
      expect(among.reduce((sum, [, share]) => sum + share, 0)).toBeCloseTo(1, 5);
    }
  });
});

describe("what he says and feels with his head turned", () => {
  type Faces = { size: [number, number]; sets: Record<string, { base: string; box: [number, number, number, number]; weight: number[]; faces: Record<string, [number, number, number]> }> };
  const { size, sets }: Faces = JSON.parse(file("amr-live/faces.json").toString());
  const { front, heads }: { front: number[]; heads: Record<string, unknown> } = JSON.parse(file("amr-live/heads.json").toString());

  test("there are 64 faces, each inside its picture and none over another", () => {
    const data = file("amr-live/faces.webp");
    expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual(size);
    const places: number[][] = [];
    for (const { base, box: [, , w, h], weight, faces } of Object.values(sets)) {
      expect(base in heads, base).toBe(true);
      expect(weight).toHaveLength(front.length / 2);
      for (const [x, y] of Object.values(faces)) {
        expect(x + w <= size[0] && y + h <= size[1]).toBe(true);
        expect(places.some(([l, t, wide, high]) => x < l + wide && l < x + w && y < t + high && t < y + h)).toBe(false);
        places.push([x, y, w, h]);
      }
    }
    expect(places).toHaveLength(64);
  });

  test("looking down, he has a face for all of them too", () => {
    for (const set of ["d", "e", "f"]) expect(Object.keys(sets[set].faces).sort(), set).toEqual(["ah", "closed", "ee", "eh", "m", "oh", "shut", "surprised"]);
    for (const name of Object.keys(sets.l.faces)) expect((LOW as Record<string, string>)[name] ?? name in sets.f.faces, name).toBeTruthy();
    expect(Object.values(LOW).every((name) => name in sets.f.faces)).toBe(true);
  });

  test("every mouth that speaks and every mood that he shows from the front has a face on both sides", () => {
    const known = (name: string) => name === "" || (name in sets.l.faces && name in sets.r.faces);
    for (const mouth of Object.keys(speech)) expect(known(spoken(mouth.replace("mouth-", ""))), mouth).toBe(true);
    const seen = new Set<string>();
    for (const [name, lines] of all) for (const line of lines) {
      const { eyes, brows, mouth } = beat(line), mood = feeling(eyes, brows, mouth);
      expect(known(mood), `${name}: ${mood}`).toBe(true);
      seen.add(mood);
    }
    expect([...seen].sort()).toEqual(["", "ah", "closed", "doubtful", "laugh", "oh", "plain", "proud", "shut", "stern", "surprised", "worried"]);
  });
});
