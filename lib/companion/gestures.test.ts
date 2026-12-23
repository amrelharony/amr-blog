import { acts, supports } from "../../public/amr-live/live.js";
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

test("he can do everything the walk through asks for", () => {
  const presenter = readFileSync(new URL("../../components/reader/Presenter.tsx", import.meta.url), "utf8");
  const used = [...presenter.matchAll(/(?:react|settle)\?*\.*\(([^)]*)\)/g)].flatMap(([, given]) => [...given.matchAll(/"([\w-]+)"/g)].map(([, name]) => name))
    .concat([...presenter.match(/const ANSWERS[^{]*(\{.*\})/)![1].matchAll(/: "([\w-]+)"/g)].map(([, name]) => name)).filter((name) => !name.startsWith("say-"));
  expect(new Set(used).size).toBeGreaterThan(12);
  for (const name of used) expect(supports(name), name).toBe(true);
});

test("every gesture is acted, and also known to the script that plays it", () => {
  const sprite = readFileSync(new URL("../../public/amr-sprite.js", import.meta.url), "utf8");
  const listed = sprite.match(/'(open point [^']*)'/)![1].split(" ");
  const { say } = acts as unknown as { say: Record<string, string[]> };
  expect(Object.keys(say).sort()).toEqual([...listed].sort());
  for (const [name, beats] of Object.entries(say)) {
    // One look for a whole sentence is a mask.
    expect(beats.length, name).toBeGreaterThanOrEqual(3);
    expect(new Set(beats.map((line) => line.split(" ").slice(2, 5).join(" "))).size, name).toBeGreaterThanOrEqual(2);
  }
});
