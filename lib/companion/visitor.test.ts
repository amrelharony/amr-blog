import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { takes, cue, again, keeps, whole } from "../../public/amr-live/takes.js";
import { createDirector } from "./director";
import { visitorReaction, withVisitorTarget } from "./visitor";

const link = (left: number, top: number) => ({
  isConnected: true,
  getBoundingClientRect: () => ({ left, top, width: 42, height: 50 }),
}) as unknown as Element;

function browser(reduced = false, saveData = false, effectiveType = "4g") {
  vi.stubGlobal("window", {
    navigator: { connection: { saveData, effectiveType } },
    matchMedia: () => ({ matches: reduced }),
  });
}

beforeEach(() => browser());
afterEach(() => { vi.unstubAllGlobals(); });

test("every visitor reaction uses each of its 24 drawings once, without blending", () => {
  const data = JSON.parse(readFileSync(new URL("../../public/amr-live/takes/sheets.json", import.meta.url), "utf8"));
  const entries = Object.entries(takes).filter(([key]) => key.startsWith("fb-"));
  expect(entries).toHaveLength(64);
  for (const [key, beats] of entries) {
    expect(data[key].cells).toHaveLength(24);
    const pocket = ["fb-point-right", "fb-point-up-right", "fb-point-down-right", "fb-present-right", "fb-ready", "fb-reflect"].includes(key);
    const core = pocket ? beats.slice(5, -5) : beats;
    if (pocket) {
      const lead = beats.slice(0, 5).concat(beats.slice(-5)).map(cue);
      expect(lead.map(frame => frame.cell + 1)).toEqual([1, 2, 4, 5, 7, 8, 6, 4, 3, 1]);
      expect(lead.every(frame => frame.sheet === "pocket" && frame.move === 0 && frame.time >= 50)).toBe(true);
    }
    expect(core).toHaveLength(24);
    for (const [i, line] of core.entries()) {
      const frame = cue(line);
      expect([frame.sheet, frame.cell, frame.move]).toEqual([key, i, 0]);
      expect(frame.time).toBeGreaterThanOrEqual(50);
    }
  }
});

test("the long pause lands before the fingers curl or the arm retracts", () => {
  for (const [key, number] of [["fb-two", 13], ["fb-point-down-right", 14]] as const) {
    const frames = takes[key].map(cue).filter(frame => frame.sheet === key);
    expect(frames[number - 1].time).toBe(160);
    expect(frames[16].time).toBeLessThan(70);
  }
});

test("spoken gestures show the intended drawing once and loop only the talking poses", () => {
  const poses = { "say-two": "voice#1", "say-three": "voice#3", "say-clap": "voice#7", "say-point": "fb-point-left#14", "say-point-right": "fb-point-right#17" };
  for (const [key, pose] of Object.entries(poses)) {
    const lines = (takes as Record<string, string[]>)[key];
    const loop = (again as Record<string, number>)[key];
    expect(lines[(keeps as Record<string, number>)[key]].split(" ")[0]).toBe(pose);
    expect(lines.slice(0, loop).every(line => whole(line) && cue(line).move === 0)).toBe(true);
    expect(lines.slice(loop).length).toBeGreaterThan(0);
    expect(lines.slice(loop).some(whole)).toBe(false);
  }
});

test("each spoken point relaxes the fingers and lowers the wrist before speech", () => {
  for (const [key, sheet] of [["say-point", "fb-point-left"], ["say-point-right", "fb-point-right"]] as const) {
    const lead = takes[key].slice(0, (again as Record<string, number>)[key]).map(cue);
    const frames = lead.filter(row => row.sheet === sheet);
    expect(frames.slice(-6).map(row => row.cell + 1)).toEqual([18, 19, 20, 21, 22, 23]);
    expect(lead.at(-1)?.sheet).toBe("pocket");
    expect(lead.reduce((ms, row) => ms + row.time, 0)).toBeLessThan(1400);
  }
});

test("gestures follow the actual target on either side of the launcher", () => {
  for (const x of [100, 700]) {
    const side = x < 400 ? "left" : "right";
    const host = link(400, 350);
    for (const [y, vertical] of [[100, "up-"], [350, ""], [600, "down-"]] as const) {
      const event = withVisitorTarget({ type: "pressed", label: "Next" }, link(x, y));
      expect(visitorReaction(event, "point", host)).toBe("fb-point-" + vertical + side);
    }
    const look = withVisitorTarget({ type: "looking", about: "An article" }, link(x, 350));
    expect(visitorReaction(look, "peek", host)).toBe("fb-present-" + side);
  }
  expect(visitorReaction({ type: "pressed", label: "Next" }, "point")).toBe("fb-ready");
});

test("an empty result gets a sympathetic gesture unless there is a glossary match", () => {
  const query = { type: "searched", hits: 0, query: "KYC" } as const;
  expect(visitorReaction(query, "puzzled")).toBe("fb-no-results");
  expect(visitorReaction({ ...query, term: { id: "kyc", name: "KYC" } }, "puzzled")).toBe("fb-clue");
  expect(visitorReaction({ ...query, hits: 2 }, "puzzled")).toBe("fb-two");
});

test("data saving, reduced motion and slow connections retain the original response", () => {
  for (const args of [[true, false, "4g"], [false, true, "4g"], [false, false, "3g"]] as const) {
    browser(args[0], args[1], args[2]);
    expect(visitorReaction({ type: "searched", hits: 0, query: "test" }, "puzzled")).toBe("puzzled");
  }
});

test("the podcast exercise gets its own reply without assuming an external player ended", () => {
  const event = { type: "podcast-exercise" } as const;
  const reply = createDirector().decide(event, 5000);
  expect(reply?.direct).toBe(true);
  expect(visitorReaction(event, reply!.pose)).toBe("fb-outro");
  browser(true);
  expect(visitorReaction(event, reply!.pose)).toBe("approve");
});

test("the four gaze rows have complete poses and wide gestures have space on the left", () => {
  const data = JSON.parse(readFileSync(new URL("../../public/amr-live/takes/sheets.json", import.meta.url), "utf8"));
  expect(takes.attention.map(cue).map(({ sheet, cell, move }) => [sheet, cell, move]))
    .toEqual(Array.from({ length: 24 }, (_, i) => ["fb-attention", i, 0]));
  expect(data["fb-attention"].cells).toHaveLength(24);
  for (const key of ["fb-guest", "fb-present-left"]) {
    const { stage: [left, top, width, height], cells } = data[key];
    expect(left).toBeLessThan(0);
    expect([top, width, height]).toEqual([0, 192, 256]);
    for (const [, , w, , dx] of cells) {
      expect(dx).toBeGreaterThan(0);
      expect(dx + w).toBeLessThan(384);
    }
  }
});

test("he looks away from an address and types along with a comment", () => {
  expect(visitorReaction({ type: "commenting", field: "email" }, "typing")).toBe("am-peek");
  expect(visitorReaction({ type: "commenting" }, "typing")).toBe("am-type");
});

test("his lamp is the answer to another theme", () => {
  expect(visitorReaction({ type: "theme", light: true }, "sun")).toBe("am-lamp-on");
  expect(visitorReaction({ type: "theme", light: false }, "night")).toBe("am-lamp-off");
});

test("his little tree grows with what was read, and the end of a series is a jump for joy", () => {
  const finished = { type: "finished", slug: "a", pace: 1, parts: 3, streak: 1 } as const;
  const pose = (completed: number, more = {}) => visitorReaction({ ...finished, completed, ...more }, "cheer");
  expect([pose(1), pose(3), pose(5), pose(10), pose(7, { streak: 3 })]).toEqual(["am-sprout", "am-sapling", "am-plant", "am-plant", "am-plant"]);
  // It never gets smaller again, whatever else someone has reached.
  const sizes = ["am-sprout", "am-sapling", "am-plant"];
  const grown = [1, 2, 3, 4, 5, 6].map((completed) => sizes.indexOf(pose(completed, { streak: 4, slug: "tree" }))).filter((size) => size >= 0);
  expect(grown).toEqual(grown.toSorted());
  expect(pose(5, { ends: true })).toBe("am-heels");
  expect([pose(2), pose(2), pose(2, { slug: "b" })]).toEqual(["am-bow", "fb-finished", "am-bow"]);
  expect(visitorReaction({ ...finished, completed: 2 }, "tell")).toBe("tell");
});

test("he tears off a sheet for a copied text, and the next one flies to him", () => {
  expect(visitorReaction({ type: "copied" }, "catch")).toBe("am-tear");
  expect(visitorReaction({ type: "copied" }, "catch")).toBe("catch");
  expect(visitorReaction({ type: "copied", what: "link" }, "catch")).toBe("catch");
});

test("what an article is about gives him something to hold", () => {
  const pose = (title: string, minutes?: number) => visitorReaction({ type: "arrived", path: "/p/x", title, hour: 12, first: false, minutes }, "read");
  expect(pose("What the PSD3 directive changes")).toBe("am-scroll");
  expect(pose("The compliance function of a bank")).toBe("am-scroll");
  expect(pose("Cash is not dead")).toBe("am-coin");
  expect(pose("How AI agents answer customers")).toBe("am-robot");
  // His small colleague comes once.
  expect(pose("How AI agents answer customers")).not.toBe("am-robot");
  expect(pose("A quiet title", 5)).toBe("fb-read");
  expect(pose("A quiet title", 14)).toBe("am-scroll");
});

test("every movement that he is asked for is one of his", () => {
  const source = ["visitor.ts", "director.ts", "../../components/useCompanion.ts", "../../components/reader/Trail.tsx"]
    .map((path) => readFileSync(new URL(path, import.meta.url), "utf8")).join("\n");
  const names = [...source.matchAll(/"(am-[a-z-]+)"/g)].map(([, name]) => name);
  expect(names.length).toBeGreaterThan(30);
  for (const name of names) expect(name in takes, name).toBe(true);
});
