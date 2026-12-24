import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import "./newsletter.css";
import Next from "./Next";
import Letter from "./Letter";
import Inside, { type Entry } from "./Inside";
import Past, { type Notice as ArticleMail } from "./Past";
import Again from "@/components/admin/Again";
import { Card, Notice, PageHead } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { readSettings } from "@/lib/admin/health";
import { serviceOrNull } from "@/lib/admin/health-read";
import { type Facts, type Run } from "@/lib/admin/newsletter";
import { BATCH } from "@/lib/newsletter/send";
import { FROM, previewBulletin } from "@/lib/newsletter/preview";

export const metadata: Metadata = { title: "Newsletter" };
export const dynamic = "force-dynamic";

const KEPT = 50;
const orError = <T,>(p: PromiseLike<T>): Promise<T | Error> => Promise.resolve(p).then((v) => v, (e) => (e instanceof Error ? e : new Error(String(e))));

/** What was sent so far. An error must not look like an empty history: that would invite a second sending. */
async function pastRuns(sb: SupabaseClient): Promise<Run[]> {
  const { data, error } = await sb.rpc("get_recent_bulletins", { p_limit: KEPT });
  if (error) throw new Error(error.message);
  return (data ?? []) as Run[];
}

async function articleMails(service: SupabaseClient): Promise<ArticleMail[]> {
  // A finished one that went to nobody is no email: nobody had asked, or the article was live before.
  const { data, error } = await service.from("article_notification_log").select("id,status,recipient_count,batch_remaining,created_at,sent_at,article:longform_articles(id,title,published)").or("status.neq.sent,recipient_count.gt.0").order("created_at", { ascending: false }).limit(KEPT);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ArticleMail[];
}

export default async function NewsletterPage() {
  await requireAdmin();
  const sb = await createClient();
  const service = serviceOrNull(), settings = readSettings();
  const people = () => sb.from("newsletter_subscribers").select("id", { count: "exact", head: true }).is("unsubscribed_at", null);
  const [runs, letter, mails, instant, waiting] = await Promise.all([
    orError(pastRuns(sb)),
    service ? orError(previewBulletin()) : null,
    service ? orError(articleMails(service)) : null,
    people().eq("confirmed", true).eq("frequency", "instant").then((r) => r.count ?? 0),
    people().or("confirmed.is.null,confirmed.eq.false").then((r) => r.count ?? 0),
  ]);
  const shown = letter instanceof Error ? null : letter;
  const past = runs instanceof Error ? [] : runs;
  const last = past.find((r) => r.status === "sent"), now = new Date().getTime();

  // The letter knows its articles by address only; the console needs their ids to open them.
  const slugs = shown?.articles.map((a) => a.slug) ?? [];
  const { data: named } = slugs.length ? await sb.from("longform_articles").select("id,slug").in("slug", slugs.slice(0, 200)) : { data: [] };
  const ids = new Map(((named ?? []) as { id: string; slug: string }[]).map((n) => [n.slug, n.id]));
  const entries: Entry[] = shown?.articles.map((a) => ({ id: ids.get(a.slug) ?? null, title: a.title, at: a.created_at, bare: !a.excerpt?.trim() })) ?? [];

  const facts: Facts | null = shown && !(runs instanceof Error) ? {
    email: settings.email, cron: settings.cron, readers: shown.subscriberCount, instant, waiting,
    articles: shown.example ? 0 : shown.articles.length, batch: BATCH, runs: past,
  } : null;

  return (
    <>
      <PageHead title="Newsletter" sub="The new articles in one email, on the 1st and the 15th of each month." />
      <div className="adm-stack">
        {facts ? <Next facts={facts} subject={shown!.subject} first={!last} loaded={now} /> : (
          <Notice tone="bad" title={service ? "What comes next could not be read" : "The newsletter needs the site’s service key"} action={<Again>Try again</Again>}>
            {service ? `Nothing can be sent from here until it can. The database said: ${((runs instanceof Error ? runs : letter) as Error).message.slice(0, 200)}` : "Only that key may read who gets it. Add SUPABASE_SERVICE_ROLE_KEY in Vercel; it is in Supabase, under Settings, API Keys."}
          </Notice>
        )}
        <div className="nl">
          <div className="adm-stack">
            {shown && entries.length > 0 && <Inside entries={entries} example={shown.example} since={last ? shown.since : past.length ? undefined : null} />}
            {!(runs instanceof Error) && <Past runs={past} mails={mails instanceof Error ? null : mails} instant={instant} email={settings.email} most={KEPT} loaded={now} />}
          </div>
          {shown?.html ? <Letter html={shown.html} subject={shown.subject} from={FROM} example={shown.example} email={settings.email} /> : shown && (
            <Card title="The email"><p className="adm-row-s">It can be shown once the first article is live.</p></Card>
          )}
        </div>
      </div>
    </>
  );
}
