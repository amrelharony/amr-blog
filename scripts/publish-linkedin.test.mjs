// Runs the real publisher against an in-memory Supabase and LinkedIn. Every request goes
// through the stubbed fetch, which throws on any other host, so nothing can be posted.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SCRIPT = fileURLToPath(new URL("./publish-linkedin.mjs", import.meta.url));
const NOW = Date.parse("2026-12-22T12:00:00.000Z");
const hoursAgo = (h) => new Date(NOW - h * 3600_000).toISOString();
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

let db;
let posts;
let onPost; // LinkedIn's reply to POST /rest/posts
let onUserinfo; // LinkedIn's reply to the dry run's token check
let onPatch; // optional override for a Supabase write; return undefined to let it through

const article = (id, fields = {}) => ({
  id,
  title: `Title ${id}`,
  slug: id,
  excerpt: "",
  cover_image: "",
  published: true,
  scheduled_at: null,
  created_at: hoursAgo(1),
  linkedin_posted: false,
  ...fields,
});

/** One PostgREST condition, e.g. ("created_at", "gte.2026-…"). Nulls never match a comparison. */
function matches(row, column, condition) {
  const [, op, value] = condition.match(/^(\w+)\.(.*)$/);
  const actual = row[column];
  if (op === "is" && value === "null") return actual === null;
  if (op === "eq") return String(actual) === value;
  if (op === "gte") return actual !== null && Date.parse(actual) >= Date.parse(value);
  if (op === "lte") return actual !== null && Date.parse(actual) <= Date.parse(value);
  throw new Error(`fake PostgREST: unsupported operator ${op}`);
}

function select(table, params) {
  let rows = db[table];
  for (const [key, value] of params) {
    if (key === "select" || key === "order") continue;
    if (key === "or") {
      const groups = [...value.matchAll(/and\(([^()]*)\)/g)].map((m) =>
        m[1].split(",").map((c) => [c.slice(0, c.indexOf(".")), c.slice(c.indexOf(".") + 1)]),
      );
      if (!groups.length) throw new Error(`fake PostgREST: cannot parse or=${value}`);
      rows = rows.filter((r) => groups.some((g) => g.every(([col, cond]) => matches(r, col, cond))));
    } else {
      rows = rows.filter((r) => matches(r, key, value));
    }
  }
  if (params.get("order") === "created_at.desc") {
    rows = [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }
  return rows;
}

async function fakeFetch(input, init = {}) {
  const url = new URL(input);
  if (url.host === "db.test") {
    const table = url.pathname.split("/").pop();
    const rows = select(table, url.searchParams);
    if (init.method !== "PATCH") return json(rows.slice(0, 1000)); // PostgREST's row cap
    const data = JSON.parse(init.body);
    const override = onPatch?.(data);
    if (override) return override;
    rows.forEach((r) => Object.assign(r, data));
    return init.headers.Prefer === "return=representation"
      ? json(rows.map((r) => ({ id: r.id })))
      : new Response(null, { status: 204 });
  }
  if (url.href === "https://api.linkedin.com/rest/posts") {
    const body = JSON.parse(init.body);
    posts.push(body.content?.article?.title ?? body.commentary);
    return onPost();
  }
  if (url.href === "https://api.linkedin.com/v2/userinfo") return onUserinfo();
  throw new Error(`unexpected request: ${url.href}`);
}

/** A fresh module per run, as each workflow run is a new process with a new budget. */
async function run() {
  vi.resetModules();
  const { main } = await import("./publish-linkedin.mjs");
  return main();
}

beforeEach(() => {
  db = { longform_articles: [], microblog: [] };
  posts = [];
  onPost = () => new Response(null, { status: 201, headers: { "x-restli-id": "urn:li:share:1" } });
  onUserinfo = () => json({ sub: "test" });
  onPatch = undefined;
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubGlobal("fetch", fakeFetch);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("SUPABASE_URL", "https://db.test");
  vi.stubEnv("SUPABASE_SERVICE_KEY", "test");
  vi.stubEnv("LINKEDIN_ACCESS_TOKEN", "test");
  vi.stubEnv("LINKEDIN_PERSON_URN", "urn:li:person:test");
  vi.stubEnv("LINKEDIN_REFRESH_TOKEN", "");
  vi.stubEnv("LINKEDIN_DRY_RUN", "");
  vi.stubEnv("LINKEDIN_MAX_AGE_HOURS", "");
  vi.stubEnv("LINKEDIN_MAX_PER_RUN", "");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("choosing what to post", () => {
  // 2,900 rows dated from 30 days ago back to about 8 years ago.
  const backCatalogue = () =>
    Array.from({ length: 2900 }, (_, i) => article(`old-${i}`, { created_at: hoursAgo(24 * (30 + i)) }));

  it("finds a new article behind more than 1,000 unposted old ones, and posts only that", async () => {
    db.longform_articles = [...backCatalogue(), article("new")];
    await run();
    await run();
    expect(posts).toEqual(["Title new"]);
    expect(db.longform_articles.filter((a) => a.linkedin_posted).map((a) => a.id)).toEqual(["new"]);
  });

  it("never posts the back catalogue, even with a huge window override", async () => {
    vi.stubEnv("LINKEDIN_MAX_AGE_HOURS", "1000000");
    vi.stubEnv("LINKEDIN_MAX_PER_RUN", "5000");
    db.longform_articles = backCatalogue();
    await run();
    expect(posts).toEqual([]);
  });

  it("covers a 41-hour gap between runs but not an article past 48 hours", async () => {
    db.longform_articles = [
      article("gap", { created_at: hoursAgo(41) }),
      article("stale", { created_at: hoursAgo(49) }),
      article("undated", { created_at: null }),
    ];
    await run();
    expect(posts).toEqual(["Title gap"]);
  });

  it("uses the schedule, not the creation date, and never posts early", async () => {
    db.longform_articles = [
      article("due", { published: false, scheduled_at: hoursAgo(2), created_at: hoursAgo(500) }),
      article("future", { scheduled_at: hoursAgo(-2) }),
      article("draft", { published: false }),
    ];
    await run();
    expect(posts).toEqual(["Title due"]);
    expect(db.longform_articles[0]).toMatchObject({ published: true, created_at: hoursAgo(2) });
  });

  it("posts at most five per run, newest first, and the rest next time", async () => {
    db.longform_articles = [7, 3, 1, 6, 2, 5, 4].map((h) => article(`${h}h`, { created_at: hoursAgo(h) }));
    await run();
    expect(posts).toEqual([1, 2, 3, 4, 5].map((h) => `Title ${h}h`));
    await run();
    expect(posts.slice(5)).toEqual(["Title 6h", "Title 7h"]);
  });

  it("applies the same rules to thoughts", async () => {
    const thought = (id, h) => ({ ...article(id, { created_at: hoursAgo(h) }), content: id, image_url: null });
    db.microblog = [thought("fresh", 10), thought("stale", 100)];
    await run();
    await run();
    expect(posts).toEqual(["fresh"]);
  });
});

describe("never posting twice", () => {
  beforeEach(() => {
    db.longform_articles = [article("a")];
  });

  it("claims the article before LinkedIn is contacted", async () => {
    onPost = () => {
      expect(db.longform_articles[0].linkedin_posted).toBe(true);
      return new Response(null, { status: 201 });
    };
    await run();
    expect(posts).toHaveLength(1);
  });

  it("posts nothing when the claim cannot be saved, and retries next run", async () => {
    onPatch = () => new Response("down", { status: 503 });
    await expect(run()).rejects.toThrow("1 item(s) failed");
    expect(posts).toEqual([]);
    onPatch = undefined;
    await run();
    expect(posts).toHaveLength(1);
  });

  it("skips an article another run claimed after this one read it", async () => {
    onPatch = () => json([]); // the compare-and-set matched no row
    await run();
    expect(posts).toEqual([]);
  });

  it("retries after LinkedIn rejects the post", async () => {
    onPost = () => new Response("expired token", { status: 401 });
    await expect(run()).rejects.toThrow("1 item(s) failed");
    onPost = () => new Response(null, { status: 201 });
    await run();
    await run();
    expect(posts).toHaveLength(2); // one refused, one accepted
  });

  it.each([
    ["a dropped connection", () => { throw new TypeError("fetch failed"); }],
    ["a 504", () => new Response("", { status: 504 })],
    ["a 408", () => new Response("", { status: 408 })],
  ])("does not retry after %s, and says which article to check", async (_name, reply) => {
    onPost = reply;
    await expect(run()).rejects.toThrow("1 item(s) failed");
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("set linkedin_posted = false on longform_articles/a"));
    await run();
    expect(posts).toHaveLength(1);
  });

  it("does not repeat a post whose follow-up write failed", async () => {
    db.longform_articles = [article("a", { scheduled_at: hoursAgo(1) })];
    onPatch = (data) => ("created_at" in data ? new Response("down", { status: 503 }) : undefined);
    await expect(run()).rejects.toThrow("1 item(s) failed");
    onPatch = undefined;
    await run();
    expect(posts).toHaveLength(1);
  });
});

describe("dry run", () => {
  beforeEach(() => {
    vi.stubEnv("LINKEDIN_DRY_RUN", "true");
    db.longform_articles = [article("a")];
    onPatch = () => { throw new Error("a dry run must not write"); };
  });

  it("names the article without posting or claiming it", async () => {
    await run();
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Would post article "Title a"'));
    expect(posts).toEqual([]);
    expect(db.longform_articles[0].linkedin_posted).toBe(false);
  });

  it("fails when the token is expired or belongs to someone else", async () => {
    onUserinfo = () => new Response("", { status: 401 });
    await expect(run()).rejects.toThrow("token check failed: 401");
    onUserinfo = () => json({ sub: "other" });
    await expect(run()).rejects.toThrow("different account");
    expect(posts).toEqual([]);
  });
});

it("still runs when started as `node scripts/publish-linkedin.mjs`", () => {
  // No credentials, so it must stop at the environment check, before any request.
  const res = spawnSync(process.execPath, [SCRIPT], { env: {}, encoding: "utf8" });
  expect(res.status).toBe(1);
  expect(res.stderr).toContain("Missing required environment variables");
});
