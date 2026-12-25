import { afterEach, expect, it, vi } from "vitest";
import { refreshSite } from "./refresh";

afterEach(() => { vi.unstubAllGlobals(); });

it("keeps the old and new article paths together across navigation and a transient failure", async () => {
  const send = vi.fn().mockResolvedValueOnce({ status: 503 }).mockResolvedValueOnce({ status: 200 });
  vi.stubGlobal("fetch", send);
  const change = { slug: "new-url", slugs: ["old-url"], tags: ["banking"] };
  await refreshSite(change);
  expect(send).toHaveBeenCalledTimes(2);
  for (const call of send.mock.calls) {
    expect(call).toEqual(["/api/revalidate", expect.objectContaining({
      method: "POST", keepalive: true, body: JSON.stringify(change),
    })]);
  }
});

it("does not retry an authorization failure", async () => {
  const send = vi.fn().mockResolvedValue({ status: 401 });
  vi.stubGlobal("fetch", send);
  await refreshSite({ slug: "example" });
  expect(send).toHaveBeenCalledTimes(1);
});

it("bounds retries if the network is down without failing an already-saved edit", async () => {
  const send = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", send);
  await expect(refreshSite({ slugs: ["first", "second"] })).resolves.toBeUndefined();
  expect(send).toHaveBeenCalledTimes(2);
});
