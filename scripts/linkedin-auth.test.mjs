// No network, desktop, GitHub or LinkedIn access. All side effects are injected.
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renewLinkedIn } from "./linkedin-auth.mjs";

function fixture() {
  const server = Object.assign(new EventEmitter(), {
    listen: vi.fn(() => server.emit("listening")),
    close: vi.fn(),
    closeAllConnections: vi.fn(),
  });
  let handle;
  const listen = vi.fn((_, handler) => {
    handle = handler;
    return server;
  });
  const exec = vi.fn().mockResolvedValue({ stdout: "private" });
  const request = vi.fn().mockResolvedValueOnce(Response.json({ clientId: "client123" }))
    .mockResolvedValue(Response.json({ ok: true }));
  const log = vi.fn();
  const run = (manual = false) => renewLinkedIn({ exec, request, listen, log, manual });
  const visit = async (url, headers = {}) => {
    const res = { writeHead(status, headers) { Object.assign(this, { status, headers }); },
      end(message) { this.message = message; } };
    await handle({ method: "GET", url, headers: { host: "localhost:8765", ...headers } }, res);
    return res;
  };
  const url = () => new URL(exec.mock.calls[1][1].at(-1));
  return { server, exec, request, log, run, visit, url };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("binds loopback first, dispatches only a digest and exchanges one callback via production", async () => {
  const f = fixture();
  const running = f.run();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.server.listen).toHaveBeenCalledWith(8765, "127.0.0.1");
  expect(f.server.listen.mock.invocationCallOrder[0]).toBeLessThan(f.exec.mock.invocationCallOrder[0]);
  const [endpoint, start] = f.request.mock.calls[0];
  expect(endpoint).toBe("https://fintechbilinguals.amrelharony.com/api/publishing/authorize");
  expect(start.headers.Authorization).toMatch(/^Bearer [a-f0-9]{64}$/);
  const bearer = start.headers.Authorization.slice(7);
  const digest = createHash("sha256").update(bearer).digest("hex");
  expect(f.exec.mock.calls[0]).toEqual(["gh", [
    "workflow", "run", "publish-linkedin.yml", "-R", "amrelharony/amr-blog",
    "--ref", "master", "-f", "connection_hash=" + digest,
  ], expect.objectContaining({ shell: false })]);
  expect(JSON.parse(start.body)).toEqual({ action: "start" });
  const url = f.url();
  expect(url.origin + url.pathname).toBe("https://www.linkedin.com/oauth/v2/authorization");
  expect(f.exec.mock.calls[1][2].shell).toBe(false);
  const state = url.searchParams.get("state");
  expect(state).toMatch(/^[a-f0-9]{64}$/);
  expect(state).not.toBe(bearer);
  expect(Object.fromEntries(url.searchParams)).toEqual({
    response_type: "code", redirect_uri: "http://localhost:8765/callback",
    client_id: "client123", scope: "openid profile w_member_social", state,
  });
  expect((await f.visit("/start")).headers.Location).toBe(url.href);
  expect((await f.visit("/start?redirect=elsewhere")).status).toBe(404);
  expect((await f.visit("/start", { "sec-fetch-site": "cross-site" })).status).toBe(404);
  const callback = "/callback?state=" + state + "&code=private-code";
  expect((await f.visit(callback, { host: "other" })).status).toBe(404);
  expect((await f.visit(callback + "&state=" + state)).status).toBe(400);
  expect((await f.visit("/callback?state=" + bearer + "&code=private-code")).status).toBe(400);
  expect(f.request).toHaveBeenCalledTimes(1);
  const [result, duplicate] = await Promise.all([f.visit(callback), f.visit(callback)]);
  expect(result.status).toBe(200);
  expect(duplicate.status).toBe(404);
  expect(await running).toBe(true);
  expect(f.server.close).toHaveBeenCalledOnce();
  expect(f.request).toHaveBeenCalledTimes(2);
  for (const [url, options] of f.request.mock.calls) {
    expect(url).toBe(endpoint);
    expect(options).toMatchObject({
      headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
      method: "POST", redirect: "error", cache: "no-store", signal: expect.any(AbortSignal),
    });
  }
  expect(JSON.parse(f.request.mock.calls[1][1].body)).toEqual({ action: "finish", code: "private-code" });
  const output = JSON.stringify([f.log.mock.calls, result, duplicate]);
  for (const secret of [state, bearer, "client123", "private"]) expect(output).not.toContain(secret);
});

it("allows a different browser profile without opening the default account", async () => {
  const f = fixture();
  const running = f.run(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(f.exec).toHaveBeenCalledOnce();
  const url = new URL((await f.visit("/start")).headers.Location);
  expect(url.hostname).toBe("www.linkedin.com");
  await f.visit("/callback?state=" + url.searchParams.get("state") + "&code=private-code");
  expect(await running).toBe(true);
});

it("waits through 401 and 404, recovers a failed launch and stops after twelve minutes", async () => {
  const f = fixture();
  f.exec.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("private"));
  f.request.mockReset().mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ clientId: "client123" }));
  const running = f.run();
  await vi.advanceTimersByTimeAsync(5000);
  expect((await f.visit("/start")).headers.Location).toBe(f.url().href);
  await vi.advanceTimersByTimeAsync(12 * 60_000 - 5000);
  expect(await running).toBe(false);
  expect(f.server.closeAllConnections).toHaveBeenCalledOnce();
  expect(f.server.close).toHaveBeenCalledOnce();
  expect(JSON.stringify(f.log.mock.calls)).not.toContain("private");
});

it("stops polling after two minutes without launching a browser", async () => {
  const f = fixture();
  f.request.mockReset().mockResolvedValue(new Response(null, { status: 401 }));
  const running = f.run();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(await running).toBe(false);
  expect(f.exec).toHaveBeenCalledOnce();
  expect(f.server.close).toHaveBeenCalledOnce();
});

it.each(["error=private&code=another", "code=private&code=another", "code="])(
  "rejects cancelled or ambiguous callbacks without forwarding the query", async (query) => {
    const f = fixture();
    const running = f.run();
    await vi.advanceTimersByTimeAsync(0);
    const result = await f.visit("/callback?state=" + f.url().searchParams.get("state") + "&" + query);
    expect(await running).toBe(false);
    expect(f.request).toHaveBeenCalledOnce();
    expect(result.status).toBe(400);
    expect(JSON.stringify([result, f.log.mock.calls])).not.toContain("private");
  },
);

it.each(["account_mismatch", "private", "network"])("hides worker failures and provider details", async (reason) => {
  const f = fixture();
  const running = f.run();
  await vi.advanceTimersByTimeAsync(0);
  if (reason === "network") f.request.mockRejectedValueOnce(new Error("private"));
  else f.request.mockResolvedValueOnce(Response.json({ ok: false, reason }, { status: 422 }));
  const result = await f.visit("/callback?state=" + f.url().searchParams.get("state") + "&code=private");
  expect(result.status).toBe(400);
  expect(await running).toBe(false);
  expect(JSON.stringify([result, f.log.mock.calls])).not.toContain("private");
});
