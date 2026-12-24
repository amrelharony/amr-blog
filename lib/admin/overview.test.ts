import { describe, expect, it } from "vitest";
import type { Check, Verdict } from "./health";
import { briefing, todos, unchecked, type Work } from "./overview";

const none: Work = { live: 53, drafts: 1, scheduled: 0, commentsWaiting: 0, unanswered: 0, uncategorised: 0, incomplete: 0 };
const check = (id: string, verdict: Verdict, more: Partial<Check> = {}): Check => ({ id, area: "help", title: id, verdict, says: "It says so.", ...more });
const last = { day: "2026-12-23", views: 21, missed: false };

describe("todos", () => {
  it("puts what is broken first and names one cause once", () => {
    const list = todos({ ...none, uncategorised: 2 }, [check("a", "warn"), check("b", "bad"), check("c", "warn", { because: "b" }), check("d", "ok"), check("e", "unknown")]);
    expect(list.map((t) => t.id)).toEqual(["b", "a", "categories"]);
    expect(list[0]).toMatchObject({ says: "b: it says so.", href: "/admin/health#b" });
  });
  it("keeps a number that could not be read from passing as none", () => {
    expect(todos({ ...none, commentsWaiting: null }, [])).toEqual([expect.objectContaining({ id: "unread", label: "Try again" })]);
    expect(todos({ ...none, live: null }, [check("database", "bad")]).map((t) => t.id)).toEqual(["database"]);
  });
});

describe("unchecked", () => {
  it("names what could not be found out", () => {
    expect(unchecked([check("Visits", "ok")])).toBeNull();
    expect(unchecked([check("Visits", "unknown")])).toBe("Visits could not be checked just now.");
    expect(unchecked(["A", "B", "C"].map((id) => check(id, "unknown")))).toBe("A, B and C could not be checked just now.");
    expect(unchecked([check("database", "bad"), check("Visits", "unknown", { because: "database" })])).toBeNull();
    expect(unchecked(null)).toBe("The site’s automatic work could not be checked just now.");
  });
});

describe("briefing", () => {
  it("names the day and what there is to do", () => {
    expect(briefing(none, last, [])).toBe("21 visits on 23 December, 53 articles live, 1 draft. Nothing needs you right now.");
    expect(briefing({ ...none, scheduled: 3, unanswered: 2 }, last, [check("a", "bad")])).toBe("21 visits on 23 December, 53 articles live, 3 scheduled. 2 things need you.");
    expect(briefing(none, { ...last, views: 0, missed: true }, [check("a", "bad")])).toBe("No visits counted on 23 December, 53 articles live, 1 draft. One thing needs you.");
  });
  it("leaves out what could not be read, and does not say that nothing is to do", () => {
    expect(briefing({ ...none, live: null, drafts: null }, null, [check("database", "bad")])).toBe("One thing needs you.");
    expect(briefing({ ...none, uncategorised: null }, last, [])).toBe("21 visits on 23 December, 53 articles live, 1 draft.");
    expect(briefing(none, last, null)).toBe("21 visits on 23 December, 53 articles live, 1 draft.");
    expect(briefing(none, last, [check("a", "unknown")])).toBe("21 visits on 23 December, 53 articles live, 1 draft.");
  });
});
