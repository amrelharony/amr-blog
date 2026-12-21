import { expect, it, vi } from "vitest";
import { weeklyReader } from "./weekly-articles";

it("shares concurrent weekly reads and refreshes when the five-minute window ends", async () => {
  vi.useFakeTimers();
  try {
    const first = [{ id: "one", slug: "one", title: "First", recent_views: 1 }];
    const load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce([]);
    const read = weeklyReader(load);
    expect(await Promise.all([read(), read()])).toEqual([first, first]);
    vi.advanceTimersByTime(299999);
    expect(await read()).toEqual(first);
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(await read()).toEqual([]);
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it("retries an unavailable ranking on the next read", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([]);
  const read = weeklyReader(load);
  await expect(read()).rejects.toThrow("offline");
  expect(await read()).toEqual([]);
  expect(load).toHaveBeenCalledTimes(2);
});
