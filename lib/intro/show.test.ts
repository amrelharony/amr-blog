import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENDED, HURRIED } from "./gate";
import { LANDING } from "./show";

/** The module keeps the state of one page, so each test loads it for itself. */
async function page(name: string | null = "strands", act?: string) {
  const dataset: Record<string, string> = { ...(name && { opening: name }), ...(act && { act }) };
  const style = { setProperty: vi.fn(), removeProperty: vi.fn() };
  const window = Object.assign(new EventTarget(), { __openingFree: vi.fn() });
  vi.stubGlobal("document", { documentElement: { dataset, style } });
  vi.stubGlobal("window", window);
  vi.resetModules();
  const show = await import("./show");
  const acts: string[] = [];
  show.onOpening((now, hurried) => acts.push(now + (hurried ? "!" : "")));
  return { show, dataset, style, acts, window };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("an opening", () => {
  it("goes from the title to the scene to the page, and leaves nothing behind", async () => {
    const { show, dataset, acts, window } = await page();
    expect(show.opening()).toBe("strands");
    show.take(1000);
    expect(window.__openingFree).toHaveBeenCalled();
    show.begin(3000);
    vi.advanceTimersByTime(2500);
    expect(acts).toEqual(["play"]);
    show.land();
    expect(dataset.act).toBe("land");
    show.finish();
    show.finish();
    expect(acts).toEqual(["play", "land", "over"]);
    expect(dataset).toEqual({});
    expect(show.isOpening()).toBe(false);
  });

  it("goes on without a scene that is late", async () => {
    const { show, dataset, acts } = await page();
    const missed = vi.fn();
    show.take(1000);
    show.missed().then(missed);
    await vi.advanceTimersByTimeAsync(999);
    expect(show.isWaiting()).toBe(true);
    expect(missed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(missed).toHaveBeenCalled();
    expect(acts).toEqual(["land"]);
    expect(show.isWaiting()).toBe(false);
    show.begin(3000);
    vi.advanceTimersByTime(LANDING * 2);
    expect(acts).toEqual(["land", "over"]);
    expect(dataset).toEqual({});
  });

  it("gives the page back when the scene gets stuck", async () => {
    const { show, dataset, acts } = await page();
    show.take(1000);
    show.begin(3000);
    vi.advanceTimersByTime(3000 + LANDING * 2);
    expect(acts).toEqual(["play", "land", "over"]);
    expect(dataset).toEqual({});
  });

  it("is over soon for a reader in a hurry, even on its way home", async () => {
    const { show, dataset, acts, style } = await page();
    show.take(1000);
    show.begin(3000);
    show.land();
    show.land(true);
    show.land(true);
    show.land();
    expect(acts).toEqual(["play", "land", "land!"]);
    expect(style.setProperty).toHaveBeenLastCalledWith("--landing", `${HURRIED}ms`);
    vi.advanceTimersByTime(HURRIED * 2);
    expect(dataset).toEqual({});
  });

  it("goes on in a hurry where the reader was faster than this code", async () => {
    const { show, dataset, acts } = await page("tide", "hurry");
    expect(show.isWaiting()).toBe(false);
    show.take(1000);
    expect(acts).toEqual(["land!"]);
    vi.advanceTimersByTime(HURRIED * 2);
    expect(dataset).toEqual({});
  });

  it("tells everyone when the first script has ended it", async () => {
    const { dataset, acts, window } = await page();
    delete dataset.opening;
    window.dispatchEvent(new Event(ENDED));
    window.dispatchEvent(new Event(ENDED));
    expect(acts).toEqual(["over"]);
  });

  it("does nothing on a page without one", async () => {
    const { show, acts } = await page(null);
    show.take(10);
    show.begin(10);
    show.land(true);
    show.finish();
    await show.missed();
    vi.advanceTimersByTime(5000);
    expect(acts).toEqual([]);
  });
});
