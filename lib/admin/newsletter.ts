// When the next newsletter goes, to whom, or what keeps it from going. Pure: the page
// reads the facts, and lib/newsletter/send.ts does the sending.
import type { IconName } from "@/components/admin/Icon";
import type { Tone } from "@/components/admin/kit";
import { agoLabel, count } from "./time";

/** One sending, as the log keeps it. `sent_at` is when it was last worked on. */
export interface Run {
  id: string;
  sent_at: string;
  status: string;
  article_count: number;
  recipient_count: number;
  batch_remaining: number;
}

const HOUR = 3_600_000;

/** vercel.json starts the newsletter at 09:00 UTC on the 1st and the 15th. */
export function nextRun(now: number): number {
  const d = new Date(now), y = d.getUTCFullYear(), m = d.getUTCMonth();
  return [Date.UTC(y, m, 1, 9), Date.UTC(y, m, 15, 9), Date.UTC(y, m + 1, 1, 9)].find((t) => t > now)!;
}

/** "Friday 1 January at about 11:00", in the reader's own time zone; UTC is named, since it stands in until that zone is known. The host starts such jobs within the hour. */
export function runLabel(at: number, zone = "UTC"): string {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone }).format(at).replace(",", "");
  return `${part({ weekday: "long", day: "numeric", month: "long" })} at about ${part({ hour: "2-digit", minute: "2-digit" })}${zone === "UTC" ? " UTC" : ""}`;
}

/** `stopped`: a round ended and readers are left. `cut`: it died in a round, so nobody knows who of that round got it. `closed`: ended here before everyone was written to. */
export type RunState = "sent" | "sending" | "stopped" | "cut" | "closed";

/** A run that has been at it for two hours has died; the sender takes it over from then on. */
export const DEAD_AFTER_MS = 2 * HOUR;

type Row = Pick<Run, "status" | "recipient_count" | "batch_remaining"> & { sent_at: string | null };

export function runState(run: Omit<Row, "recipient_count">, now: number): RunState {
  if (run.status === "pending") return "stopped";
  if (run.status !== "in_progress") return run.batch_remaining ? "closed" : "sent";
  return run.sent_at && now - Date.parse(run.sent_at) < DEAD_AFTER_MS ? "sending" : "cut";
}

/** The email service knows for a day whom it wrote to, and doesn't do it twice. */
const remembered = (run: { sent_at: string | null }, now: number) => !!run.sent_at && now - Date.parse(run.sent_at) < 24 * HOUR;

export const RUN_LOOK: Record<RunState, { tone: Tone; icon: IconName }> = {
  sent: { tone: "ok", icon: "live" },
  sending: { tone: "info", icon: "send" },
  stopped: { tone: "warn", icon: "warn" },
  cut: { tone: "warn", icon: "warn" },
  closed: { tone: "off", icon: "minus" },
};

/** How a sending ended, for the lists of what went out. */
export function runSays(run: Omit<Row, "recipient_count">, now: number): string {
  return { sent: "Sent", sending: "Being sent now", stopped: `Stopped, ${run.batch_remaining.toLocaleString("en")} to go`, cut: "Cut off", closed: "Closed early" }[runState(run, now)];
}

export interface Facts {
  email: boolean;
  cron: boolean;
  /** Confirmed readers who chose twice a month. */
  readers: number;
  /** Confirmed readers who chose an email for each article; the newsletter leaves them out. */
  instant: number;
  waiting: number;
  /** Articles that would go in: those of an unfinished run, or else the new ones. */
  articles: number;
  /** One run reaches this many. */
  batch: number;
  runs: Run[];
}

export interface Need { id: string; done: boolean; label: string; says?: string; href?: string; link?: string }

export interface Outlook {
  kind: "sending" | "stopped" | "blocked" | "idle" | "hand" | "ready";
  tone: "ok" | "warn" | "bad" | "info";
  icon: IconName;
  title: string;
  says: string;
  /** What has to be in place, when more than one thing is missing. */
  needs?: Need[];
  /** What the main button does. `to` is how many readers are left to reach, `after` how many were done before. */
  send?: { does: "send" | "carry"; to: number; after: number };
  /** What is asked before carrying on. */
  ask?: { title: string; body: string };
  /** The run that can be ended here without writing to anyone, and whether readers would miss it by that. */
  close?: { id: string; missed: boolean };
  link?: { href: string; label: string };
}

/** What happens next, in one state. */
export function outlook(f: Facts, now: number, zone = "UTC"): Outlook {
  const at = nextRun(now), when = runLabel(at, zone), soon = agoLabel(at, now, zone);
  const readers = count(f.readers, "reader"), articles = count(f.articles, "new article");
  const open = f.runs.find((r) => ["sending", "stopped", "cut"].includes(runState(r, now)));

  if (open && runState(open, now) === "sending") {
    return { kind: "sending", tone: "info", icon: "send", title: "A newsletter is being sent right now", says: `It goes to ${count(open.recipient_count, "reader")}. If it stopped by accident, it can be carried on from here two hours after it began.` };
  }
  if (open) return unfinished(open, f, now, zone);

  const needs: Need[] = [
    { id: "email", done: f.email, label: f.email ? "Email is set up" : "Set up email", says: "The site sends through resend.com and needs a key from there.", href: "/admin/health#email", link: "What to do" },
    { id: "cron", done: f.cron, label: f.cron ? "It goes out by itself" : "Let it go out by itself", says: "Without CRON_SECRET it only goes when you send it by hand.", href: "/admin/health#schedule", link: "What to do" },
    {
      id: "readers", done: f.readers > 0, label: f.readers ? `${readers} confirmed` : "A first reader",
      says: f.waiting ? `${count(f.waiting, "person", "people")} signed up and never confirmed.` : f.instant ? `${count(f.instant, "reader")} chose an email for each article instead.` : "Nobody has signed up yet.",
      ...(f.waiting || f.instant ? { href: f.waiting ? "/admin/subscribers?show=waiting" : "/admin/subscribers", link: f.waiting === 1 && !f.instant ? "See who" : "See them" } : {}),
    },
    { id: "articles", done: f.articles > 0, label: f.articles ? `${articles} to send` : "A new article", says: f.runs.length ? "Nothing has come out since the last newsletter." : "Only articles of the last two weeks go into the first newsletter, and there is none.", href: "/admin/write", link: "Write one" },
  ];
  const missing = needs.filter((n) => !n.done);
  const list = missing.length > 1 ? { needs } : {};

  if (!f.email) {
    return { kind: "blocked", tone: "warn", icon: "warn", title: "The newsletter can’t go out yet", says: missing.length > 1 ? `${["Two", "Three", "Four"][missing.length - 2]} things are missing, each with its own step.` : `${articles} and ${readers} are ready, but the site can’t send email.`, ...list, ...(missing.length === 1 && { link: { href: "/admin/health#email", label: "How to set up email" } }) };
  }
  if (!f.readers) {
    const r = needs[2];
    return { kind: "blocked", tone: "warn", icon: "people", title: "Nobody gets the newsletter yet", says: missing.length > 1 ? "It goes to people who signed up and confirmed their address." : r.says!, ...list, ...(missing.length === 1 && r.href && { link: { href: r.href, label: r.link! } }) };
  }
  if (!f.articles) {
    return {
      kind: "idle", tone: "info", icon: "clock", title: "Nothing new to send yet",
      says: f.cron ? `The next date is ${when}, ${soon}. An article that comes out before then goes to ${readers}. Without one, that date is skipped.` : `An article that comes out from now on can go to ${readers}.`,
      ...list, ...(missing.length === 1 && { link: { href: "/admin/write", label: "Write an article" } }),
    };
  }
  const send = { does: "send" as const, to: f.readers, after: 0 };
  if (!f.cron) return { kind: "hand", tone: "warn", icon: "warn", title: "Ready, but it won’t go out by itself", says: `${articles} for ${readers}. The dates on the 1st and the 15th need CRON_SECRET; sending by hand works without it.`, send, link: { href: "/admin/health#schedule", label: "How to set it up" } };
  return {
    kind: "ready", tone: "ok", icon: "mail", title: `The next one goes out on ${when}`,
    says: `${soon.charAt(0).toUpperCase()}${soon.slice(1)}, with ${articles}, to ${readers}.${f.readers > f.batch ? ` It reaches ${f.batch} at a time: the other ${(f.readers - f.batch).toLocaleString("en")} wait until you carry on here.` : ""}`,
    send,
  };
}

/** A run that stopped, or was cut off, with readers left or not known. */
function unfinished(run: Run, f: Facts, now: number, zone: string): Outlook {
  const cut = runState(run, now) === "cut", left = run.batch_remaining, after = Math.max(0, run.recipient_count - left), ago = agoLabel(run.sent_at, now, zone);
  const base = { kind: "stopped" as const, tone: "warn" as const, icon: "warn" as const, title: cut ? "The newsletter was cut off" : `The newsletter still has ${count(left, "reader")} to reach` };
  const what = !cut ? (after ? `${count(after, "reader")} got it ${ago}, then it stopped.` : `Nobody got it yet: the email service refused it ${ago}.`)
    : !left ? `It happened ${ago}, and it is not known which of the ${count(run.recipient_count, "reader")} got it.`
      : `It happened ${ago}, in ${after ? "the middle of a round" : "its first round"}, and it is not known who ${after ? "of that round " : ""}got it.`;
  // Nothing to write, or nobody to write to: the sender would give up and block the newsletter for two hours.
  if (!left || !f.articles || !f.readers) {
    const why = !left ? "" : f.articles ? " Nobody gets the newsletter now, so it can’t go on." : " None of its articles is live now, so it can’t go on.";
    return { ...base, says: `${what}${why} Close it, and the next one can go out.`, close: { id: run.id, missed: false } };
  }
  const close = cut ? { close: { id: run.id, missed: true } } : {};
  if (!f.email) return { ...base, says: `${what} To carry on, email has to be set up first.`, link: { href: "/admin/health#email", label: "How to set up email" }, ...close };
  return {
    ...base, ...close, says: what, send: { does: "carry", to: left, after },
    ask: {
      title: after ? `Send it to the other ${count(left, "reader")}?` : `Send it to ${count(left, "reader")}?`,
      body: after ? `It goes on where it stopped. ${cut ? "Someone may get it twice or miss it." : "If people joined or left the list since then, someone may get it twice or miss it."}`
        : !cut ? "Nobody has got it yet, so it starts with the first reader."
          : remembered(run, now) ? "It starts again with the first reader. The email service leaves out whoever got it already." : "It starts again with the first reader, so some may get it a second time.",
    },
  };
}

/** What the sender answers after each round. */
export interface Answer { ok?: boolean; error?: string; skipped?: boolean; reason?: string; articles?: number; sent?: number; totalSubscribers?: number; remaining?: number }

export interface Tale { tone: "ok" | "warn" | "bad" | "info"; title: string; says?: string }

/** Why nothing was sent, in plain words. */
export function skippedSays(reason: string | undefined): string {
  if (reason === "No new articles") return "Nothing was sent, because no article has come out since the last one.";
  if (reason === "No confirmed subscribers") return "Nothing was sent, because no confirmed reader chose the newsletter.";
  if (reason === "Another send in progress") return "Nothing was sent, because a newsletter is on its way already.";
  return `Nothing was sent.${reason ? ` The reason given: ${reason}.` : ""}`;
}

/** Why sending failed, in plain words. `status` is 0 when no answer came. */
export function failureSays(status: number, error?: string): string {
  if (!status) return "No answer came back. The connection may have dropped.";
  if (status === 401) return "You are signed out. Sign in again and come back to this page.";
  if (status === 504 || status === 408) return "It took too long and was stopped by the server.";
  if (error?.includes("RESEND_API_KEY")) return "Email isn’t set up on the site.";
  if (error?.includes("SUPABASE_SERVICE_ROLE_KEY")) return "The site lacks its service key.";
  if (error?.startsWith("RPC ")) return "The database did not do its part. Site health may say more.";
  return error ? error.replace(/[^.!?]$/, "$&.") : `The server answered with error ${status}.`;
}

/** A round that broke off after `sent` readers in earlier rounds. The log, not this, says how far it got. `left`: how many the sender says still wait. */
export function brokeSays(status: number, error: string | undefined, sent: number, left = 0): Tale {
  const look = "“What went out” on this page shows how far it got.";
  // The email service turned the whole round away, and the sender kept everyone's place.
  if (status === 502 && left) return sent
    ? { tone: "warn", title: `Sent to ${count(sent, "reader")}, then the email service took no more`, says: `${count(left, "reader")} still to go. Nobody was skipped, so carry on once it works again.` }
    : { tone: "bad", title: "No email went out", says: "The email service did not take any. Nobody was skipped, so carry on once it works again. A test to yourself shows whether it does." };
  // The sender writes its log last. By then the emails are out.
  if (/update_bulletin_log|end of JSON/.test(error ?? "")) return { tone: "warn", title: "This round went out, but its end was not confirmed", says: look };
  // Refused at the door: this round sent nothing.
  if (status === 401 || /not configured/.test(error ?? "")) return { tone: "bad", title: sent ? `Sent to ${count(sent, "reader")}, then it was refused` : "Nothing was sent", says: failureSays(status, error) };
  return { tone: "bad", title: sent ? `Sent to ${count(sent, "reader")}, then it broke off` : "The sending broke off", says: `${failureSays(status, error)} ${look}` };
}

/** The end of a sending: `tried` readers in this session, of whom `sent` were written to, and `left` still to go. */
export function endSays(r: { sent: number; tried: number; left: number }): Tale {
  const failed = Math.max(0, r.tried - r.sent);
  const later = r.left ? ` ${count(r.left, "reader")} still to go: carry on when you are ready.` : "";
  if (!r.tried) return { tone: "ok", title: "It is finished", says: "Nobody who was still to get it is on the list now." };
  if (!r.sent) return { tone: "bad", title: "Not one email went out", says: `The mail service refused all ${r.tried.toLocaleString("en")}. Send a test to yourself to see whether it works at all.${later}` };
  return {
    tone: failed || r.left ? "warn" : "ok",
    title: `Sent to ${count(r.sent, "reader")}`,
    says: `${failed ? `${count(failed, "address", "addresses")} did not take it and won’t be tried again.` : ""}${later}`.trim() || undefined,
  };
}

/**
 * What became of the email about one article after it was told to go on: its row before and
 * after. Null while it is being sent. `sent_at` moves as soon as somebody takes the row up.
 */
export function noticeSays(before: Row, after: Row): Tale | null {
  if (after.sent_at === before.sent_at) return { tone: "bad", title: "Nothing was sent this time. Try again in a few minutes." };
  if (after.status === "in_progress") return null;
  const left = after.batch_remaining, went = Math.max(0, (before.batch_remaining || after.recipient_count) - left);
  if (!went) return left ? { tone: "bad", title: `No email went out: the email service did not take any. ${count(left, "reader")} still to go.` } : { tone: "info", title: "Nobody asks for an email about each new article now, so none was sent." };
  return left ? { tone: "warn", title: `Sent to ${count(went, "reader")}. ${left.toLocaleString("en")} still to go.` } : { tone: "ok", title: `Sent to ${count(went, "reader")}.` };
}

/** What is asked before the email about one article goes on after it was cut off. */
export const againSays = (row: { sent_at: string | null }, now: number) =>
  `It was cut off, so it is not known who got it. ${remembered(row, now) ? "The email service leaves out whoever got it already." : "Those who did may get it a second time."}`;
