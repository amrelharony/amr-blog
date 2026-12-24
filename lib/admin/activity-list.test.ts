import { describe, expect, it } from "vitest";
import { actionWords, choices, dayIn, dayStart, dayTitle, isZone, logDays, placeOf, quickFrom, quickOf, sentence, type Entry } from "./activity-list";

let n = 0;
const entry = (at: string, over: Partial<Entry> = {}): Entry => ({ id: String(++n), action: "update", entity_type: "article", entity_id: "a", summary: "Banks", created_at: `2026-12-${at}:00+00:00`, ...over });

describe("days in a time zone", () => {
  it("puts a late evening in UTC on the next day in Cairo", () => {
    expect([dayIn("2026-12-23T22:30:00Z"), dayIn("2026-12-23T22:30:00Z", "Africa/Cairo"), dayIn("2026-12-23T22:30:00Z", "America/New_York")]).toEqual(["2026-12-23", "2026-12-24", "2026-12-23"]);
  });
  it("knows when a day begins, in winter, in summer and west of Greenwich", () => {
    expect(dayStart("2026-12-24")).toBe("2026-12-24T00:00:00.000Z");
    expect(dayStart("2026-12-24", "Africa/Cairo")).toBe("2026-12-23T22:00:00.000Z");
    expect(dayStart("2026-07-01", "Africa/Cairo")).toBe("2026-06-30T21:00:00.000Z");
    expect(dayStart("2026-12-24", "America/New_York")).toBe("2026-12-24T05:00:00.000Z");
    expect(dayStart("2026-12-24", "Asia/Kolkata")).toBe("2026-12-23T18:30:00.000Z");
  });
  it("survives the night the clocks change", () => {
    // Egypt skips midnight itself: 24 April 2026 begins at 01:00.
    expect(dayStart("2026-04-24", "Africa/Cairo")).toBe("2026-04-23T22:00:00.000Z");
    expect(dayStart("2026-10-30", "Africa/Cairo")).toBe("2026-10-29T22:00:00.000Z");
    expect(dayStart("2026-03-30", "Europe/Berlin")).toBe("2026-03-29T22:00:00.000Z");
  });
  it("refuses made-up zones", () => {
    expect([isZone("Africa/Cairo"), isZone("UTC"), isZone("Mars/Olympus"), isZone("x'; drop")]).toEqual([true, true, false, false]);
  });
  it("names the days", () => {
    const today = "2026-01-01";
    expect(["2026-01-01", "2025-12-31", "2025-12-30"].map((d) => dayTitle(d, today))).toEqual(["Today", "Yesterday", "Tue 30 Dec 2025"]);
    expect(dayTitle("2026-12-22", "2026-12-24")).toBe("Tue 22 Dec");
    expect(dayTitle("2026-12-24", null)).toBe("Thu 24 Dec 2026");
  });
});

describe("logDays", () => {
  it("makes one line of saving the same article again and again", () => {
    const days = logDays([entry("24T10:40"), entry("24T10:35", { entity_id: "b", summary: "Coins" }), entry("24T10:20"), entry("24T09:50"), entry("24T08:00"), entry("23T09:00")]);
    expect(days.map((d) => [d.day, d.changes, d.lines.map((l) => [l.row.entity_id, l.times])])).toEqual([
      ["2026-12-24", 5, [["a", 3], ["b", 1], ["a", 1]]], ["2026-12-23", 1, [["a", 1]]],
    ]);
    expect(days[0].lines[0].since).toBe("2026-12-24T09:50:00+00:00");
  });
  it("keeps different changes, and changes to several things, apart", () => {
    const lines = (rows: Entry[]) => logDays(rows)[0].lines.length;
    expect(lines([entry("24T10:02"), entry("24T10:01", { action: "publish" })])).toBe(2);
    expect(lines([entry("24T10:02", { entity_type: "comment", entity_id: null, action: "delete", summary: "3 comment(s)" }), entry("24T10:01", { entity_type: "comment", entity_id: null, action: "delete", summary: "3 comment(s)" })])).toBe(2);
    expect(lines([entry("24T10:02", { entity_id: null, action: "bulk", summary: "Published 4." }), entry("24T10:01", { entity_id: null, action: "bulk", summary: "Published 4." })])).toBe(2);
    expect(lines([entry("24T10:02", { action: "bulk", summary: "Moved 1 article back" }), entry("24T10:01", { action: "bulk", summary: "Moved 1 article to Tech" })])).toBe(2);
    expect(lines([entry("24T10:02", { entity_type: "newsletter", entity_id: null, action: "test", summary: "the digest" }), entry("24T10:01", { entity_type: "newsletter", entity_id: null, action: "test", summary: "the digest" })])).toBe(1);
  });
  it("splits the days where the reader is", () => {
    const rows = [entry("23T22:30"), entry("23T21:30")];
    expect(logDays(rows)).toHaveLength(1);
    expect(logDays(rows, "Africa/Cairo").map((d) => d.day)).toEqual(["2026-12-24", "2026-12-23"]);
    expect(logDays([])).toEqual([]);
  });
});

describe("sentence", () => {
  it("cuts out the name of an article or a thought", () => {
    expect(sentence(entry("24T10:00", { action: "publish", summary: " The “new” banks " }))).toEqual({ before: "Published “", name: "The “new” banks", after: "”" });
    expect(sentence(entry("24T10:00", { entity_type: "comment", action: "delete", summary: "3 comment(s)" }))).toEqual({ before: "Deleted 3 comments", name: "", after: "" });
    expect(sentence(entry("24T10:00", { summary: null })).name).toBe("");
  });
});

describe("placeOf", () => {
  it("leads only to what still exists", () => {
    const alive = new Set(["a", "t"]);
    expect(placeOf(entry("24T10:00"), alive)).toBe("/admin/write/a");
    expect(placeOf(entry("24T10:00", { entity_type: "thought", entity_id: "t" }), alive)).toMatch(/^\/admin\/thoughts/);
    expect([placeOf(entry("24T10:00", { entity_id: "gone" }), alive), placeOf(entry("24T10:00", { entity_id: null }), alive)]).toEqual([null, null]);
  });
});

describe("filters in words", () => {
  it("offers what is in the log, and never loses the chosen one", () => {
    expect(choices(["delete", "publish", "mystery_step"], "spam", "action").map((c) => c.label)).toEqual(["Published", "Deleted", "Marked as spam", "Mystery step"]);
    expect(choices(["comment", "article"], "", "kind")).toEqual([{ value: "article", label: "Articles" }, { value: "comment", label: "Comments" }]);
    expect(actionWords("unpublish")).toBe("Took offline");
  });
  it("recognises the quick ranges", () => {
    const today = "2026-12-24";
    expect(quickFrom("7", today)).toBe("2026-12-18");
    expect([{ from: "", to: "" }, { from: today, to: "" }, { from: today, to: today }, { from: "2026-12-18", to: "" }, { from: "2026-11-25", to: "" }, { from: "2026-12-01", to: "" }, { from: "2026-12-18", to: "2026-12-20" }].map((f) => quickOf(f, today)))
      .toEqual(["any", "today", "today", "7", "30", "days", "days"]);
    expect(quickOf({ from: today, to: "" }, null)).toBe("days");
  });
});
