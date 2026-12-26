import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createServiceClient } from "@/lib/supabase/service";
import { readHealth } from "./health-read";

vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));
vi.mock("./health", () => ({ readSettings: () => ({ service: true }) }));

type Flag = boolean | null;
const tick = (finished_at: string | null, sweep_ok: Flag, linkedin_ok: Flag, kind = "publish") =>
  ({ finished_at, sweep_ok, linkedin_ok, kind });
type Tick = ReturnType<typeof tick>;

// The admin gets empty queues. Only the service client can read the worker reports.
function client(rows: Tick[] = [], error = false, expiresAt: string | null = null) {
  const from = vi.fn((table: string) => {
    if (table === "publishing_config") {
      return {
        select(fields: string) { expect(fields).toBe("expires_at"); return this; },
        eq(column: string, value: string) { expect([column, value]).toEqual(["name", "linkedin"]); return this; },
        limit() { return Promise.resolve({ error, data: [{ expires_at: expiresAt }] }); },
      };
    }
    if (table !== "publishing_ticks") {
      const empty = () => chain;
      const chain = { data: [], count: 0, select: empty, not: empty, eq: empty, is: empty, or: empty, order: empty, gte: empty, range: empty, limit: empty };
      return chain;
    }
    let results = rows.slice();
    return {
      select() { return this; },
      eq(field: keyof Tick, value: string) {
        results = results.filter((r) => r[field] === value);
        return this;
      },
      not(field: keyof Tick, op: string, value: null) {
        if (op === "is") results = results.filter((r) => r[field] !== value);
        return this;
      },
      order(field: keyof Tick, { ascending }: { ascending: boolean }) {
        results.sort((a, b) => (ascending ? 1 : -1) * String(a[field]).localeCompare(String(b[field])));
        return this;
      },
      limit(n: number) { return Promise.resolve({ error, data: results.slice(0, n) }); },
    };
  });
  return { from, rpc: () => ({ data: [] }) } as unknown as SupabaseClient;
}

const first = "2026-12-24T08:06:01Z", second = "2026-12-24T09:06:20Z", newer = "2026-12-24T10:01:00Z";
async function read(service: SupabaseClient | null, expectedExpiry: string | null = null) {
  const github = vi.fn(async () => Response.json({ workflow_runs: [{ run_started_at: first, status: "completed", conclusion: "success" }] }));
  vi.stubGlobal("fetch", github);
  if (service) vi.mocked(createServiceClient).mockReturnValueOnce(service);
  else vi.mocked(createServiceClient).mockImplementationOnce(() => { throw new Error("Unavailable"); });
  const admin = client();
  const { jobs, linkedinExpiresAt } = await readHealth(admin, Date.parse(newer), true);
  expect(admin.from).not.toHaveBeenCalledWith("publishing_ticks");
  expect(admin.from).not.toHaveBeenCalledWith("publishing_config");
  expect(linkedinExpiresAt).toBe(expectedExpiry);
  expect(github).toHaveBeenCalledTimes(1);
  expect(github).toHaveBeenCalledWith(expect.stringContaining("/record-articles.yml/"), expect.anything());
  expect(jobs.recordings?.result).toBe("success");
  return jobs;
}

afterEach(() => vi.unstubAllGlobals());

describe("hourly publishing readings", () => {
  it("reads only the configured LinkedIn expiry using the service client", async () => {
    await read(client([], false, newer), newer);
    await read(client([], true, newer));
  });
  it("uses the latest completed production result for each step, including failures", async () => {
    const jobs = await read(client([
      tick(first, true, true), tick(newer, true, true, "check"), tick(null, true, true),
      tick(newer, true, true, "probe"), tick(newer, true, true, "dry_run"), tick(second, false, null),
    ]));
    expect(jobs.sweep).toMatchObject({ at: second, result: "failure" });
    expect(jobs.linkedin).toMatchObject({ at: first, result: "success" });
    const next = await read(client([tick(second, true, false), tick(first, false, true)]));
    expect(next.linkedin).toMatchObject({ at: second, result: "failure" });
    expect(next.sweep).toMatchObject({ at: second, result: "success" });
  });
  it("distinguishes no results from unreadable reports without falling back to GitHub", async () => {
    expect(await read(client([tick(newer, null, null)]))).toMatchObject({ sweep: null, linkedin: null });
    for (const service of [null, client([tick(newer, true, true)], true), client([tick("bad", true, true)])]) {
      expect(await read(service)).toMatchObject({ sweep: undefined, linkedin: undefined });
    }
  });
});
