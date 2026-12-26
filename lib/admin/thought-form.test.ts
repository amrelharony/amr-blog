import { describe, expect, it } from "vitest";
import type { Poll } from "@/lib/types";
import {
  EMPTY, check, fromThought, listHtml, mark, nameOf, outOn, placement, pollChange, previewHtml, putVideo, reactionsOf,
  readPollCode, readShow, same, toPoll, videoId, votesAtStake, votesKept, type Change, type PollForm, type ThoughtForm,
} from "./thought-form";

const NOW = Date.parse("2026-12-24T10:00:00Z");
const POLL: Poll = { question: "Slowest?", options: [{ text: "Approvals", votes: 41 }, { text: "Legacy", votes: 29 }] };
const FORM: PollForm = { question: "Slowest?", answers: [{ key: 1, text: "Approvals", from: 0 }, { key: 2, text: "Legacy", from: 1 }] };
const apply = (text: string, c: Change) => {
  const out = text.slice(0, c.from) + c.put + text.slice(c.to);
  return [out, out.slice(...c.select)];
};

describe("the form of a saved thought", () => {
  it("knows where each answer's votes are", () => {
    expect(fromThought({ content: "Hi", poll: POLL, state: "live" }, "")).toEqual({ text: "Hi", poll: FORM, later: false, at: "" });
  });
  it("does not repeat a question that was also saved as the text", () => {
    expect(fromThought({ content: "Slowest?", poll: POLL, state: "live" }, "").text).toBe("");
  });
  it("keeps the time of a scheduled one", () => {
    expect(fromThought({ content: "Hi", poll: null, state: "scheduled" }, "2026-12-28T10:00")).toMatchObject({ later: true, at: "2026-12-28T10:00" });
  });
  it("sees what counts as a change", () => {
    expect(same(EMPTY, { ...EMPTY, at: "2026-12-28T10:00" })).toBe(true);
    expect(same(EMPTY, { ...EMPTY, later: true, at: "2026-12-28T10:00" })).toBe(false);
  });
});

describe("readPollCode", () => {
  it("turns the older code into fields and leaves the rest of the text", () => {
    const read = readPollCode("Before\n\n[poll:Which one?| One | Two|Three]\n\nAfter");
    expect(read?.poll.question).toBe("Which one?");
    expect(read?.poll.answers.map((a) => a.text)).toEqual(["One", "Two", "Three"]);
    expect(read?.rest).toBe("Before\n\nAfter");
  });
  it("waits until the code is complete", () => {
    expect(readPollCode("[poll:Which one?|One")).toBeNull();
    expect(readPollCode("[poll:Which one?]")).toBeNull();
    expect(readPollCode("[poll:Q|One]")?.poll.answers.map((a) => a.text)).toEqual(["One", ""]);
  });
});

describe("mark", () => {
  it("wraps what is selected and leaves the space of a double click outside", () => {
    expect(apply("a word here", mark("bold", "a word here", 2, 7))).toEqual(["a **word** here", "word"]);
  });
  it("takes the signs off again, whether they are selected or around the selection", () => {
    expect(apply("a **word** b", mark("bold", "a **word** b", 2, 10))[0]).toBe("a word b");
    expect(apply("a **word** b", mark("bold", "a **word** b", 4, 8))).toEqual(["a word b", "word"]);
  });
  it("does not take bold for italic", () => {
    expect(apply("**word**", mark("italic", "**word**", 2, 6))[0]).toBe("***word***");
  });
  it("offers words to type over when nothing is selected", () => {
    expect(apply("Hi ", mark("hidden", "Hi ", 3, 3))).toEqual(["Hi |||hidden words|||", "hidden words"]);
  });
  it("marks each line by itself, since the signs end with the line", () => {
    expect(apply("one\n\ntwo", mark("bold", "one\n\ntwo", 0, 8))[0]).toBe("**one**\n\n**two**");
    expect(apply("one\ntwo", mark("code", "one\ntwo", 0, 7))[0]).toBe("```\none\ntwo\n```");
  });
  it("makes one topic of several words and keeps it apart from the word before", () => {
    expect(apply("on core banking", mark("topic", "on core banking", 3, 15))[0]).toBe("on #corebanking");
    expect(apply("on", mark("topic", "on", 2, 2))).toEqual(["on #topic", "topic"]);
  });
});

describe("videos", () => {
  it("reads every address YouTube uses", () => {
    for (const url of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=3", "https://youtu.be/dQw4w9WgXcQ?si=1", "https://www.youtube.com/shorts/dQw4w9WgXcQ"]) expect(videoId(url)).toBe("dQw4w9WgXcQ");
    expect(videoId("https://vimeo.com/123")).toBeNull();
    expect(videoId("https://youtu.be/short")).toBeNull();
  });
  it("gets a line of its own, in a form the site turns into a player", () => {
    const [text] = apply("See this", putVideo("dQw4w9WgXcQ", "See this", 8, 8));
    expect(text).toBe("See this\nhttps://youtu.be/dQw4w9WgXcQ");
    expect(previewHtml(text)).toContain('<img src="https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"');
    expect(previewHtml(text)).not.toContain("<iframe");
  });
});

describe("in the list", () => {
  it("names what takes room instead of showing it", () => {
    const html = listHtml("**Bold** https://youtu.be/dQw4w9WgXcQ |||secret||| <b>");
    expect(html).toContain("<strong>Bold</strong>");
    expect(html).toContain('<span class="th-tag">YouTube video</span>');
    expect(html).toContain('<span class="th-tag">Hidden part</span> secret');
    expect(html).toContain("&lt;b&gt;");
    expect(html).not.toMatch(/onclick|<iframe|<div/);
  });
  it("gives a plain line for messages", () => {
    expect(nameOf({ content: "A **bold** *word*\nand `code`", poll: null })).toBe("A bold word and code");
    expect(nameOf({ content: "", poll: POLL })).toBe("Slowest?");
    expect(nameOf({ content: "x".repeat(200), poll: null })).toHaveLength(80);
  });
  it("adds the old likes to the reactions", () => {
    expect(reactionsOf({ likes: 2, reactions: { heart: 3, fire: 1 } })).toBe(6);
  });
  it("reads the address", () => {
    expect(readShow("stuck")).toBe("stuck");
    expect(readShow("nonsense")).toBe("all");
  });
});

describe("check", () => {
  const form = (f: Partial<ThoughtForm>): ThoughtForm => ({ ...EMPTY, ...f });
  it("wants something to publish, and lets a draft be unfinished", () => {
    expect(check(EMPTY, "publish", null, NOW).text).toBeTruthy();
    expect(check(EMPTY, "draft", null, NOW).text).toBeTruthy();
    expect(check(form({ poll: { question: "Q", answers: [] } }), "draft", null, NOW)).toEqual({});
    expect(check(form({ text: "x".repeat(501) }), "draft", null, NOW)).toEqual({});
    expect(check(form({ text: "x".repeat(503) }), "publish", null, NOW).text).toContain("by 3");
  });
  it("lets a poll stand alone but not half done", () => {
    expect(check(form({ poll: FORM }), "publish", null, NOW)).toEqual({});
    const twice = { question: "", answers: [{ key: 1, text: "Yes" }, { key: 2, text: "yes " }] };
    expect(check(form({ poll: twice }), "publish", null, NOW)).toEqual({ question: "Ask a question.", answers: "Two answers are the same." });
  });
  it("only schedules for a time to come", () => {
    expect(check(form({ text: "Hi" }), "schedule", null, NOW).at).toBeTruthy();
    expect(check(form({ text: "Hi" }), "schedule", "2026-12-24T09:59:00Z", NOW).at).toBeTruthy();
    expect(check(form({ text: "Hi" }), "schedule", "2026-12-24T10:01:00Z", NOW)).toEqual({});
  });
});

describe("votes", () => {
  it("stay when only the question changes", () => {
    expect(pollChange(POLL, FORM)).toBe("none");
    expect(pollChange(POLL, { ...FORM, question: "Which is slowest?" })).toBe("question");
    expect(pollChange(null, null)).toBe("none");
  });
  it("are at stake when answers change, move or go", () => {
    expect(pollChange(POLL, { ...FORM, answers: [FORM.answers[1], FORM.answers[0]] })).toBe("answers");
    expect(pollChange(POLL, { ...FORM, answers: [...FORM.answers, { key: 3, text: "New" }] })).toBe("answers");
    expect(pollChange(POLL, null)).toBe("removed");
  });
  it("follow their answer", () => {
    const form: PollForm = { question: "Q", answers: [{ key: 2, text: "Legacy systems", from: 1 }, { key: 3, text: "New" }, { key: 4, text: " " }] };
    expect(votesKept(POLL, form)).toBe(29);
    expect(toPoll(form, POLL, true)).toEqual({ question: "Q", options: [{ text: "Legacy systems", votes: 29 }, { text: "New", votes: 0 }] });
    expect(toPoll(form, POLL)?.options[0].votes).toBe(0);
    expect(toPoll({ question: " ", answers: [] })).toBeNull();
  });
});

describe("votes that came in after the page was loaded", () => {
  const loaded: Poll = { question: "Slowst?", options: [{ text: "Approvals", votes: 0 }, { text: "Legacy", votes: 0 }] };
  it("are kept without a question when only the wording of the question changes", () => {
    const how = pollChange(loaded, FORM);
    expect(how).toBe("question");
    expect(votesAtStake(how, POLL, FORM)).toEqual({ ask: "", votes: 70, kept: 70 });
    expect(toPoll(FORM, POLL, true)).toEqual(POLL);
  });
  it("are asked about when an answer changes or the poll goes", () => {
    const form: PollForm = { question: "Slowst?", answers: [{ key: 1, text: "Approvals", from: 0 }, { key: 3, text: "Other" }] };
    expect(votesAtStake(pollChange(loaded, form), POLL, form)).toEqual({ ask: "answers", votes: 70, kept: 41 });
    expect(votesAtStake(pollChange(loaded, null), POLL, null)).toEqual({ ask: "removed", votes: 70, kept: 0 });
  });
  it("need no question when there are none", () => {
    expect(votesAtStake("removed", loaded, null).ask).toBe("");
    expect(votesAtStake("answers", null, FORM).ask).toBe("");
  });
});

describe("when it goes out", () => {
  const t = { created_at: "2026-12-01T00:00:00Z", views: 0, likes: 0, reactions: {}, poll: null };
  it("dates a thought from the day readers can first see it", () => {
    expect(outOn(t, NOW)).toBe("2026-12-24T10:00:00.000Z");
    expect(outOn({ ...t, views: 3 }, NOW)).toBe(t.created_at);
    expect(outOn({ ...t, views: 3, created_at: "2027-01-01T00:00:00Z" }, NOW)).toBe("2026-12-24T10:00:00.000Z");
  });
  it("publishes a scheduled thought at once, under its own time", () => {
    const at = "2026-12-28T08:00:00.000Z";
    expect(placement("schedule", at, t.created_at)).toEqual({ published: true, scheduled_at: at, created_at: at });
    expect(placement("draft", null, t.created_at)).toEqual({ published: false, scheduled_at: null, created_at: t.created_at });
    expect(placement("publish", null, t.created_at)).toEqual({ published: true, scheduled_at: null, created_at: t.created_at });
  });
});
