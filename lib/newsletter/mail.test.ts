import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliver, deliverAll } from "./mail";

const mail = { from: "a", to: ["b"], subject: "c", html: "d" };
const answer = (status: number, name = "", headers = {}) =>
  new Response(JSON.stringify({ name }), { status, headers });

let calls: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  calls = vi.fn();
  vi.stubGlobal("fetch", calls);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const run = async <T>(work: Promise<T>) => {
  await vi.runAllTimersAsync();
  return work;
};

describe("deliver", () => {
  it("names the email, so that repeating it doesn't send it twice", async () => {
    calls.mockResolvedValue(answer(200));
    expect(await run(deliver("k", mail, "digest/1/2"))).toBe("sent");
    expect(calls.mock.calls[0][1].headers["Idempotency-Key"]).toBe("digest/1/2");
    calls.mockResolvedValue(answer(409, "invalid_idempotent_request"));
    expect(await run(deliver("k", mail, "digest/1/2"))).toBe("sent");
  });

  it("waits and tries again when it goes too fast or Resend stumbles", async () => {
    calls
      .mockResolvedValueOnce(answer(429, "rate_limit_exceeded", { "retry-after": "1" }))
      .mockResolvedValueOnce(answer(500))
      .mockResolvedValueOnce(answer(200));
    expect(await run(deliver("k", mail, "x"))).toBe("sent");
    expect(calls).toHaveBeenCalledTimes(3);
  });

  it("goes on after one bad address, but stops when nothing is accepted", async () => {
    calls.mockResolvedValueOnce(answer(422, "validation_error"));
    expect(await run(deliver("k", mail, "x"))).toBe("refused");
    for (const [status, name] of [[401, ""], [403, ""], [429, "daily_quota_exceeded"]] as const) {
      calls.mockClear();
      calls.mockResolvedValueOnce(answer(status, name));
      expect(await run(deliver("k", mail, "x"))).toBe("down");
      expect(calls).toHaveBeenCalledTimes(1);
    }
    calls.mockRejectedValue(new TypeError("fetch failed"));
    expect(await run(deliver("k", mail, "x"))).toBe("down");
  });
});

describe("deliverAll", () => {
  const compose = (n: number) => ({ mail, key: String(n) });

  it("reports how far it got", async () => {
    calls
      .mockResolvedValueOnce(answer(200))
      .mockResolvedValueOnce(answer(422))
      .mockResolvedValueOnce(answer(200))
      .mockResolvedValueOnce(answer(403));
    expect(await run(deliverAll("k", [1, 2, 3, 4, 5], compose))).toEqual({ done: 3, sent: 2, down: true });
    expect(calls).toHaveBeenCalledTimes(4);
  });

  it("stops before the route runs out of time", async () => {
    calls.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 15_000);
      return answer(200);
    });
    expect(await run(deliverAll("k", [1, 2, 3, 4, 5], compose))).toEqual({ done: 3, sent: 3, down: false });
  });
});
