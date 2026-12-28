import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { createDirector, fresh, IDLE } from "./director";
import { supports } from "../../public/amr-live/live.js";
import { onTell, onTellFirst, tell, type Signal } from "./signals";

const finished = (slug: string, pace = 0.8): Signal =>
  ({ type: "finished", slug, pace, parts: 4, completed: 2, streak: 1, next: { slug: "next", title: "The next one" } });

describe("what Amr does", () => {
  test("answers what the visitor did, and tells reactions apart", () => {
    const director = createDirector();
    const pose = (signal: Signal, now: number) => director.decide(signal, now)?.pose;
    expect(pose({ type: "reacted", key: "heart" }, 0)).toBe("thanks");
    expect(pose({ type: "reacted", key: "bulb" }, 100)).toBe("eureka");
    expect(pose({ type: "theme", light: false }, 200)).toBe("night");
    expect(pose({ type: "reacted", key: "new-one" }, 300)).toBe("approve");
  });

  test("keeps still for a while after a movement when nobody asked for one", () => {
    const director = createDirector();
    director.decide({ type: "copied" }, 0);
    expect(director.decide({ type: "looking", about: "It rained" }, 3_000)).toBeNull();
    expect(director.decide({ type: "saved" }, 5_000)?.pose).toBe("pickup-book");
    expect(director.decide({ type: "looking", about: "It rained" }, 20_000)?.pose).toBe("peek");
  });

  test("holds up what an article is about", () => {
    const director = createDirector();
    expect(director.decide({ type: "looking", about: "Stablecoins at the bank" }, 0)?.pose).toBe("with-chain");
    expect(director.decide({ type: "looking", about: "A culture of trust" }, 4_000)?.pose).toBe("with-people");
    expect(director.decide({ type: "arrived", path: "/p/a", title: "Why KYC takes days", hour: 14, first: false }, 30_000)?.pose).toBe("with-id");
    expect(director.decide({ type: "arrived", path: "/p/b", title: "It rained", hour: 14, first: false }, 60_000)?.pose).toBe("read");
  });

  test("offers once to pick an article for someone who goes through many", () => {
    const director = createDirector();
    expect(director.decide({ type: "browsing" }, 0)).toMatchObject({ pose: "say-open", act: { pick: true } });
    expect(director.decide({ type: "browsing" }, 600_000)).toBeNull();
    expect(createDirector().decide({ type: "browsing" }, 0, false)).toBeNull();
  });

  test("does not start the same movement over with every press", () => {
    const director = createDirector();
    expect(director.decide({ type: "liked" }, 0)).not.toBeNull();
    expect(director.decide({ type: "liked" }, 500)).toBeNull();
    expect(director.decide({ type: "liked" }, 2_500)).not.toBeNull();
  });

  test("catches what is copied or taken along", () => {
    const director = createDirector();
    expect(director.decide({ type: "copied" }, 0)).toMatchObject({ pose: "catch", thrown: "paper", direct: true });
    expect(director.decide({ type: "copied", what: "link" }, 5_000)).toMatchObject({ pose: "catch", thrown: "link" });
    expect(director.decide({ type: "downloaded" }, 10_000)).toMatchObject({ pose: "catch", thrown: "book" });
  });

  test("knows what a button means by what it says, and lets the others be", () => {
    const pose = (label: string) => createDirector().decide({ type: "pressed", label }, 0)?.pose;
    expect(pose("Play episode 12")).toBe("microphone");
    expect(pose("Open menu")).toBe("present");
    expect(pose("Show all details")).toBe("lens");
    expect(pose("Next slide")).toBe("point");
    expect(pose("Close")).toBe("easy");
    expect(pose("عربي")).toBeUndefined();
    const director = createDirector();
    director.decide({ type: "pressed", label: "Next" }, 0);
    expect(director.decide({ type: "pressed", label: "Close" }, 1_000)).toBeNull();
  });

  test("finds something else to do each time nothing happens", () => {
    const director = createDirector();
    const pose = (stage: number, now: number) => director.decide({ type: "idle", stage }, now)?.pose;
    expect(IDLE.map((_, i) => pose(i + 1, i * 30_000))).toEqual(["am-shift", "am-rock", "am-knock", "am-yawn", "am-shift", "coffee", "am-shift", "am-sleep", undefined]);
    expect(IDLE.map((_, i) => pose(i + 1, 900_000 + i * 30_000))).toEqual(["am-shift", "lean", "climb", "sneeze", "am-shift", "coffee", "am-shift", "am-sleep", undefined]);
    expect(IDLE.every(({ after }, i) => !i || after > IDLE[i - 1].after)).toBe(true);
  });

  test("knocks at the glass once in a visit, and is tired late in the evening", () => {
    const memory = fresh();
    const pose = (stage: number, now: number, hour?: number) => createDirector(memory).decide({ type: "idle", stage, hour }, now)?.pose;
    expect([pose(3, 0), pose(3, 100_000)]).toEqual(["am-knock", "climb"]);
    expect([pose(2, 200_000, 23), pose(4, 300_000, 2), pose(4, 400_000, 9)]).toEqual(["am-yawn", "am-sleep", "am-yawn"]);
    // Nobody saw it, because he had something else to do.
    createDirector(memory).missed("am-knock");
    expect(pose(3, 500_000)).toBe("am-knock");
  });

  test("dresses for the weather once in a visit", () => {
    const director = createDirector();
    const rain: Signal = { type: "weather", temp: 14, code: 61, isDay: true };
    expect(director.decide(rain, 0)?.pose).toBe("rain");
    expect(director.decide(rain, 60_000)).toBeNull();
  });
});

describe("what Amr says", () => {
  test("celebrates an article that was read, and offers help with one that was skipped", () => {
    const read = createDirector().decide(finished("a"), 0);
    expect(read).toMatchObject({ pose: "cheer", act: { href: "/p/next" } });
    const skipped = createDirector().decide(finished("a", 0.05), 0);
    expect(skipped).toMatchObject({ pose: "tell", act: { walk: true } });
    expect(skipped?.say).toContain("4 parts");
  });

  test("offers three things in a visit at most, with time between them", () => {
    const director = createDirector();
    expect(director.decide(finished("a"), 0)?.say).toBeTruthy();
    expect(director.decide(finished("b"), 10_000)?.say).toBeUndefined();
    expect(director.decide(finished("b"), 60_000)?.say).toBeTruthy();
    expect(director.decide(finished("b"), 120_000)?.say).toBeUndefined();
    expect(director.decide(finished("c"), 180_000)?.say).toBeTruthy();
    expect(director.decide(finished("d"), 240_000)).toMatchObject({ pose: "cheer" });
    expect(director.memory.offers).toBe(3);
  });

  test("goes quiet once two bubbles were closed, also on the next page", () => {
    const director = createDirector();
    director.closed();
    director.closed();
    expect(director.decide(finished("a"), 0)?.say).toBeUndefined();
    expect(createDirector({ ...fresh(), closed: 2 }).decide({ type: "commented" }, 0)).toEqual({ pose: "sent", direct: true });
  });

  test("keeps an offer for later when nobody would see it", () => {
    const director = createDirector();
    const halfway: Signal = { type: "halfway", slug: "a", pace: 0.02, parts: 4 };
    expect(director.decide(halfway, 0, false)?.say).toBeUndefined();
    expect(director.decide(finished("a", 0.05), 30_000, true)?.act).toMatchObject({ walk: true });
  });

  test("has something else to offer when a search finds nothing", () => {
    const searched = (query: string, term?: { id: string; name: string }) => createDirector().decide({ type: "searched", query, hits: 0, term }, 0);
    expect(searched("zzz")).toMatchObject({ pose: "puzzled", say: "Nothing here for “zzz”. Shall I pick an article for you?", act: { pick: true } });
    expect(searched("kyc", { id: "kyc", name: "KYC" })).toMatchObject({ say: "No article for that, but I can explain “KYC”.", act: { topic: { on: "term", id: "kyc" } } });
  });
});

test("what was told before he was there is not lost", () => {
  const heard: string[] = [];
  tell({ type: "lost" });
  const stop = onTell(({ type }) => heard.push(type));
  tell({ type: "saved" });
  stop();
  expect(heard).toEqual(["lost", "saved"]);
});

test("he puts headphones on for the reading and takes them off after it", () => {
  const director = createDirector();
  expect(director.decide({ type: "listening", on: true }, 0)).toMatchObject({ pose: "headphones", direct: true });
  expect(director.decide({ type: "listening", on: false }, 60_000)).toMatchObject({ pose: "unplug", direct: true });
  expect(director.decide({ type: "woke" }, 120_000)).toMatchObject({ pose: "wake", direct: true });
});

test("he keeps a reader company, and asks once whether a hard paragraph needs explaining", () => {
  const director = createDirector();
  expect(director.decide({ type: "reading", on: true }, 0)).toMatchObject({ pose: "company" });
  // Sitting down is no turn, so the section that follows right after gets its page.
  expect(director.decide({ type: "section" }, 100)).toMatchObject({ pose: "turn", direct: false });
  expect(director.decide({ type: "rereading" }, 200)).toBeNull();
  expect(director.decide({ type: "term", name: "KYC" }, 300)).toMatchObject({ pose: "lens", direct: true });
  const text = "A long sentence about ledgers.";
  const stuck: Signal = { type: "stuck", slug: "a", text, terms: ["Ledger"] };
  expect(director.decide(stuck, 90_000)).toMatchObject({ pose: "ponder", say: "Is this part hard going? I can explain “Ledger”.", act: { topic: { on: "part", text } } });
  expect(director.decide(stuck, 200_000)?.say).toBeUndefined();
  expect(director.decide({ type: "reading", on: false }, 200_100)).toMatchObject({ pose: "standup" });
  // Without a term in it he promises no explanation.
  expect(createDirector().decide({ ...stuck, terms: [] }, 0)?.act).toMatchObject({ walk: true });
});

test("beside a reader he stays seated: he turns a page, and laughs about one now and then", () => {
  const director = createDirector();
  const pose = (signal: Signal, now: number) => director.decide(signal, now)?.pose;
  expect(pose({ type: "idle", stage: 3 }, 0)).toBe("am-knock");
  director.decide({ type: "reading", on: true }, 10_000);
  expect(IDLE.map((_, i) => pose({ type: "idle", stage: i + 1 }, 20_000 + i * 30_000)).filter(Boolean)).toEqual(["turn", "chuckle", "doze"]);
  expect([5, 6, 7, 8].map((minute) => pose({ type: "section" }, minute * 60_000))).toEqual(["turn", "turn", "chuckle", "turn"]);
  director.decide({ type: "reading", on: false }, 540_000);
  expect(pose({ type: "idle", stage: 6 }, 600_000)).toBe("coffee");
});

test("he types along with a comment, and is done when it is sent", () => {
  const director = createDirector();
  expect(director.decide({ type: "commenting" }, 0)).toMatchObject({ pose: "typing", direct: false });
  expect(director.decide({ type: "commenting" }, 9_000)?.pose).toBe("typing");
  expect(director.decide({ type: "commented" }, 12_000)).toMatchObject({ pose: "sent", say: "Thank you for joining the discussion." });
});

test("someone who goes on pressing nothing makes him laugh", () => {
  const director = createDirector();
  expect(director.decide({ type: "hammered" }, 0)?.pose).toBe("startle");
  expect(director.decide({ type: "hammered" }, 5_000)?.pose).toBe("laugh");
});

test("in the walk through he answers there, and hands on the rest", () => {
  const behind: string[] = [], front: string[] = [];
  const stop = onTell(({ type }) => behind.push(type));
  const leave = onTellFirst(({ type }) => { front.push(type); return type === "term"; });
  tell({ type: "term", name: "KYC" });
  tell({ type: "saved" });
  leave();
  tell({ type: "noted" });
  stop();
  expect(front).toEqual(["term", "saved"]);
  expect(behind).toEqual(["saved", "noted"]);
});

test("he can do everything the director asks for", () => {
  const source = readFileSync(new URL("./director.ts", import.meta.url), "utf8");
  const poses = new Set([...source.matchAll(/(?:direct|ambient)\("([\w-]+)"/g), ...source.matchAll(/(?:heart|fire|bulb|clap|target): "([\w-]+)"/g),
    ...source.matchAll(/return "([\w-]+)";/g)].map(([, name]) => name).concat("look-around", "coffee", "doze", "turn", "chuckle", "laugh", "startle", "lantern", "celebrate", "shrug", "headphones", "unplug", "company", "standup", "lens", "mini", "hush", "hurry", "easy"));
  expect(poses.size).toBeGreaterThan(20);
  for (const pose of poses) expect(supports(pose), pose).toBe(true);
});

test("a tool that he does not stand in gets an answer at once", () => {
  const director = createDirector();
  expect(director.decide({ type: "tool", event: { tool: "library", did: "exported" } }, 0)).toEqual({ pose: "sent", direct: true });
  expect(director.decide({ type: "tool", event: { tool: "pdf", did: "next" } }, 100)?.pose).toBe("leaf");
});
