import { describe, expect, it } from "vitest";
import { againSays, brokeSays, endSays, failureSays, nextRun, noticeSays, outlook, runLabel, runSays, runState, skippedSays, type Facts, type Run } from "./newsletter";

const at = (iso: string) => Date.parse(iso);
const now = at("2026-12-24T12:00:00Z");
const facts = (f: Partial<Facts> = {}): Facts => ({ email: true, cron: true, readers: 85, instant: 23, waiting: 24, articles: 3, batch: 90, runs: [], ...f });
const run = (r: Partial<Run> = {}): Run => ({ id: "r", sent_at: "2026-12-15T09:02:00Z", status: "sent", article_count: 4, recipient_count: 96, batch_remaining: 0, ...r });

describe("nextRun", () => {
  it("is the coming 1st or 15th at 09:00 UTC", () => {
    const next = (iso: string) => new Date(nextRun(at(iso))).toISOString();
    expect(next("2026-12-24T12:00:00Z")).toBe("2027-01-01T09:00:00.000Z");
    expect(next("2026-12-01T08:59:59Z")).toBe("2026-12-01T09:00:00.000Z");
    expect(next("2026-12-01T09:00:00Z")).toBe("2026-12-15T09:00:00.000Z");
    expect(next("2026-12-15T09:00:01Z")).toBe("2027-01-01T09:00:00.000Z");
    expect(next("2028-02-20T00:00:00Z")).toBe("2028-03-01T09:00:00.000Z");
  });
  it("is said in the reader's time zone, whatever the season", () => {
    expect(runLabel(at("2027-01-01T09:00:00Z"), "Africa/Cairo")).toBe("Friday 1 January at about 11:00");
    expect(runLabel(at("2026-07-15T09:00:00Z"), "Africa/Cairo")).toBe("Wednesday 15 July at about 12:00");
    expect(runLabel(at("2027-01-01T09:00:00Z"), "Pacific/Honolulu")).toBe("Thursday 31 December at about 23:00");
    expect(runLabel(at("2027-01-01T09:00:00Z"))).toBe("Friday 1 January at about 09:00 UTC");
  });
});

describe("runs", () => {
  it("take a run that is two hours old for dead", () => {
    const state = (status: string, sent_at: string | null, batch_remaining = 0) => runState({ status, sent_at, batch_remaining }, now);
    expect(state("in_progress", "2026-12-24T10:30:00Z")).toBe("sending");
    expect(state("in_progress", "2026-12-24T09:59:00Z")).toBe("cut");
    expect(state("in_progress", null)).toBe("cut");
    expect(state("pending", "2026-12-24T11:59:00Z", 5)).toBe("stopped");
    expect(state("sent", "2026-12-24T11:59:00Z")).toBe("sent");
    expect(state("sent", "2026-12-24T11:59:00Z", 5)).toBe("closed");
  });
  it("are said in words", () => {
    expect(runSays(run(), now)).toBe("Sent");
    expect(runSays(run({ status: "pending", batch_remaining: 1040 }), now)).toBe("Stopped, 1,040 to go");
    expect(runSays(run({ status: "in_progress" }), now)).toBe("Cut off");
    expect(runSays(run({ status: "in_progress", batch_remaining: 40 }), now)).toBe("Cut off");
    expect(runSays(run({ batch_remaining: 40 }), now)).toBe("Closed early");
  });
});

describe("outlook", () => {
  const see = (f: Partial<Facts>) => outlook(facts(f), now, "Africa/Cairo");
  it("says when, with what and to whom", () => {
    const o = see({});
    expect(o).toMatchObject({ kind: "ready", tone: "ok", title: "The next one goes out on Friday 1 January at about 11:00", send: { does: "send", to: 85 } });
    expect(o.says).toBe("In 7 days, with 3 new articles, to 85 readers.");
    expect(o.needs).toBeUndefined();
  });
  it("warns that one round does not reach a long list", () => {
    expect(see({ readers: 200 }).says).toContain("It reaches 90 at a time: the other 110 wait");
  });
  it("does not offer to send nothing", () => {
    const o = see({ articles: 0 });
    expect(o.kind).toBe("idle");
    expect(o.send).toBeUndefined();
    expect(o.says).toContain("Friday 1 January at about 11:00");
    expect(o.link?.href).toBe("/admin/write");
  });
  it("offers sending by hand when nothing starts it", () => {
    expect(see({ cron: false })).toMatchObject({ kind: "hand", send: { does: "send", to: 85 }, link: { href: "/admin/health#schedule" } });
    expect(see({ cron: false, articles: 0 }).says).not.toContain("January");
  });
  it("lists what is missing for a site that never sent one", () => {
    const o = see({ email: false, cron: false, readers: 0, instant: 0, waiting: 1, articles: 0 });
    expect(o).toMatchObject({ kind: "blocked", title: "The newsletter can’t go out yet" });
    expect(o.says).toMatch(/^Four things are missing/);
    expect(o.needs?.map((n) => n.done)).toEqual([false, false, false, false]);
    expect(o.needs?.[2]).toMatchObject({ says: "1 person signed up and never confirmed.", link: "See who", href: "/admin/subscribers?show=waiting" });
    expect(o.send).toBeUndefined();
  });
  it("keeps to one line when one thing is missing", () => {
    const email = see({ email: false });
    expect(email.needs).toBeUndefined();
    expect(email.link?.href).toBe("/admin/health#email");
    const readers = see({ readers: 0 });
    expect(readers).toMatchObject({ title: "Nobody gets the newsletter yet", link: { href: "/admin/subscribers?show=waiting" } });
    expect(readers.needs).toBeUndefined();
  });
  it("puts an unfinished run before everything else", () => {
    const stopped = see({ runs: [run({ status: "pending", recipient_count: 130, batch_remaining: 40, sent_at: "2026-12-24T11:00:00Z" })] });
    expect(stopped).toMatchObject({ kind: "stopped", title: "The newsletter still has 40 readers to reach", send: { does: "carry", to: 40, after: 90 } });
    expect(stopped.says).toBe("90 readers got it 1 hour ago, then it stopped.");
    expect(stopped.ask?.body).toMatch(/joined or left the list/);
    expect(stopped.close).toBeUndefined();
    expect(see({ runs: [run({ status: "in_progress", sent_at: "2026-12-24T11:59:00Z" })] })).not.toHaveProperty("send");
    expect(see({ email: false, runs: [run({ status: "pending", batch_remaining: 40 })] }).send).toBeUndefined();
    expect(see({ runs: [run({ batch_remaining: 40 })] }).kind).toBe("ready"); // closed early
  });
  it("says that nobody got it when the email service refused the first round", () => {
    const o = see({ runs: [run({ status: "pending", recipient_count: 40, batch_remaining: 40, sent_at: "2026-12-24T11:00:00Z" })] });
    expect(o.says).toBe("Nobody got it yet: the email service refused it 1 hour ago.");
    expect(o.send).toEqual({ does: "carry", to: 40, after: 0 });
    expect(o.ask).toEqual({ title: "Send it to 40 readers?", body: "Nobody has got it yet, so it starts with the first reader." });
  });
  describe("of a run that was cut off", () => {
    const cut = (r: Partial<Run>, f: Partial<Facts> = {}) => see({ ...f, runs: [run({ status: "in_progress", recipient_count: 96, sent_at: "2026-12-24T09:00:00Z", ...r })] });
    it("never says how many got it", () => {
      const first = cut({ batch_remaining: 96 }), later = cut({ batch_remaining: 6 }), last = cut({ batch_remaining: 0 });
      expect(first).toMatchObject({ title: "The newsletter was cut off", says: "It happened 3 hours ago, in its first round, and it is not known who got it.", send: { to: 96, after: 0 }, close: { id: "r", missed: true } });
      expect(later).toMatchObject({ says: "It happened 3 hours ago, in the middle of a round, and it is not known who of that round got it.", send: { to: 6, after: 90 } });
      expect(later.ask?.body).toMatch(/may get it twice or miss it/);
      expect(last).toMatchObject({ says: "It happened 3 hours ago, and it is not known which of the 96 readers got it. Close it, and the next one can go out.", close: { missed: false } });
      expect(last.send).toBeUndefined();
    });
    it("warns of second emails once the email service has forgotten the first", () => {
      expect(cut({ batch_remaining: 96 }).ask?.body).toMatch(/leaves out whoever got it already/);
      expect(cut({ batch_remaining: 96, sent_at: "2026-12-23T11:00:00Z" }).ask?.body).toMatch(/some may get it a second time/);
    });
    it("can be closed without email", () => {
      expect(cut({ batch_remaining: 96 }, { email: false })).toMatchObject({ link: { href: "/admin/health#email" }, close: { missed: true } });
    });
  });
  it("does not offer to go on with nothing to send or nobody to send to", () => {
    const runs = [run({ status: "pending", recipient_count: 130, batch_remaining: 40 })];
    for (const o of [see({ runs, articles: 0 }), see({ runs, readers: 0 })]) {
      expect(o).toMatchObject({ kind: "stopped", close: { id: "r", missed: false } });
      expect(o.send).toBeUndefined();
    }
  });
});

describe("what the sender answers", () => {
  it("is put in plain words", () => {
    expect(skippedSays("No new articles")).toMatch(/no article has come out/);
    expect(skippedSays("Another send in progress")).toMatch(/on its way already/);
    expect(skippedSays("Something new")).toContain("Something new");
    expect(failureSays(0)).toMatch(/connection/);
    expect(failureSays(500, "RESEND_API_KEY not configured")).toBe("Email isn’t set up on the site.");
    expect(failureSays(500, "RPC claim_pending_bulletin failed: 500 {}")).not.toContain("RPC");
    expect(failureSays(502)).toContain("502");
    expect(failureSays(429, "Wait a little")).toBe("Wait a little.");
  });
  it("does not call a round lost whose emails went out", () => {
    for (const error of ["RPC update_bulletin_log failed: 500 {}", "Unexpected end of JSON input"])
      expect(brokeSays(500, error, 0)).toMatchObject({ tone: "warn", title: "This round went out, but its end was not confirmed" });
    expect(brokeSays(0, undefined, 90)).toMatchObject({ tone: "bad", title: "Sent to 90 readers, then it broke off" });
    expect(brokeSays(401, "Unauthorized", 0)).toEqual({ tone: "bad", title: "Nothing was sent", says: "You are signed out. Sign in again and come back to this page." });
  });
  it("says that everyone keeps their place when the email service takes nothing", () => {
    const error = "The email service is not accepting emails. Nobody was skipped: send again to continue.";
    expect(brokeSays(502, error, 0, 40)).toMatchObject({ tone: "bad", title: "No email went out" });
    expect(brokeSays(502, error, 90, 5)).toMatchObject({ tone: "warn", title: "Sent to 90 readers, then the email service took no more", says: "5 readers still to go. Nobody was skipped, so carry on once it works again." });
    expect(brokeSays(502, undefined, 0).title).toBe("The sending broke off");
  });
  it("tells a full success from a partial one and from none", () => {
    expect(endSays({ sent: 85, tried: 85, left: 0 })).toEqual({ tone: "ok", title: "Sent to 85 readers", says: undefined });
    expect(endSays({ sent: 88, tried: 90, left: 40 })).toMatchObject({ tone: "warn", title: "Sent to 88 readers", says: "2 addresses did not take it and won’t be tried again. 40 readers still to go: carry on when you are ready." });
    expect(endSays({ sent: 0, tried: 85, left: 0 })).toMatchObject({ tone: "bad", title: "Not one email went out" });
    expect(endSays({ sent: 0, tried: 0, left: 0 })).toMatchObject({ tone: "ok", title: "It is finished" });
  });
});

describe("the email about one article", () => {
  const row = (status: string, recipient_count: number, batch_remaining: number, sent_at = "2026-12-24T12:00:00Z") => ({ status, recipient_count, batch_remaining, sent_at });
  const before = row("pending", 120, 30, "2026-12-24T09:00:00Z"), cut = row("in_progress", 0, 0, "2026-12-24T09:00:00Z");
  it("says what became of it, and nothing while it is being sent", () => {
    expect(noticeSays(before, row("in_progress", 120, 30))).toBeNull();
    expect(noticeSays(before, row("sent", 120, 0))).toEqual({ tone: "ok", title: "Sent to 30 readers." });
    expect(noticeSays(before, row("pending", 120, 10))).toEqual({ tone: "warn", title: "Sent to 20 readers. 10 still to go." });
    expect(noticeSays(before, row("pending", 120, 30))).toMatchObject({ tone: "bad", title: expect.stringMatching(/^No email went out/) });
    expect(noticeSays(cut, row("sent", 23, 0))).toEqual({ tone: "ok", title: "Sent to 23 readers." });
    expect(noticeSays(cut, row("sent", 0, 0))).toMatchObject({ tone: "info" });
  });
  it("does not claim a sending that nobody took up", () => {
    expect(noticeSays(before, before)).toMatchObject({ tone: "bad", title: expect.stringMatching(/^Nothing was sent/) });
  });
  it("asks before sending to people who may have it", () => {
    expect(againSays(cut, now)).toMatch(/leaves out whoever got it already/);
    expect(againSays({ sent_at: "2026-12-20T09:00:00Z" }, now)).toMatch(/a second time/);
    expect(againSays({ sent_at: null }, now)).toMatch(/a second time/);
  });
});
