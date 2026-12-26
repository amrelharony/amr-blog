import { describe, expect, it } from "vitest";
import { judge, readSettings, summary, troubles, unsure, type Check, type Readings } from "./health";
import { daily } from "./views";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const day = (back: number) => new Date(NOW - back * 86_400_000).toISOString().slice(0, 10);
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const visits = (missing: (back: number) => boolean) =>
  daily(Array.from({ length: 60 }, (_, i) => i + 1).filter((b) => !missing(b)).map((b) => ({ day: day(b), views: 100 })), day(60), day(1));
const run = (hours: number, result = "success") => ({ at: ago(hours), result, status: "completed", url: `https://github.com/run/${hours}` });
const ON = { service: true, cron: true, email: true, embed: true, ai: true, ingest: true, core: true };
const fine: Readings = {
  now: NOW, settings: ON, database: 80, views: visits(() => false), today: 12, oldestView: day(60),
  scheduledArticles: [], scheduledThoughts: [], subscribers: { confirmed: 10, waiting: 1 },
  digest: { sent_at: "2026-12-15T09:00:00Z", status: "sent", recipient_count: 9, batch_remaining: 0 },
  withoutEmbedding: 0, linkedinMissing: [], jobs: { linkedin: run(1), sweep: run(1), recordings: run(3) },
};
const all = (over: Partial<Readings>) => judge({ ...fine, ...over });
const check = (over: Partial<Readings>, id: string) => all(over).find((c) => c.id === id)!;
const NO_DATABASE: Partial<Readings> = { database: null, views: null, today: 0, oldestView: null, scheduledArticles: null, scheduledThoughts: null, subscribers: null, digest: undefined, withoutEmbedding: null, linkedinMissing: null };

describe("counting visits", () => {
  it("sees that it stopped", () => {
    const c = check({ views: visits((b) => b < 4), today: 0 }, "views");
    expect([c.verdict, c.says]).toEqual(["bad", "No visit has been counted since 21 Dec 2026."]);
  });
  it("takes one empty day for a sign, not for a stop", () => {
    const c = check({ views: visits((b) => b === 1), today: 0 }, "views");
    expect([c.verdict, c.says]).toEqual(["warn", "No visit was counted on 23 Dec 2026."]);
  });
  it("believes today's visits after a repair", () => {
    const c = check({ views: visits((b) => b < 4), today: 45 }, "views");
    expect([c.verdict, c.says, c.fix]).toEqual(["warn", "Counting works again today. Nothing was counted from 21 Dec 2026 to 23 Dec 2026.", undefined]);
  });
  it("tells of days that are lost, without asking for anything", () => {
    const c = check({ views: visits((b) => (b >= 10 && b < 28) || b === 36) }, "views");
    expect([c.verdict, c.says]).toEqual(["ok", "Counting works. 19 days of the last 60 are missing: 18 Nov 2026, 27 Nov 2026 to 14 Dec 2026."]);
  });
});

describe("scheduled publishing", () => {
  const due = (hours: number) => ({ published: false, scheduled_at: ago(hours) });
  it("uses the production report independently of visit retention and manual credentials", () => {
    const settings = { ...ON, cron: false };
    expect(check({ settings, oldestView: "2026-07-05" }, "schedule").verdict).toBe("ok");
    expect(check({ settings }, "linkedin").verdict).toBe("ok");
    expect(check({ settings }, "digest")).toMatchObject({ verdict: "warn" });
    expect(check({ settings }, "digest").because).toBeUndefined();
    const c = check({ jobs: { ...fine.jobs, sweep: run(1, "failure") } }, "schedule");
    expect(c).toMatchObject({ verdict: "bad", says: "The last run, 1 hour ago, failed.", link: { label: "Open Supabase" } });
    expect(c.fix?.join(" ")).toContain("fintech-hourly-publishing");
  });
  it("checks both clocks at 90 minutes even with an empty queue", () => {
    for (const [field, id] of [["sweep", "schedule"], ["linkedin", "linkedin"]]) {
      const reading = (minutes: number) => check({ jobs: { ...fine.jobs, [field]: run(minutes / 60) } }, id);
      expect(reading(89).verdict).toBe("ok");
      for (const minutes of [90, 91, 1500]) {
        const c = reading(minutes);
        expect(c.verdict).toBe("warn");
        expect(c.says).toContain("90 minutes");
        expect(c.link?.label).toBe("Open Supabase");
        expect(JSON.stringify(c)).not.toMatch(/github|CRON_SECRET/i);
      }
      expect(check({ jobs: { ...fine.jobs, [field]: null } }, id).verdict).toBe("warn");
      expect(check({ jobs: {} }, id).verdict).toBe("unknown");
      expect(check({ jobs: { ...fine.jobs, [field]: run(4, "failure") } }, id).verdict).toBe("bad");
    }
  });
  it("keeps the cause visible when an article is overdue or its queue cannot be read", () => {
    const jobs = { ...fine.jobs, sweep: run(3, "failure"), linkedin: run(3) };
    expect(check({ scheduledArticles: [due(2.1)], jobs }, "schedule")).toMatchObject({
      verdict: "bad", says: "1 scheduled article should be live by now and is not.", why: "The last run, 3 hours ago, failed.",
    });
    expect(check({ scheduledArticles: null, jobs }, "schedule").verdict).toBe("bad");
    expect(check({ linkedinMissing: [ago(60)], jobs }, "linkedin").says).toContain("90 minutes");
  });
  it("tells what is due from what waits for its time", () => {
    const c = check({ scheduledArticles: [due(1.5), { published: false, scheduled_at: "2027-01-01T07:00:00Z" }] }, "schedule");
    expect([c.verdict, c.says]).toEqual(["ok", "The last run, 1 hour ago, went well. 1 article is due and goes live with the next run. 1 article is waiting for its time."]);
  });
  it("reports late articles and leads to the job", () => {
    const late = { scheduledArticles: [due(51), { published: false, scheduled_at: "2027-01-01T07:00:00Z" }] };
    const after = check(late, "schedule");
    expect([after.verdict, after.says, after.link?.href]).toEqual(["bad", "1 scheduled article should be live by now and is not.", "https://supabase.com/dashboard"]);
    expect(check({ ...late, jobs: { sweep: run(60) } }, "schedule").why).toContain("90 minutes");
    expect(check({ ...late, jobs: {} }, "schedule").verdict).toBe("bad");
    expect(check({ ...late, settings: { ...ON, cron: false } }, "schedule").fix?.join(" ")).not.toContain("CRON_SECRET");
  });
});

describe("LinkedIn and recordings", () => {
  it("warns from seven days before expiry and marks expired access as broken", () => {
    for (const linkedinExpiresAt of [null, "invalid", ago(-169)]) {
      expect(check({ linkedinExpiresAt }, "linkedin").verdict).toBe("ok");
    }
    const soon = check({ linkedinExpiresAt: ago(-168) }, "linkedin");
    expect(soon.verdict).toBe("warn");
    expect(soon.says).toContain("expires on 31 Dec 2026 UTC.");
    expect(soon.fix?.join(" ")).toContain("12 minutes");
    for (const linkedinExpiresAt of [ago(0), ago(1)]) {
      const c = check({ linkedinExpiresAt }, "linkedin");
      expect(c.verdict).toBe("bad");
      expect(c.says).toContain("expired on 24 Dec 2026 UTC.");
    }
  });
  it("keeps a failed run and its recovery steps visible alongside a renewal warning", () => {
    const c = check({ linkedinExpiresAt: ago(-12), jobs: { linkedin: run(1, "failure") } }, "linkedin");
    expect(c.verdict).toBe("bad");
    expect(c.says).toContain("failed.");
    expect(c.says).toContain("expires");
    expect(c.fix?.join(" ")).toContain("fintech-hourly-publishing");
    expect(c.fix?.filter((s) => s.includes("linkedin-auth.mjs"))).toHaveLength(1);
  });
  it("goes by its own step", () => {
    const c = all({ jobs: { ...fine.jobs, sweep: run(1, "failure") } });
    expect(c.find((x) => x.id === "linkedin")!.verdict).toBe("ok");
    expect(check({ jobs: { ...fine.jobs, linkedin: run(1, "failure") } }, "linkedin")).toMatchObject({ verdict: "bad", says: "The last run, 1 hour ago, failed." });
  });
  it("does not call it working when a run left an article out", () => {
    const c = check({ linkedinMissing: [ago(20), ago(0.5)] }, "linkedin");
    expect([c.verdict, c.says]).toEqual(["warn", "1 article of the last week is not on LinkedIn. The job has run since, 1 hour ago, and left it out."]);
    expect(check({ linkedinMissing: [ago(0.5)] }, "linkedin")).toMatchObject({ verdict: "ok", says: "The last run, 1 hour ago, went well. 1 new article waits for the next one." });
  });
  it("without publishing reports, says only what is certain", () => {
    expect(check({ jobs: {} }, "linkedin")).toMatchObject({ verdict: "unknown", says: "The latest publishing report could not be read." });
    expect(check({ jobs: {}, linkedinMissing: [ago(20)] }, "linkedin").verdict).toBe("unknown");
    expect(check({ jobs: {}, linkedinMissing: [ago(60)] }, "linkedin").verdict).toBe("warn");
  });
  it("calls a run overdue after a day", () => {
    expect(check({ jobs: { ...fine.jobs, recordings: run(20) } }, "recordings").verdict).toBe("ok");
    expect(check({ jobs: { ...fine.jobs, recordings: run(60) } }, "recordings")).toMatchObject({ verdict: "warn", says: "The last run went well, but that was 2 days ago." });
  });
});

it("says which articles to save, and what to do about recordings that failed", () => {
  const c = check({ withoutEmbedding: 7, unmatched: ["One", "Two"] }, "embeddings");
  expect([c.verdict, c.fix]).toEqual(["warn", ["Open these articles and press Update once: “One”, “Two”. The next ones then show up here."]]);
  const r = check({ jobs: { ...fine.jobs, recordings: run(3, "failure") } }, "recordings");
  expect([r.link?.label, r.fix?.length, r.why]).toEqual(["Open the failed run", 2, "Without a recording, a page uses the device’s own voice."]);
});

describe("email", () => {
  const letter = (status: string, batch_remaining: number, hours = 1) => ({ digest: { sent_at: ago(hours), status, recipient_count: 96, batch_remaining } });
  it("does not say that a key works, only that it is there", () => {
    expect(check({}, "email")).toMatchObject({ verdict: "ok", word: "Set up", link: { href: "/admin/newsletter" } });
    expect(check({}, "digest").says).toBe("The last one was made for 9 readers on 15 Dec 2026.");
  });
  it("sees a newsletter that the mail service took nothing of", () => {
    expect(check(letter("pending", 96), "email")).toMatchObject({ verdict: "warn", says: "The mail service did not accept the last newsletter." });
    expect(check(letter("pending", 96), "digest").says).toBe("The newsletter of 24 Dec 2026 has not reached anyone.");
  });
  it("tells one that stopped on the way from one that is going out", () => {
    expect(check(letter("pending", 6), "email").verdict).toBe("ok");
    expect(check(letter("pending", 6), "digest").says).toBe("The newsletter of 24 Dec 2026 stopped part of the way.");
    expect(check(letter("in_progress", 96, 0.1), "digest").verdict).toBe("ok");
  });
  it("does not claim that nobody got one that was cut off", () => {
    expect(check(letter("in_progress", 96, 3), "email").verdict).toBe("ok");
    expect(check(letter("in_progress", 96, 3), "digest")).toMatchObject({ verdict: "warn", says: "The newsletter of 24 Dec 2026 was cut off, and it is not known who got it.", why: "Its own page says how to go on." });
    expect(check(letter("in_progress", 6, 3), "digest").says).toBe("The newsletter of 24 Dec 2026 was cut off, and it is not known who of its last round got it.");
  });
});

describe("all together", () => {
  it("is content when everything runs", () => {
    expect(troubles(judge(fine))).toEqual([]);
    expect(summary(judge(fine))).toMatchObject({ verdict: "ok", title: "Everything is in order" });
  });
  it("does not pass silence off as good news", () => {
    const checks = all({ jobs: {} });
    expect(troubles(checks)).toEqual([]);
    expect(summary(checks)).toEqual({ verdict: "unknown", title: "Nothing is broken as far as can be told", says: "Could not be checked just now: Scheduled publishing, Posting to LinkedIn, Recording articles." });
  });
  it("names what is broken apart from what is worth a look", () => {
    expect(summary(all({ settings: { ...ON, email: false }, scheduledThoughts: [{ published: false, scheduled_at: ago(99) }], jobs: { ...fine.jobs, recordings: undefined } })))
      .toEqual({ verdict: "bad", title: "1 of 10 things is not working", says: "Sending email. Worth a look: Scheduled thoughts, Newsletter. Could not be checked just now: Recording articles." });
    expect(summary(all({ settings: { ...ON, ai: false } })).title).toBe("1 thing is worth a look");
    expect(summary(all({ settings: { ...ON, ai: false }, jobs: { ...fine.jobs, recordings: undefined } })))
      .toEqual({ verdict: "warn", title: "1 thing is worth a look", says: "Writing help. Could not be checked just now: Recording articles." });
  });
  it("puts everything the database keeps back down to the database", () => {
    const checks = all(NO_DATABASE);
    expect(check(NO_DATABASE, "database").verdict).toBe("bad");
    expect(unsure(checks).map((c) => [c.id, c.because])).toEqual([["views", "database"], ["schedule", "database"], ["digest", "database"], ["embeddings", "database"]]);
  });
  it("speaks in full sentences with curly marks, whatever happens", () => {
    const off = Object.fromEntries(Object.keys(ON).map((k) => [k, false]));
    const states: Partial<Readings>[] = [{}, NO_DATABASE, { settings: off }, { settings: off, ...NO_DATABASE, jobs: {} }, { jobs: {} }, { jobs: { linkedin: null, sweep: null, recordings: null } },
      { jobs: { linkedin: run(60), sweep: run(60), recordings: run(60) } }, { jobs: { linkedin: run(1, "skipped"), sweep: run(1, "cancelled"), recordings: run(1, "timed_out") } },
      { withoutEmbedding: 7, linkedinMissing: [ago(20), ago(30)], digest: null }, { views: visits((b) => b === 1), today: 0 }, { scheduledArticles: [{ published: false, scheduled_at: ago(51) }] }];
    const said = states.flatMap((s) => all(s)).flatMap((c: Check) => [c.says, c.why, ...(c.fix ?? [])].filter((x) => x !== undefined));
    for (const text of said) {
      expect(text).toMatch(/^[A-Z0-9].*[.]$/);
      expect(text).not.toMatch(/['"—]| {2}|undefined|null|NaN/);
    }
    // The overview puts "Scheduled publishing: the …" together, so a name must not come first.
    for (const c of states.flatMap((s) => troubles(all(s)))) expect(c.says).not.toMatch(/^(GitHub|LinkedIn|Vercel)/);
  });
});

it("gives settings as yes or no, never their value", () => {
  const s = readSettings({ CRON_SECRET: "abc", EMBED_FN_URL: "x" });
  expect([s.cron, s.embed, s.email]).toEqual([true, false, false]);
  expect(JSON.stringify(s)).not.toContain("abc");
});
