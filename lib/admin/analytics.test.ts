import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS } from "@/lib/categories";
import {
  articlesCsv, asked, byCategory, byTag, changeOf, comingBack, daysCsv, duration, eachLabel, fairPeriod, goingUp, loved,
  movedArticles, overall, readDays, topTags, weekdays, weekdaysSay, type Fact,
} from "./analytics";
import { visitsSay } from "./overview";
import type { ViewRow } from "./views";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const day = (back: number) => new Date(NOW - back * 86_400_000).toISOString().slice(0, 10);
const rows = (from: number, to: number, views: number, id = "a"): ViewRow[] =>
  Array.from({ length: from - to + 1 }, (_, i) => ({ article_id: id, day: day(from - i), views }));
const fact = (over: Partial<Fact>): Fact => ({ id: "x", category: null, tags: null, views: 0, published: true, reactions: null, ...over });

describe("readDays", () => {
  it("knows three ranges and falls back to 30 days", () => {
    expect([readDays("7"), readDays("60"), readDays(["7", "60"]), readDays("8"), readDays(undefined), readDays("7; drop")]).toEqual([7, 60, 7, 30, 30, 30]);
  });
});

describe("fairPeriod", () => {
  it("sees that the days before began inside a stretch without counting", () => {
    // Counted until 28 days ago, then nothing until 9 days ago.
    const p = fairPeriod([...rows(60, 28, 100), ...rows(9, 1, 100)], 7, NOW);
    expect(p.beforeGaps).toEqual([{ from: day(14), to: day(10), days: 5 }]);
    expect(p.beforeMissing).toBe(5);
    expect(p.beforePerDay).toBe(100);
    expect(p.fair).toBe(false);
    expect(visitsSay(p).note).toMatch(/no fair comparison/);
  });
  it("compares per counted day when only some days were lost", () => {
    const p = fairPeriod([...rows(60, 31, 50), ...rows(20, 1, 100)], 30, NOW);
    expect([p.counted, p.perDay, p.beforePerDay, p.fair]).toEqual([20, 100, 50, true]);
    expect(visitsSay(p).share).toBe(1);
  });
  it("has nothing to compare with when the table starts later, and names the best day", () => {
    const p = fairPeriod([...rows(9, 1, 20), { article_id: "b", day: day(3), views: 5 }], 7, NOW);
    expect([p.before, p.fair, p.beforePerDay]).toEqual([null, false, null]);
    expect(p.best).toEqual({ day: day(3), views: 25 });
  });
  it("does not take the days before the table begins for quiet ones", () => {
    const p = fairPeriod(rows(20, 1, 30), 60, NOW);
    expect([p.gaps, p.counted, p.perDay]).toEqual([[{ from: day(60), to: day(21), days: 40 }], 20, 30]);
  });
  it("survives an empty table", () => {
    const p = fairPeriod([], 30, NOW);
    expect([p.total, p.best, p.fair, p.gaps.length]).toEqual([0, null, false, 0]);
  });
});

describe("articles against the days before", () => {
  it("measures the days before over as many counted days", () => {
    // 30 days before all counted, 20 of these 30: article a had 60 visits then, which makes 40 in 20 days.
    const all = [...rows(60, 31, 50, "z"), ...rows(20, 1, 50, "z"), ...rows(60, 31, 2), ...rows(20, 1, 3)];
    const a = movedArticles(all, fairPeriod(all, 30, NOW)).find((m) => m.id === "a")!;
    expect(a).toEqual({ id: "a", views: 60, was: 40 });
    expect(changeOf(a)).toEqual({ way: "up", says: "20 more" });
  });
  it("does not compare without a fair period", () => {
    const all = rows(9, 1, 20);
    const moved = movedArticles(all, fairPeriod(all, 7, NOW));
    expect(moved).toEqual([{ id: "a", views: 140, was: null }]);
    expect(changeOf(moved[0])).toBeNull();
    expect(goingUp(moved)).toEqual([]);
  });
  it("puts changes in words", () => {
    expect([changeOf({ views: 3, was: 5 }), changeOf({ views: 3, was: 3.2 }), changeOf({ views: 3, was: 0 })].map((c) => c!.says)).toEqual(["2 fewer", "No change", "None before"]);
  });
  it("lists what gained most, and leaves out a rise that is only one or two people", () => {
    const up = goingUp([{ id: "a", views: 40, was: 38 }, { id: "b", views: 9, was: 4 }, { id: "c", views: 30, was: 10 }, { id: "d", views: 4, was: 0 }, { id: "e", views: 5, was: 9 }]);
    expect(up.map((m) => m.id)).toEqual(["c", "b"]);
  });
});

describe("byCategory", () => {
  const visits = new Map([["1", 90], ["2", 10], ["3", 20], ["4", 5], ["5", 3]]);
  it("shows the site's categories even without a visit, and no group without a category when there is none", () => {
    const out = byCategory([], visits);
    expect(out.map((g) => g.name).sort()).toEqual([...CATEGORY_LABELS].sort());
    expect(out.every((g) => g.articles === 0 && g.visits === 0 && g.each === 0)).toBe(true);
  });
  it("counts live articles only, keeps unknown names visible and puts no category last", () => {
    const out = byCategory([
      fact({ id: "1", category: "Tech" }), fact({ id: "2", category: "Tech" }), fact({ id: "3", category: "Tech", published: false }),
      fact({ id: "4" }), fact({ id: "5", category: "Typo" }),
    ], visits);
    expect(out[0]).toEqual({ name: "Tech", articles: 2, visits: 100, each: 50 });
    expect(out[1].name).toBe("Typo");
    expect(out[out.length - 1]).toEqual({ name: null, articles: 1, visits: 5, each: 5 });
  });
});

describe("tags", () => {
  const facts = [
    fact({ id: "1", tags: ["ai", "ai", " ", ""] }), fact({ id: "2", tags: ["ai", " banks "] }), fact({ id: "3", tags: ["ai"] }),
    fact({ id: "4", tags: ["one hit"] }), fact({ id: "5", tags: ["quiet"] }), fact({ id: "6", tags: ["ai"], published: false }), fact({ id: "7" }),
  ];
  const visits = new Map([["1", 3], ["2", 6], ["4", 50], ["6", 99]]);
  it("counts an article once for each of its tags", () => {
    expect(byTag(facts, visits).find((g) => g.name === "ai")).toEqual({ name: "ai", articles: 3, visits: 9, each: 3 });
    expect(byTag(facts, visits).find((g) => g.name === "banks")).toMatchObject({ articles: 1, visits: 6 });
  });
  it("ranks by visits, or by visits per article where there are enough articles", () => {
    const all = byTag(facts, visits);
    expect(topTags(all, "visits").map((g) => g.name)).toEqual(["one hit", "ai", "banks"]);
    expect(topTags(all, "each").map((g) => g.name)).toEqual(["ai"]);
    expect(topTags(all, "visits", 1)).toHaveLength(1);
  });
  it("measures them against all live articles", () => {
    expect(overall(facts, visits)).toEqual({ name: null, articles: 6, visits: 59, each: 59 / 6 });
    expect(overall([], visits).each).toBe(0);
  });
  it("writes the figures per article shortly", () => {
    expect([0, 0.374, 1, 6.08, 9.97, 94.6, 1234].map(eachLabel)).toEqual(["0", "0.37", "1.0", "6.1", "10", "95", "1,234"]);
  });
});

describe("weekdays", () => {
  const month = Array.from({ length: 28 }, (_, i) => ({ day: day(28 - i), views: 100 })); // 26 Nov (Thu) to 23 Dec (Wed)
  it("averages counted days, Monday first", () => {
    const week = weekdays(month.map((p) => (p.day === "2026-12-15" ? { ...p, views: 500 } : p)), [])!;
    expect(week.map((d) => d.name)[0]).toBe("Monday");
    expect(week[1]).toEqual({ name: "Tuesday", average: 200, days: 4, best: { day: "2026-12-15", views: 500 } });
  });
  it("names the busiest and the quietest", () => {
    const week = weekdays(month.map((p) => ({ ...p, views: new Date(p.day).getUTCDay() === 2 ? 200 : new Date(p.day).getUTCDay() === 6 ? 20 : 100 })), [])!;
    expect(weekdaysSay(week)).toBe("Tuesday is the busiest day and Saturday the quietest.");
  });
  it("says when a single day made a weekday first", () => {
    const week = weekdays(month.map((p) => ({ ...p, views: p.day === "2026-12-15" ? 500 : ["2026-12-04", "2026-12-11", "2026-12-18", "2026-11-27"].includes(p.day) ? 150 : 100 })), [])!;
    expect(weekdaysSay(week)).toMatch(/Tuesday is the busiest.*One day alone, 15 December, put Tuesday first\.$/);
  });
  it("says so when the days hardly differ", () => {
    expect(weekdaysSay(weekdays(month, [])!)).toBe("Much the same on every day of the week.");
    expect(weekdaysSay(weekdays(month.map((p) => ({ ...p, views: new Date(p.day).getUTCDay() === 6 ? 60 : 100 })), [])!)).toBe("Saturday is the quietest day. The others are much the same.");
  });
  it("does not call a weekday quiet for a day on which nothing was counted", () => {
    const p = fairPeriod([...rows(60, 37, 100), ...rows(35, 1, 100)], 60, NOW); // 18 Nov, a Wednesday, is empty
    expect(p.gaps).toEqual([{ from: day(36), to: day(36), days: 1 }]);
    expect(weekdaysSay(weekdays(p.now, p.gaps)!)).toBe("Much the same on every day of the week.");
  });
  it("stays silent while too few days were counted", () => {
    expect(weekdays(month.slice(-7), [])).toBeNull();
    expect(weekdays(month, [{ from: day(28), to: day(15), days: 14 }])).toBeNull();
  });
});

describe("how they read", () => {
  const r = { reads: 208, readers: 163, progress: 23, seconds: 103, finished: 9 };
  it("says how many can have come back", () => {
    expect(comingBack(r)).toBe("At most 45 of them opened a second article.");
    expect(comingBack({ ...r, reads: 163 })).toBe("Each of them opened one article.");
    expect(comingBack({ ...r, reads: 400 })).toBe("2.5 articles each on average.");
    expect(comingBack({ ...r, reads: 0, readers: 0 })).toBe("");
  });
  it("writes durations", () => {
    expect([42, 103.2, 120, 3720, -1].map(duration)).toEqual(["42 s", "1 min 43 s", "2 min", "1 h 2 min", "0 s"]);
  });
});

describe("asked", () => {
  const q = (back: number, user: string, tokens: number | null = 100) => ({ created_at: `${day(back)}T08:00:00+00:00`, user_id: user, tokens_used: tokens });
  it("counts questions and people in the period, today apart", () => {
    const a = asked([q(40, "a"), q(5, "a"), q(5, "b", null), q(1, "b"), q(0, "c")], 7, NOW);
    expect([a.total, a.people, a.tokens, a.today]).toEqual([3, 2, 200, 1]);
    expect(a.points.map((p) => p.views)).toEqual([0, 0, 2, 0, 0, 0, 1]);
    expect(a.ever).toEqual({ total: 5, people: 3, since: day(40) });
  });
  it("is empty without questions", () => {
    expect(asked([], 7, NOW)).toMatchObject({ total: 0, people: 0, ever: { total: 0, since: null } });
  });
});

describe("loved", () => {
  it("adds up reactions of every kind, known or not", () => {
    const l = loved([fact({ id: "1", reactions: { fire: 4, insight: 9 } }), fact({ id: "2", reactions: { fire: 1, heart: 0 } }), fact({ id: "3", reactions: {} }), fact({ id: "4" })]);
    expect(l).toEqual({ total: 14, articles: 2, kinds: [{ name: "Insight", n: 9 }, { name: "Fire", n: 5 }], top: [{ id: "1", n: 13 }, { id: "2", n: 1 }] });
  });
});

describe("the files", () => {
  const all = [...rows(60, 31, 50), ...rows(20, 1, 100), { article_id: "gone", day: day(2), views: 1 }];
  const p = fairPeriod(all, 30, NOW);
  it("leaves days without counting empty instead of giving them a zero", () => {
    const lines = daysCsv(p).split("\r\n");
    expect(lines[0]).toBe('\uFEFF"Day","Visits","Note"');
    expect(lines[1]).toBe(`"${day(30)}","","Not counted"`);
    expect(lines[30]).toBe(`"${day(1)}","100",""`);
  });
  it("names the articles, and leaves out one that is no longer there", () => {
    const text = articlesCsv(movedArticles(all, p), new Map([["a", { title: '=Say "hi"', slug: "say-hi", category: null, views: 9000 }]]), p, "https://example.com");
    const lines = text.trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe(`"'=Say ""hi""","https://example.com/p/say-hi","","2000","1000","9000"`);
  });
});
