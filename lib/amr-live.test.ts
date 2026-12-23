import { describe, expect, test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { acts, alias, beat, decks, gallery, mouths, supports, timing } from "../public/amr-live/live.js";
import { again, cue, keeps, ready, takes } from "../public/amr-live/takes.js";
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
  type Sheet = { size: [number, number]; cells: number[][]; net: [number, number]; ways: Record<string, [number, string]> };
  const drawn = takes as Record<string, string[]>;
  const sheets = new Map([...new Set(Object.values(drawn).flat().map((line) => cue(line).sheet))]
    .map((name): [string, Sheet] => [name, JSON.parse(file(`amr-live/takes/${name}.json`).toString())]));

  test("each has eight figures inside a transparent picture, and none is left over", () => {
    const files = readdirSync(new URL("../public/amr-live/takes/", import.meta.url));
    expect(files.sort()).toEqual([...sheets.keys()].flatMap((name) => [`${name}.json`, `${name}.webp`]).sort());
    for (const [name, { size, cells }] of sheets) {
      const data = file(`amr-live/takes/${name}.webp`);
      expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], name).toEqual(size);
      expect(data[20] & 16, `${name} needs transparency`).toBeTruthy();
      expect(cells, name).toHaveLength(8);
      for (const [x, y, w, h, left, top] of cells) {
        expect(x >= 0 && y >= 0 && x + w <= size[0] && y + h <= size[1] && left >= 0 && top >= 0 && left + w <= 384 && top + h <= 512, name).toBe(true);
      }
    }
  });

  test("each figure is in some movement", () => {
    const shown = new Set(Object.values(drawn).flat().map((line) => line.split(" ")[0]));
    for (const name of sheets.keys()) for (let figure = 1; figure <= 8; figure++) expect(shown.has(`${name}#${figure}`), `${name}#${figure}`).toBe(true);
  });

  test("every figure flows into the one that follows it", () => {
    for (const [name, lines] of Object.entries(drawn)) {
      const beats = lines.map(cue);
      if (name in again) beats.push(beats[(again as Record<string, number>)[name]]);
      for (const [i, { sheet, cell, time, move }] of beats.entries()) {
        const { cells, ways, net } = sheets.get(sheet)!, before = beats[i - 1];
        expect(cell in cells && time >= 80 && move <= time, `${name} ${i}`).toBe(true);
        if (!before || before.sheet !== sheet || before.cell === cell) continue;
        const way = ways[[before.cell, cell].sort().join("-")];
        expect(way, `${name}: ${sheet}#${before.cell + 1} to ${sheet}#${cell + 1}`).toBeDefined();
        // Two numbers for each corner of the net, there and back.
        expect(Buffer.from(way[1], "base64").length).toBe((net[0] + 1) * (net[1] + 1) * 4);
      }
    }
  });

  test("a long press and what lasts find their beat", () => {
    for (const [name, beat] of [...Object.entries(keeps), ...Object.entries(again)]) expect(drawn[name]?.[beat], name).toBeDefined();
  });

  test("he does something alike on his joints for as long as they are not here", () => {
    for (const name of Object.keys(drawn)) {
      expect(ready(name), name).toBe(false);
      expect(timing(name)?.times.length, name).toBeGreaterThan(0);
    }
  });
});
