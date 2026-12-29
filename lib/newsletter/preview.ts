// The next newsletter as readers would get it, for the console: shown on its page and
// sent as a test. Nothing here sends to readers or writes to bulletin_log.
import { bulletinHTML, rpc, rpcAll, type BulletinArticle, type Subscriber } from "./send";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://fintechbilinguals.amrelharony.com";
// The same words as in lib/newsletter/send.ts; preview.test.ts holds the two together.
export const FROM = "Amr Elharony <noreply@updates.amrelharony.com>";
export const bulletinSubject = (articles: number) => `${articles} New Article${articles !== 1 ? "s" : ""} — Fintech Bilinguals Digest`;

export interface BulletinPreview {
  html: string;
  subject: string;
  /** The articles in the letter, in its order. */
  articles: BulletinArticle[];
  subscriberCount: number;
  /** The letter holds what came out after this. */
  since: string;
  /** Nothing is new, so the letter shows the latest articles instead and says so. */
  example: boolean;
}

/** The next newsletter as readers would get it, for the admin preview and the test (no send, no log). */
export async function previewBulletin(): Promise<BulletinPreview> {
  const latest = (status: string) => rpc<{ sent_at: string; articles_since: string }[]>("get_last_bulletin", { p_status: status }).then((rows) => (Array.isArray(rows) ? rows[0] : undefined));
  const [last, stopped, running] = await Promise.all([latest("sent"), latest("pending"), latest("in_progress")]);
  // A run that is not finished goes on with its own articles.
  const since = (stopped ?? running)?.articles_since ?? last?.sent_at ?? new Date(Date.now() - 14 * 86400000).toISOString();
  const [fresh, subscribers] = await Promise.all([
    rpc<BulletinArticle[]>("get_bulletin_articles", { p_since: since }),
    rpcAll<Subscriber>("get_bulletin_subscribers"),
  ]);
  let articles = Array.isArray(fresh) ? fresh : [];
  const example = articles.length === 0;
  if (example) articles = await latestArticles(5);
  // The link in it belongs to nobody, so pressing it can't unsubscribe a reader.
  const unsubUrl = `${SITE}/api/newsletter/unsubscribe?token=PREVIEW`;
  const quiet = last ? "since the last newsletter" : "in the last two weeks";
  const note = example ? `This is an example. Nothing new has come out ${quiet}, so it shows the latest articles.` : undefined;
  return {
    html: articles.length ? bulletinHTML(articles, unsubUrl, note) : "",
    subject: bulletinSubject(articles.length),
    articles,
    subscriberCount: Array.isArray(subscribers) ? subscribers.length : 0,
    since,
    example,
  };
}

async function latestArticles(limit: number): Promise<BulletinArticle[]> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/longform_articles?select=title,slug,excerpt,cover_image,created_at,tags&published=eq.true&order=created_at.desc&limit=${limit}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Reading the latest articles failed: ${res.status}`);
  return res.json() as Promise<BulletinArticle[]>;
}
