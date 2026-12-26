import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => new Map<string, { name: string; sealed: string; changed_at: string }>());
const run = vi.hoisted(() => vi.fn());
vi.mock("@/scripts/publish-linkedin.mjs", () => ({ runLinkedIn: run, LinkedInRunError: class extends Error {} }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({
  from: () => {
    let name = "", stamp = "", consume = false;
    return {
      select() { return this; },
      eq(field: string, value: string) {
        if (field === "name") name = value;
        if (field === "changed_at") stamp = value;
        return this;
      },
      neq() { return this; },
      update() { consume = true; return this; },
      upsert(row: { name: string; sealed: string; changed_at: string }) { db.set(row.name, row); return {}; },
      maybeSingle() {
        const row = db.get(name);
        if (consume) {
          if (!row?.sealed || stamp !== row.changed_at) return { data: null };
          row.sealed = "";
        }
        return { data: row };
      },
    };
  },
}) }));

import { POST as provision } from "@/app/api/publishing/provision/route";
import { POST as authorize } from "@/app/api/publishing/authorize/route";

const bearer = "fa".repeat(32);
const draft = { action: "stage", clientId: "sampleapp", secret: "app-secret-test", author: "urn:li:person:example",
  digest: createHash("sha256").update(bearer).digest("hex") };
function request(data: object, key = bearer) {
  return new Request("https://example.invalid", { method: "POST",
    headers: { authorization: "Bearer " + key, "content-type": "application/json" }, body: JSON.stringify(data) });
}
const start = { action: "start" };
const finish = { action: "finish", code: "temporary-code" };
beforeEach(async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("CRON_SECRET", "operator");
  vi.stubEnv("PUBLISHING_WRAP_KEY", "cc".repeat(32));
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ access_token: "new-test-token-example", expires_in: 3600, scope: "openid,w_member_social" })));
  run.mockResolvedValue({ ok: true, checkOnly: true });
  expect((await provision(request(draft, "operator"))).status).toBe(200);
});
afterEach(() => { db.clear(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); vi.useRealTimers(); });

it("keeps app credentials sealed, authenticates one renewal, and checks the intended account read-only", async () => {
  expect(db.get("linkedin_oauth")?.sealed).not.toContain(draft.secret);
  expect(await (await authorize(request(start))).json()).toEqual({ ok: true, clientId: draft.clientId });
  expect(fetch).not.toHaveBeenCalled();
  const results = await Promise.all([authorize(request(finish)), authorize(request(finish))]);
  expect(results.map(r => r.status).sort()).toEqual([200, 401]);
  expect(db.get("linkedin_oauth")?.sealed).toBe("");
  expect(db.get("linkedin")?.sealed).not.toContain("new-test-token-example");
  expect(db.get("linkedin")).toMatchObject({ expires_at: expect.any(String) });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith("https://www.linkedin.com/oauth/v2/accessToken",
    expect.objectContaining({ method: "POST", redirect: "error" }));
  expect(run).toHaveBeenCalledWith(expect.objectContaining({ LINKEDIN_PERSON_URN: draft.author }), { checkOnly: true });
  expect((await authorize(request(start))).status).toBe(401);
});
it("refuses a different session, wrong action or expired connection without exchanging anything", async () => {
  expect((await authorize(request(start, "fa".repeat(31) + "ef"))).status).toBe(401);
  expect((await authorize(request({ action: "redirect" }))).status).toBe(400);
  vi.useFakeTimers();
  vi.setSystemTime(Date.now() + 901_000);
  expect((await authorize(request(finish))).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});
it("does not keep a token if the intended identity cannot be verified", async () => {
  run.mockRejectedValueOnce(new Error("private"));
  const response = await authorize(request(finish));
  expect(await response.json()).toEqual({ ok: false, reason: "verification_failed" });
  expect(db.has("linkedin")).toBe(false);
  expect(db.get("linkedin_oauth")?.sealed).toBe("");
});
it("refuses missing posting permission and never logs or returns provider errors", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ access_token: "private", scope: "openid profile" }));
  expect(await (await authorize(request(finish))).json()).toEqual({ ok: false, reason: "missing_permission" });
  expect(db.has("linkedin")).toBe(false);
  expect(run).not.toHaveBeenCalled();
});
