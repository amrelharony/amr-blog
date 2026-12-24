// Whether the site's automatic work is getting done. Each check reads what the
// work leaves behind, such as a row, a date or a run on GitHub, instead of trusting
// that a schedule exists. `judge` is pure; the readings come from health-read.ts.
import { checkEnv } from "@/lib/env";
import { runState } from "./newsletter";
import { articleState, thoughtState, type Timed } from "./status";
import { count, dateLabel, agoLabel, utcDay } from "./time";
import { findGaps, type Gap, type Point } from "./views";

export type Verdict = "ok" | "warn" | "bad" | "off" | "unknown";
export type Area = "readers" | "publishing" | "email" | "linkedin" | "help" | "core";

export interface Check {
  id: string;
  area: Area;
  title: string;
  verdict: Verdict;
  /** Instead of the verdict's own word, where less is known than that word says. */
  word?: string;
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

/** A run of one of the repository's scheduled jobs, or of one step in it. */
export interface JobRun { at: string; result: string | null; status: string; url: string }

/** The steps of publish-linkedin.yml that do its two jobs, by the names they carry there. */
export const STEPS = { post: "Publish due posts to LinkedIn", sweep: "Run scheduled-publish + notification sweep" };

/** Settings as present or absent. Values never leave the server. */
export type Settings = Record<string, boolean>;

export interface Readings {
  now: number;
  settings: Settings;
  /** Milliseconds for one small read, or null when the database did not answer. */
  database: number | null;
  /** Visits per day over the days the table holds, up to yesterday; null when unreadable. */
  views: Point[] | null;
  /** Visits since midnight UTC. */
  today: number;
  oldestView: string | null;
  scheduledArticles: Timed[] | null;
  scheduledThoughts: Timed[] | null;
  subscribers: { confirmed: number; waiting: number } | null;
  /** The newest newsletter, null when there is none, undefined when that can't be read. */
  digest: { sent_at: string; status: string; recipient_count: number; batch_remaining: number } | null | undefined;
  withoutEmbedding: number | null;
  /** The titles of the newest of those, a few of them. */
  unmatched?: string[];
  /** When the live articles of the last week that are not on LinkedIn were due. */
  linkedinMissing: string[] | null;
  /**
   * Null when a job never ran, undefined when GitHub did not say. One job on GitHub does two
   * things, each in a step of its own: it posts to LinkedIn, and `sweep` publishes articles.
   */
  jobs: { linkedin?: JobRun | null; sweep?: JobRun | null; recordings?: JobRun | null };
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
const VERCEL = { href: "https://vercel.com/dashboard", label: "Open Vercel", external: true };
const SUPABASE = { href: "https://supabase.com/dashboard", label: "Open Supabase", external: true };
const WORKFLOWS = "https://github.com/amrelharony/amr-blog/actions/workflows";
const POSTS = `${WORKFLOWS}/publish-linkedin.yml`;
const DEPLOY = "Deploy again.";
const CRON_FIX = [
  "In Vercel, open the project’s Settings, then Environment Variables, and add CRON_SECRET with a long random value.",
  "In GitHub, open the repository’s Settings, then Secrets and variables, Actions, and add the same value there, also named CRON_SECRET.",
  "Deploy again. The next run then shows up here.",
];
const SWEEP_FIX = [
  `Open the failed run on GitHub. The step “${STEPS.sweep}” says what went wrong.`,
  "If it is about CRON_SECRET, save the same value in Vercel and among the repository’s secrets in GitHub, then deploy again.",
  "Start the job there by hand with “Run workflow”.",
];
const BY_HAND = "Start the job by hand on GitHub, with “Run workflow”.";

/** The clean-up drops visits older than 60 days each time it runs, so the oldest row left tells when it last did. */
export function lastSweep(oldestView: string | null, now: number): { ran: "lately" | "never" | "since"; at?: string } {
  if (!oldestView) return { ran: "never" };
  const last = Date.parse(`${oldestView}T00:00:00Z`) + 60 * DAY;
  return last >= now - 4 * DAY ? { ran: "lately" } : { ran: "since", at: utcDay(last) };
}

const ENDED: Record<string, string> = { failure: "failed", cancelled: "was cancelled", timed_out: "ran out of time", skipped: "stopped before it came to this" };

const ended = (run: JobRun) => ENDED[run.result ?? ""] ?? "did not finish";

/** GitHub starts scheduled jobs when it has room, often hours late, so a job is overdue only after a day. */
function job(run: JobRun | null | undefined, now: number): { verdict: Verdict; says: string; overdue?: boolean } {
  if (run === undefined) return { verdict: "unknown", says: "GitHub did not answer, so the last run can’t be shown." };
  if (!run) return { verdict: "warn", says: "It has never run." };
  const ago = agoLabel(run.at, now);
  if (run.status !== "completed") return { verdict: "ok", says: `Running now, started ${ago}.` };
  if (run.result !== "success") return { verdict: "bad", says: `The last run, ${ago}, ${ended(run)}.` };
  if (now - Date.parse(run.at) > DAY) return { verdict: "warn", says: `The last run went well, but that was ${ago}.`, overdue: true };
  return { verdict: "ok", says: `The last run, ${ago}, went well.` };
}

const dueAt = (a: Timed) => Date.parse(a.scheduled_at!);
const spell = (g: Gap) => (g.days === 1 ? dateLabel(g.from) : `${dateLabel(g.from)} to ${dateLabel(g.to)}`);

export function judge(r: Readings): Check[] {
  const { now, settings: s } = r;
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);
  const down = r.database == null && { because: "database" };

  // ── What readers meet ──
  add(r.database == null
    ? { id: "database", area: "core", title: "Database", verdict: "bad", says: "It did not answer.", why: "Pages that are saved keep showing. Other articles, search and comments don’t work until it answers.", link: SUPABASE }
    : { id: "database", area: "core", title: "Database", verdict: r.database > 3000 ? "warn" : "ok", says: `Answers in ${r.database < 1000 ? `${Math.round(r.database)} milliseconds` : `${(r.database / 1000).toFixed(1)} seconds`}.` });
  if (!s.core) add({ id: "core", area: "core", title: "Site settings", verdict: "bad", says: "A setting that the whole site depends on is missing.", fix: [`Add what is missing in Vercel: ${checkEnv().missing.join(", ") || "see the deployment’s log"}.`, DEPLOY], link: VERCEL });

  const views = (c: Omit<Check, "id" | "area" | "title">) => add({ id: "views", area: "readers", title: "Counting visits", ...c, ...(!r.views && down) });
  if (!s.service) {
    views({ verdict: "warn", says: "Visits are counted, but the console can’t read them without the site’s service key.", fix: ["Add SUPABASE_SERVICE_ROLE_KEY in Vercel. It is in Supabase, under Settings, API Keys.", DEPLOY], link: VERCEL });
  } else if (!r.views) {
    views({ verdict: "unknown", says: "The visits could not be read just now." });
  } else {
    const gaps = findGaps(r.views), last = gaps.at(-1), latest = r.views.at(-1);
    const lost = gaps.reduce((n, g) => n + g.days, 0);
    if (last && last.to === latest?.day) {
      const span = last.days === 1 ? `on ${spell(last)}` : `from ${spell(last)}`;
      const gone = "Missed visits can’t be filled in later. Comparisons in the analytics leave such days out.";
      views(r.today ? { verdict: "warn", says: `Counting works again today. Nothing was counted ${span}.`, why: gone }
        // A single day can pass by itself. From two on, it has stopped.
        : { verdict: last.days === 1 ? "warn" : "bad", says: last.days === 1 ? `No visit was counted ${span}.` : `No visit has been counted since ${dateLabel(last.from)}.`,
          why: `The site usually has some every day, so ${last.days === 1 ? "the counting may have" : "the counting has"} stopped. ${gone}`,
          fix: ["Open an article in a private window and check whether its view count rises.", "If it does not, look for errors about increment_article_views in Supabase, under Logs."], link: SUPABASE });
    } else if (last) {
      const some = gaps.slice(-3).map(spell).join(", ");
      views({ verdict: "ok", says: `Counting works. ${count(lost, "day")} of the last ${r.views.length} ${lost === 1 ? "is" : "are"} missing: ${gaps.length > 3 ? "most recently " : ""}${some}.`, why: lost === 1 ? "Visits on that day were not recorded and can’t be recovered. Comparisons in the analytics leave it out." : "Visits in those days were not recorded and can’t be recovered. Comparisons in the analytics leave them out." });
    } else {
      views({ verdict: "ok", says: latest && r.oldestView ? `${count(latest.views, "visit")} counted on ${dateLabel(latest.day)}${r.views.length > 1 ? `, and none of the last ${r.views.length} days is missing` : ""}.` : "No visit has been counted yet." });
    }
  }

  // ── Publishing ──
  const run = r.jobs.sweep;
  const cleaned = r.views ? lastSweep(r.oldestView, now) : null;
  const late = r.scheduledArticles?.filter((a) => articleState(a, now) === "overdue") ?? [];
  const due = r.scheduledArticles?.filter((a) => dueAt(a) <= now).length ?? 0, ahead = (r.scheduledArticles?.length ?? 0) - due;
  const queue = [
    due > 0 && `${count(due, "article")} ${due === 1 ? "is due and goes" : "are due and go"} live with the next run.`,
    ahead > 0 && `${count(ahead, "article")} ${ahead === 1 ? "is waiting for its" : "are waiting for their"} time.`,
  ].filter(Boolean).join(" ") || "Nothing is scheduled right now.";
  const openRun = { href: run?.url ?? POSTS, label: run ? run.result === "success" ? "Open the last run" : "Open the failed run" : "Open the job on GitHub", external: true };
  const openJob = { href: POSTS, label: "Open the job on GitHub", external: true };
  const list = { href: "/admin/articles?status=scheduled", label: "See the articles" };
  const schedule = (c: Omit<Check, "id" | "area" | "title">) => add({ id: "schedule", area: "publishing", title: "Scheduled publishing", ...c, ...(!r.scheduledArticles && down) });
  if (late.length) {
    const one = late.length === 1, first = Math.min(...late.map(dueAt)), waited = now - first;
    const says = `${count(late.length, "scheduled article")} should be live by now and ${one ? "is" : "are"} not.`;
    const yourself = `If ${one ? "it" : "they"} can’t wait, publish ${one ? "it" : "them"} yourself from the list of articles.`;
    if (!s.cron) schedule({ verdict: "bad", says, why: "The job that publishes scheduled articles is refused, because the site has no CRON_SECRET to check it against.", fix: CRON_FIX, link: VERCEL });
    else if (run === undefined) schedule({ verdict: waited < 8 * HOUR ? "warn" : "bad", says, why: "GitHub did not answer, so it can’t be told whether the job that publishes scheduled articles has run since.", link: openJob });
    else if (run && Date.parse(run.at) > first) {
      schedule(run.result === "success"
        ? { verdict: "bad", says, why: `The job that publishes scheduled articles has run since, ${agoLabel(run.at, now)}, and reported no trouble.`, fix: [`Open that run on GitHub and read what the step “${STEPS.sweep}” says.`, yourself], link: openRun }
        : { verdict: "bad", says, why: `The job that publishes scheduled articles came by ${agoLabel(run.at, now)} and could not do it.`, fix: [...SWEEP_FIX, yourself], link: openRun });
    } else if (run && run.result !== "success") schedule({ verdict: "bad", says, why: `The last run of the job that publishes scheduled articles, ${agoLabel(run.at, now)}, ${ended(run)}. The next one may go the same way.`, fix: [...SWEEP_FIX, yourself], link: openRun });
    else if (run && waited < 8 * HOUR) schedule({ verdict: "warn", says: `${count(late.length, "scheduled article")} ${one ? "is" : "are"} waiting for the next run of the job. The last one was ${agoLabel(run.at, now)}, and GitHub often starts it late.`, why: yourself, link: list });
    else schedule({ verdict: "bad", says, why: run ? `The job that publishes scheduled articles last ran ${agoLabel(run.at, now)}, before ${one ? "its" : "their"} time.` : "The job that publishes scheduled articles has never run.", fix: [BY_HAND, yourself], link: openJob });
  } else if (!s.cron) {
    schedule({ verdict: "bad", says: "Scheduled articles can go live late, and subscribers get no notice of them.", why: "The job that publishes on time is refused, because the site has no CRON_SECRET to check it against.", fix: CRON_FIX, link: VERCEL });
  } else if (cleaned?.ran === "since") {
    schedule({ verdict: "bad", says: `The job that publishes scheduled articles has not got through since ${dateLabel(cleaned.at)} at the latest.`, why: "Each run also deletes visits older than 60 days, and older ones are still there. Until it gets through, scheduled articles can go live late, and subscribers get no notice of them.", fix: ["Check that CRON_SECRET has the same value in Vercel and in GitHub, and deploy again if you change it.", BY_HAND, `Open that run and read what the step “${STEPS.sweep}” says.`], link: openJob });
  } else if (!r.scheduledArticles) {
    schedule({ verdict: "unknown", says: "The scheduled articles could not be read just now." });
  } else if (run === undefined) {
    schedule({ verdict: "unknown", says: `GitHub did not answer, so the last run of the job that publishes on time can’t be shown. ${queue}` });
  } else if (run?.result === "success") {
    const { overdue } = job(run, now);
    schedule({
      verdict: overdue ? "warn" : "ok", says: `The job that publishes on time last got through ${agoLabel(run.at, now)}. ${queue}`,
      why: "GitHub starts it every few hours, so an article can go live some hours after its time.",
      ...(overdue && { fix: [BY_HAND], link: openJob, because: "linkedin" }), // the same run
    });
  } else {
    // The site's own run every three days (vercel.json) does the same work. The step that posts to
    // LinkedIn can put an article live too, but tells no subscriber.
    const failed = run ? `failed ${agoLabel(run.at, now)}` : "has never run";
    schedule({
      ...(cleaned?.ran === "lately" ? { verdict: "warn", says: `Scheduled articles can go live up to three days late, because the job that publishes them on time ${failed}.` } : { verdict: "bad", says: `The job that publishes scheduled articles ${failed}.` }),
      fix: run ? SWEEP_FIX : [BY_HAND], link: openRun,
    });
  }
  const stuck = r.scheduledThoughts?.filter((t) => thoughtState(t, now) === "stuck").length ?? 0;
  if (stuck) add({ id: "thoughts", area: "publishing", title: "Scheduled thoughts", verdict: "warn", says: `${count(stuck, "thought")} ${stuck === 1 ? "was" : "were"} scheduled by the old console and never went out.`, why: "Thoughts scheduled from now on go out on time.", link: { href: "/admin/thoughts?show=stuck", label: "Publish or schedule again" } });

  // ── LinkedIn ──
  const li = r.jobs.linkedin, posting = job(li, now);
  // What a finished run left out it may never take: the job passes over what is too old when it
  // comes by. Without a run to go by, two days is longer than it ever looks back.
  const missing = r.linkedinMissing ?? [], limit = li ? Date.parse(li.at) : now - 2 * DAY;
  const passed = missing.filter((at) => Date.parse(at) < limit).length, waiting = missing.length - passed;
  const absent = (n: number, of: string) => (n ? ` ${count(n, "article")} of ${of} ${n === 1 ? "is" : "are"} not on LinkedIn.` : "");
  const TOKEN = "If LinkedIn refused the sign-in, make a new token and save it in GitHub as the secret LINKEDIN_ACCESS_TOKEN.";
  const linkedin = (c: Omit<Check, "id" | "area" | "title">) => add({ id: "linkedin", area: "linkedin", title: "Posting to LinkedIn", ...c });
  if (li && posting.verdict === "bad") {
    const token = li.result === "failure";
    linkedin({ verdict: "bad", says: posting.says + absent(passed, "the last week"), why: token ? "A LinkedIn sign-in runs out after about 60 days. The usual cure is a new token." : undefined, fix: [`Open the failed run and read what the step “${STEPS.post}” says.`, ...(token ? [TOKEN] : [])], link: { href: li.url, label: "Open the failed run", external: true } });
  } else if (passed) {
    const one = passed === 1;
    linkedin({
      verdict: "warn", says: `${absent(passed, "the last week").trim()} ${li ? `The job has run since, ${agoLabel(li.at, now)}, and left ${one ? "it" : "them"} out.` : posting.says}`,
      why: "The job passes over an article whose date is too far back when it comes by. That happens after failed or late runs, and to an article that was given an earlier date.",
      fix: ["Look at the job’s earlier runs on GitHub. A failed one says why.", TOKEN, `Share the ${one ? "article" : "articles"} yourself, with the LinkedIn button on ${one ? "its page" : "their pages"}.`], link: openJob,
    });
  } else {
    linkedin({
      verdict: posting.verdict, says: posting.says + (li ? waiting ? ` ${count(waiting, "new article")} ${waiting === 1 ? "waits" : "wait"} for the next one.` : "" : absent(waiting, "the last two days")),
      why: posting.verdict === "ok" ? "A LinkedIn sign-in that has run out shows only when there is something to post." : undefined,
      ...(posting.overdue && { fix: [BY_HAND] }), link: li && !posting.overdue ? { href: li.url, label: "Open the last run", external: true } : openJob,
    });
  }

  // ── Email ──
  const d = r.digest, people = r.subscribers;
  const state = d && runState(d, now), cut = state === "cut", open = cut || state === "stopped";
  // The sending code leaves a newsletter open, with everyone still to go, when the mail service takes none of it.
  const refused = state === "stopped" && d!.recipient_count > 0 && d!.batch_remaining >= d!.recipient_count;
  const test = { href: "/admin/newsletter", label: "Send yourself a test" };
  const signed = people && `${count(people.confirmed, "confirmed subscriber")}${people.waiting ? `, ${people.waiting.toLocaleString("en")} still to confirm` : ""}.`;
  const email = (c: Omit<Check, "id" | "area" | "title">) => add({ id: "email", area: "email", title: "Sending email", ...c });
  if (!s.email) email({ verdict: "bad", says: "The site can’t send any email.", why: `The newsletter, the notice of a new article, replies to comments and the message that confirms a new subscriber all need it.${people?.waiting ? ` ${count(people.waiting, "person", "people")} signed up and never confirmed.` : ""}`, fix: ["Add RESEND_API_KEY in Vercel. The key comes from resend.com.", DEPLOY], link: VERCEL });
  else if (refused) email({ verdict: "warn", says: "The mail service did not accept the last newsletter.", why: "Nobody has received it yet.", fix: ["On resend.com, check that the key works and that the limit for emails is not used up.", "If you make a new key, save it in Vercel as RESEND_API_KEY and deploy again.", "Send yourself a test. When it arrives, send the newsletter again."], link: test });
  else email({ verdict: "ok", word: "Set up", says: "A key for sending email is set. Whether it works shows only when something is sent.", why: signed || undefined, link: test });
  if (d === undefined) {
    add({ id: "digest", area: "email", title: "Newsletter", verdict: "unknown", says: "The past newsletters could not be read just now.", ...down });
  } else {
    const alone = s.cron && s.email;
    const last = d ? `The last one was made for ${count(d.recipient_count, "reader")} on ${dateLabel(d.sent_at)}.` : "None has been sent yet.";
    add({
      id: "digest", area: "email", title: "Newsletter", verdict: open || !alone ? "warn" : "ok", ...(alone && !d && { word: "Set up" }),
      says: refused ? `The newsletter of ${dateLabel(d!.sent_at)} has not reached anyone.` : cut ? `The newsletter of ${dateLabel(d!.sent_at)} was cut off, and it is not known who ${d!.batch_remaining < d!.recipient_count ? "of its last round " : ""}got it.` : open ? `The newsletter of ${dateLabel(d!.sent_at)} stopped part of the way.` : alone ? last : "The newsletter will not go out by itself.",
      why: cut ? "Its own page says how to go on." : open ? "Sending again carries on where it stopped." : alone ? "It goes out on the 1st and the 15th when there is something new." : `${s.email ? "The one on the 1st and the 15th needs CRON_SECRET. Sending it by hand works without." : "It needs email to be set up first."} ${last}`,
      link: { href: "/admin/newsletter", label: "Open the newsletter" },
      ...(refused || !s.email ? { because: "email" } : !open && !alone && { because: "schedule" }),
    });
  }

  // ── Voice, search by meaning, and help from AI ──
  const rec = job(r.jobs.recordings, now);
  add({ id: "recordings", area: "help", title: "Recording articles", verdict: rec.verdict, says: rec.says, ...(rec.verdict === "bad" ? { fix: ["Open the failed run and read its last lines.", BY_HAND] } : rec.overdue && { fix: [BY_HAND] }), why: `${rec.verdict === "bad" ? "" : "New articles are read aloud within about six hours. A change to an older one can take up to ten days. "}Without a recording, a page uses the device’s own voice.`, link: { href: r.jobs.recordings?.url ?? `${WORKFLOWS}/record-articles.yml`, label: rec.verdict === "bad" ? "Open the failed run" : r.jobs.recordings ? "Open the last run" : "Open the job on GitHub", external: true } });
  if (r.withoutEmbedding == null) {
    add({ id: "embeddings", area: "help", title: "Related articles", verdict: "unknown", says: "How many articles can be matched by meaning could not be read just now.", ...down });
  } else {
    const n = r.withoutEmbedding, some = (r.unmatched ?? []).map((t) => `“${t}”`).join(", ");
    add({ id: "embeddings", area: "help", title: "Related articles", verdict: !s.embed || n > 5 ? "warn" : "ok", says: n ? `${count(n, "live article")} can’t be matched by meaning yet.` : s.embed ? "Every live article can be matched by meaning." : "New articles won’t be matched by meaning.", why: s.embed ? "Saving an article prepares it." : `${n ? "" : "The articles you have are all prepared. "}New ones are matched by their tags only.`, ...(s.embed && some && { fix: [`Open ${n === 1 ? "this article" : "these articles"} and press Update once: ${some}.${n > r.unmatched!.length ? " The next ones then show up here." : ""}`] }), ...(!s.embed && { fix: ["Add EMBED_FN_URL and EMBED_FN_SECRET in Vercel. Step 2 of docs/upgrade-rollout.md in the repository says where they come from.", DEPLOY], link: VERCEL }) });
  }
  add(s.ai
    ? { id: "ai", area: "help", title: "Ask Amr and writing help", verdict: "ok", word: "Set up", says: "A key for the AI service is set. Whether it works shows only when it is used." }
    : { id: "ai", area: "help", title: "Ask Amr and writing help", verdict: "warn", says: "The key for the AI service is not set.", why: "Visitors can’t ask questions, and the editor can’t suggest tags or a summary.", fix: ["Add OPENCLAW_API_KEY in Vercel.", DEPLOY], link: VERCEL });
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

export const troubles = (checks: Check[]) => checks.filter((c) => c.verdict === "bad" || c.verdict === "warn");
/** What could not be found out, either way. */
export const unsure = (checks: Check[]) => checks.filter((c) => c.verdict === "unknown");

/** All checks in one heading and a line under it. What can't be told counts for neither side. */
export function summary(checks: Check[]): { verdict: Verdict; title: string; says: string } {
  const named = (list: Check[], before = "") => (list.length ? `${before}${list.map((c) => c.title).join(", ")}.` : "");
  const wrong = checks.filter((c) => c.verdict === "bad"), look = checks.filter((c) => c.verdict === "warn"), dark = unsure(checks);
  const says = [named(wrong), named(look, wrong.length ? "Worth a look: " : ""), named(dark, "Could not be checked just now: ")].filter(Boolean).join(" ");
  if (wrong.length) return { verdict: "bad", title: `${wrong.length} of ${checks.length} things ${wrong.length === 1 ? "is" : "are"} not working`, says };
  if (look.length) return { verdict: "warn", title: `${count(look.length, "thing")} ${look.length === 1 ? "is" : "are"} worth a look`, says };
  if (dark.length) return { verdict: "unknown", title: "Nothing is broken as far as can be told", says };
  return { verdict: "ok", title: "Everything is in order", says: "Each automatic job has done its work, and every key it needs is set." };
}
