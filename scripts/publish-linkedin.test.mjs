// Runs the real publisher against an in-memory Supabase and LinkedIn. Every request goes
// through the stubbed fetch, which throws on any other host, so nothing can be posted.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runLinkedIn } from "./publish-linkedin.mjs";
const SCRIPT = fileURLToPath(new URL("./publish-linkedin-cli.mjs", import.meta.url));
const MODULE = fileURLToPath(new URL("./publish-linkedin.mjs", import.meta.url));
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

// Reuse the module like a warm Next server.
function run() {
  return runLinkedIn(process.env, { checkOnly: process.env.LINKEDIN_DRY_RUN === "true" });
}

beforeEach(() => {
  db = { longform_articles: [], microblog: [] };
  posts = [];
  onPost = () => new Response(null, { status: 201, headers: { "x-restli-id": "urn:li:share:1" } });
  onUserinfo = () => json({ sub: "test" });
  onPatch = undefined;
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("SUPABASE_URL", "https://db.test");
  vi.stubEnv("SUPABASE_SERVICE_KEY", "test");
  vi.stubEnv("LINKEDIN_ACCESS_TOKEN", "test");
  vi.stubEnv("LINKEDIN_PERSON_URN", "urn:li:person:test");
  vi.stubEnv("LINKEDIN_REFRESH_TOKEN", "");
  vi.stubEnv("LINKEDIN_CLIENT_ID", "");
  vi.stubEnv("LINKEDIN_CLIENT_SECRET", "");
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
  ])("does not retry after %s, and counts the uncertain result", async (_name, reply) => {
    onPost = reply;
    await expect(run()).rejects.toMatchObject({ report: { ok: false, failed: 1, uncertain: 1 } });
    expect(console.error).not.toHaveBeenCalled();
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

  it("only reads queue metadata and reports counts", async () => {
    const result = await run();
    expect(result).toMatchObject({ ok: true, checkOnly: true, dueArticles: 1, dueThoughts: 0, posted: 0 });
    expect(JSON.stringify(result)).not.toContain("Title a");
    expect(console.log).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(3);
    for (const [url, init] of fetch.mock.calls) {
      expect(init.method ?? "GET").toBe("GET");
      expect(url).not.toMatch(/title|slug|content|image|excerpt/);
    }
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

it("rejects missing credentials in the CLI", () => {
  // No credentials, so it must stop at the environment check, before any request.
  const res = spawnSync(process.execPath, [SCRIPT], { env: {}, encoding: "utf8" });
  expect(res.status).toBe(1);
  expect(res.stderr).toContain("Missing required environment variables");
});

describe("hosted safety", () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://db.test",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    LINKEDIN_ACCESS_TOKEN: "private-access",
    LINKEDIN_PERSON_URN: "urn:li:person:test",
    LINKEDIN_CLIENT_ID: "client",
    LINKEDIN_CLIENT_SECRET: "private-client",
    LINKEDIN_REFRESH_TOKEN: "private-refresh",
  };

  it("does not invoke a publisher at import and requires an explicit run mode", async () => {
    const res = spawnSync(process.execPath, [MODULE], { env: {}, encoding: "utf8" });
    expect(res.status).toBe(0);
    expect(res.stdout + res.stderr).toBe("");
    await expect(runLinkedIn(env, {})).rejects.toThrow("explicit");
    await expect(runLinkedIn(env, { checkOnly: "false" })).rejects.toThrow("explicit");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("checks userinfo even when both queues are empty, never refreshes on preflight", async () => {
    const res = await runLinkedIn(env, { checkOnly: true });
    expect(res).toMatchObject({ ok: true, checkOnly: true, posted: 0, dueThoughts: 0, dueArticles: 0 });
    expect(fetch.mock.calls[0][0]).toBe("https://api.linkedin.com/v2/userinfo");
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer private-access");
    expect(fetch.mock.calls[1][1].headers.apikey).toBe("service");
    onUserinfo = () => new Response("private message", { status: 401 });
    await expect(runLinkedIn(env, { checkOnly: true })).rejects.toThrow("token check failed: 401");
    expect(fetch.mock.calls.every(([, init]) => (init.method ?? "GET") === "GET")).toBe(true);
    expect(fetch.mock.calls.every(([, init]) => init.redirect === "error" && init.signal && init.cache === "no-store")).toBe(true);
  });

  it("refreshes an expired token only within that publishing call, with a second identity check", async () => {
    db.longform_articles = [article("a")];
    const observed = [];
    fetch.mockImplementation(async (url, init) => {
      if (url === "https://www.linkedin.com/oauth/v2/accessToken") return json({ access_token: "new" });
      if (url.endsWith("/userinfo")) {
        observed.push(init.headers.Authorization);
        if (observed.length === 1) return new Response(null, { status: 401 });
      }
      if (url.endsWith("/posts")) observed.push(init.headers.Authorization);
      return fakeFetch(url, init);
    });
    const report = await runLinkedIn(env, { checkOnly: false });
    expect(report).toMatchObject({ posted: 1, refreshed: true });
    await runLinkedIn(env, { checkOnly: true });
    expect(observed).toEqual(["Bearer private-access", "Bearer new", "Bearer new", "Bearer private-access"]);
    expect(env.LINKEDIN_ACCESS_TOKEN).toBe("private-access");
  });

  it("does not touch queues when the actual publishing identity is wrong", async () => {
    db.longform_articles = [article("a")];
    onUserinfo = () => json({ sub: "other" });
    await expect(runLinkedIn(env, { checkOnly: false })).rejects.toThrow("different account");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(db.longform_articles[0].linkedin_posted).toBe(false);
  });

  it("keeps a fresh, bounded budget for the next invocation after a failure", async () => {
    db.longform_articles = Array.from({ length: 8 }, (_, i) => article(String(i)));
    onPost = () => new Response(null, { status: 401 });
    await expect(runLinkedIn({ ...env, LINKEDIN_MAX_PER_RUN: "1" }, { checkOnly: false }))
      .rejects.toMatchObject({ report: { failed: 1, posted: 0 } });
    onPost = () => json({}, 201);
    await expect(runLinkedIn({ ...env, LINKEDIN_MAX_PER_RUN: "500" }, { checkOnly: false }))
      .resolves.toMatchObject({ posted: 5, failed: 0, dueArticles: 8 });
    await expect(runLinkedIn(env, { checkOnly: false })).resolves.toMatchObject({ posted: 3, failed: 0 });
  });

  it("only one of two simultaneous calls claims and posts an item", async () => {
    db.longform_articles = [article("a")];
    const runs = await Promise.all([runLinkedIn(env, { checkOnly: false }), runLinkedIn(env, { checkOnly: false })]);
    expect(runs.reduce((n, r) => n + r.posted, 0)).toBe(1);
    expect(posts).toEqual(["Title a"]);
  });

  it("honors a changed schedule between the queue read and claim", async () => {
    db.longform_articles = [article("a", { scheduled_at: hoursAgo(1) })];
    fetch.mockImplementation((url, init) => {
      if (init.method === "PATCH") db.longform_articles[0].scheduled_at = hoursAgo(-4);
      return fakeFetch(url, init);
    });
    expect(await run()).toMatchObject({ skipped: 1, posted: 0 });
    expect(posts).toEqual([]);
  });

  it("never returns raw provider messages or item metadata", async () => {
    db.longform_articles = [article("secret-title")];
    onPost = () => new Response("private provider response", { status: 500 });
    const err = await run().catch((e) => e);
    expect(err.report).toMatchObject({ ok: false, failed: 1, uncertain: 1 });
    expect(JSON.stringify(err) + err.message).not.toMatch(/secret-title|private provider/);
    fetch.mockRejectedValue(new Error("private network detail"));
    const problem = await run().catch((e) => e);
    expect(problem.report.ok).toBe(false);
    expect(problem.message).not.toContain("private network detail");
    expect(console.log).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("keeps optional images on trusted hosts and never forwards credentials to storage", async () => {
    const src = "https://db.test/storage/v1/object/public/covers/a.jpg";
    const upload = "https://www.linkedin.com/dms-uploads/blob";
    db.longform_articles = [article("a", { cover_image: src }), article("b", { cover_image: "https://other.test/picture" })];
    fetch.mockImplementation(async (url, init) => {
      if (url === src) return new Response("fake", { headers: { "Content-Type": "image/jpeg" } });
      if (url.includes("/images?action")) return json({ value: { image: "urn:li:image:1", uploadUrl: upload } });
      if (url === upload) return json({});
      return fakeFetch(url, init);
    });
    const result = await runLinkedIn(env, { checkOnly: false });
    expect(result.posted).toBe(2);
    expect(fetch.mock.calls.find(([url]) => url === src)[1].headers).toBeUndefined();
    expect(fetch.mock.calls.some(([url]) => url.includes("other.test"))).toBe(false);
    const posted = fetch.mock.calls.filter(([url]) => url.endsWith("/posts"));
    expect(JSON.parse(posted[0][1].body).content.article.thumbnail).toBe("urn:li:image:1");
    expect(JSON.parse(posted[1][1].body).content.article.thumbnail).toBeUndefined();
  });
});

it("CLI reads a mocked queue and identity with no network or output of secrets", () => {
  const stub = [
    "globalThis.fetch = async (url, init) => {",
    "  if ((init.method || 'GET') !== 'GET') throw Error('unexpected write');",
    "  if (url.endsWith('/userinfo')) return Response.json({sub:'cli'});",
    "  if (url.includes('/microblog?')) return Response.json([]);",
    "  if (url.includes('/longform_articles?')) return Response.json([{id:'private-id',title:'private-title',created_at:new Date(Date.now()-60_000).toISOString()}]);",
    "  throw Error('unexpected request');",
    "};",
  ].join("\n");
  const res = spawnSync(process.execPath, ["--import=data:text/javascript," + encodeURIComponent(stub), SCRIPT], {
    env: {
      SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_KEY: "private-key",
      LINKEDIN_ACCESS_TOKEN: "private-token", LINKEDIN_PERSON_URN: "urn:li:person:cli", LINKEDIN_DRY_RUN: "true",
    },
    encoding: "utf8",
  });
  expect(res.status).toBe(0);
  expect(JSON.parse(res.stdout)).toMatchObject({ checkOnly: true, posted: 0, dueArticles: 1, failed: 0 });
  expect(res.stdout + res.stderr).not.toContain("private");
});

it("CLI runs the complete claim and publish flow against mock services only", () => {
  const stub = [
    "const calls = [];",
    "globalThis.fetch = async (url, init) => {",
    "  const endpoint = new URL(url);",
    "  const method = init.method || 'GET';",
    "  calls.push(method + ' ' + endpoint.pathname);",
    "  if (url === 'https://api.linkedin.com/v2/userinfo') return Response.json({sub:'cli'});",
    "  if (endpoint.host === 'db.test' && endpoint.pathname.endsWith('/microblog')) return Response.json([]);",
    "  if (endpoint.host === 'db.test' && endpoint.pathname.endsWith('/longform_articles')) {",
    "    if (method === 'GET') return Response.json([{id:'private-id',slug:'article',title:'private-title',created_at:new Date(Date.now()-60_000).toISOString(),scheduled_at:null,published:true}]);",
    "    if (method === 'PATCH' && JSON.parse(init.body).linkedin_posted && endpoint.searchParams.get('linkedin_posted') === 'eq.false') return Response.json([{id:'private-id'}]);",
    "  }",
    "  if (url === 'https://api.linkedin.com/rest/posts' && method === 'POST' && calls.at(-2) === 'PATCH /rest/v1/longform_articles') return new Response(null,{status:201});",
    "  throw Error('unexpected request');",
    "};",
  ].join("\n");
  const res = spawnSync(process.execPath, ["--import=data:text/javascript," + encodeURIComponent(stub), SCRIPT], {
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "private-key",
      LINKEDIN_ACCESS_TOKEN: "private-token", LINKEDIN_PERSON_URN: "urn:li:person:cli", LINKEDIN_DRY_RUN: "false",
    },
    encoding: "utf8",
  });
  expect(res.status).toBe(0);
  expect(JSON.parse(res.stdout)).toMatchObject({ checkOnly: false, posted: 1, dueArticles: 1, failed: 0 });
  expect(res.stdout + res.stderr).not.toContain("private");
});
