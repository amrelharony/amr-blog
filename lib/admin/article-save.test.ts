import { describe, expect, it } from "vitest";
import {
  EMPTY, changed, contested, copyFrom, dateFor, draftKey, failureSays, followsTitle, formFrom, isSame, isSignedOut, laid, merged,
  quickTimes, readDrafts, rowFor, slugOf, tagsToRefresh, timeProblem, unmoved, verbFor, wasSeen, withOthers, writeDrafts, type Draft, type Form, type Row,
} from "./article-save";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const today = "2026-12-24T10:00:00.000Z";
const later = "2026-12-29T07:00:00.000Z";

const row = (over: Partial<Row> = {}): Row => ({
  id: "a1", title: "Banks and people", slug: "banks-and-people", excerpt: "Short", content: "One\r\n\r\nTwo", tags: ["banking"], category: "Fintech",
  series_name: null, series_order: 0, tldr: null, published: false, scheduled_at: null, created_at: "2026-12-20T09:00:00Z", updated_at: "2026-12-21T09:00:00Z",
  views: 0, linkedin_posted: null, ...over,
});
const live = row({ published: true, views: 40, created_at: "2026-06-14T09:00:00Z" });
const wasLive = { ...live, published: false };
const form = (over: Partial<Form> = {}): Form => ({ ...EMPTY, title: "Banks and people", content: "One", ...over });

describe("the form", () => {
  it("reads a row, with the line ends a textarea gives", () => {
    expect(formFrom(row())).toMatchObject({ content: "One\n\nTwo", tldr: "", series_order: "", date: "" });
    expect(formFrom(row({ category: null, tags: null, series_order: 3 }))).toMatchObject({ category: "", tags: [], series_order: "3" });
  });
  it("copies without the address and the part", () => {
    expect(copyFrom(row({ series_name: "S", series_order: 2 }))).toMatchObject({ title: "Banks and people (copy)", slug: "", series_name: "S", series_order: "" });
  });
  it("makes the address from what was typed, else from the title", () => {
    expect(slugOf(form())).toBe("banks-and-people");
    expect(slugOf(form({ slug: " My Address & more " }))).toBe("my-address-more");
    expect(slugOf(form({ title: "البنوك" }))).toBe("");
  });
  it("lets the address follow the title until it is typed or read", () => {
    expect(followsTitle(false, form())).toBe(true);
    expect(followsTitle(false, formFrom(row()))).toBe(true);
    expect(followsTitle(false, form({ slug: "other" }))).toBe(false);
    expect(followsTitle(wasSeen(live), formFrom(live))).toBe(false);
    expect(followsTitle(wasSeen(wasLive), formFrom(wasLive))).toBe(false);
    const legacy = row({ linkedin_posted: true });
    expect(followsTitle(wasSeen(legacy), formFrom(legacy))).toBe(false);
  });
  it("knows what changed, and that a space at the end is nothing", () => {
    const a = formFrom(row());
    expect(isSame(a, { ...a, title: "Banks and people ", series_order: "0" })).toBe(true);
    expect(isSame(a, { ...a, content: `${a.content} ` })).toBe(false);
    expect(changed(a, { ...a, title: "Banks", tags: [], date: "fresh" })).toEqual(["title", "tags", "date"]);
  });
});

describe("what a save writes", () => {
  it("leaves sharing history untouched on every save", () => {
    for (const mode of ["publish", "draft", "save", "schedule"] as const) {
      for (const before of [null, row({ linkedin_posted: true }), row({ linkedin_posted: false })]) {
        expect(rowFor(mode, form(), before, NOW, later)).not.toHaveProperty("linkedin_posted");
      }
    }
  });
  it("leaves the state alone on a plain save, so a live article stays live", () => {
    const wrote = rowFor("save", form(), live, NOW);
    expect(wrote).not.toHaveProperty("published");
    expect(wrote).not.toHaveProperty("scheduled_at");
    expect(wrote).not.toHaveProperty("created_at");
    expect(rowFor("save", form(), row({ scheduled_at: later }), NOW)).not.toHaveProperty("scheduled_at");
  });
  it("begins as a draft", () => {
    expect(rowFor("save", form(), null, NOW)).toMatchObject({ published: false, scheduled_at: null, slug: "banks-and-people" });
  });
  it("sets both columns when the state moves", () => {
    expect(rowFor("publish", form(), row({ scheduled_at: later }), NOW)).toMatchObject({ published: true, scheduled_at: null });
    expect(rowFor("draft", form(), live, NOW)).toMatchObject({ published: false, scheduled_at: null });
    expect(rowFor("schedule", form(), row(), NOW, later)).toMatchObject({ published: false, scheduled_at: later });
  });
  it("trims, and writes empty fields as nothing", () => {
    expect(rowFor("save", form({ title: " T ", tldr: " ", series_name: "", series_order: "x" }), null, NOW)).toMatchObject({ title: "T", tldr: null, series_name: null, series_order: 0, category: null });
  });
});

describe("the date readers see", () => {
  it("is the day an unseen article goes live", () => {
    expect(dateFor("publish", form(), row(), NOW)).toBe(today);
    expect(dateFor("publish", form(), null, NOW)).toBe(today);
    expect(dateFor("schedule", form(), row(), NOW, later)).toBe(later);
    expect(dateFor("save", form(), row(), NOW)).toBeUndefined();
  });
  it("stays as it was for an article readers have seen", () => {
    expect(dateFor("publish", form(), wasLive, NOW)).toBeUndefined();
    // Published and taken off again before anyone came by, but the email had gone out.
    expect(wasSeen(row(), 24)).toBe(true);
    expect(wasSeen(row())).toBe(false);
    expect(dateFor("publish", form(), row(), NOW, undefined, true)).toBeUndefined();
    expect(dateFor("schedule", form(), wasLive, NOW, later)).toBeUndefined();
    expect(dateFor("save", form(), live, NOW)).toBeUndefined();
  });
  it("follows a choice made by hand", () => {
    expect(dateFor("publish", form({ date: "fresh" }), wasLive, NOW)).toBe(today);
    expect(dateFor("schedule", form({ date: "fresh" }), wasLive, NOW, later)).toBe(later);
    expect(dateFor("save", form({ date: "fresh" }), { ...wasLive, scheduled_at: later }, NOW)).toBe(later);
    expect(dateFor("save", form({ date: "2026-01-02T08:00:00.000Z" }), live, NOW)).toBe("2026-01-02T08:00:00.000Z");
  });
  it("does not stay in the future when a schedule is called off", () => {
    expect(dateFor("draft", form(), row({ scheduled_at: later, created_at: later }), NOW)).toBe(today);
    expect(dateFor("draft", form(), row({ scheduled_at: later }), NOW)).toBeUndefined();
    expect(dateFor("draft", form(), live, NOW)).toBeUndefined();
  });
});

describe("the log", () => {
  it("names what happened", () => {
    expect(verbFor("publish", null)).toBe("publish");
    expect(verbFor("schedule", live)).toBe("schedule");
    expect(verbFor("draft", live)).toBe("unpublish");
    expect(verbFor("draft", row({ scheduled_at: later }))).toBe("draft");
    expect(verbFor("save", live)).toBe("update");
    expect(verbFor("save", row({ scheduled_at: later }))).toBe("update");
    expect(verbFor("save", row())).toBe("draft");
    expect(verbFor("save", null)).toBe("draft");
  });
});

describe("another tab", () => {
  it("is no matter when only a visit was counted", () => {
    expect(unmoved(live, { ...live, views: 41, updated_at: "2026-12-24T09:59:00Z" })).toBe(true);
    expect(unmoved(live, live)).toBe(true);
  });
  it("is noticed when words, state or date changed", () => {
    for (const change of [{ content: "Else" }, { tldr: "New" }, { published: false }, { scheduled_at: later }, { created_at: today }]) expect(unmoved(live, { ...live, ...change })).toBe(false);
  });

  const base = formFrom(live), theirs = { ...base, tldr: "Their summary", category: "Tech" };
  it("keeps what each side changed", () => {
    const mine = { ...base, content: "Mine", date: "fresh" };
    expect(contested(base, mine, theirs)).toEqual([]);
    expect(merged(base, mine, theirs)).toEqual({ ...theirs, content: "Mine", date: "fresh" });
    expect(merged(base, base, theirs)).toEqual(theirs);
  });
  it("asks only about what both changed in different ways", () => {
    expect(contested(base, { ...theirs, title: "Mine" }, theirs)).toEqual([]);
    expect(contested(base, { ...base, content: "Mine", tldr: "My summary" }, theirs)).toEqual(["tldr"]);
    expect(merged(base, { ...base, tldr: "", category: "Business" }, theirs)).toMatchObject({ tldr: "Their summary", category: "Business" });
  });
});

it("refreshes the pages of old and new tags, once each", () => {
  expect(tagsToRefresh(["a", "b"], ["b", "c"])).toEqual(["b", "c", "a"]);
  expect(tagsToRefresh(null, ["b"])).toEqual(["b"]);
});

describe("times", () => {
  const labels = (d: Date) => quickTimes(d).map((q) => q.label);
  it("offers tomorrow and the next Monday at nine", () => {
    const [tomorrow, monday] = quickTimes(new Date(2026, 11, 24, 10, 30)); // a Thursday
    expect(tomorrow.at).toEqual(new Date(2026, 11, 25, 9));
    expect(monday.at).toEqual(new Date(2026, 11, 28, 9));
  });
  it("does not say the same time twice on a Sunday, and looks a week ahead on a Monday", () => {
    expect(labels(new Date(2026, 11, 27, 10))).toEqual(["Tomorrow"]);
    expect(quickTimes(new Date(2026, 11, 28, 10))[1].at).toEqual(new Date(2027, 0, 4, 9));
  });
  it("offers this morning to early risers", () => {
    expect(labels(new Date(2026, 11, 24, 6))[0]).toBe("Today");
  });
  it("refuses a time that is missing or gone", () => {
    expect(timeProblem(null, NOW)).toMatch(/Choose/);
    expect(timeProblem(today, NOW)).toMatch(/passed/);
    expect(timeProblem(later, NOW)).toBeNull();
  });
});

describe("what the browser keeps", () => {
  it("uses the same key as before", () => {
    expect(draftKey("")).toBe("_lb_article_draft_new");
    expect(draftKey("a1")).toBe("_lb_article_draft_a1");
  });
  it("reads what the old console left", () => {
    const old = JSON.stringify({ form: { id: "a1", title: "T", slug: "t", excerpt: "", content: "x", tags: "banking, , fintech", category: "Tech", series_name: "", series_order: "0", scheduled: "2026-12-29T09:00", tldr: "s" }, at: 5 });
    expect(readDrafts(old)).toEqual([{ at: 5, form: { ...EMPTY, title: "T", slug: "t", content: "x", tags: ["banking", "fintech"], category: "Tech", tldr: "s" } }]);
  });
  it("gives back what it wrote, and what was still waiting", () => {
    const a = { form: form({ tags: ["x"] }), at: 9 }, b = { form: form({ title: "Older" }), at: 3 };
    expect(readDrafts(writeDrafts([a]))).toEqual([a]);
    expect(readDrafts(writeDrafts([a, b]))).toEqual([a, b]);
    expect(writeDrafts([])).toBeNull();
  });
  it("puts back only what was typed, and remembers a save without an answer", () => {
    const old = { ...EMPTY, title: "Old", excerpt: "Old", content: "Typed" }, now = { ...EMPTY, title: "Corrected", excerpt: "New", content: "One" };
    expect(laid(now, { form: old, at: 1, fields: ["content"] })).toEqual({ ...now, content: "Typed" });
    expect(laid(now, { form: old, at: 1 })).toEqual(old); // kept before the fields were
    const kept: Draft = { form: old, at: 1, by: "me", fields: ["content"], sent: "first", seen: true };
    expect(readDrafts(writeDrafts([kept]))).toEqual([kept]);
    expect(readDrafts(JSON.stringify({ ...kept, fields: ["id", 3], sent: "x", seen: "x" }))).toEqual([{ form: old, at: 1, by: "me", fields: [] }]);
  });
  it("leaves the texts of other tabs alone", () => {
    const text = (by: string | undefined, at: number, title = `${by} ${at}`): Draft => ({ form: form({ title }), at, ...(by && { by }) });
    const a = text("a", 5), b = text("b", 9), old = text(undefined, 1);
    // Typed in one of two tabs, saved in one of two tabs.
    expect(withOthers([b, a], "a", [text("a", 12)], [], [])).toEqual([text("a", 12), b]);
    expect(withOthers([b, a], "a", [], [], [])).toEqual([b]);
    // Offered here: it stays as long as it waits, and goes once it was restored or thrown away.
    expect(withOthers([b, old], "a", [], [b, old], [b, old])).toEqual([b, old]);
    expect(withOthers([b, old], "a", [], [b, old], [old])).toEqual([old]);
    // Taken back after that, it is this editor's own.
    expect(withOthers([old], "a", [{ ...b, by: "a" }], [b, old], [{ ...b, by: "a" }, old])).toEqual([{ ...b, by: "a" }, old]);
    // One that the other tab has written since then is a new one.
    expect(withOthers([text("b", 20)], "a", [], [b], [])).toEqual([text("b", 20)]);
    expect(readDrafts(writeDrafts([b, a, old]))).toEqual([b, a, old]);
  });
  it("makes nothing of a broken value", () => {
    for (const v of [null, "", "{", "null", "3", "[]", '{"form":null}', '{"form":{"id":"a"}}']) expect(readDrafts(v)).toEqual([]);
  });
});

describe("failures", () => {
  it("knows an ended session", () => {
    expect(isSignedOut({ status: 401 })).toBe(true);
    expect(isSignedOut({ code: "PGRST301", message: "JWT expired" })).toBe(true);
    expect(isSignedOut({ message: "invalid JWT" })).toBe(true);
    expect(isSignedOut({ message: "Failed to fetch" })).toBe(false);
  });
  it("says what to do", () => {
    expect(failureSays({ message: "TypeError: Failed to fetch" })).toMatch(/connection/);
    expect(failureSays({ code: "23505", message: "duplicate key" })).toMatch(/address/);
    expect(failureSays({ message: "boom." })).toBe("The answer was: boom.");
    expect(failureSays({})).toMatch(/Try again/);
  });
});
