import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendConfirmation } from "@/lib/newsletter/confirmation";

const fetched = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetched);
  vi.stubEnv("RESEND_API_KEY", "key");
  fetched.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const mail = () => JSON.parse(fetched.mock.calls[0][1].body);

it("sends the link to the address, and says what was asked for", async () => {
  fetched.mockResolvedValue(new Response("{}"));
  expect(await sendConfirmation("a@bank.example", "the token", "instant")).toBe(true);
  expect(mail().to).toEqual(["a@bank.example"]);
  expect(mail().html).toContain("/api/newsletter/confirm?token=the%20token");
  expect(mail().html).toContain("an email for every new article");
});

it("speaks of the digest unless told otherwise", async () => {
  fetched.mockResolvedValue(new Response("{}"));
  await sendConfirmation("a@bank.example", "t");
  expect(mail().html).toContain("digest on the 1st and 15th, only if there are new articles");
});

it("answers false when the email can't go out", async () => {
  fetched.mockResolvedValue(new Response("no", { status: 429 }));
  expect(await sendConfirmation("a@bank.example", "t")).toBe(false);
  fetched.mockRejectedValue(new Error("down"));
  expect(await sendConfirmation("a@bank.example", "t")).toBe(false);
  vi.stubEnv("RESEND_API_KEY", "");
  fetched.mockClear();
  expect(await sendConfirmation("a@bank.example", "t")).toBe(false);
  expect(fetched).not.toHaveBeenCalled();
});
