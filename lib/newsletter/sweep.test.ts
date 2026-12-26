import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ notify: vi.fn(), read: vi.fn(), query: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/newsletter/notify", () => ({ runArticleNotify: mocks.notify }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: mocks.query }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));

import { GET } from "@/app/api/db-keepalive/route";
import { runSweep } from "@/lib/publishing/sweep";

const diagnosticsUrl = "https://test.invalid/api/db-keepalive";

const empty = { data: [], error: null };
const due = { data: [{ id: "a", article_notification_log: [] }, { id: "b", article_notification_log: [{ id: "done" }] }], error: null };
const pending = { data: [{ article_id: "c" }], error: null };

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "test-only");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));
  mocks.query.mockImplementation(() => ({
    select() { return this; }, eq() { return this; }, gte() { return this; }, lte() { return this; }, is() { return this; }, order() { return this; }, in() { return this; }, limit: mocks.read,
  }));
  mocks.read.mockResolvedValue(empty);
  mocks.notify.mockResolvedValue("processed");
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("rejects unauthorized diagnostics before any work", async () => {
  const result = await GET(new NextRequest(diagnosticsUrl));
  expect(result.status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
  expect(mocks.query).not.toHaveBeenCalled();
  expect(mocks.notify).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it.each([undefined, "true", "false", "other"])("keeps GET read-only with x-check-only %s", async (value) => {
  const headers = new Headers({ authorization: "Bearer test-only" });
  if (value !== undefined) headers.set("x-check-only", value);
  const result = await GET(new NextRequest(diagnosticsUrl, { headers }));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ ok: true, checkOnly: true });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.mocked(fetch).mock.calls[0][1]?.method).toBeUndefined();
  expect(mocks.query).not.toHaveBeenCalled();
  expect(mocks.notify).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("leaves completed articles alone and treats a busy claim as a normal skip", async () => {
  mocks.read.mockResolvedValueOnce(due).mockResolvedValueOnce(pending);
  mocks.notify.mockResolvedValueOnce("processed").mockResolvedValueOnce("skipped");
  const res = await runSweep(false);
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ ok: true, checkOnly: false, publishOk: true, notificationsOk: true,
    notifications: { processed: 1, skipped: 1, failed: 0, down: 0, refused: 0, queryErrors: 0, unconfigured: 0 } });
  expect(mocks.notify.mock.calls).toEqual([["a"], ["c"]]);
});

it("leaves a new pending notification for the next attempt instead of repeating it now", async () => {
  mocks.read.mockResolvedValueOnce(due).mockResolvedValueOnce({ data: [{ article_id: "a" }] });
  mocks.notify.mockResolvedValueOnce("down");
  const res = await runSweep(false);
  expect(res.status).toBe(502);
  expect(mocks.notify.mock.calls).toEqual([["a"]]);
});

it("distinguishes query and provider errors and continues independent pending work", async () => {
  mocks.read.mockResolvedValueOnce({ data: null, error: { message: "private" } }).mockResolvedValueOnce(pending);
  mocks.notify.mockResolvedValueOnce("down");
  const result = await runSweep(false);
  expect(result.status).toBe(502);
  expect(mocks.notify.mock.calls).toEqual([["c"]]);
  const summary = await result.json();
  expect(summary).toMatchObject({ ok: false, publishOk: true, notificationsOk: false, notifications: { queryErrors: 1, down: 1 } });
  expect(JSON.stringify(summary)).not.toContain("private");
});

it("reports a failed ping or publishing request without repeating it", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }));
  const result = await runSweep(false);
  expect(result.status).toBe(502);
  expect(await result.json()).toMatchObject({ ok: false, status: 503, publishOk: false, notificationsOk: true });
  expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
});
