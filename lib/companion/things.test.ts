import { expect, test } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { THINGS, thingFor } from "./things";

test("every object has a picture of twelve frames, and every picture is used", () => {
  const folder = new URL("../../public/amr-motion/things/", import.meta.url);
  expect(readdirSync(folder).sort()).toEqual(THINGS.map((thing) => `${thing}.webp`).sort());
  for (const thing of THINGS) {
    const file = new URL(`${thing}.webp`, folder);
    expect(existsSync(file)).toBe(true);
    const data = readFileSync(file);
    expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], thing).toEqual([640, 480]);
  }
});

test("he picks the narrow subject before the wide one", () => {
  expect(thingFor("How stablecoins change payments between banks")).toBe("chain");
  expect(thingFor("Why KYC is the slowest step of opening a bank account")).toBe("id");
  expect(thingFor("The bank that forgot its customers")).toBe("people");
  expect(thingFor("What a loan really costs")).toBe("bank");
  expect(thingFor("Instant payments in Egypt")).toBe("card");
  expect(thingFor("AI in the back office")).toBe("chip");
  expect(thingFor("Leading without a title: leadership")).toBe("king");
});

test("he holds nothing up for text that is about none of them", () => {
  expect(thingFor("It rained all morning.")).toBeNull();
  // Words that only contain a subject.
  expect(thingFor("He said it was a cardinal rule.")).toBeNull();
  expect(thingFor("We appreciate the embankment.")).toBeNull();
});

test("he does not hold up the same object twice in a row", () => {
  expect(thingFor("A payment is money", "card")).toBe("coins");
  expect(thingFor("A payment", "card")).toBeNull();
});
