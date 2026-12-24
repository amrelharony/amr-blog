import { describe, expect, it } from "vitest";
import { judge, lastSweep, readSettings, troubles, type Readings } from "./health";
import { todos } from "./overview";
import { daily } from "./views";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const day = (back: number) => new Date(NOW - back * 86_400_000).toISOString().slice(0, 10);
const visits = (missing: (back: number) => boolean) =>
  daily(Array.from({ length: 60 }, (_, i) => i + 1).filter((b) => !missing(b)).map((b) => ({ day: day(b), views: 100 })), day(60), day(1));
const run = (hours: number, result = "success") => ({ at: new Date(NOW - hours * 3_600_000).toISOString(), result, status: "completed", url: "https://github.com/x" });
const ON = { service: true, cron: true, email: true, embed: true, ai: true, ingest: true, core: true };
const fine: Readings = {
  now: NOW, settings: ON, database: 80, views: visits(() => false), oldestView: day(60),
  scheduledArticles: [], scheduledThoughts: [], subscribers: { confirmed: 10, waiting: 1 },
  digest: { sent_at: "2026-12-15T09:00:00Z", status: "sent", recipient_count: 9 },
  liveArticles: 100, withoutEmbedding: 0, linkedinWaiting: 0, linkedinEver: 4, jobs: { linkedin: run(1), recordings: run(3) },
};
const check = (over: Partial<Readings>, id: string) => judge({ ...fine, ...over }).find((c) => c.id === id)!;

describe("judge", () => {
  it("is content when everything runs", () => {
    expect(troubles(judge(fine))).toEqual([]);
  });
  it("sees that counting stopped, and that it once did", () => {
    expect(check({ views: visits((b) => b < 4) }, "views").verdict).toBe("bad");
    const past = check({ views: visits((b) => b >= 10 && b < 28) }, "views");
    expect(past.verdict).toBe("warn");
    expect(past.says).toContain("18 days without a single visit");
  });
  it("tells from old rows that the hourly job is not getting through", () => {
    expect(lastSweep(day(60), NOW).ran).toBe("lately");
    expect(lastSweep("2026-07-05", NOW)).toEqual({ ran: "since", at: "2026-09-03" });
    expect(check({ oldestView: "2026-07-05" }, "schedule").says).toContain("3 Sept 2026");
  });
  it("reports late articles first, whatever else is set", () => {
    const c = check({ scheduledArticles: [{ published: false, scheduled_at: "2026-12-22T07:00:00Z" }, { published: false, scheduled_at: "2027-01-01T07:00:00Z" }] }, "schedule");
    expect([c.verdict, c.says]).toEqual(["bad", "1 scheduled article should be live by now and is not."]);
  });
  it("says what a missing setting means", () => {
    expect(check({ settings: { ...ON, cron: false } }, "schedule").fix?.[0]).toContain("CRON_SECRET");
    expect(check({ settings: { ...ON, email: false } }, "email").verdict).toBe("bad");
  });
  it("does not guess when it can't read", () => {
    expect(check({ jobs: {} }, "linkedin").verdict).toBe("unknown");
    expect(check({ views: null }, "views").verdict).toBe("unknown");
    expect(check({ database: null }, "database").verdict).toBe("bad");
  });
  it("reports failed and overdue runs", () => {
    expect(check({ jobs: { linkedin: run(1, "failure"), recordings: run(60) } }, "linkedin").says).toBe("The last run, 1 hour ago, failed.");
    expect(check({ jobs: { linkedin: run(1), recordings: run(60) } }, "recordings").verdict).toBe("warn");
  });
});

it("gives settings as yes or no, never their value", () => {
  const s = readSettings({ CRON_SECRET: "abc", EMBED_FN_URL: "x" });
  expect([s.cron, s.embed, s.email]).toEqual([true, false, false]);
  expect(JSON.stringify(s)).not.toContain("abc");
});

it("names one cause once on the overview", () => {
  const work = { live: 1, drafts: 0, scheduled: 0, commentsWaiting: 0, unanswered: 0, uncategorised: 2, incomplete: 0 };
  const list = todos(work, judge({ ...fine, settings: { ...ON, cron: false } }));
  expect(list.map((t) => t.id)).toEqual(["schedule", "categories"]);
});
