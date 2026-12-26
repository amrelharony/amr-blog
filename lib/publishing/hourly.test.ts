import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claim: vi.fn(), save: vi.fn(), update: vi.fn(), eq: vi.fn(), is: vi.fn(), gte: vi.fn(),
  probe: vi.fn(), linkedin: vi.fn(), sweep: vi.fn(),
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: () => ({
  update: mocks.update, select() { return this; }, eq: mocks.eq, is: mocks.is, gte: mocks.gte,
  maybeSingle: mocks.claim, single: mocks.save,
}) }) }));
vi.mock("@/lib/newsletter/owner-probe", () => ({ sendOwnerProbe: mocks.probe }));
vi.mock("./linkedin", () => ({ linkedinStep: mocks.linkedin }));
vi.mock("./sweep", () => ({ runSweep: mocks.sweep }));

import { POST } from "@/app/api/publishing/hourly/route";

const token = "6739b4ad-d584-4ded-a524-98218b52c6ce";
function start(ticket = token) {
  return POST(new Request("https://test.invalid", {
    method: "POST", headers: { authorization: "Bearer " + ticket },
    body: JSON.stringify({ kind: "publish", recipient: "attacker@example.invalid" }),
  }));
}
function claim(data: Record<string, unknown>) {
  mocks.claim.mockResolvedValueOnce({ data: { id: "row", attempts: 2, ...data } });
}
beforeEach(() => {
  vi.stubEnv("VERCEL_ENV", "production");
  for (const method of [mocks.update, mocks.eq, mocks.is, mocks.gte]) method.mockReturnThis();
  mocks.save.mockResolvedValue({ data: { id: "row" } });
  mocks.claim.mockResolvedValue({ data: null });
  mocks.sweep.mockImplementation(async () => Response.json({ ok: true }));
  mocks.linkedin.mockResolvedValue({ ok: true });
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it("rejects preview requests and missing, stale or replayed claims before performing work", async () => {
  expect((await start("wrong")).status).toBe(401);
  vi.stubEnv("VERCEL_ENV", "preview");
  expect((await start()).status).toBe(401);
  expect(mocks.claim).not.toHaveBeenCalled();
  vi.stubEnv("VERCEL_ENV", "production");
  expect((await start()).status).toBe(401);
  expect(mocks.update).toHaveBeenCalledWith({ ticket: null, started_at: expect.any(String) });
  expect(mocks.eq).toHaveBeenCalledWith("ticket", token);
  expect(mocks.is).toHaveBeenCalledWith("started_at", null);
  expect(mocks.gte).toHaveBeenCalledWith("issued_at", expect.any(String));
  expect(mocks.sweep).not.toHaveBeenCalled();
  expect(mocks.linkedin).not.toHaveBeenCalled();
  expect(mocks.probe).not.toHaveBeenCalled();
});

it("ignores the request body when the database selected a read-only check", async () => {
  claim({ kind: "check" });
  expect((await start()).status).toBe(200);
  expect(mocks.sweep).toHaveBeenCalledWith(true);
  expect(mocks.linkedin).toHaveBeenCalledWith(true);
  expect(mocks.eq).toHaveBeenCalledWith("attempts", 2);
  expect(mocks.probe).not.toHaveBeenCalled();
});

it("finishes the site sweep even on a LinkedIn error, then retries only LinkedIn", async () => {
  claim({ kind: "publish" });
  mocks.linkedin.mockRejectedValueOnce(new Error("private"));
  const res = await start();
  expect(res.status).toBe(502);
  expect(await res.text()).not.toContain("private");
  expect(mocks.sweep).toHaveBeenCalledWith(false);
  expect(mocks.update).toHaveBeenLastCalledWith(expect.objectContaining({ sweep_ok: true, linkedin_ok: false }));
  claim({ kind: "publish", sweep_ok: true });
  expect((await start()).status).toBe(200);
  expect(mocks.sweep).toHaveBeenCalledTimes(1);
  expect(mocks.linkedin).toHaveBeenCalledTimes(2);
});

it("does not repeat a successful LinkedIn run if mail fails", async () => {
  claim({ kind: "publish", linkedin_ok: true });
  mocks.sweep.mockResolvedValueOnce(Response.json({ ok: false }));
  expect((await start()).status).toBe(502);
  expect(mocks.linkedin).not.toHaveBeenCalled();
});

it("holds ambiguous LinkedIn posts for review", async () => {
  claim({ kind: "publish", summary: { linkedin: { uncertain: 1 } } });
  expect((await start()).status).toBe(502);
  expect(mocks.linkedin).not.toHaveBeenCalled();
});

it("erases a probe destination and refuses an unapproved address", async () => {
  claim({ kind: "owner_probe", probe_address: "someone@example.invalid" });
  expect((await start()).status).toBe(502);
  expect(mocks.update).toHaveBeenCalledWith({ probe_address: null });
  expect(mocks.probe).not.toHaveBeenCalled();
  expect(mocks.sweep).not.toHaveBeenCalled();
  expect(mocks.linkedin).not.toHaveBeenCalled();
});
it("fails closed on claim or receipt errors", async () => {
  mocks.claim.mockResolvedValueOnce({ error: "private" });
  expect((await start()).status).toBe(503);
  claim({ kind: "check" });
  mocks.save.mockResolvedValue({ error: "private" });
  expect((await start()).status).toBe(503);
});
