// Whether the site's automatic work is getting done. Each check reads what the
// work leaves behind, such as a row, a date or a run on GitHub, instead of trusting
// that a schedule exists. `judge` is pure; the readings come from health-read.ts.
import { checkEnv } from "@/lib/env";
import { articleState, thoughtState, type Timed } from "./status";
import { count, dateLabel, agoLabel, utcDay } from "./time";
import { findGaps, type Point } from "./views";

export type Verdict = "ok" | "warn" | "bad" | "off" | "unknown";
export type Area = "readers" | "publishing" | "email" | "linkedin" | "help" | "core";

export interface Check {
  id: string;
  area: Area;
  title: string;
  verdict: Verdict;
  /** One sentence on how things stand. */
  says: string;
  /** What it means for readers, or how it was found out. */
  why?: string;
  /** What to do about it, one step per line. */
  fix?: string[];
  link?: { href: string; label: string; external?: boolean };
  /** Another check with the same cause. The overview then names only that one. */
  because?: string;
}

/** A run of one of the repository's scheduled jobs. */
export interface JobRun { at: string; result: string | null; status: string; url: string }

/** Settings as present or absent. Values never leave the server. */
export type Settings = Record<string, boolean>;

export interface Readings {
  now: number;
  settings: Settings;
  /** Milliseconds for one small read, or null when the database did not answer. */
  database: number | null;
  /** Visits per day over the days the table holds, up to yesterday; null when unreadable. */
  views: Point[] | null;
  oldestView: string | null;
  scheduledArticles: Timed[] | null;
  scheduledThoughts: Timed[] | null;
  subscribers: { confirmed: number; waiting: number } | null;
  digest: { sent_at: string; status: string; recipient_count: number } | null | undefined;
  liveArticles: number | null;
  withoutEmbedding: number | null;
  /** Articles that went live in the last 48 hours and are not on LinkedIn. */
  linkedinWaiting: number | null;
  linkedinEver: number | null;
  /** Null when a job never ran, undefined when GitHub did not say. */
  jobs: { linkedin?: JobRun | null; recordings?: JobRun | null };
}

/** Reads the settings the features depend on, as yes or no. */
export function readSettings(env: Record<string, string | undefined> = process.env): Settings {
  const has = (...names: string[]) => names.every((n) => !!env[n]);
  return {
    service: has("SUPABASE_SERVICE_ROLE_KEY"),
    cron: has("CRON_SECRET"),
    email: has("RESEND_API_KEY"),
    embed: has("EMBED_FN_URL", "EMBED_FN_SECRET"),
    ai: !!(env.SUMMARY_API_KEY || env.OPENCLAW_API_KEY),
    ingest: has("ARTICLES_API_KEY"),
    core: checkEnv(env).missing.length === 0,
  };
}

const HOUR = 3_600_000, DAY = 24 * HOUR;
const VERCEL = "https://vercel.com/dashboard";
const REPO = "https://github.com/amrelharony/amr-blog";
const CRON_FIX = [
  "In Vercel, open the project's Settings, then Environment Variables, and add CRON_SECRET with a long random value.",
  "In GitHub, add the same value as a repository secret, also named CRON_SECRET.",
  "Deploy again. The next run then shows up here.",
];

/** The clean-up drops visits older than 60 days each time it runs, so the oldest row left tells when it last did. */
export function lastSweep(oldestView: string | null, now: number): { ran: "lately" | "never" | "since"; at?: string } {
  if (!oldestView) return { ran: "never" };
  const last = Date.parse(`${oldestView}T00:00:00Z`) + 60 * DAY;
  return last >= now - 4 * DAY ? { ran: "lately" } : { ran: "since", at: utcDay(last) };
}

function job(run: JobRun | null | undefined, every: number, now: number): { verdict: Verdict; says: string } {
  if (run === undefined) return { verdict: "unknown", says: "GitHub did not answer, so the last run can't be shown." };
  if (!run) return { verdict: "warn", says: "It has never run." };
  const ago = agoLabel(run.at, now);
  if (run.status !== "completed") return { verdict: "ok", says: `Running now, started ${ago}.` };
  if (run.result !== "success") return { verdict: "bad", says: `The last run, ${ago}, ${run.result === "failure" ? "failed" : run.result === "cancelled" ? "was cancelled" : run.result === "timed_out" ? "ran out of time" : "did not finish"}.` };
  if (now - Date.parse(run.at) > every * 3 + 6 * HOUR) return { verdict: "warn", says: `The last run went well, but that was ${ago}.` };
  return { verdict: "ok", says: `The last run, ${ago}, went well.` };
}

export function judge(r: Readings): Check[] {
  const { now, settings: s } = r;
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);

  // ── What readers meet ──
  add(r.database == null
    ? { id: "database", area: "core", title: "Database", verdict: "bad", says: "The database did not answer.", why: "Articles still show from saved copies for about an hour, then pages start to fail.", link: { href: "https://supabase.com/dashboard", label: "Open Supabase", external: true } }
    : { id: "database", area: "core", title: "Database", verdict: r.database > 3000 ? "warn" : "ok", says: `Answers in ${r.database < 1000 ? `${Math.round(r.database)} milliseconds` : `${(r.database / 1000).toFixed(1)} seconds`}.` });
  if (!s.core) add({ id: "core", area: "core", title: "Site settings", verdict: "bad", says: "A setting that the whole site depends on is missing.", fix: [`Add what is missing in Vercel: ${checkEnv().missing.join(", ") || "see the deployment's log"}.`], link: { href: VERCEL, label: "Open Vercel", external: true } });

  if (!s.service || !r.views) {
    add({ id: "views", area: "readers", title: "Counting visits", verdict: "unknown", says: s.service ? "The visits could not be read just now." : "Visits per day can't be read without the service key.", ...(!s.service && { fix: ["Add SUPABASE_SERVICE_ROLE_KEY in Vercel. It is in Supabase, under Settings, API Keys."], link: { href: VERCEL, label: "Open Vercel", external: true } }) });
  } else {
    const gaps = findGaps(r.views), last = gaps.at(-1);
    const latest = r.views.at(-1);
    const going = !!last && !!latest && last.to === latest.day;
    const recent = !!last && now - Date.parse(last.to) < 30 * DAY;
    const lost = last && `${count(last.days, "day")} without a single visit, from ${dateLabel(last.from)} to ${dateLabel(last.to)}`;
    add(going
      ? { id: "views", area: "readers", title: "Counting visits", verdict: "bad", says: `No visit has been counted since ${dateLabel(last!.from)}.`, why: "The site gets visits every day, so the counting has stopped, not the reading. Visits missed now can't be filled in later.", fix: ["Open an article in a private window and check whether its view count rises.", "If it does not, look for errors about increment_article_views in Supabase, under Logs."], link: { href: "https://supabase.com/dashboard", label: "Open Supabase", external: true } }
      : last
        ? { id: "views", area: "readers", title: "Counting visits", verdict: recent ? "warn" : "ok", says: `Counting works today. There were ${lost}.`, why: "Visits in those days were not recorded and can't be recovered. Comparisons in the analytics leave those days out." }
        : { id: "views", area: "readers", title: "Counting visits", verdict: "ok", says: latest ? `${count(latest.views, "visit")} counted yesterday, and none of the last ${r.views.length} days is missing.` : "Nothing counted yet." });
  }

  // ── Publishing ──
  const sweep = r.views ? lastSweep(r.oldestView, now) : null;
  const late = r.scheduledArticles?.filter((a) => articleState(a, now) === "overdue").length ?? 0;
  const coming = (r.scheduledArticles?.length ?? 0) - late;
  const queue = coming ? `${count(coming, "article")} ${coming === 1 ? "is" : "are"} waiting for ${coming === 1 ? "its" : "their"} time.` : "Nothing is scheduled right now.";
  if (late) {
    add({ id: "schedule", area: "publishing", title: "Scheduled publishing", verdict: "bad", says: `${count(late, "scheduled article")} should be live by now and ${late === 1 ? "is" : "are"} not.`, why: "The job that publishes scheduled articles is not getting through.", fix: s.cron ? ["Open the last run of the hourly job on GitHub and look at the step called “Run scheduled-publish”."] : CRON_FIX, link: { href: "/admin/articles?status=scheduled", label: "See the articles" } });
  } else if (!s.cron) {
    add({ id: "schedule", area: "publishing", title: "Scheduled publishing", verdict: "bad", says: "Scheduled articles will not go live by themselves.", why: "The job that publishes them is refused, because the site has no CRON_SECRET to check it against.", fix: CRON_FIX, link: { href: VERCEL, label: "Open Vercel", external: true } });
  } else if (sweep?.ran === "since") {
    add({ id: "schedule", area: "publishing", title: "Scheduled publishing", verdict: "bad", says: `The hourly job has not got through since ${dateLabel(sweep.at)} at the latest.`, why: "Each run also deletes visits older than 60 days, and older ones are still there. Until it runs, scheduled articles stay hidden and subscribers get no notice of them.", fix: ["Check that CRON_SECRET has the same value in Vercel and in GitHub.", "Then start “Publish Scheduled Posts to LinkedIn” by hand on GitHub and look at its last step."], link: { href: `${REPO}/actions/workflows/publish-linkedin.yml`, label: "Open the job on GitHub", external: true } });
  } else {
    add({ id: "schedule", area: "publishing", title: "Scheduled publishing", verdict: r.scheduledArticles ? "ok" : "unknown", says: sweep ? `The job that publishes on time is running. ${queue}` : queue });
  }
  const stuck = r.scheduledThoughts?.filter((t) => thoughtState(t, now) === "stuck").length ?? 0;
  if (stuck) add({ id: "thoughts", area: "publishing", title: "Scheduled thoughts", verdict: "warn", says: `${count(stuck, "thought")} ${stuck === 1 ? "was" : "were"} scheduled by the old console and never went out.`, why: "Thoughts scheduled from now on go out on time.", link: { href: "/admin/thoughts?show=stuck", label: "Publish or schedule again" } });

  // ── LinkedIn ──
  const li = job(r.jobs.linkedin, HOUR * 2, now);
  add({
    id: "linkedin", area: "linkedin", title: "Posting to LinkedIn", verdict: li.verdict,
    says: `${li.says}${r.linkedinWaiting ? ` ${count(r.linkedinWaiting, "article")} of the last two days ${r.linkedinWaiting === 1 ? "is" : "are"} not on LinkedIn.` : ""}`,
    why: li.verdict === "bad" ? "A LinkedIn sign-in runs out after about 60 days. The usual cure is a new token." : r.linkedinEver ? `${count(r.linkedinEver, "article")} posted so far. The job looks for new ones every hour.` : undefined,
    ...(li.verdict === "bad" && { fix: ["Open the failed run and read its last lines.", "If LinkedIn refused the sign-in, make a new token and save it in GitHub as the secret LINKEDIN_ACCESS_TOKEN."] }),
    link: { href: r.jobs.linkedin?.url ?? `${REPO}/actions/workflows/publish-linkedin.yml`, label: li.verdict === "bad" ? "Open the failed run" : "Open the job on GitHub", external: true },
  });

  // ── Email ──
  const people = r.subscribers ? `${count(r.subscribers.confirmed, "confirmed subscriber")}` : "";
  add(!s.email
    ? { id: "email", area: "email", title: "Sending email", verdict: "bad", says: "The site can't send any email.", why: `The newsletter, the notice of a new article, replies to comments and the message that confirms a new subscriber all need it.${r.subscribers?.waiting ? ` ${count(r.subscribers.waiting, "person", "people")} signed up and never confirmed.` : ""}`, fix: ["Add RESEND_API_KEY in Vercel. The key comes from resend.com.", "Deploy again."], link: { href: VERCEL, label: "Open Vercel", external: true } }
    : { id: "email", area: "email", title: "Sending email", verdict: "ok", says: `Email is set up. ${people ? `${people}${r.subscribers!.waiting ? `, ${r.subscribers!.waiting} still to confirm` : ""}.` : ""}`.trim() });
  if (r.digest !== undefined) {
    const d = r.digest, half = !!d && (d.status === "in_progress" || d.status === "pending") && now - Date.parse(d.sent_at) > 2 * HOUR;
    const last = d ? `The last one went out ${dateLabel(d.sent_at)}, to ${count(d.recipient_count, "reader")}.` : "None has been sent yet.";
    const alone = s.cron && s.email;
    add({
      id: "digest", area: "email", title: "Newsletter", verdict: half || !alone ? "warn" : "ok",
      says: half ? `The newsletter of ${dateLabel(d!.sent_at)} stopped part of the way.` : alone ? last : "The newsletter will not go out by itself.",
      why: half ? "Sending again carries on where it stopped." : alone ? "It goes out on the 1st and the 15th when there is something new." : `${s.email ? "The one on the 1st and the 15th needs CRON_SECRET. Sending it by hand works without." : "It needs email to be set up first."} ${last}`,
      link: { href: "/admin/newsletter", label: "Open the newsletter" },
      ...(!half && !alone && { because: s.email ? "schedule" : "email" }),
    });
  }

  // ── Voice, search by meaning, and help from AI ──
  const rec = job(r.jobs.recordings, 6 * HOUR, now);
  add({ id: "recordings", area: "help", title: "Recording articles", ...rec, why: "New and edited articles are read aloud and saved every six hours. Without a recording, a page uses the device's own voice.", link: { href: r.jobs.recordings?.url ?? `${REPO}/actions/workflows/record-articles.yml`, label: "Open the job on GitHub", external: true } });
  if (r.withoutEmbedding != null) {
    const n = r.withoutEmbedding;
    add({ id: "embeddings", area: "help", title: "Related articles", verdict: !s.embed ? "warn" : n > 5 ? "warn" : "ok", says: n ? `${count(n, "live article")} can't be matched by meaning yet.` : s.embed ? "Every live article can be matched by meaning." : "New articles won't be matched by meaning.", why: s.embed ? "Saving an article prepares it." : `${n ? "" : "The articles you have are all prepared. "}New ones are matched by their tags only, until EMBED_FN_URL and EMBED_FN_SECRET are set in Vercel.` });
  }
  add(s.ai
    ? { id: "ai", area: "help", title: "Ask Amr and writing help", verdict: "ok", says: "The key for the AI service is set." }
    : { id: "ai", area: "help", title: "Ask Amr and writing help", verdict: "warn", says: "The key for the AI service is not set.", why: "Visitors can't ask questions, and the editor can't suggest tags or a summary.", fix: ["Add OPENCLAW_API_KEY in Vercel."], link: { href: VERCEL, label: "Open Vercel", external: true } });
  return checks;
}

export const AREAS: { key: Area; title: string }[] = [
  { key: "core", title: "The site itself" },
  { key: "readers", title: "Readers" },
  { key: "publishing", title: "Publishing on time" },
  { key: "linkedin", title: "LinkedIn" },
  { key: "email", title: "Email" },
  { key: "help", title: "Voice, matching and AI" },
];

const RANK: Record<Verdict, number> = { bad: 0, warn: 1, unknown: 2, off: 3, ok: 4 };
export const worstFirst = (checks: Check[]) => [...checks].sort((a, b) => RANK[a.verdict] - RANK[b.verdict]);
export const troubles = (checks: Check[]) => checks.filter((c) => c.verdict === "bad" || c.verdict === "warn");
