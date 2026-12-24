import { describe, expect, it } from "vitest";
import { ADMIN_UUID } from "@/lib/constants";
import { address, answered, cannot, commentSearch, firstShow, nameOf, reach, readId, readShow, repliesUnder, underHidden, undoSteps, withReplies, type CommentStatus, type Node, unanswered } from "./comments";

const node = (id: string, parent_id: string | null = null, status: CommentStatus = "approved", author_id: string | null = null): Node => ({ id, parent_id, status, author_id, article_id: "a" });
//  a ─ b ─ d
//    └ c        e
const TREE = [node("a"), node("b", "a"), node("c", "a", "spam"), node("d", "b", "pending"), node("e")];

/** set_comment_status(), as in db/migrations/0005. */
const apply = (nodes: Node[], ids: string[], status: CommentStatus) => {
  const hit = new Set((status === "approved" ? nodes.filter((n) => ids.includes(n.id)) : withReplies(nodes, ids)).map((n) => n.id));
  return nodes.map((n) => (hit.has(n.id) ? { ...n, status } : n));
};

describe("threads", () => {
  it("finds everything under a comment, once", () => {
    expect(withReplies(TREE, ["a"]).map((n) => n.id)).toEqual(["a", "b", "d", "c"]);
    expect(withReplies(TREE, ["a", "b"])).toHaveLength(4);
  });
  it("counts the replies that go along, without the chosen ones", () => {
    expect(repliesUnder(TREE, ["a"])).toBe(3);
    expect(repliesUnder(TREE, ["a", "b"])).toBe(2);
    expect(repliesUnder(TREE, ["e"])).toBe(0);
  });
  it("hides replies with their comment and approves only what was named", () => {
    expect(reach(TREE, ["a"], "spam").map((n) => n.id)).toEqual(["a", "b", "d"]);
    expect(reach(TREE, ["c", "e"], "approved").map((n) => n.id)).toEqual(["c"]);
  });
  it("knows when a reply can't show because of what it answers", () => {
    expect(underHidden([node("a", null, "pending"), node("b", "a"), node("c", "b")], "c")).toBe(true);
    expect(underHidden(TREE, "d")).toBe(false);
  });
  it("sees which comments Amr has answered", () => {
    const nodes = [node("a"), node("b", "a", "approved", ADMIN_UUID), node("c"), node("d", "c", "pending", ADMIN_UUID)];
    expect(answered(nodes, "a")).toBe(true);
    expect(answered(nodes, "c")).toBe(false);
  });
});

describe("undo", () => {
  it("brings back every status in a thread, however mixed", () => {
    const trees = [TREE, [node("a", null, "pending"), node("b", "a", "spam"), node("c", "b", "pending"), node("d", "c")]];
    for (const tree of trees) {
      for (const status of ["spam", "pending", "approved"] as const) {
        let now = apply(tree, ["a"], status);
        for (const s of undoSteps(tree, ["a"])) now = apply(now, s.ids, s.status);
        expect(now).toEqual(tree);
      }
    }
  });
  it("takes one call when all had the same status", () => {
    expect(undoSteps([node("x", null, "pending"), node("y", null, "pending"), node("z")], ["x", "y"])).toEqual([{ ids: ["x", "y"], status: "pending" }]);
  });
});

describe("the address", () => {
  it("starts with what waits, or with everything", () => {
    expect(firstShow(2)).toBe("pending");
    expect(firstShow(0)).toBe("all");
    expect(readShow("spam")).toBe("spam");
    expect(readShow("x")).toBeNull();
  });
  it("leaves out what is not set", () => {
    expect(address({})).toBe("/admin/comments");
    expect(address({ show: "spam", q: "a b", page: 2 })).toBe("/admin/comments?show=spam&q=a+b&page=2");
  });
  it("takes only a real id", () => {
    expect(readId("4ab9115f-23e8-4a19-a74e-ac1d2148ac22")).toBeTruthy();
    expect(readId("4ab9115f),or(")).toBeNull();
  });
  it("searches words and names", () => {
    expect(commentSearch(" instant  pay ")).toBe('content.ilike."*instant*pay*",author_name.ilike."*instant*pay*"');
    expect(commentSearch("  ")).toBeNull();
  });
});

describe("words", () => {
  it("names a comment", () => {
    expect(nameOf({ author_name: "Mona", author_id: null, article: { title: "On banks", slug: "x", live: true } })).toBe("Mona’s comment on “On banks”");
    expect(nameOf({ author_name: "Amr Elharony", author_id: ADMIN_UUID, article: null })).toBe("your comment");
  });
  it("explains a refusal", () => {
    expect(cannot("rate limit: too many comments, please slow down")).toContain("five replies");
    expect(cannot("something else")).toBe("something else");
  });
});

describe("what still wants an answer", () => {
  const said = (id: string, parent_id: string | null, author_id: string | null, hour: number) => ({ id, parent_id, author_id, created_at: `2026-12-20T${String(hour).padStart(2, "0")}:00:00Z` });
  it("counts what readers wrote after the last answer in the same thread", () => {
    const rows = [said("a", null, null, 1), said("b", "a", ADMIN_UUID, 2), said("c", "b", "reader", 3), said("d", null, "reader", 4)];
    expect(unanswered(rows)).toBe(2);
    expect(unanswered(rows.slice(0, 2))).toBe(0);
    expect(unanswered([])).toBe(0);
  });
  it("knows a thread whose first comment is older than what was read", () => {
    expect(unanswered([said("b", "old", null, 1), said("c", "old", ADMIN_UUID, 2)])).toBe(0);
  });
});
