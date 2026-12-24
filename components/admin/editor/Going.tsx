"use client";
// The two windows an article passes on its way to readers: publishing now, and at a time.
import { Suspense, use, useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import Modal from "@/components/admin/Modal";
import Icon, { type IconName } from "@/components/admin/Icon";
import { useNow, useZone } from "@/components/admin/When";
import { Button, Field, Notice } from "@/components/admin/kit";
import { getBrowserClient } from "@/lib/supabase/browser";
import { SITE } from "@/lib/community";
import { fmtDate } from "@/lib/format";
import { count, fromLocalInput, momentLabel, toLocalInput } from "@/lib/admin/time";
import type { Announced } from "@/lib/admin/announced";
import { LINKEDIN_WINDOW_MS, dateFor, quickTimes, slugOf, timeProblem } from "@/lib/admin/article-save";
import { KeepDate, useChecks } from "./Details";
import type { CheckItem } from "@/lib/admin/checklist";
import { useStore, type Setup, type Store } from "./store";

const Fact = ({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) => (
  <li><Icon name={icon} size={19} /><div><b>{title}</b>{children && <span>{children}</span>}</div></li>
);

/** How many readers asked to hear of every new article; null while asking, false when it can't be told. */
function useInstant(): number | null | false {
  const [n, setN] = useState<number | null | false>(null);
  useEffect(() => {
    const sb: SupabaseClient = getBrowserClient();
    sb.from("newsletter_subscribers").select("id", { count: "exact", head: true })
      .eq("confirmed", true).eq("frequency", "instant").is("unsubscribed_at", null).then((r) => setN(r.error ? false : r.count ?? 0), () => setN(false));
  }, []);
  return n;
}

/** How the email about an article ended that has been announced before. It can still be going out long after the page was read. */
function usePast(article: string | null): Announced | null {
  const [past, setPast] = useState<Announced | null>(null);
  useEffect(() => {
    if (!article) return;
    let live = true;
    fetch(`/api/admin/notify?article=${article}`).then((r) => (r.ok ? r.json() : null)).then((a: Announced | null) => { if (live) setPast(a); }, () => {});
    return () => { live = false; };
  }, [article]);
  return past;
}

const SHOULD = "It should be posted on LinkedIn at that job’s next run";

/** What becomes of a new article on LinkedIn, going by how the job that posts there is doing. */
function LinkedIn({ how }: { how: Setup["linkedin"] }) {
  const verdict = use(how);
  if (verdict === "bad") return (
    <Fact icon="send" title="It will not reach LinkedIn for now">
      The last run of the job that posts there failed. Once it works again, it still posts articles of the last two days. <Link className="adm-link" href="/admin/health#linkedin" target="_blank">What to do</Link>
    </Fact>
  );
  return <Fact icon="send" title={verdict === "ok" ? "It is posted on LinkedIn at that job’s next run" : SHOULD}>That can take some hours.</Fact>;
}

export function PublishWindow({ open, ...rest }: { open: boolean; onClose: () => void; store: Store; setup: Setup; onPublish: (readers?: number) => void; onMissing: (id: CheckItem["id"]) => void }) {
  return open ? <Publish {...rest} /> : null;
}

function Publish({ onClose, store, setup, onPublish, onMissing }: { onClose: () => void; store: Store; setup: Setup; onPublish: (readers?: number) => void; onMissing: (id: CheckItem["id"]) => void }) {
  const form = useStore(store, (s) => s.form);
  const row = useStore(store, (s) => s.row);
  const told = useStore(store, (s) => s.told);
  const now = useNow() ?? 0;
  const readers = useInstant();
  const missing = useChecks(store).filter((c) => !c.ok);
  const must = missing.filter((c) => c.must);
  const slug = slugOf(form);
  const seen = useStore(store, (s) => s.seen);
  const old = seen || told !== null;
  const past = usePast(old && row ? row.id : null), rest = setup.email ? past?.waiting : 0, had = past?.told ?? told;
  const date = dateFor("publish", form, row, now, undefined, seen) ?? row?.created_at ?? "";
  const recent = now - Date.parse(date) < LINKEDIN_WINDOW_MS;

  return (
    <Modal open onClose={onClose} title={must.length ? "Not ready to publish" : "Publish this article?"} width={540} footer={
      must.length ? <Button look="primary" data-autofocus onClick={() => onMissing(must[0].id)}>{must[0].id === "title" ? "Go to the title" : "Go to the text"}</Button>
        : <><Button look="quiet" onClick={onClose}>Not yet</Button><Button look="primary" icon="live" data-autofocus onClick={() => onPublish(setup.email && readers !== null && readers !== false ? readers : undefined)}>Publish now</Button></>
    }>
      {must.length ? <ul className="ed-steps">{must.map((c) => <Fact key={c.id} icon="bad" title={c.says} />)}</ul> : (
        <>
          <p className="ed-publish-title">{form.title.trim()}</p>
          <ul className="ed-steps">
            <Fact icon="link" title="Readers find it at"><span className="ed-url">{SITE.replace("https://", "")}/p/<b>{slug || "…"}</b></span></Fact>
            <Fact icon="clock" title={`It is dated ${fmtDate(date)}`}>{seen && <KeepDate store={store} later={false} />}</Fact>
            <Fact icon="mail" title={
              rest ? past!.midway ? "Some readers still get an email" : `${count(rest, "reader")} still ${rest === 1 ? "gets" : "get"} an email`
                : old || !setup.email || readers === 0 ? "No email goes out"
                : readers === null ? "Counting the readers who get an email"
                  : readers === false ? "Readers who asked for every new article get an email"
                    : `${count(readers, "reader")} ${readers === 1 ? "gets" : "get"} an email`
            }>
              {rest ? past!.midway ? "The email that announced this article has not gone out in full, and it is not known who has it. The job that publishes carries on with it."
                : `The email service took ${had ? `only ${had.toLocaleString("en")}` : "none"} when this article was announced. The job that publishes sends ${had ? "the rest" : "them"}.` : had ? `${count(had, "reader")} had one about this article before.` : old ? "It was live before, and only new articles are announced."
                : !setup.email ? <>Sending email is not set up. <Link className="adm-link" href="/admin/health#email" target="_blank">What to do</Link></>
                  : readers === 0 ? "Nobody has asked to hear of every new article yet." : readers ? "They asked to hear of every new article." : ""}
            </Fact>
            {row?.linkedin_posted ? <Fact icon="send" title="It is on LinkedIn already">It is not posted there again.</Fact>
              : !recent ? <Fact icon="send" title="It is not posted on LinkedIn">Only articles dated within the last two days are. Use today’s date to have it posted.</Fact>
                : <Suspense fallback={<Fact icon="send" title={SHOULD} />}><LinkedIn how={setup.linkedin} /></Suspense>}
          </ul>
          {missing.length > 0 && (
            <div className="ed-missing">
              <b>It can go out like this, but it would do better with a few things done</b>
              <ul>{missing.map((c) => <li key={c.id}><button type="button" onClick={() => onMissing(c.id)}>{c.says}</button></li>)}</ul>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export function ScheduleWindow({ open, ...rest }: { open: boolean; onClose: () => void; store: Store; setup: Setup; onSchedule: (at: string) => void; onMissing: (id: CheckItem["id"]) => void }) {
  return open ? <Schedule {...rest} /> : null;
}

function Schedule({ onClose, store, setup, onSchedule, onMissing }: { onClose: () => void; store: Store; setup: Setup; onSchedule: (at: string) => void; onMissing: (id: CheckItem["id"]) => void }) {
  const must = useChecks(store).filter((c) => !c.ok && c.must);
  const row = useStore(store, (s) => s.row);
  const zone = useZone();
  const [quick] = useState(() => quickTimes(new Date()));
  const [at, setAt] = useState<string | null>(() => row?.scheduled_at ?? quick[0].at.toISOString());
  const [tried, setTried] = useState(false);
  const now = useNow() ?? 0;
  const problem = timeProblem(at, now);
  const seen = useStore(store, (s) => s.seen);
  const id = useId();
  const go = () => {
    setTried(true);
    if (at && !timeProblem(at, Date.now())) onSchedule(at);
  };
  // It goes live by itself, so what it can't go live without has to be there now.
  if (must.length) {
    return (
      <Modal open onClose={onClose} title="Not ready to schedule" width={520} footer={<Button look="primary" data-autofocus onClick={() => onMissing(must[0].id)}>{must[0].id === "title" ? "Go to the title" : "Go to the text"}</Button>}>
        <ul className="ed-steps">{must.map((c) => <Fact key={c.id} icon="bad" title={c.says} />)}</ul>
      </Modal>
    );
  }
  return (
    <Modal open onClose={onClose} title={row?.scheduled_at ? "Change the time" : "When should it go live?"} width={520} footer={
      <><Button look="quiet" onClick={onClose}>Cancel</Button><Button look="primary" icon="clock" type="submit" form={id}>{row?.scheduled_at ? "Change the time" : "Schedule"}</Button></>
    }>
      <form noValidate id={id} className="adm-stack" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <div className="ed-quick" role="group" aria-label="Quick choices">
          {quick.map((q) => {
            const iso = q.at.toISOString();
            return <button key={q.label} type="button" aria-pressed={at === iso} onClick={() => setAt(iso)}><b>{q.label}</b><span>{momentLabel(iso, zone, now).replace(/^\S+ /, "")}</span></button>;
          })}
        </div>
        <Field label="Day and hour" htmlFor="ed-when" error={(tried || (at && problem)) && problem} hint={at && !problem ? `${momentLabel(at, zone, now)}, by the clock in ${zone.split("/").pop()?.replaceAll("_", " ")}. The job that publishes does not run every hour, so it can be some hours later.` : "In your own time."}>
          <input id="ed-when" data-autofocus className="adm-input" type="datetime-local" value={toLocalInput(at)} min={toLocalInput(new Date(now).toISOString())} onChange={(e) => setAt(fromLocalInput(e.target.value))} />
        </Field>
        {seen && <div className="adm-field"><span className="adm-label">Date readers see</span><KeepDate store={store} later /></div>}
        {!setup.cron && <Notice tone="warn" title="It can go live late">The job that publishes on time is refused, because CRON_SECRET is not set. <Link className="adm-link" href="/admin/health#schedule" target="_blank">What to do</Link></Notice>}
      </form>
    </Modal>
  );
}
