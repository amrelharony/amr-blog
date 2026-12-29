import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as confirm } from "@/app/api/newsletter/confirm/route";
import { GET as check, POST as unsubscribe } from "@/app/api/newsletter/unsubscribe/route";
import { logEvent } from "@/lib/log";

vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => { throw Error("No database in tests"); } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("counts only confirmed subscribers, without a token, query, identifier or email", async () => {
  const fetched = vi.fn().mockResolvedValueOnce(Response.json(true))
    .mockResolvedValueOnce(Response.json(false)).mockResolvedValueOnce(Response.json(null))
    .mockResolvedValueOnce(Response.json(true, { status: 503 }));
  vi.stubGlobal("fetch", fetched);
  const url = "https://example.org/api/newsletter/confirm?token=private";
  for (let i = 0; i < 4; i++) {
    const response = await confirm(new NextRequest(url));
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  }
  expect(logEvent).toHaveBeenCalledExactlyOnceWith("newsletter.confirmed", {});
});

it.each([["DNT", "1"], ["Sec-GPC", "1"], ["user-agent", "SomeBot"]])("respects privacy signals %o", async (name, value) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(true)));
  await confirm(new NextRequest("https://example.org/?token=private", { headers: { [name]: value } }));
  expect(logEvent).not.toHaveBeenCalled();
});

it("requires a POST to unsubscribe, never a link preview", async () => {
  const fetched = vi.fn().mockResolvedValue(Response.json(true));
  vi.stubGlobal("fetch", fetched);
  const url = "https://example.org/api/newsletter/unsubscribe";
  const prompt = await check(new NextRequest(url + "?token=private"));
  expect(await prompt.text()).toContain('method="POST"');
  expect(fetched).not.toHaveBeenCalled();
  const response = await unsubscribe(new NextRequest(url, { method: "POST", body: new URLSearchParams({ token: "private" }) }));
  expect(await response.text()).toContain("Unsubscribed");
  expect(fetched).toHaveBeenCalledOnce();
});
