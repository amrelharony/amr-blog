import { describe, expect, it } from "vitest";
import {
  CLEARED, between, changed, chunks, fits, headline, isNarrowed, linkedinWords, listHref, markWords, missingWords, nameOf, orderOf, ordersFor, pageNumbers, parseList, sameValues, setCount, toRow,
  type ArticleRow, type StoredArticle,
} from "./article-list";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const stored: StoredArticle = {
  id: "a", title: "A title", slug: "a-title", published: true, scheduled_at: null, created_at: "2026-12-01T09:00:00+00:00", updated_at: "2026-12-02T09:00:00+00:00", views: 4,
  category: "Tech", series_name: null, series_order: 0, tags: ["x"], excerpt: "E", tldr: "S", linkedin_posted: null,
};
const row = (over: Partial<StoredArticle> = {}, blank: string[] = []): ArticleRow => toRow({ ...stored, ...over }, new Set(blank), NOW);
/** Without the spaces that only keep a line together. */
const spaced = (text: string) => text.replaceAll("\u00a0", " ");

describe("the address of the list", () => {
  it("asks for nothing when empty, and ignores what it does not know", () => {
    const plain = { status: "", needs: "", category: "", q: "", sort: "", page: 1 };
    expect(parseList({})).toEqual(plain);
    expect(parseList({ status: "gone", needs: "love", category: "Cooking", sort: "up", page: "-3" })).toEqual(plain);
    for (const page of ["0", "1.5", "abc", "99999999", ""]) expect(parseList({ page }).page).toBe(1);
  });
  it("reads the links that other pages use", () => {
    expect(parseList({ status: "scheduled" }).status).toBe("scheduled");
    expect(parseList({ needs: "category" }).needs).toBe("category");
    expect(parseList({ needs: "details" }).needs).toBe("details");
  });
  it("takes the first of repeated values, any spelling of a category, and at most 100 letters", () => {
    const s = parseList({ status: ["draft", "live"], category: "fintech", q: `  ${"a".repeat(120)}`, page: "12" });
    expect([s.status, s.category, s.q.length, s.page]).toEqual(["draft", "Fintech", 100, 12]);
  });
  it("has one view for articles without a category", () => {
    expect(parseList({ category: "none" })).toMatchObject({ needs: "category", category: "" });
    expect(parseList({ needs: "category", category: "Tech" })).toMatchObject({ needs: "category", category: "" });
    expect(listHref(changed(parseList({ needs: "category" }), { category: "Tech" }))).toBe("/admin/articles?category=Tech");
    expect(listHref(changed(parseList({ category: "Tech" }), { needs: "category" }))).toBe("/admin/articles?needs=category");
  });
  it("goes there and back, and starts again at page one after a change", () => {
    const s = parseList({ status: "live", needs: "details", category: "Tech", q: "a & b", sort: "views", page: "3" });
    const back = (href: string) => parseList(Object.fromEntries(new URL(href, "http://x").searchParams));
    expect(listHref(parseList({}))).toBe("/admin/articles");
    expect(back(listHref(changed(s, { page: 3 })))).toEqual(s);
    expect(back(listHref(changed(s, { status: "" })))).toEqual({ ...s, status: "", page: 1 });
    expect(listHref(changed(s, CLEARED))).toBe("/admin/articles?status=live");
  });
  it("sorts by what one looks for in each tab, and leaves that out of the address", () => {
    expect(orderOf(parseList({ status: "scheduled" }))).toBe("due");
    expect(orderOf(parseList({ status: "draft" }))).toBe("edited");
    expect(orderOf(parseList({ q: "bank" }))).toBe("match");
    expect(orderOf(parseList({ q: "bank", sort: "newest" }))).toBe("newest");
    expect(parseList({ sort: "newest" }).sort).toBe("");
    expect(listHref(changed(parseList({}), { sort: "newest" }))).toBe("/admin/articles");
    expect(ordersFor(parseList({ status: "draft" }))).toEqual(["edited", "newest", "views", "title", "oldest"]);
  });
  it("sorts by the last edit only where no visit can move it", () => {
    expect(ordersFor(parseList({}))).not.toContain("edited");
    expect(ordersFor(parseList({ status: "live" }))).not.toContain("edited");
    expect(orderOf(parseList({ status: "scheduled", sort: "edited" }))).toBe("edited");
    expect(orderOf(parseList({ sort: "edited" }))).toBe("newest");
    expect(changed(parseList({ status: "scheduled", sort: "edited" }), { status: "live" }).sort).toBe("");
  });
  it("takes signs alone for no search", () => {
    expect([parseList({ q: '"' }).q, parseList({ q: " % " }).q, parseList({ q: "100%" }).q]).toEqual(["", "", "100%"]);
  });
  it("counts what is hidden behind the filter button, and not the search", () => {
    const s = parseList({ q: "bank", category: "Tech", sort: "views" });
    expect([setCount(s), isNarrowed(s), isNarrowed(parseList({ status: "live", sort: "views" }))]).toEqual([2, true, false]);
  });
});

describe("pageNumbers", () => {
  it("keeps both ends and the neighbours", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
    expect(pageNumbers(1, 105)).toEqual([1, 2, 3, null, 105]);
    expect(pageNumbers(50, 105)).toEqual([1, null, 49, 50, 51, null, 105]);
    expect(pageNumbers(105, 105)).toEqual([1, null, 103, 104, 105]);
  });
  it("does not leave out a single page", () => {
    expect(pageNumbers(4, 105)).toEqual([1, 2, 3, 4, 5, null, 105]);
  });
});

it("says how many there are of each", () => {
  expect(spaced(headline({ live: 3122, scheduled: 3, late: 1, drafts: 3 }))).toBe("3,122 articles are live, 3 are scheduled and 3 are drafts.");
  expect(spaced(headline({ live: 3122, scheduled: 0, late: 0, drafts: 1 }))).toBe("3,122 articles are live and 1 is a draft.");
  expect(spaced(headline({ live: 0, scheduled: 1, late: 0, drafts: 0 }))).toBe("1 article is scheduled.");
  expect(spaced(headline({ live: 0, scheduled: 0, late: 0, drafts: 0 }))).toContain("first draft");
});

describe("rows", () => {
  it("names what is missing", () => {
    expect(row().missing).toEqual([]);
    expect(spaced(missingWords(row({ tldr: " ", tags: null }).missing))).toBe("No summary, no tags");
    expect(spaced(missingWords(row({ category: null, excerpt: "" }, ["a"]).missing))).toBe("No text yet, no category, no excerpt");
  });
  it("never shows an empty title, and gives a series its part", () => {
    expect(row({ title: "  " }).title).toBe("Untitled");
    expect(row({ series_name: "Banks", series_order: 2 }).series).toBe("Banks, part\u00a02");
    expect(row({ series_name: "Banks", series_order: 0 }).series).toBe("Banks");
    expect(row({ published: false, scheduled_at: "2026-12-22T07:00:00Z" }).state).toBe("overdue");
  });
  it("shortens a long title without cutting a letter in two", () => {
    expect(nameOf([row({ title: "🚀".repeat(90) })])).toBe(`“${"🚀".repeat(68)}…”`);
    expect(nameOf([row(), row()])).toBe("2 articles");
  });
});

describe("an article that was live before", () => {
  const off = { published: false, views: 0 };
  it("is known by its visits, by LinkedIn or by the note made when it went offline", () => {
    expect(row(off).seen).toBe(false);
    expect([row().seen, row({ ...off, views: 1 }).seen, row({ ...off, linkedin_posted: true }).seen]).toEqual([true, true, true]);
    expect(toRow({ ...stored, ...off }, new Set(), NOW, new Set(["a"])).seen).toBe(true);
  });
  it("goes to LinkedIn again only while its date is new", () => {
    const fresh = row(off), old = row({ ...off, views: 3 }), recent = row({ ...off, views: 3, created_at: "2026-12-24T09:00:00Z" });
    const says = (...rows: ArticleRow[]) => linkedinWords(rows, NOW);
    expect(says(fresh)).toBe("It should also be posted on LinkedIn at that job’s next run.");
    expect(says(recent)).toBe(says(fresh));
    expect([says(old), says({ ...recent, linkedin_posted: true })]).toEqual(["", ""]);
    expect(says(fresh, recent)).toBe("They should also be posted on LinkedIn at that job’s next run.");
    expect(says(fresh, old)).toBe("1 of them should also be posted on LinkedIn at that job’s next run.");
    expect(says(old, ...Array(6).fill(fresh))).toBe("6 of them should also be posted on LinkedIn, five at each run of that job.");
  });
});

it("groups rows by what they held, so that all of it can be put back", () => {
  const rows = [row({ id: "a" }), row({ id: "b", published: false, scheduled_at: "2027-01-01T07:00:00Z" }), row({ id: "c" })];
  expect(sameValues(rows, ["published", "scheduled_at"])).toEqual([
    { ids: ["a", "c"], values: { published: true, scheduled_at: null } },
    { ids: ["b"], values: { published: false, scheduled_at: "2027-01-01T07:00:00Z" } },
  ]);
});

it("knows whether an article stays in the list after a change", () => {
  const live = { published: true, scheduled_at: null, category: null };
  expect(fits(parseList({}), live)).toBe(true);
  expect(fits(parseList({ status: "draft" }), live)).toBe(false);
  expect(fits(parseList({ status: "scheduled" }), { ...live, published: false, scheduled_at: "2027-01-01T07:00:00Z" })).toBe(true);
  expect(fits(parseList({ needs: "category" }), { ...live, category: "Tech" })).toBe(false);
  expect(fits(parseList({ category: "Tech" }), { ...live, category: "Business" })).toBe(false);
});

it("selects a range in either direction", () => {
  expect(between(["a", "b", "c", "d"], "d", "b")).toEqual(["b", "c", "d"]);
  expect(between(["a", "b"], null, "b")).toEqual(["b"]);
  expect(between(["a", "b"], "gone", "b")).toEqual(["b"]);
});

it("cuts long lists of ids into pieces", () => {
  expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(chunks([])).toEqual([]);
});

describe("markWords", () => {
  const hits = (text: string, q: string) => markWords(text, q).filter((p) => p.hit).map((p) => p.text);
  it("marks what was searched for and loses nothing", () => {
    expect(hits("Banking on Bank Data", "bank data")).toEqual(["Bank", "Bank", "Data"]);
    expect(markWords("Banking on it", "bank").map((p) => p.text).join("")).toBe("Banking on it");
  });
  it("is not troubled by signs that mean something in a pattern", () => {
    expect(hits("C++ (and more)", "c++ (and")).toEqual(["and"]);
    expect(markWords("Plain", " ")).toEqual([{ text: "Plain", hit: false }]);
  });
});
