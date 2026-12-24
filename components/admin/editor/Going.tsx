"use client";
// The two windows an article passes on its way to readers: publishing now, and at a time.
import { useEffect, useState, type ReactNode } from "react";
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
  const date = dateFor("publish", form, row, now, undefined, seen) ?? row?.created_at ?? "";
  const recent = now - Date.parse(date) < LINKEDIN_WINDOW_MS;

  return (
    <Modal open onClose={onClose} title={must.length ? "Not ready to publish" : "Publish this article?"} width={540} footer={
      must.length ? <Button look="primary" autoFocus onClick={() => onMissing(must[0].id)}>{must[0].id === "title" ? "Go to the title" : "Go to the text"}</Button>
        : <><Button look="quiet" onClick={onClose}>Not yet</Button><Button look="primary" icon="live" autoFocus onClick={() => onPublish(setup.email && readers !== null && readers !== false ? readers : undefined)}>Publish now</Button></>
    }>
      {must.length ? <ul className="ed-steps">{must.map((c) => <Fact key={c.id} icon="bad" title={c.says} />)}</ul> : (
        <>
          <p className="ed-publish-title">{form.title.trim()}</p>
          <ul className="ed-steps">
            <Fact icon="link" title="Readers find it at"><span className="ed-url">{SITE.replace("https://", "")}/p/<b>{slug || "…"}</b></span></Fact>
            <Fact icon="clock" title={`It is dated ${fmtDate(date)}`}>{seen && <KeepDate store={store} />}</Fact>
            <Fact icon="mail" title={
              told !== null ? "No email goes out"
                : !setup.email ? "No email goes out"
                  : readers === null ? "Counting the readers who get an email"
                    : readers === false ? "Readers who asked for every new article get an email"
                      : readers ? `${count(readers, "reader")} ${readers === 1 ? "gets" : "get"} an email` : "No email goes out"
            }>
              {told !== null ? (told ? `${count(told, "reader")} had one about this article before.` : "Its turn has passed: it was live before, when nobody had asked for one.")
                : !setup.email ? <>Sending email is not set up. <Link className="adm-link" href="/admin/health#email" target="_blank">What to do</Link></>
                  : readers === 0 ? "Nobody has asked to hear of every new article yet." : readers ? "They asked to hear of every new article." : ""}
            </Fact>
            <Fact icon="send" title={row?.linkedin_posted ? "It is on LinkedIn already" : recent ? "It is posted on LinkedIn within the hour" : "It is not posted on LinkedIn"}>
              {row?.linkedin_posted ? "It is not posted there again." : recent ? "" : "Only articles dated today are. Use today’s date to have it posted."}
            </Fact>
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

export function ScheduleWindow({ open, ...rest }: { open: boolean; onClose: () => void; store: Store; setup: Setup; onSchedule: (at: string) => void }) {
  return open ? <Schedule {...rest} /> : null;
}

function Schedule({ onClose, store, setup, onSchedule }: { onClose: () => void; store: Store; setup: Setup; onSchedule: (at: string) => void }) {
  const row = useStore(store, (s) => s.row);
  const zone = useZone();
  const [quick] = useState(() => quickTimes(new Date()));
  const [at, setAt] = useState<string | null>(() => row?.scheduled_at ?? quick[0].at.toISOString());
  const [tried, setTried] = useState(false);
  const now = useNow() ?? 0;
  const problem = timeProblem(at, now);
  const seen = useStore(store, (s) => s.seen);
  const go = () => {
    setTried(true);
    if (at && !timeProblem(at, Date.now())) onSchedule(at);
  };
  return (
    <Modal open onClose={onClose} title={row?.scheduled_at ? "Change the time" : "When should it go live?"} width={520} footer={
      <><Button look="quiet" onClick={onClose}>Cancel</Button><Button look="primary" icon="clock" onClick={go}>{row?.scheduled_at ? "Change the time" : "Schedule"}</Button></>
    }>
      <form className="adm-stack" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <div className="ed-quick" role="group" aria-label="Quick choices">
          {quick.map((q) => {
            const iso = q.at.toISOString();
            return <button key={q.label} type="button" aria-pressed={at === iso} onClick={() => setAt(iso)}><b>{q.label}</b><span>{momentLabel(iso, zone, now).replace(/^\S+ /, "")}</span></button>;
          })}
        </div>
        <Field label="Day and hour" htmlFor="ed-when" error={(tried || (at && problem)) && problem} hint={at && !problem ? `${momentLabel(at, zone, now)}, by the clock in ${zone.split("/").pop()?.replaceAll("_", " ")}. The job that publishes runs once an hour, so it can be up to an hour later.` : "In your own time."}>
          <input id="ed-when" className="adm-input" type="datetime-local" value={toLocalInput(at)} min={toLocalInput(new Date(now).toISOString())} onChange={(e) => setAt(fromLocalInput(e.target.value))} />
        </Field>
        {seen && <div className="adm-field"><span className="adm-label">Date readers see</span><KeepDate store={store} /></div>}
        {!setup.cron && <Notice tone="warn" title="It will not go live by itself">The job that publishes is refused, because CRON_SECRET is not set. <Link className="adm-link" href="/admin/health#schedule" target="_blank">What to do</Link></Notice>}
      </form>
    </Modal>
  );
}
