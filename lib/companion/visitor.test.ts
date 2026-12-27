import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { takes, cue } from "../../public/amr-live/takes.js";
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
