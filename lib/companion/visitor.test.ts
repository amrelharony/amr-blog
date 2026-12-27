import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { takes, cue } from "../../public/amr-live/takes.js";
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
    expect(beats).toHaveLength(24);
    for (const [i, line] of beats.entries()) {
      const frame = cue(line);
      expect([frame.sheet, frame.cell, frame.move]).toEqual([key, i, 0]);
      expect(frame.time).toBeGreaterThanOrEqual(50);
    }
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
