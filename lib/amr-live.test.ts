import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { acts, alias, beat, decks, gallery, mouths, supports, timing } from "../public/amr-live/live.js";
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
