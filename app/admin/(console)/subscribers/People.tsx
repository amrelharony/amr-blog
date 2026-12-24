"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/admin/Icon";
import Menu from "@/components/admin/Menu";
import When, { useNow } from "@/components/admin/When";
import { useConsole } from "@/components/admin/Console";
import { Button, Card, Empty, Notice, Status, btn } from "@/components/admin/kit";
import { getBrowserClient } from "@/lib/supabase/browser";
import { logActivity } from "@/lib/activity";
import { askedLately, isInstant, pick, standing, toCsv, type Person, type Show, type Sort, type Standing, type Tally } from "@/lib/admin/subscribers";
import { count, utcDay } from "@/lib/admin/time";

const TABS: { key: Show; label: string }[] = [{ key: "on", label: "Getting it" }, { key: "waiting", label: "Waiting" }, { key: "left", label: "Left" }, { key: "all", label: "All" }];
const STAND: Record<Standing, { label: string; tone: "ok" | "warn" | "off"; icon: "live" | "clock" | "ban" }> = {
  on: { label: "Getting it", tone: "ok", icon: "live" },
  waiting: { label: "Not confirmed", tone: "warn", icon: "clock" },
  left: { label: "Left", tone: "off", icon: "ban" },
};
const NOBODY: Record<Show, { title: string; says: string }> = {
  on: { title: "Nobody gets your emails yet", says: "People appear here once they press the link in the message that asks them to confirm." },
  waiting: { title: "Nobody is waiting", says: "Everyone who signed up has confirmed their address." },
  left: { title: "Nobody has left", says: "People who unsubscribe are kept here, so that they are not written to again." },
  all: { title: "The list is empty", says: "" },
};
const STEP = 30, CHUNK = 150, FEW = 6;
const people = (n: number) => count(n, "person", "people");
const subs = (n: number) => (n === 1 ? "1 subscriber" : `${n} subscriber(s)`);

type Patch = Partial<Pick<Person, "unsubscribed_at" | "frequency">>;

export default function People({ people: list, tally, start, asked, email }: {
  people: Person[];
  tally: Tally;
  start: Show;
  /** When the confirmation last went out again, by person. */
  asked: Record<string, string>;
  /** Whether the site can send email. */
  email: boolean;
}) {
  const router = useRouter();
  const { toast, ask } = useConsole();
  const now = useNow();
  const [show, setShow] = useState(start);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [upTo, setUpTo] = useState(STEP);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [, refresh] = useTransition();

  const found = useMemo(() => pick(list, { show, q, sort }), [list, show, q, sort]);
  const some = found.filter((p) => chosen.has(p.id));
  const staying = some.filter((p) => !p.unsubscribed_at), gone = some.filter((p) => p.unsubscribed_at);
  const look = (next: () => void) => { next(); setUpTo(STEP); setChosen(new Set()); };
  const open = (key: Show) => {
    look(() => setShow(key));
    window.history.replaceState(null, "", `?show=${key}`);
  };
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

  /** Works through the ids in portions; gives back how many rows really changed. */
  const portions = async (ids: string[], work: (part: string[]) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) => {
    let done = 0;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const { data, error } = await work(ids.slice(i, i + CHUNK));
      if (error) return { done, error: error.message };
      done += data?.length ?? 0;
    }
    return { done, error: done ? null : "nobody on the list was changed" };
  };
  const say = (r: { done: number; error: string | null }, good: string, bad: string, undo?: () => void) => {
    if (r.error) toast(`Could not ${bad}${r.done ? `. It stopped after ${people(r.done)}` : ""}: ${r.error}`, "bad");
    else toast(good, "ok", undo && { label: "Undo", run: undo });
    setBusy(null);
    setChosen(new Set());
    refresh(() => router.refresh());
  };
  const update = (rows: Person[], patch: Patch) => {
    const sb = getBrowserClient();
    return portions(rows.map((r) => r.id), (part) => sb.from("newsletter_subscribers").update(patch).in("id", part).select("id"));
  };
  /** Gives each row back what it held in one column before the change. */
  const putAsWas = async (rows: Person[], column: keyof Patch) => {
    let done = 0;
    for (const was of new Set(rows.map((r) => r[column]))) {
      const r = await update(rows.filter((p) => p[column] === was), { [column]: was });
      done += r.done;
      if (r.error) return { done, error: r.error };
    }
    return { done, error: null };
  };
  const log = (action: string, summary: string) => logActivity(getBrowserClient(), action, "subscriber", null, summary);
  const who = (rows: Person[]) => (rows.length === 1 ? rows[0].email : people(rows.length));

  const unsubscribe = async (rows: Person[]) => {
    setBusy(rows.length === 1 ? rows[0].id : "all");
    const r = await update(rows, { unsubscribed_at: new Date().toISOString() });
    if (r.done) await log("unsubscribe", subs(r.done));
    say(r, `Unsubscribed ${who(rows)}.`, `unsubscribe ${who(rows)}`, async () => {
      const back = await putAsWas(rows, "unsubscribed_at");
      if (back.done) await log("bulk", `Put ${count(back.done, "subscriber")} back on the list`);
      say(back, `${who(rows)} ${rows.length === 1 ? "is" : "are"} back on the list.`, `put ${who(rows)} back`);
    });
  };
  const putBack = async (rows: Person[]) => {
    if (!(await ask({ title: `Put ${who(rows)} back?`, body: `${rows.length === 1 ? "This person" : "They"} left the list. Write to ${rows.length === 1 ? "someone" : "people"} again only when they asked for it.`, yes: rows.length === 1 ? "Put back" : `Put ${people(rows.length)} back` }))) return;
    setBusy(rows.length === 1 ? rows[0].id : "all");
    const r = await update(rows, { unsubscribed_at: null });
    if (r.done) await log("bulk", `Put ${count(r.done, "subscriber")} back on the list`);
    say(r, `${who(rows)} ${rows.length === 1 ? "is" : "are"} back on the list.`, `put ${who(rows)} back`, async () => {
      const again = await putAsWas(rows, "unsubscribed_at");
      if (again.done) await log("unsubscribe", subs(again.done));
      say(again, `Unsubscribed ${who(rows)}.`, `unsubscribe ${who(rows)}`);
    });
  };
  const rhythm = async (all: Person[], to: "instant" | "digest") => {
    const rows = all.filter((p) => isInstant(p) !== (to === "instant"));
    const words = to === "instant" ? "every new article at once" : "the newsletter, twice a month";
    if (!rows.length) return toast(`${all.length === 1 ? "This person gets" : "They all get"} ${words} already.`, "info");
    setBusy(rows.length === 1 ? rows[0].id : "all");
    const r = await update(rows, { frequency: to });
    if (r.done) await log("update", `the rhythm of ${count(r.done, "subscriber")}`);
    say(r, `${who(rows)} now ${rows.length === 1 ? "gets" : "get"} ${words}.`, `change ${who(rows)}`, async () => {
      const back = await putAsWas(rows, "frequency");
      if (back.done) await log("update", `the rhythm of ${count(back.done, "subscriber")}`);
      say(back, `Changed back for ${who(rows)}.`, `change ${who(rows)} back`);
    });
  };
  const remove = async (rows: Person[]) => {
    const one = rows.length === 1;
    if (!(await ask({
      title: `Remove ${who(rows)} for good?`,
      body: `${one ? "The address and all that is stored with it is" : "Their addresses and all that is stored with them are"} deleted, and nothing can bring ${one ? "it" : "them"} back. To only stop the emails, unsubscribe ${one ? "this person" : "them"} instead.`,
      yes: one ? "Remove for good" : `Remove ${people(rows.length)}`, danger: true, ...(!one && { type: String(rows.length) }),
    }))) return;
    setBusy(one ? rows[0].id : "all");
    const sb = getBrowserClient();
    const r = await portions(rows.map((p) => p.id), (part) => sb.from("newsletter_subscribers").delete().in("id", part).select("id"));
    if (r.done) await log("delete", subs(r.done));
    say(r, `Removed ${who(rows)} for good.`, `remove ${who(rows)}`);
  };
  const copy = async (rows: Person[]) => {
    try {
      await navigator.clipboard.writeText(rows.map((p) => p.email).join(", "));
      toast(rows.length === 1 ? "Address copied." : `${rows.length} addresses copied, with commas between them.`);
    } catch {
      toast("The browser did not allow copying.", "bad");
    }
  };
  const save = (rows: Person[]) => {
    const a = document.createElement("a");
    // The mark at the start tells Excel that the letters are UTF-8, so that Arabic stays readable.
    a.href = URL.createObjectURL(new Blob(["\ufeff", toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    a.download = `subscribers-${utcDay()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(`Saved ${people(rows.length)} to ${a.download}.`);
  };
  const confirmAgain = async (p: Person) => {
    setBusy(p.id);
    let error = "The connection may have dropped. Try again.";
    try {
      const res = await fetch("/api/admin/subscribers/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) });
      error = res.ok ? "" : ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `The server answered with error ${res.status}.`;
    } catch { /* said above */ }
    if (error) toast(`Not sent to ${p.email}. ${error}`, "bad");
    else toast(`Sent the confirmation to ${p.email} again.`);
    setBusy(null);
    refresh(() => router.refresh());
  };

  const allOn = found.length > 0 && some.length === found.length;
  const gets = show === "on" || show === "all";

  const exporting = <Button small={tally.all <= FEW} icon="download" disabled={!found.length} onClick={() => save(some.length ? some : found)}>{some.length ? `Export ${some.length.toLocaleString("en")} chosen` : found.length ? `Export ${found.length.toLocaleString("en")} as CSV` : "Export as CSV"}</Button>;

  return (
    <Card className="su-list">
      <div className="adm-tabs" role="group" aria-label="Which people">
        {TABS.map((t) => <button key={t.key} type="button" aria-pressed={show === t.key} onClick={() => open(t.key)}>{t.label} <small>{tally[t.key].toLocaleString("en")}</small></button>)}
      </div>

      {show === "waiting" && tally.waiting > 0 && !email && (
        <div className="su-note">
          <Notice tone="warn" title="The message that asks to confirm can’t be sent" action={<Link className={btn("", true)} href="/admin/health#email">What to do</Link>}>
            The site can’t send email yet, so {tally.waiting === 1 ? "this person has" : "these people have"} no link to press. Once email is set up, you can send it again from here.
          </Notice>
        </div>
      )}

      {tally.all > FEW && tally[show] > 0 && (
        <div className="adm-tools">
          <label className="adm-search"><Icon name="search" size={18} /><input className="adm-input" type="search" aria-label="Find by address or job" placeholder="Address or job" value={q} onChange={(e) => look(() => setQ(e.target.value))} autoComplete="off" /></label>
          <select className="adm-select" aria-label="Order" value={sort} onChange={(e) => look(() => setSort(e.target.value as Sort))}>
            <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">A to Z</option>
          </select>
          {exporting}
        </div>
      )}

      {some.length > 0 && (
        <div className="su-sel" role="group" aria-label="What to do with the chosen people">
          <b aria-live="polite">{some.length.toLocaleString("en")} chosen</b>
          {staying.length > 0 && <Button small icon="ban" busy={busy === "all"} onClick={() => unsubscribe(staying)}>Unsubscribe{gone.length ? ` ${staying.length}` : ""}</Button>}
          {gone.length > 0 && <Button small icon="undo" busy={busy === "all"} onClick={() => putBack(gone)}>Put back{staying.length ? ` ${gone.length}` : ""}</Button>}
          <Button small icon="copy" onClick={() => copy(some)}>Copy {some.length === 1 ? "address" : "addresses"}</Button>
          <Menu small label="More for the chosen people" text="More">
            <button type="button" onClick={() => rhythm(some, "instant")}><Icon name="flash" />Send every new article at once</button>
            <button type="button" onClick={() => rhythm(some, "digest")}><Icon name="mail" />Send the newsletter, twice a month</button>
            <hr />
            <button type="button" className="danger" onClick={() => remove(some)}><Icon name="trash" />Remove for good</button>
          </Menu>
          <Button look="quiet" small icon="close" label="Choose nobody" onClick={() => setChosen(new Set())} />
        </div>
      )}

      {found.length ? (
        <>
          <table className={`adm-table su-table su-${show}`}>
            <thead>
              <tr>
                <th className="su-c"><label className="su-pick"><input type="checkbox" aria-label={`Choose all ${found.length}`} checked={allOn} ref={(el) => { if (el) el.indeterminate = some.length > 0 && !allOn; }} onChange={() => setChosen(allOn ? new Set() : new Set(found.map((p) => p.id)))} /></label></th>
                <th>{show === "all" ? "Person" : "Address and job"}</th>
                {show === "all" && <th>State</th>}
                {gets && <th>Gets</th>}
                <th>Signed up</th>
                {show === "left" && <th>Left</th>}
                {show === "waiting" && email && <th>Confirmation</th>}
                <th><span className="adm-vh">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {found.slice(0, upTo).map((p) => {
                const at = standing(p), stand = STAND[at], again = asked[p.id];
                return (
                  <tr key={p.id} className={chosen.has(p.id) ? "on" : undefined} aria-busy={busy === p.id || undefined}>
                    <td className="su-c"><label className="su-pick"><input type="checkbox" aria-label={`Choose ${p.email}`} checked={chosen.has(p.id)} onChange={() => toggle(p.id)} /></label></td>
                    <td className="su-who"><span className="adm-row-t">{p.email}</span>{p.job_title && <span className="adm-row-s">{p.job_title}</span>}</td>
                    {show === "all" && <td><Status tone={stand.tone} icon={stand.icon}>{stand.label}</Status></td>}
                    {gets && <td className="su-gets"><Icon name={isInstant(p) ? "flash" : "mail"} size={16} />{isInstant(p) ? "Every article" : "Twice a month"}</td>}
                    <td className="su-day"><span className="su-lab">Signed up </span><When at={p.created_at} /></td>
                    {show === "left" && <td className="su-day"><span className="su-lab">Left </span><When at={p.unsubscribed_at} /></td>}
                    {show === "waiting" && email && (
                      <td className="su-ask">
                        {askedLately(again, now ?? 0) && now
                          ? <Status tone="ok" icon="send">Sent again <When at={again} as="ago" /></Status>
                          : <Button small icon="send" busy={busy === p.id} onClick={() => confirmAgain(p)}><span>Send <span className="su-lab">the confirmation </span>again</span></Button>}
                        {again && now && !askedLately(again, now) && <span className="adm-row-s">Last sent <When at={again} as="ago" /></span>}
                      </td>
                    )}
                    <td className="su-do">
                      <Menu small label={`What to do with ${p.email}`}>
                        <button type="button" onClick={() => copy([p])}><Icon name="copy" />Copy the address</button>
                        {at !== "left" && (isInstant(p)
                          ? <button type="button" onClick={() => rhythm([p], "digest")}><Icon name="mail" />Send the newsletter, twice a month</button>
                          : <button type="button" onClick={() => rhythm([p], "instant")}><Icon name="flash" />Send every new article at once</button>)}
                        {at === "left"
                          ? <button type="button" onClick={() => putBack([p])}><Icon name="undo" />Put back on the list</button>
                          : <button type="button" onClick={() => unsubscribe([p])}><Icon name="ban" />Unsubscribe</button>}
                        <hr />
                        <button type="button" className="danger" onClick={() => remove([p])}><Icon name="trash" />Remove for good</button>
                      </Menu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {tally.all <= FEW && <div className="su-few">{exporting}</div>}
          {found.length > upTo && (
            <div className="adm-pager"><span>{upTo} of {people(found.length)}</span><Button onClick={() => setUpTo(upTo + STEP * 2)}>Show {Math.min(STEP * 2, found.length - upTo)} more</Button></div>
          )}
        </>
      ) : q.trim() ? (
        <Empty icon="search" title={`Nobody matches “${q.trim()}”`} action={<Button onClick={() => look(() => setQ(""))}>Clear the search</Button>}>
          {show !== "all" && "Only this group was searched."}
        </Empty>
      ) : (
        <Empty icon={show === "left" ? "live" : "people"} title={NOBODY[show].title}>{NOBODY[show].says}</Empty>
      )}
    </Card>
  );
}
