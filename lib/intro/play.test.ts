import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HURRIED } from "./gate";
import { ARRIVE, DEPART, HOME } from "./poses";

/** An opening whose first picture is drawn `at` milliseconds after the click that led here. */
async function play(at: number) {
  const dataset: Record<string, string> = { opening: "strands" };
  const style = { setProperty: vi.fn(), removeProperty: vi.fn() };
  vi.stubGlobal("document", { documentElement: { dataset, style } });
  vi.stubGlobal("window", Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720 }));
  vi.resetModules();
  const show = await import("./show"), { loadOpening } = await import("./play");
  const opening = (await loadOpening("strands"))();
  vi.spyOn(performance, "now").mockReturnValue(at);
  show.take(9999);
  /** Lets it run at 50 pictures a second for at most `seconds`, and says how long it took. */
  const run = (seconds: number, until: () => boolean = () => false) => {
    let t = 0, now = opening.next(0);
    while (t < seconds - 1e-9 && !now.done && !until()) {
      now = opening.next(0.02);
      t += 0.02;
    }
    return { t, ...now };
  };
  return { show, dataset, opening, run };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("playing an opening", () => {
  it("sets out for the page, arrives, and leaves the scene as the page has it", async () => {
    const { run, dataset } = await play(800);
    expect(run(9, () => dataset.act === "land").t).toBeCloseTo(DEPART, 1);
    const end = run(9);
    expect(end.t).toBeCloseTo(ARRIVE - DEPART, 1);
    expect(end.pose).toEqual(HOME);
    expect(dataset).toEqual({});
  });

  it("goes faster when it starts late, but not on its way home", async () => {
    const { run, dataset } = await play(2100);
    expect(run(9, () => dataset.act === "land").t).toBeLessThan(DEPART * 0.8);
    expect(run(9).t).toBeCloseTo(ARRIVE - DEPART, 1);
  });

  it("is there in time for a reader in a hurry, whenever that is", async () => {
    for (const after of [0.04, 1, 2, 3]) {
      const { run, show } = await play(800);
      run(after);
      show.land(true);
      expect(run(9).t).toBeLessThanOrEqual(HURRIED / 1000 + 0.03);
    }
  });

  it("goes straight home when the page has stopped waiting for it", async () => {
    const { run, show } = await play(800);
    run(0.5);
    show.land();
    expect(run(9).t).toBeCloseTo(ARRIVE - DEPART, 1);
  });
});
