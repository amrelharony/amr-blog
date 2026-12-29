import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HURRIED, LANDING } from "./show";

/** The module keeps the state of one page, so each test loads it for itself. */
async function page(name: string | null = "strands") {
  const dataset: Record<string, string> = name ? { opening: name } : {};
  const style = { setProperty: vi.fn(), removeProperty: vi.fn() };
  vi.stubGlobal("document", { documentElement: { dataset, style } });
  vi.stubGlobal("window", {});
  vi.resetModules();
  const show = await import("./show");
  const acts: string[] = [];
  show.onOpening((act, hurried) => acts.push(act + (hurried ? "!" : "")));
  return { show, dataset, style, acts };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("an opening", () => {
  it("goes from the title to the scene to the page, and leaves nothing behind", async () => {
    const { show, dataset, acts } = await page();
    expect(show.opening()).toBe("strands");
    show.take(1000);
    show.begin();
    vi.advanceTimersByTime(5000);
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
    show.take(1000);
    vi.advanceTimersByTime(1000);
    expect(acts).toEqual(["land"]);
    show.begin();
    vi.advanceTimersByTime(LANDING * 2);
    expect(acts).toEqual(["land", "over"]);
    expect(dataset).toEqual({});
  });

  it("is over soon for a reader in a hurry, even on its way home", async () => {
    const { show, dataset, acts, style } = await page();
    show.take(1000);
    show.begin();
    show.land();
    show.land(true);
    show.land(true);
    show.land();
    expect(acts).toEqual(["play", "land", "land!"]);
    expect(style.setProperty).toHaveBeenLastCalledWith("--landing", `${HURRIED}ms`);
    vi.advanceTimersByTime(HURRIED * 2);
    expect(dataset).toEqual({});
  });

  it("does nothing on a page without one", async () => {
    const { show, acts } = await page(null);
    show.take(10);
    show.begin();
    show.land(true);
    show.finish();
    vi.advanceTimersByTime(5000);
    expect(acts).toEqual([]);
  });
});
