import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendOwnerProbe } from "./owner-probe";

const db = vi.hoisted(() => vi.fn(() => { throw new Error("No subscriber access"); }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: db }));
const owner = "owner@example.invalid";
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "offline");
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  request.mockReset();
  expect(db).not.toHaveBeenCalled();
});

it("sends exactly one labeled article email without a subscriber or unsubscribe link", async () => {
  request.mockResolvedValueOnce(Response.json({ id: "test" }));
  expect(await sendOwnerProbe(owner)).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);
  const [url, init] = request.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(init?.method).toBe("POST");
  expect(init?.headers).toMatchObject({ "Idempotency-Key": "article/FB-HOURLY-20261226/PREVIEW" });
  const mail = JSON.parse(String(init?.body));
  expect(mail).toEqual({
    from: "Amr Elharony <noreply@updates.amrelharony.com>",
    to: [owner],
    subject: "[TEST] Fintech Bilinguals delivery check FB-HOURLY-20261226",
    html: expect.stringContaining("DELIVERY TEST"),
  });
  expect(mail.html).toContain(mail.subject);
  expect(mail.html).toContain("OPEN FINTECH BILINGUALS");
  expect(mail.html).not.toMatch(/unsubscribe|token=|PREVIEW|instant updates|\/p\/|NEW ARTICLE/i);
});

it("rejects lists, malformed addresses, header injection and missing credentials", async () => {
  for (const invalid of ["", "malformed", owner + ",second@example.invalid",
    owner + "\r\nBcc: second@example.invalid", owner + "\n", [owner], null]) {
    expect(await sendOwnerProbe(invalid as string)).toBe(false);
  }
  vi.stubEnv("RESEND_API_KEY", "");
  expect(await sendOwnerProbe(owner)).toBe(false);
  expect(request).not.toHaveBeenCalled();
});

it.each([401, 403, 409, 422])("does not report HTTP %i as a successful probe", async status => {
  request.mockResolvedValueOnce(Response.json({ name: "invalid_idempotent_request" }, { status }));
  expect(await sendOwnerProbe(owner)).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
});

it("does not report a network timeout as acceptance", async () => {
  request.mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));
  expect(await sendOwnerProbe(owner)).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
});

it("retains the same recipient, content and key across a transport retry", async () => {
  vi.useFakeTimers();
  request.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ id: "test" }));
  const result = sendOwnerProbe(owner);
  await vi.runAllTimersAsync();
  expect(await result).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
  const first = request.mock.calls[0][1], second = request.mock.calls[1][1];
  expect(first?.headers).toEqual(second?.headers);
  expect(first?.body).toBe(second?.body);
});
