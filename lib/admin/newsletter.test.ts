import { describe, expect, it } from "vitest";
import { brokeSays, endSays, failureSays, nextRun, outlook, runLabel, runSays, runState, skippedSays, type Facts, type Run } from "./newsletter";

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
  });
});

describe("runs", () => {
  it("take a run that is two hours old for dead", () => {
    expect(runState({ status: "in_progress", sent_at: "2026-12-24T10:30:00Z" }, now)).toBe("sending");
    expect(runState({ status: "in_progress", sent_at: "2026-12-24T09:59:00Z" }, now)).toBe("stopped");
    expect(runState({ status: "in_progress", sent_at: null }, now)).toBe("stopped");
    expect(runState({ status: "pending", sent_at: "2026-12-24T11:59:00Z" }, now)).toBe("stopped");
    expect(runState({ status: "sent", sent_at: "2026-12-24T11:59:00Z" }, now)).toBe("sent");
  });
  it("are said in words", () => {
    expect(runSays(run(), now)).toBe("Sent");
    expect(runSays(run({ status: "pending", batch_remaining: 1040 }), now)).toBe("Stopped, 1,040 to go");
    expect(runSays(run({ status: "in_progress" }), now)).toBe("Cut off");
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
    expect(stopped).toMatchObject({ kind: "stopped", title: "The newsletter still has 40 readers to reach", send: { does: "carry", to: 40 } });
    expect(stopped.says).toContain("90 readers got it 1 hour ago");
    expect(see({ runs: [run({ status: "in_progress", sent_at: "2026-12-24T11:59:00Z" })] })).not.toHaveProperty("send");
    expect(see({ runs: [run({ status: "in_progress" })] }).send).toEqual({ does: "close", to: 0 });
    expect(see({ email: false, runs: [run({ status: "pending", batch_remaining: 40 })] }).send).toBeUndefined();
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
    expect(brokeSays(500, "Unexpected end of JSON input", 0)).toMatchObject({ tone: "warn", title: "This round went out, but its end was not confirmed" });
    expect(brokeSays(0, undefined, 90)).toMatchObject({ tone: "bad", title: "Sent to 90 readers, then it broke off" });
    expect(brokeSays(401, "Unauthorized", 0)).toEqual({ tone: "bad", title: "Nothing was sent", says: "You are signed out. Sign in again and come back to this page." });
  });
  it("tells a full success from a partial one and from none", () => {
    expect(endSays({ sent: 85, tried: 85, left: 0 })).toEqual({ tone: "ok", title: "Sent to 85 readers", says: undefined });
    expect(endSays({ sent: 88, tried: 90, left: 40 })).toMatchObject({ tone: "warn", title: "Sent to 88 readers", says: "2 addresses did not take it and won’t be tried again. 40 readers still to go: carry on when you are ready." });
    expect(endSays({ sent: 0, tried: 85, left: 0 })).toMatchObject({ tone: "bad", title: "Not one email went out" });
    expect(endSays({ sent: 0, tried: 0, left: 0 }).tone).toBe("ok");
  });
});
