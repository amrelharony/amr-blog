import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { gestureFor, meaning, type Gesture } from "./gestures";

test("his hands follow what a sentence says", () => {
  const said: [string, Gesture][] = [
    ["So who owns the customer?", "ask"],
    ["Fraud grows with every new customer.", "care"],
    ["There are three ways to do it.", "three"],
    ["Volumes grew to 4 billion.", "grow"],
    ["Only 12% of them came back.", "small"],
    ["Trust is what a bank sells.", "heart"],
    ["You must ship every week.", "firm"],
  ];
  for (const [sentence, gesture] of said) expect(meaning(sentence), sentence).toBe(gesture);
  expect(meaning("The ledger holds the balance of an account.")).toBe("calm");
  expect(meaning("Banks publish an interface.")).toBeNull();
});

test("he does not make the same gesture twice in a row", () => {
  expect(gestureFor("Never do that.", 0, "care")).not.toBe("care");
  let last: Gesture | undefined;
  for (let i = 0; i < 40; i++) {
    const next = gestureFor("Banks publish an interface.", i, last);
    expect(next).not.toBe(last);
    last = next;
  }
});

test("everything he does in the walk through is a clip of the sprite", () => {
  const presenter = readFileSync(new URL("../../components/reader/Presenter.tsx", import.meta.url), "utf8");
  const sprite = readFileSync(new URL("../../public/amr-sprite.js", import.meta.url), "utf8");
  const used = [...presenter.matchAll(/(?:react|settle)\?*\.*\(([^)]*)\)/g)].flatMap(([, given]) => [...given.matchAll(/"([\w-]+)"/g)].map(([, name]) => name))
    .concat([...presenter.match(/const ANSWERS[^{]*(\{.*\})/)![1].matchAll(/: "([\w-]+)"/g)].map(([, name]) => name)).filter((name) => !name.startsWith("say-"));
  expect(new Set(used).size).toBeGreaterThan(12);
  for (const name of used) expect(new RegExp(`(^|[ {])'?${name}'?: ?\\[|clips\\.${name} ?=`, "m").test(sprite), name).toBe(true);
});

test("every gesture has a body and three looks in the renderer", () => {
  const renderer = readFileSync(new URL("../../public/amr-279/renderer.js", import.meta.url), "utf8");
  const sprite = readFileSync(new URL("../../public/amr-sprite.js", import.meta.url), "utf8");
  const parts = JSON.parse(readFileSync(new URL("../../public/amr-279/parts.json", import.meta.url), "utf8")).sprites;
  const clips = sprite.match(/'(open point [^']*)'/)![1].split(" ");
  const bodies = Object.keys(Function(`return ${renderer.match(/const bodies = (\{.*?\});/)![1]}`)());
  const looks: Record<string, string[]> = Function(`return ${renderer.match(/const looks = (\{[\s\S]*?\n\});/)![1]}`)();
  expect(Object.keys(looks)).toEqual(bodies);
  expect(bodies).toHaveLength(16);
  for (const [name, beats] of Object.entries(looks)) {
    expect(clips).toContain(name);
    expect(beats).toHaveLength(3);
    for (const beat of beats) {
      const [eyes, brows, tilt, mouth] = beat.split(" ");
      expect([parts[`eyes-${eyes}`], parts[`brows-${brows}`], parts[`mouth-${mouth}`]].every(Boolean), `${name}: ${beat}`).toBe(true);
      expect(Math.abs(Number(tilt))).toBeLessThan(6);
    }
  }
});
