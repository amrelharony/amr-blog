"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import When, { useNow } from "@/components/admin/When";
import { useConsole } from "@/components/admin/Console";
import { Button, Card, Empty, Status } from "@/components/admin/kit";
import { RUN_LOOK, againSays, failureSays, noticeSays, runSays, runState, type Run, type Tale } from "@/lib/admin/newsletter";
import { count } from "@/lib/admin/time";

/** The email about one new article, to those who chose to hear of each one. */
export interface Notice { id: string; status: string; recipient_count: number; batch_remaining: number; created_at: string; sent_at: string | null; article: { id: string; title: string; published: boolean } | null }

const LOOK_MS = 2500, LOOKS = 30;

/** Looks at the row until the sending is over; the server answers before it begins. */
async function follow(m: Notice): Promise<Tale> {
  for (let i = 0; i < LOOKS; i++) {
    await new Promise((on) => setTimeout(on, LOOK_MS));
    const row = (await fetch(`/api/admin/newsletter?notice=${m.id}`).then((r) => (r.ok ? r.json() : null), () => null)) as Notice | null;
    const told = row && noticeSays(m, row);
    // Untouched at first only means that nobody has taken it up yet.
    if (told && (row.sent_at !== m.sent_at || i > 2)) return told;
  }
  return { tone: "info", title: "It is still being sent. This list shows how far it got." };
}

export default function Past({ runs, mails, instant, email, most, loaded }: {
  runs: Run[];
  /** Null when they can't be read. */
  mails: Notice[] | null;
  instant: number;
  /** Whether the site can send email. */
  email: boolean;
  /** How many of each are loaded at most. */
  most: number;
  /** When the server read this. */
  loaded: number;
}) {
  const router = useRouter();
  const { toast, ask } = useConsole();
  const now = useNow() ?? loaded;
  const [tab, setTab] = useState<"runs" | "mails">(runs.length || !mails?.length ? "runs" : "mails");
  const [busy, setBusy] = useState<string | null>(null);
  const [, refresh] = useTransition();

  const carryOn = async (m: Notice) => {
    if (runState(m, now) === "cut" && !(await ask({ title: "Send it again?", body: againSays(m, now), yes: "Send it again" }))) return;
    setBusy(m.id);
    let status = 0, error: string | undefined;
    try {
      const res = await fetch("/api/admin/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.article?.id }) });
      status = res.status;
      error = res.ok ? undefined : ((await res.json().catch(() => null)) as { error?: string } | null)?.error;
    } catch { /* status stays 0 */ }
    const { tone, title } = status === 202 ? await follow(m) : { tone: "bad" as const, title: `Could not carry on. ${failureSays(status, error)}` };
    setBusy(null);
    toast(title, tone);
    refresh(() => router.refresh());
  };

  if (!runs.length && !mails?.length) {
    return (
      <Card title="What went out" className="nl-past">
        <Empty icon="mail" title="No email has gone out yet">Each newsletter is listed here with its day and its number of readers, and so is each email about a single new article.</Empty>
      </Card>
    );
  }
  return (
    <Card title="What went out" className="nl-past" action={
      <div className="adm-seg" role="group" aria-label="Which emails">
        <button type="button" aria-pressed={tab === "runs"} onClick={() => setTab("runs")}>Newsletters</button>
        <button type="button" aria-pressed={tab === "mails"} onClick={() => setTab("mails")}>Single articles</button>
      </div>
    }>
      {tab === "runs" ? (runs.length ? (
        <ul className="adm-list">
          {runs.map((r) => (
            <li key={r.id} className="adm-row">
              <span className="grow"><span className="adm-row-t"><When at={r.sent_at} as="moment" /></span><span className="adm-row-s nl-sub">{count(r.article_count, "article")} to {count(r.recipient_count, "reader")}</span></span>
              <Status {...RUN_LOOK[runState(r, now)]}>{runSays(r, now)}</Status>
            </li>
          ))}
        </ul>
      ) : <p className="adm-row-s">No newsletter has gone out yet.</p>)
        : mails == null ? <p className="adm-row-s">These could not be read just now.</p>
          : mails.length ? (
            <ul className="adm-list">
              {mails.map((m) => {
                const state = runState(m, now), open = state === "stopped" || state === "cut";
                return (
                  <li key={m.id} className="adm-row nl-one">
                    <span className="grow">
                      {m.article ? <Link className="adm-row-t nl-name" href={`/admin/write/${m.article.id}`}>{m.article.title}</Link> : <span className="adm-row-t">An article that is gone</span>}
                      <span className="adm-row-s nl-sub"><When at={m.sent_at ?? m.created_at} as="moment" />{m.recipient_count > 0 && `, to ${count(m.recipient_count, "reader")}`}{open && m.article?.published === false && ". The article is offline."}</span>
                    </span>
                    <span className="nl-end">
                      <Status {...RUN_LOOK[state]}>{runSays(m, now)}</Status>
                      {open && email && m.article?.published && <Button small busy={busy === m.id} onClick={() => carryOn(m)}>Carry on</Button>}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="adm-row-s">{instant ? `${count(instant, "reader")} asked for an email about each new article. The next article you publish is the first to go to them.` : "Readers can ask for an email about each new article. Nobody has so far."}</p>}
      {(tab === "runs" ? runs : mails ?? []).length >= most && <p className="adm-row-s" style={{ marginTop: 14 }}>These are the latest {most}.</p>}
    </Card>
  );
}
