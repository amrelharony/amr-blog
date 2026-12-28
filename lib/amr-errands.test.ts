import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { alias } from "../public/amr-live/acts.js";
import { moves } from "../public/amr-live/moves.js";
import { airTime, jobs, needs } from "../public/amr-live/work.js";

// What Amr does at the buttons, fields and cards of the page is told in four places: the pictures and their times
// (moves.js), where the element is in them (pieces.json), what it does (jobs), and what sends him (components/errands).
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const names = [...read("lib/companion/errands.ts").split("export interface")[0].matchAll(/\| "([\w-]+)"|= "([\w-]+)"/g)].map((match) => match[1] ?? match[2]);
const pieces = JSON.parse(read("public/amr-live/takes/pieces.json")) as Record<string, { pieces: { at: unknown[] }[] }>;
const senders = readdirSync(new URL("../components/errands", import.meta.url)).map((file) => read(`components/errands/${file}`)).join("\n");
type Job = { source?: string; real?: boolean; then?: string };
const all = jobs as unknown as Record<string, Job>;

test("every errand has its movement, its pictures and somebody who sends him", () => {
  expect(names).toHaveLength(45);
  expect(new Set(Object.keys(all))).toEqual(new Set(names));
  for (const name of names) {
    expect((moves as Record<string, string[]>)[`am-${name}`]?.length, name).toBeGreaterThan(0);
    expect((alias as Record<string, unknown>)[`am-${name}`], name).toBeDefined();
    // The end of a movement, as the hop off a button, follows by itself.
    expect(senders.includes(`"${name}"`) || Object.values(all).some((job) => job.then === name), name).toBe(true);
  }
});

test("the place of the element is known in every picture in which it is moved", () => {
  for (const [name, job] of Object.entries(all)) {
    const drawn = pieces[job.source ?? name]?.pieces;
    if (!drawn?.length) { expect(job.real, name).toBe(false); continue; }
    if (job.source) continue;
    for (const piece of drawn) expect(piece.at.length, name).toBe((moves as Record<string, string[]>)[`am-${name}`].length);
  }
});

test("he asks for all the pictures that he will need on the way", () => {
  for (const name of names) {
    const asked = needs(name) as string[];
    expect(asked, name).toContain(`am-${name}`);
    if (all[name].then) expect(asked, name).toContain(`am-${all[name].then}`);
    for (const movement of asked) expect(Object.keys(moves), name).toContain(movement);
  }
  expect(needs("press")).toContain("am-leap");
  expect(needs("chatopen")).not.toContain("am-leap");
});

test("a longer leap takes longer, but never as long as anyone has to wait for it", () => {
  const times = [0, 100, 400, 900, 3000].map(airTime);
  expect(times).toEqual(times.toSorted((a, b) => a - b));
  expect(times[0]).toBeGreaterThan(200);
  expect(times.at(-1)).toBeLessThan(700);
});
