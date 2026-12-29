import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENDED, HURRIED, OPENING_SCRIPT, OPENINGS, PATIENCE, SEEN } from "./gate";

const store = (values: Record<string, string> = {}) => ({
  values,
  getItem: (key: string) => values[key] ?? null,
  setItem: (key: string, value: string) => { values[key] = value; },
});

interface Visit {
  path?: string; search?: string; hash?: string; reduced?: boolean; hidden?: boolean; agent?: string; connection?: object;
  came?: string; old?: boolean; session?: ReturnType<typeof store>; local?: ReturnType<typeof store>;
}

/** Runs the script as the browser would, and returns the opening it chose and the page it left. */
function visit({ path = "/", search = "", hash = "", reduced = false, hidden = false, agent = "Mozilla/5.0", connection, came = "navigate", old = false, session = store(), local = store() }: Visit = {}) {
  const dataset: Record<string, string> = {};
  const page = new EventTarget(), parsed = new EventTarget(), window: { __openingFree?(): void } = {};
  const title = { there: true };
  const over = vi.fn();
  page.addEventListener(ENDED, over);
  runInNewContext(OPENING_SCRIPT, {
    document: {
      documentElement: { dataset, style: { setProperty: vi.fn(), removeProperty: vi.fn() } }, hidden,
      addEventListener: parsed.addEventListener.bind(parsed), querySelector: () => (title.there ? {} : null),
    },
    window, location: { pathname: path, search, hash }, navigator: { userAgent: agent, connection },
    performance: { getEntriesByType: () => [{ type: came }] }, CSS: old ? {} : { registerProperty() {}, supports: () => true },
    matchMedia: () => ({ matches: reduced }), sessionStorage: session, localStorage: local, URLSearchParams, Event,
    setTimeout, clearTimeout, addEventListener: page.addEventListener.bind(page),
    removeEventListener: page.removeEventListener.bind(page), dispatchEvent: page.dispatchEvent.bind(page),
  });
  return { name: dataset.opening, dataset, page, parsed, title, window, over };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("the first script of the page", () => {
  it("plays another opening on each visit, and none twice in one", () => {
    const local = store();
    for (const name of [...OPENINGS, OPENINGS[0]]) {
      const session = store();
      expect(visit({ local, session }).name).toBe(name);
      expect(visit({ local, session }).name).toBeUndefined();
    }
  });

  it("starts from the beginning after a value it doesn't know", () => {
    expect(visit({ local: store({ [SEEN]: "particles" }) }).name).toBe(OPENINGS[0]);
  });

  it("stays out of the way", () => {
    for (const reader of [
      { path: "/search" }, { path: "/ar" }, { hash: "#newsletter" }, { hidden: true }, { reduced: true },
      { connection: { saveData: true } }, { connection: { effectiveType: "slow-2g" } }, { connection: { effectiveType: "3g" } },
      { agent: "Googlebot/2.1" }, { agent: "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)" }, { agent: "HeadlessChrome/140" },
      { search: "?q=bank" }, { came: "back_forward" }, { old: true },
    ]) expect(visit(reader).name, JSON.stringify(reader)).toBeUndefined();
  });

  it("plays for a reader who comes from a link elsewhere", () => {
    expect(visit({ search: "?utm_source=linkedin&q=", connection: { effectiveType: "4g" } }).name).toBe(OPENINGS[0]);
  });

  it("plays the one that is asked for, as often as it is asked for, though never against reduced motion", () => {
    const session = store({ [SEEN]: "1" }), local = store({ [SEEN]: "strands" });
    expect(visit({ search: "?opening=lathe", session, local }).name).toBe("lathe");
    expect(local.values[SEEN]).toBe("strands");
    expect(visit({ search: "?opening=lathe", reduced: true }).name).toBeUndefined();
    expect(visit({ search: "?opening=nonsense", session, local }).name).toBeUndefined();
  });

  it("gives the page back when nothing else arrives", () => {
    const { dataset, over } = visit();
    vi.advanceTimersByTime(PATIENCE - 1);
    expect(dataset.opening).toBeDefined();
    vi.advanceTimersByTime(1);
    expect(dataset).toEqual({});
    expect(over).toHaveBeenCalledOnce();
  });

  it("gives the page to a reader who starts to use it", () => {
    for (const sign of ["pointerdown", "wheel", "touchmove", "keydown", "scroll"]) {
      const { dataset, page, over } = visit();
      page.dispatchEvent(new Event(sign));
      expect(dataset.act).toBe("hurry");
      vi.advanceTimersByTime(HURRIED);
      expect(dataset).toEqual({});
      vi.advanceTimersByTime(PATIENCE);
      expect(over).toHaveBeenCalledOnce();
    }
  });

  it("leaves all that to the page's own code once that is here", () => {
    const { dataset, page, window, over } = visit();
    window.__openingFree?.();
    page.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(PATIENCE * 2);
    expect(dataset).toEqual({ opening: OPENINGS[0] });
    expect(over).not.toHaveBeenCalled();
  });

  it("ends at once on a page that has no title for it, such as an error at the same address", () => {
    const { dataset, parsed, title } = visit();
    parsed.dispatchEvent(new Event("DOMContentLoaded"));
    expect(dataset.opening).toBeDefined();
    title.there = false;
    parsed.dispatchEvent(new Event("DOMContentLoaded"));
    expect(dataset).toEqual({});
  });

  it("leaves the page alone where storage is forbidden", () => {
    const denied = { values: {}, getItem: () => { throw new Error("denied"); }, setItem: () => {} };
    expect(visit({ session: denied }).name).toBeUndefined();
  });
});
