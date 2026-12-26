import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ write: vi.fn(), read: vi.fn(), run: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: () => ({
  select() { return this; }, eq() { return this; }, maybeSingle: mocks.read, upsert: mocks.write,
}) }) }));
vi.mock("@/scripts/publish-linkedin.mjs", () => ({ runLinkedIn: mocks.run, LinkedInRunError: class extends Error {} }));

import { POST } from "@/app/api/publishing/provision/route";
import { linkedinStep } from "./linkedin";

const account = { LINKEDIN_ACCESS_TOKEN: "mock-token-never-store-unsealed", LINKEDIN_PERSON_URN: "urn:li:person:example" };
function request(action = "provision", auth = "fixture", fields = account) {
  return POST(new Request("https://test.invalid", {
    method: "POST", headers: { authorization: "Bearer " + auth, "content-type": "application/json" },
    body: JSON.stringify({ action, ...fields, SUPABASE_URL: "https://wrong.invalid" }),
  }));
}

let sealed: string | null;
beforeEach(() => {
  sealed = null;
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("CRON_SECRET", "fixture");
  vi.stubEnv("PUBLISHING_WRAP_KEY", "a3".repeat(32));
  mocks.read.mockImplementation(async () => ({ data: sealed ? { sealed } : null }));
  mocks.write.mockImplementation(async (row) => { sealed = row.sealed; return { error: null }; });
  mocks.run.mockResolvedValue({ ok: true, checkOnly: true });
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it("requires both production and the shared operator secret", async () => {
  expect((await request("provision", "invalid")).status).toBe(401);
  vi.stubEnv("VERCEL_ENV", "preview");
  expect((await request()).status).toBe(401);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.write).not.toHaveBeenCalled();
});
it("checks before saving, preserves only sealed data, and never imports extra overrides", async () => {
  expect(await (await request()).json()).toEqual({ ok: true });
  expect(mocks.run).toHaveBeenCalledWith(expect.objectContaining(account), { checkOnly: true });
  expect(mocks.run.mock.calls[0][0]).not.toHaveProperty("SUPABASE_URL");
  expect(JSON.stringify(mocks.write.mock.calls)).not.toContain(account.LINKEDIN_ACCESS_TOKEN);
  expect(JSON.stringify(mocks.write.mock.calls)).not.toContain(account.LINKEDIN_PERSON_URN);
  expect((await request("check")).status).toBe(200);
  expect(mocks.run).toHaveBeenLastCalledWith(expect.objectContaining(account), { checkOnly: true });
  expect(mocks.write).toHaveBeenCalledTimes(1);
  await linkedinStep(false);
  expect(mocks.run).toHaveBeenLastCalledWith(expect.objectContaining(account), { checkOnly: false });
});
it("does not overwrite another account or run with an unreadable configuration", async () => {
  await request();
  expect((await request("provision", "fixture", { ...account, LINKEDIN_PERSON_URN: "urn:li:person:another" })).status).toBe(422);
  vi.stubEnv("PUBLISHING_WRAP_KEY", "f0".repeat(32));
  expect((await request("check")).status).toBe(502);
  expect(mocks.write).toHaveBeenCalledTimes(1);
  expect(mocks.run).toHaveBeenCalledTimes(1);
});
it("never exposes or saves a rejected token", async () => {
  mocks.run.mockRejectedValueOnce(new Error(account.LINKEDIN_ACCESS_TOKEN));
  const response = await request();
  expect(response.status).toBe(502);
  expect(await response.json()).toEqual({ ok: false });
  expect(mocks.write).not.toHaveBeenCalled();
});
