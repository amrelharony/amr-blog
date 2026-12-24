import { describe, expect, it } from "vitest";
import { daily, findGaps, period, topArticles, type ViewRow } from "./views";
import { visitsSay } from "./overview";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const day = (back: number) => new Date(NOW - back * 86_400_000).toISOString().slice(0, 10);
const rows = (from: number, to: number, views: number, id = "a"): ViewRow[] =>
  Array.from({ length: from - to + 1 }, (_, i) => ({ article_id: id, day: day(from - i), views }));

describe("daily", () => {
  it("adds up articles and fills empty days", () => {
    expect(daily([{ day: "2026-12-01", views: 2 }, { day: "2026-12-01", views: 3 }, { day: "2026-12-03", views: 1 }], "2026-12-01", "2026-12-03").map((p) => p.views)).toEqual([5, 0, 1]);
  });
});

describe("findGaps", () => {
  it("finds a stretch without counting, and one still going on", () => {
    const points = daily([...rows(20, 15, 50), ...rows(10, 4, 50)], day(20), day(1));
    expect(findGaps(points)).toEqual([{ from: day(14), to: day(11), days: 4 }, { from: day(3), to: day(1), days: 3 }]);
  });
  it("takes a single empty day for a stop where visits come every day", () => {
    expect(findGaps(daily([...rows(10, 6, 50), ...rows(4, 1, 50)], day(20), day(1)))).toEqual([{ from: day(5), to: day(5), days: 1 }]);
    expect(findGaps(daily(rows(10, 2, 50), day(20), day(1)))).toEqual([{ from: day(1), to: day(1), days: 1 }]);
  });
  it("ignores a single empty day between few visits, the time before the first visit and quiet sites", () => {
    expect(findGaps(daily([...rows(10, 6, 12), ...rows(4, 1, 12)], day(20), day(1)))).toEqual([]);
    expect(findGaps(daily([...rows(10, 9, 1), ...rows(4, 1, 1)], day(20), day(1)))).toEqual([]);
    expect(findGaps([])).toEqual([]);
  });
});

describe("period", () => {
  it("compares whole days only and leaves today out", () => {
    const p = period([...rows(14, 8, 10), ...rows(7, 1, 20), { article_id: "a", day: day(0), views: 3 }], 7, NOW);
    expect([p.total, p.beforeTotal, p.today, p.now.length]).toEqual([140, 70, 3, 7]);
    expect(visitsSay(p).share).toBe(1);
  });
  it("has nothing to compare with when the table starts later", () => {
    const p = period(rows(9, 1, 20), 7, NOW);
    expect(p.before).toBeNull();
    expect(visitsSay(p).share).toBeNull();
  });
  it("compares counted days when some were lost", () => {
    const p = period([...rows(60, 31, 100), ...rows(30, 25, 100), ...rows(14, 1, 100)], 30, NOW);
    expect(p.gaps).toEqual([{ from: day(24), to: day(15), days: 10 }]);
    expect(p.perDay).toBe(100);
    expect(visitsSay(p)).toEqual({ share: 0, note: "Compared per counted day, leaving out 10 days without counting." });
  });
  it("leaves a single lost day out of the average", () => {
    const p = period([...rows(14, 8, 100), ...rows(7, 4, 100), ...rows(2, 1, 100)], 7, NOW);
    expect([p.counted, p.perDay]).toEqual([6, 100]);
    expect(visitsSay(p)).toEqual({ share: 0, note: "Compared per counted day, leaving out 1 day without counting." });
  });
  it("compares with days that are only partly on record", () => {
    const p = period(rows(52, 1, 100), 30, NOW);
    expect(p.beforeGaps).toEqual([{ from: day(60), to: day(53), days: 8 }]);
    expect(visitsSay(p)).toEqual({ share: 0, note: "Compared per counted day, leaving out 8 days without counting." });
    expect(period(rows(44, 1, 100), 30, NOW).before).toBeNull();
  });
  it("does not compare when most days were lost", () => {
    const p = period([...rows(60, 28, 100), ...rows(9, 1, 100)], 30, NOW);
    expect(visitsSay(p).share).toBeNull();
  });
});

it("ranks articles by visits over whole days", () => {
  expect(topArticles([...rows(3, 1, 1), ...rows(2, 1, 5, "b"), { article_id: "a", day: day(0), views: 99 }], 7, NOW)).toEqual([{ id: "b", views: 10 }, { id: "a", views: 3 }]);
});
