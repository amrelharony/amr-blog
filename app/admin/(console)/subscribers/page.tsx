import type { Metadata } from "next";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import "./subscribers.css";
import People from "./People";
import Domains, { type Blocked } from "./Domains";
import Again from "@/components/admin/Again";
import Icon from "@/components/admin/Icon";
import Trend from "@/components/admin/Trend";
import { Card, Empty, Notice, PageHead, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { readSettings } from "@/lib/admin/health";
import { firstShow, growth, tally, type Person, type Show, type Tally } from "@/lib/admin/subscribers";
import { count } from "@/lib/admin/time";

export const metadata: Metadata = { title: "Subscribers" };
export const dynamic = "force-dynamic";

const PAGE = 1000;

/** Every row, a thousand at a time. Fails as a whole: part of a list must not pass for all of it. */
async function every<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

const orError = <T,>(p: Promise<T>): Promise<T | Error> => p.catch((e) => (e instanceof Error ? e : new Error(String(e))));

/** When the confirmation last went out again from here, by person. */
async function askedAgain(sb: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await sb.from("activity_log").select("entity_id,created_at").eq("entity_type", "subscriber").eq("action", "send").order("created_at", { ascending: true }).limit(PAGE);
  return Object.fromEntries(((data ?? []) as { entity_id: string | null; created_at: string }[]).filter((r) => r.entity_id).map((r) => [r.entity_id, r.created_at]));
}

/** Where the list stands, in a sentence. */
function standsSay(t: Tally, chart: boolean): string {
  const waiting = t.waiting && `${count(t.waiting, "person", "people")} signed up and never confirmed`;
  if (!t.all) return "Nobody has signed up yet.";
  if (!t.on) return `Nobody gets your emails yet.${waiting ? ` ${waiting}.` : ""}`;
  // Beside the chart stands how many get the emails, so the sentence says the rest.
  if (chart) return `${count(t.all, "person", "people")} signed up so far.${t.waiting ? ` ${t.waiting.toLocaleString("en")} of them never confirmed.` : ""}`;
  return `${count(t.on, "person gets", "people get")} your emails.${waiting ? ` ${waiting}.` : ""}`;
}

export default async function SubscribersPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  await requireAdmin();
  const sb = await createClient();
  const [people, domains, asked, { show }] = await Promise.all([
    orError(every<Person>((a, b) => sb.from("newsletter_subscribers").select("id,email,job_title,created_at,confirmed,unsubscribed_at,frequency").order("created_at", { ascending: false }).order("id").range(a, b))),
    orError(every<Blocked>((a, b) => sb.from("blocked_email_domains").select("id,domain").order("domain").range(a, b))),
    askedAgain(sb),
    searchParams,
  ]);

  const list = people instanceof Error ? null : people;
  const t = tally(list ?? []);
  const line = list && growth(list, new Date().getTime());
  const start: Show = show === "on" || show === "waiting" || show === "left" || show === "all" ? show : firstShow(t);
  const share = t.on ? (t.instant / t.on) * 100 : 0;

  return (
    <>
      <PageHead title="Subscribers" sub={list ? standsSay(t, !!line) : undefined} />
      <div className="adm-stack">
        {list && line && (
          <Card title="The last 90 days" className="su-grow">
            <div className="su-now">
              <p className="su-big"><b>{t.on.toLocaleString("en")}</b> get your emails</p>
              <p>{count(line.joined, "person", "people")} joined in these 90 days{line.left ? `, and ${line.left.toLocaleString("en")} left` : ", and nobody left"}.</p>
              <div className="su-split">
                <i style={{ background: `linear-gradient(90deg, var(--chart) ${share}%, var(--card) ${share}% calc(${share}% + 2px), var(--chart2) calc(${share}% + 2px))` }} />
                <span><i />Every new article at once <b>{t.instant.toLocaleString("en")}</b></span>
                <span className="two"><i />Newsletter, twice a month <b>{t.digest.toLocaleString("en")}</b></span>
              </div>
            </div>
            <Trend points={line.points} unit="reader" name="People who get your emails, last 90 days" height={210} />
          </Card>
        )}
        {!list && (
          <Notice tone="bad" title="The list could not be loaded in full" action={<Again>Try again</Again>}>
            So that nobody is missed, it is not shown in part. The database said: {(people as Error).message}
          </Notice>
        )}
        <div className="su">
          {list && (list.length
            ? (
              <div className="adm-stack">
                <People people={list} tally={t} start={start} asked={asked} email={readSettings().email} />
                {!line && <p className="su-foot">Readers sign up <a className="adm-link" href="/#:~:text=Biweekly%20Digest" target="_blank" rel="noopener">at the side of the front page</a>. What they get is under <Link className="adm-link" href="/admin/newsletter">Newsletter</Link>.</p>}
              </div>
            )
            : (
              <Card>
                <Empty icon="people" title="The first reader will appear here" action={<a className={btn()} href="/#:~:text=Biweekly%20Digest" target="_blank" rel="noopener"><Icon name="out" size={18} />See the sign-up form</a>}>
                  Readers sign up at the side of the front page, with a work address and their job. They then confirm by email.
                </Empty>
              </Card>
            ))}
          <Domains blocked={domains instanceof Error ? null : domains} people={list ?? []} />
        </div>
      </div>
    </>
  );
}
