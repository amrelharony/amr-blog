import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { OPENING_SCRIPT, OPENINGS, PATIENCE, SEEN } from "./gate";

const store = (values: Record<string, string> = {}) => ({
  values,
  getItem: (key: string) => values[key] ?? null,
  setItem: (key: string, value: string) => { values[key] = value; },
});

interface Visit { path?: string; search?: string; hash?: string; reduced?: boolean; hidden?: boolean; agent?: string; connection?: object; session?: ReturnType<typeof store>; local?: ReturnType<typeof store> }

/** Runs the script as the browser would, and returns the opening it chose. */
function visit({ path = "/", search = "", hash = "", reduced = false, hidden = false, agent = "Mozilla/5.0", connection, session = store(), local = store() }: Visit = {}) {
  const dataset: Record<string, string> = {};
  const setTimeout = vi.fn();
  runInNewContext(OPENING_SCRIPT, {
    document: { documentElement: { dataset }, hidden }, window: {},
    location: { pathname: path, search, hash }, navigator: { userAgent: agent, connection },
    matchMedia: () => ({ matches: reduced }), sessionStorage: session, localStorage: local, setTimeout, URLSearchParams,
  });
  return { name: dataset.opening, dataset, setTimeout };
}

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
      { connection: { saveData: true } }, { connection: { effectiveType: "slow-2g" } }, { agent: "Googlebot/2.1" },
    ]) expect(visit(reader).name, JSON.stringify(reader)).toBeUndefined();
  });

  it("plays the one that is asked for, as often as it is asked for, though never against reduced motion", () => {
    const session = store({ [SEEN]: "1" }), local = store({ [SEEN]: "strands" });
    expect(visit({ search: "?opening=lathe", session, local }).name).toBe("lathe");
    expect(local.values[SEEN]).toBe("strands");
    expect(visit({ search: "?opening=lathe", reduced: true }).name).toBeUndefined();
    expect(visit({ search: "?opening=nonsense", session, local }).name).toBeUndefined();
  });

  it("gives the page back when nothing else arrives", () => {
    const { dataset, setTimeout } = visit();
    expect(dataset.opening).toBeDefined();
    const [free, wait] = setTimeout.mock.calls[0];
    expect(wait).toBe(PATIENCE);
    free();
    expect(dataset.opening).toBeUndefined();
  });

  it("leaves the page alone where storage is forbidden", () => {
    const denied = { values: {}, getItem: () => { throw new Error("denied"); }, setItem: () => {} };
    expect(visit({ session: denied }).name).toBeUndefined();
  });
});
