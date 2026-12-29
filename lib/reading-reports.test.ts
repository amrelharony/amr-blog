import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ArticleEngagement from "@/components/ArticleEngagement";
import ReadingTracker from "@/components/ReadingTracker";

const fake = vi.hoisted(() => ({
  effects: [] as Array<() => void | (() => void)>,
  rpc: vi.fn().mockResolvedValue({}),
  session: vi.fn().mockResolvedValue("user"),
}));

// Run the actual mount, timer and cleanup callbacks against local browser stubs.
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void) => fake.effects.push(effect),
}));
vi.mock("@/components/Engraving", () => ({ default: () => null }));
vi.mock("@/components/ArticleCounts", () => ({ useArticleCounts: () => null }));
vi.mock("@/lib/supabase/anon", () => ({ ensureAnonSession: fake.session }));
vi.mock("@/lib/supabase/browser", () => ({
  getBrowserClient: () => ({
    rpc: fake.rpc,
    from: () => ({
      select() { return this; },
      eq() { return this; },
      order: async () => ({ data: [] }),
    }),
  }),
}));

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
}

function mount() {
  const props = { articleId: "one", slug: "story" };
  renderToStaticMarkup(createElement(ArticleEngagement, { ...props, initialReactions: {} }));
  renderToStaticMarkup(createElement(ReadingTracker, { ...props, title: "Sample", coverImage: "" }));
  const cleanups = fake.effects.splice(0).map(effect => effect());
  return () => cleanups.forEach(cleanup => cleanup?.());
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("window", { innerHeight: 600 });
  vi.stubGlobal("document", { querySelector: () => null, hidden: false });
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each([
  ["navigator", "doNotTrack", "1"],
  ["window", "doNotTrack", "1"],
  ["navigator", "globalPrivacyControl", true],
  ["navigator", "webdriver", true],
  ["document", "prerendering", true],
] as const)("keeps progress local under %s.%s without making an ID", async (owner, name, value) => {
  Object.assign(globalThis[owner], { [name]: value });
  const close = mount();
  await vi.advanceTimersByTimeAsync(16_000);
  close();
  expect(fake.session).not.toHaveBeenCalled();
  expect(fake.rpc).not.toHaveBeenCalled();
  expect(sessionStorage.getItem("_lb_viewed_story")).toBeNull();
  expect(JSON.parse(localStorage.getItem("_lb_reading_history")!).one.time_spent).toBe(16);
});

it("counts an eligible visit once and syncs a reading session normally", async () => {
  const close = mount();
  await vi.advanceTimersByTimeAsync(15_000);
  expect(fake.rpc).toHaveBeenCalledWith("increment_article_views", { article_slug: "story" });
  expect(fake.rpc).toHaveBeenCalledWith("upsert_reading_progress", expect.objectContaining({ p_time_spent: 15 }));
  close();
  mount()();
  expect(fake.rpc.mock.calls.filter(([name]) => name === "increment_article_views")).toHaveLength(1);
});

it("checks for opt-out again after authentication and on exit", async () => {
  fake.session.mockImplementationOnce(async () => {
    Object.assign(navigator, { globalPrivacyControl: true });
    return "user";
  });
  const close = mount();
  await vi.advanceTimersByTimeAsync(31_000);
  close();
  expect(fake.session).toHaveBeenCalledOnce();
  expect(fake.rpc).toHaveBeenCalledExactlyOnceWith("increment_article_views", { article_slug: "story" });
});
