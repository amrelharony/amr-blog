import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getReaderStats, recordReadingDay } from "@/lib/reader-stats";
import { noteName, readName, removedNames, setRemoved, unsetRemoved } from "./removed";

let kept: Record<string, string>;
const works = {
  getItem: (key: string) => kept[key] ?? null,
  setItem: (key: string, value: string) => { kept[key] = value; },
};
const blocked = {
  getItem: () => { throw new Error("SecurityError"); },
  setItem: () => { throw new Error("SecurityError"); },
};
beforeEach(() => {
  kept = {};
  vi.stubGlobal("localStorage", works);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("what a reader took away", () => {
  it("is remembered until the copy is gone too", () => {
    const row = noteName("a", { cloudId: "row", start: 3, end: 9 });
    setRemoved(readName("a"), row, row);
    expect([...removedNames()]).toEqual(["read:a", "note:row"]);
    unsetRemoved(row);
    expect([...removedNames()]).toEqual(["read:a"]);
  });
  it("names a highlight by its place while its row is unknown", () => {
    expect(noteName("a", { start: 3, end: 9 })).toBe("note:a:3:9");
  });
  it("does not grow without end, and survives nonsense and blocked storage", () => {
    setRemoved(...Array.from({ length: 1500 }, (_, i) => readName(String(i))));
    expect(removedNames().size).toBe(1000);
    expect(removedNames().has("read:1499")).toBe(true);
    kept._lb_removed = "{oops";
    expect(removedNames().size).toBe(0);
    vi.stubGlobal("localStorage", blocked);
    setRemoved("read:a");
    expect(removedNames().size).toBe(0);
  });
});

describe("the reading streak", () => {
  it("counts days in a row and ends after a day without reading", () => {
    vi.useFakeTimers();
    for (const day of [1, 2, 3]) {
      vi.setSystemTime(new Date(2026, 4, day, 21));
      recordReadingDay();
    }
    expect(getReaderStats().streak).toBe(3);
    vi.setSystemTime(new Date(2026, 4, 4, 8));
    expect(getReaderStats().streak).toBe(3);
    vi.setSystemTime(new Date(2026, 4, 5, 8));
    expect(getReaderStats().streak).toBe(0);
    expect(recordReadingDay()).toBe(1);
  });
});
