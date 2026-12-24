import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/log", () => ({ logEvent: () => {} }));

const article = (n: number) => ({ title: `Article ${n}`, slug: `article-${n}`, excerpt: "An excerpt", cover_image: null, created_at: "2026-12-20T09:00:00Z", tags: ["Banking"] });
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
let asked: string[] = [];
let mails: { from: string; to: string[]; subject: string; html: string }[] = [];

/** The database and the mail service, with `articles` that came out since the last newsletter, or since `stopped` began. */
function world(articles: unknown[], stopped?: { id: string; recipient_count: number; batch_remaining: number; articles_since: string }) {
  asked = [];
  const answers: Record<string, unknown> = {
    claim_pending_bulletin: stopped ? [stopped] : [], get_bulletin_articles: articles,
    get_bulletin_subscribers: [{ email: "reader@bank.example", unsubscribe_token: "PREVIEW", job_title: null }],
    create_bulletin_log: "log1", update_bulletin_log: true,
  };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: { body: string }) => {
    if (url.startsWith("https://api.resend.com/")) {
      mails.push(JSON.parse(init.body));
      return json({ id: "e" });
    }
    const name = url.split("/rpc/")[1], params = init?.body ? JSON.parse(init.body) : {};
    if (name === "get_bulletin_articles") asked.push(params.p_since);
    if (name === "get_last_bulletin") return json(params.p_status === "sent" ? [{ sent_at: "2026-12-15T09:00:00Z" }] : params.p_status === "pending" && stopped ? [stopped] : []);
    if (name in answers) return json(answers[name]);
    if (url.includes("/longform_articles?")) return json([article(9)]);
    throw new Error(`Nobody answers ${url}`);
  }));
}

beforeEach(() => {
  mails = [];
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  vi.stubEnv("RESEND_API_KEY", "key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([1, 3])("shows what the sender really sends, with %i new", async (n) => {
  world(Array.from({ length: n }, (_, i) => article(i)));
  const { FROM, previewBulletin } = await import("@/lib/newsletter/preview");
  const { runBulletinSend } = await import("@/lib/newsletter/send");
  const shown = await previewBulletin();
  expect(mails).toEqual([]);
  expect(await runBulletinSend()).toMatchObject({ status: 200, result: { ok: true, sent: 1 } });
  // The reader's token is the preview's here, so the two emails have to be the same to the letter.
  expect(mails).toEqual([{ from: FROM, to: ["reader@bank.example"], subject: shown.subject, html: shown.html }]);
  expect(shown).toMatchObject({ example: false, subscriberCount: 1, since: "2026-12-15T09:00:00Z" });
});

it("holds the articles of a newsletter that stopped halfway, as carrying on does", async () => {
  world([article(1)], { id: "log0", recipient_count: 1, batch_remaining: 1, articles_since: "2026-12-01T09:00:00Z" });
  const { previewBulletin } = await import("@/lib/newsletter/preview");
  const { runBulletinSend } = await import("@/lib/newsletter/send");
  const shown = await previewBulletin();
  await runBulletinSend();
  expect(asked).toEqual(["2026-12-01T09:00:00Z", "2026-12-01T09:00:00Z"]);
  expect(mails).toMatchObject([{ subject: shown.subject, html: shown.html }]);
});

it("says so when it shows the latest articles in place of new ones", async () => {
  world([]);
  const { previewBulletin } = await import("@/lib/newsletter/preview");
  const shown = await previewBulletin();
  expect(shown.example).toBe(true);
  expect(shown.html).toContain("This is an example.");
  expect(shown.articles.map((a) => a.slug)).toEqual(["article-9"]);
});
