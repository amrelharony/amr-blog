import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// public/sw.js shares one origin storage quota with lb-saved (the reader's
// offline articles, written by lib/collections.ts). If any cache there grows
// without a bound the browser eventually evicts the whole origin and the
// promise app/offline/page.tsx makes to the reader breaks. These tests run the
// real worker source in a fake ServiceWorkerGlobalScope and pin the eviction
// policy: caches namespaced by the ?v= build id, LRU-capped runtime/static
// caches, and lb-saved never touched.

const ORIGIN = "https://blog.test";
const SW_SOURCE = readFileSync("public/sw.js", "utf8");

interface FakeRequest {
  url: string;
  method: string;
  mode?: string;
  cache?: RequestCache;
  headers?: Headers;
}
interface FetchEvent {
  request: FakeRequest;
  respondWith: (r: Promise<Response> | Response) => void;
  waitUntil: (p: Promise<unknown>) => void;
}

const req = (path: string, init: Partial<FakeRequest> = {}): FakeRequest => ({
  url: path.startsWith("http") ? path : ORIGIN + path,
  method: "GET",
  ...init,
});
const nav = (path: string) => req(path, { mode: "navigate" });

/**
 * Minimal Cache/CacheStorage doubles. The one behaviour the eviction policy
 * leans on is spec'd and reproduced here: keys() yields entries in insertion
 * order, and put() over an existing entry replaces it *in place* rather than
 * moving it to the end.
 */
class FakeCache {
  entries = new Map<string, { request: FakeRequest; response: Response }>();
  async put(request: FakeRequest, response: Response) {
    const existing = this.entries.get(request.url);
    if (existing) existing.response = response.clone();
    else this.entries.set(request.url, { request, response: response.clone() });
  }
  async match(request: FakeRequest | string) {
    const url = typeof request === "string" ? ORIGIN + request : request.url;
    return this.entries.get(url)?.response.clone();
  }
  async delete(request: FakeRequest | string, opts?: { ignoreSearch?: boolean }) {
    const url = typeof request === "string" ? ORIGIN + request : request.url;
    if (opts?.ignoreSearch) {
      const keys = [...this.entries.keys()].filter((key) => key.split("?")[0] === url.split("?")[0]);
      keys.forEach((key) => this.entries.delete(key));
      return keys.length > 0;
    }
    return this.entries.delete(url);
  }
  async keys() {
    return [...this.entries.values()].map((e) => e.request);
  }
  async add(url: string) {
    // /offline names the parts it needs, once in a tag and once in Next's own data.
    const parts = url === "/offline" ? '<script src="/_next/static/chunks/off-1.js?dpl=x_1"></script>["/_next/static/chunks/off-2.css"]' : "";
    await this.put(req(url), new Response(`precached ${url} ${parts}`));
  }
  async addAll(urls: string[]) {
    for (const url of urls) await this.add(url);
  }
}

class FakeCacheStorage {
  store = new Map<string, FakeCache>();
  async has(name: string) {
    return this.store.has(name);
  }
  async open(name: string) {
    let c = this.store.get(name);
    if (!c) this.store.set(name, (c = new FakeCache()));
    return c;
  }
  async keys() {
    return [...this.store.keys()];
  }
  async delete(name: string) {
    return this.store.delete(name);
  }
  async match(request: FakeRequest | string, opts?: { cacheName?: string }) {
    const names = opts?.cacheName ? [opts.cacheName] : [...this.store.keys()];
    for (const n of names) {
      const hit = await this.store.get(n)?.match(request);
      if (hit) return hit;
    }
    return undefined;
  }
}

/** Boots the real worker source against fresh doubles. */
function bootSW(version = "abc123") {
  const listeners = new Map<string, (event: unknown) => void>();
  const caches = new FakeCacheStorage();
  let online = true;
  let status = 200;
  let headers: HeadersInit = {};
  let redirected = false;

  const scope = {
    location: { origin: ORIGIN, href: `${ORIGIN}/sw.js?v=${version}`, search: `?v=${version}` },
    addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const fetchImpl = async (request: FakeRequest) => {
    if (!online) throw new TypeError("Failed to fetch");
    const response = new Response(`network ${request.url}`, { status, headers });
    if (redirected) Object.defineProperty(response, "redirected", { value: true });
    return response;
  };

  vm.createContext(
    Object.assign(scope, { self: scope, caches, fetch: fetchImpl, URL, URLSearchParams, Response }),
  );
  vm.runInContext(SW_SOURCE, scope as unknown as vm.Context);

  /** Dispatches a lifecycle event and awaits everything it extended. */
  const lifecycle = async (type: "install" | "activate") => {
    const pending: Promise<unknown>[] = [];
    listeners.get(type)?.({ waitUntil: (p: Promise<unknown>) => pending.push(p) });
    await Promise.all(pending);
  };

  /** Dispatches a fetch event; resolves to the Response, or null if the SW passed. */
  const fetchEvent = async (request: FakeRequest) => {
    const pending: Promise<unknown>[] = [];
    const handled: (Promise<Response> | Response)[] = [];
    const event: FetchEvent = {
      request,
      respondWith: (r) => {
        handled.push(r);
      },
      waitUntil: (p) => pending.push(p),
    };
    listeners.get("fetch")?.(event);
    const res = handled.length ? await handled[0] : null;
    await Promise.all(pending); // cache write + trim
    return res;
  };

  return {
    caches,
    lifecycle,
    fetchEvent,
    setOffline: (v: boolean) => {
      online = !v;
    },
    setStatus: (v: number) => {
      status = v;
    },
    setHeaders: (v: HeadersInit) => {
      headers = v;
    },
    setRedirected: () => {
      redirected = true;
    },
    urls: async (name: string) => (await (await caches.open(name)).keys()).map((k) => k.url),
  };
}

async function boot(version = "abc123") {
  const sw = bootSW(version);
  await sw.lifecycle("install");
  await sw.lifecycle("activate");
  return sw;
}

describe("sw.js cache namespacing", () => {
  it("names its caches after the ?v= build id", async () => {
    const sw = await boot("deadbeef");
    await sw.fetchEvent(nav("/p/one"));
    await sw.fetchEvent(req("/_next/static/chunks/a.js"));
    expect(await sw.caches.keys()).toEqual(
      expect.arrayContaining(["lb-deadbeef-precache", "lb-deadbeef-runtime", "lb-deadbeef-static"]),
    );
  });

  it("falls back to a fixed namespace when the build id is missing or bogus", async () => {
    for (const v of ["", "../../etc", "x".repeat(80)]) {
      const sw = await boot(v);
      expect(await sw.caches.keys()).toEqual(["lb-dev-precache"]);
    }
  });

  it("drops the previous deploy's caches on activate — including the old hand-bumped lb-v1-*", async () => {
    const sw = bootSW("v2build");
    (await sw.caches.open("lb-v1-runtime")).put(nav("/p/stale"), new Response("stale"));
    (await sw.caches.open("lb-v1-static")).put(req("/_next/static/old.js"), new Response("old"));
    (await sw.caches.open("lb-saved")).put(nav("/p/saved"), new Response("saved article"));

    await sw.lifecycle("install");
    await sw.lifecycle("activate");

    const names = await sw.caches.keys();
    expect(names).not.toContain("lb-v1-runtime");
    expect(names).not.toContain("lb-v1-static");
    expect(names).toContain("lb-saved");
  });

  it("leaves caches it does not own alone", async () => {
    const sw = bootSW();
    (await sw.caches.open("some-other-app")).put(nav("/x"), new Response("x"));
    await sw.lifecycle("install");
    await sw.lifecycle("activate");
    expect(await sw.caches.keys()).toContain("some-other-app");
  });
});

describe("sw.js eviction", () => {
  it("caps the runtime cache and evicts least-recently-used first", async () => {
    const sw = await boot();
    for (let i = 0; i < 60; i++) await sw.fetchEvent(nav(`/p/a${i}`));

    const urls = await sw.urls("lb-abc123-runtime");
    expect(urls).toHaveLength(50);
    expect(urls).not.toContain(`${ORIGIN}/p/a0`); // oldest gone
    expect(urls).toContain(`${ORIGIN}/p/a59`); // newest kept
  });

  it("a re-visit refreshes an entry's position instead of leaving it at the front", async () => {
    const sw = await boot();
    for (let i = 0; i < 50; i++) await sw.fetchEvent(nav(`/p/b${i}`));
    await sw.fetchEvent(nav("/p/b0")); // b0 is now the most recently used
    await sw.fetchEvent(nav("/p/fresh")); // pushes one entry out

    const urls = await sw.urls("lb-abc123-runtime");
    expect(urls).toHaveLength(50);
    expect(urls).toContain(`${ORIGIN}/p/b0`);
    expect(urls).not.toContain(`${ORIGIN}/p/b1`); // the actual LRU went instead
  });

  it("caps the static cache", async () => {
    const sw = await boot();
    for (let i = 0; i < 200; i++) await sw.fetchEvent(req(`/_next/static/chunks/c${i}.js`));

    const urls = await sw.urls("lb-abc123-static");
    expect(urls).toHaveLength(150);
    expect(urls).toContain(`${ORIGIN}/_next/static/chunks/c199.js`);
  });

  it("keeps a burst of concurrent asset writes within the cap", async () => {
    const sw = await boot();
    await Promise.all(
      Array.from({ length: 200 }, (_, i) => sw.fetchEvent(req(`/_next/static/chunks/d${i}.js`))),
    );
    expect(await sw.urls("lb-abc123-static")).toHaveLength(150);
  });

  it("never trims or writes to lb-saved", async () => {
    const sw = await boot();
    const saved = await sw.caches.open("lb-saved");
    for (let i = 0; i < 80; i++) await saved.put(nav(`/p/saved${i}`), new Response(`saved ${i}`));
    for (let i = 0; i < 120; i++) await sw.fetchEvent(nav(`/p/browse${i}`));

    expect(await sw.urls("lb-saved")).toHaveLength(80);
  });

  it("keeps /offline out of reach of the trim", async () => {
    const sw = await boot();
    for (let i = 0; i < 120; i++) await sw.fetchEvent(nav(`/p/e${i}`));

    expect(await sw.urls("lb-abc123-precache")).toContain(`${ORIGIN}/offline`);
  });
});

describe("sw.js offline fallbacks", () => {
  it("serves a saved article when the network is down and the runtime cache missed", async () => {
    const sw = await boot();
    (await sw.caches.open("lb-saved")).put(nav("/p/saved"), new Response("saved article"));
    for (let i = 0; i < 60; i++) await sw.fetchEvent(nav(`/p/f${i}`)); // overflow the runtime cache

    sw.setOffline(true);
    const res = await sw.fetchEvent(nav("/p/saved"));
    expect(await res!.text()).toBe("saved article");
  });

  it("has the scripts and styles that /offline and the header need", async () => {
    const sw = await boot();
    sw.setOffline(true);
    for (const path of ["/_next/static/chunks/off-1.js?dpl=x_1", "/_next/static/chunks/off-2.css", "/amr-network.css", "/amr-network.js"]) {
      expect(await (await sw.fetchEvent(req(path)))!.text()).toContain(`precached ${path}`);
    }
    sw.setOffline(false);
    expect(await (await sw.fetchEvent(req("/amr-network.css")))!.text()).toContain("network");
  });

  it("still serves /offline for an unknown page after heavy browsing", async () => {
    const sw = await boot();
    for (let i = 0; i < 120; i++) await sw.fetchEvent(nav(`/p/g${i}`));

    sw.setOffline(true);
    const res = await sw.fetchEvent(nav("/p/never-seen"));
    expect(await res!.text()).toContain("precached /offline");
  });

  it("prefers the runtime copy of a page it has seen", async () => {
    const sw = await boot();
    await sw.fetchEvent(nav("/p/recent"));
    sw.setOffline(true);
    const res = await sw.fetchEvent(nav("/p/recent"));
    expect(await res!.text()).toBe(`network ${ORIGIN}/p/recent`);
  });
});

describe("sw.js request filtering", () => {
  it("passes through private paths, token URLs, search terms and authenticated requests", async () => {
    const sw = await boot();
    const passthrough = [
      req("/p/one", { method: "POST", mode: "navigate" }),
      req("https://cdn.example.com/font.woff2"),
      req("/api/search"),
      nav("/admin/articles"),
      nav("/review"),
      nav("/review/secret-draft"),
      nav("/%72eview/secret-draft"),
      nav("/?review=secret-draft"),
      nav("/p/one?token=secret"),
      nav("/search?q=private"),
      req("/_next/static/chunks/a.js?token=secret"),
      { ...nav("/p/one"), cache: "no-store" as const },
      { ...nav("/p/one"), headers: new Headers({ Authorization: "Bearer test" }) },
      { ...nav("/p/one"), headers: new Headers({ "Cache-Control": "no-store" }) },
    ];
    for (const r of passthrough) expect(await sw.fetchEvent(r)).toBeNull();
    expect(await sw.caches.keys()).toEqual(["lb-abc123-precache"]);
  });

  it("does not read an old review entry when offline", async () => {
    const sw = await boot();
    const review = nav("/review/draft-token");
    await (await sw.caches.open("lb-abc123-runtime")).put(review, new Response("old draft"));
    sw.setOffline(true);
    expect(await sw.fetchEvent(review)).toBeNull();
  });

  it("keeps cache-first access to versioned public chunks", async () => {
    const sw = await boot();
    const js = req("/_next/static/chunks/main.js?dpl=dpl_abc");
    await sw.fetchEvent(js);
    sw.setOffline(true);
    expect(await (await sw.fetchEvent(js))!.text()).toContain("network");
  });

  it.each([
    ["cache-control", "Private, max-age=600"],
    ["cache-control", "public, NO-STORE"],
    ["cache-control", "no-cache"],
    ["vary", "*"],
    ["content-range", "bytes 0-31/128"],
  ])("never stores a response with %s set to %s", async (name, value) => {
    const sw = await boot();
    sw.setHeaders({ [name]: value });
    expect((await sw.fetchEvent(nav("/p/doc")))!.status).toBe(200);
    await sw.fetchEvent(req("/_next/static/chunks/app.js"));
    expect(await sw.caches.keys()).toEqual(["lb-abc123-precache"]);
  });

  it("never caches redirected destinations under their public-looking source URLs", async () => {
    const sw = await boot();
    sw.setRedirected();
    await sw.fetchEvent(nav("/p/alias"));
    expect(await sw.caches.keys()).toEqual(["lb-abc123-precache"]);
  });

  it.each([401, 403, 404, 410])("retires only an affected runtime path after HTTP %i", async (status) => {
    const sw = await boot();
    const post = nav("/p/removed");
    await sw.fetchEvent(post);
    await sw.fetchEvent(nav("/p/other"));
    const runtime = await sw.caches.open("lb-abc123-runtime");
    await runtime.put(nav("/p/removed?utm_source=old"), new Response("old"));
    const saved = await sw.caches.open("lb-saved");
    await saved.put(post, new Response("my saved edition"));
    sw.setStatus(status);
    expect((await sw.fetchEvent(post))!.status).toBe(status);
    expect(await sw.urls("lb-abc123-runtime")).toEqual([`${ORIGIN}/p/other`]);
    expect(await (await saved.match(post))!.text()).toBe("my saved edition");
  });

  it("does not surface an automatic copy after a page turns private", async () => {
    const sw = await boot();
    const post = nav("/p/now-private");
    await sw.fetchEvent(post);
    sw.setHeaders({ "Cache-Control": "private, no-store" });
    await sw.fetchEvent(post);
    sw.setOffline(true);
    expect(await (await sw.fetchEvent(post))!.text()).toContain("precached /offline");
  });

  it("keeps a working offline copy after a temporary outage", async () => {
    const sw = await boot();
    const post = nav("/p/unchanged");
    await sw.fetchEvent(post);
    sw.setStatus(503);
    expect((await sw.fetchEvent(post))!.status).toBe(503);
    sw.setOffline(true);
    expect(await (await sw.fetchEvent(post))!.text()).toContain("network");
  });

  it("does not cache non-ok responses", async () => {
    const sw = await boot();
    sw.setStatus(404);
    await sw.fetchEvent(nav("/p/gone"));
    await sw.fetchEvent(req("/_next/static/chunks/missing.js"));

    expect(await sw.caches.keys()).toEqual(["lb-abc123-precache"]);
  });
});
