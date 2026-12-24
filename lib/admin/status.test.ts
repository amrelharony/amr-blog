import { describe, expect, it } from "vitest";
import { articleState, thoughtState } from "./status";
import { articleSearch, titleFilter } from "./search";

const NOW = Date.parse("2026-12-24T10:00:00Z");

describe("articleState", () => {
  it("reads the two columns", () => {
    expect(articleState({ published: true, scheduled_at: "2030-01-01T00:00:00Z" }, NOW)).toBe("live");
    expect(articleState({ published: false, scheduled_at: null }, NOW)).toBe("draft");
    expect(articleState({ published: false, scheduled_at: "2026-12-25T00:00:00Z" }, NOW)).toBe("scheduled");
  });
  it("calls an article late only once the hourly sweep has had two chances", () => {
    expect(articleState({ published: false, scheduled_at: "2026-12-24T09:00:00Z" }, NOW)).toBe("scheduled");
    expect(articleState({ published: false, scheduled_at: "2026-12-24T07:59:00Z" }, NOW)).toBe("overdue");
  });
});

describe("thoughtState", () => {
  it("is published at once and shows from its time on", () => {
    expect(thoughtState({ published: true, scheduled_at: "2026-12-25T00:00:00Z" }, NOW)).toBe("scheduled");
    expect(thoughtState({ published: true, scheduled_at: "2026-12-23T00:00:00Z" }, NOW)).toBe("live");
    expect(thoughtState({ published: true, scheduled_at: null }, NOW)).toBe("live");
  });
  it("knows the ones nothing will ever publish", () => {
    expect(thoughtState({ published: false, scheduled_at: "2026-12-01T00:00:00Z" }, NOW)).toBe("stuck");
    expect(thoughtState({ published: false, scheduled_at: null }, NOW)).toBe("draft");
  });
});

describe("search filters", () => {
  it("matches words in order and keeps wildcards out of what was typed", () => {
    expect(titleFilter("  bank   migration ")).toBe("%bank%migration%");
    expect(titleFilter("100%_*")).toBe("%100%");
    expect(titleFilter(" ")).toBeNull();
  });
  it("cannot be broken out of", () => {
    expect(articleSearch('a",published.eq.true)')).toBe('title.ilike."*a*published.eq.true*",search_vector.wfts(english)."a published.eq.true"');
  });
});
