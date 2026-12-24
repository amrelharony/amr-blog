"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useComeback, useConsole } from "@/components/admin/Console";
import Icon from "@/components/admin/Icon";
import Menu from "@/components/admin/Menu";
import Modal from "@/components/admin/Modal";
import When from "@/components/admin/When";
import { Bars, Button, Status } from "@/components/admin/kit";
import { THOUGHT_STATE } from "@/lib/admin/status";
import { count, dateLabel, fromLocalInput, momentLabel, toLocalInput } from "@/lib/admin/time";
import { check, fromThought, listHtml, nameOf, outOn, placement, reactionsOf, votesOf, type ThoughtRow } from "@/lib/admin/thought-form";
import EditWindow from "./EditWindow";
import { TimeField, tomorrow, useScheduleLabel } from "./Timing";
import { seeOnSite } from "./NewThought";
import { useThoughtActions } from "./useThoughtActions";

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function Results({ poll }: { poll: NonNullable<ThoughtRow["poll"]> }) {
  const all = votesOf(poll);
  return (
    <div className="th-results">
      <p>{poll.question || "A poll without a question"}</p>
      {all > 0
        ? <Bars of={all} rows={poll.options.map((o, i) => ({ key: String(i), label: o.text, value: o.votes || 0, shown: `${count(o.votes || 0, "vote")}, ${Math.round(((o.votes || 0) / all) * 100)}%` }))} />
        : <ol>{poll.options.map((o, i) => <li key={i}>{o.text}</li>)}</ol>}
    </div>
  );
}

function TimeWindow({ thought: t, onClose, onSave }: { thought: ThoughtRow; onClose: () => void; onSave: (at: string) => Promise<boolean> }) {
  const [at, setAt] = useState(() => (t.state === "scheduled" ? toLocalInput(t.scheduled_at) : tomorrow()));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const id = useId();
  const label = useScheduleLabel(at);
  const save = async () => {
    const iso = fromLocalInput(at), wrong = check({ text: "x", poll: null, later: true, at }, "schedule", iso).at;
    setError(wrong);
    if (wrong || !iso || busy) return;
    setBusy(true);
    if (await onSave(iso)) onClose();
    else setBusy(false);
  };
  return (
    <Modal open onClose={onClose} width={440} title={t.state === "scheduled" ? "Change the time" : "Give it a time"} footer={
      <><Button look="quiet" onClick={onClose}>Cancel</Button><Button type="submit" form={id} look="primary" icon="clock" busy={busy}>{label}</Button></>
    }>
      <form noValidate id={id} className="adm-stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <p className="adm-clip two">{nameOf(t, 160)}</p>
        <TimeField value={at} onChange={(v) => { setAt(v); setError(undefined); }} error={error} first />
      </form>
    </Modal>
  );
}

export default function ThoughtList({ rows }: { rows: ThoughtRow[] }) {
  const { toast, ask } = useConsole();
  const { busy, verb, change, remove } = useThoughtActions();
  const [editing, setEditing] = useState<ThoughtRow | null>(null);
  const [timing, setTiming] = useState<ThoughtRow | null>(null);
  const list = useRef<HTMLUListElement>(null);
  /** The thought that last had the focus, and its place in the list. */
  const at = useRef<{ id: string; i: number } | null>(null);

  // An action can take away the button that was pressed, or the whole thought. It, or the one now in its place, then takes the focus.
  useEffect(() => {
    if (!at.current || document.activeElement !== document.body) return;
    const all = [...(list.current?.children ?? [])] as HTMLElement[], { id, i } = at.current;
    const to = all.find((li) => li.dataset.id === id) ?? all[Math.min(i, all.length - 1)];
    to?.querySelector<HTMLElement>(".th-do button")?.focus({ preventScroll: true });
    // Only who sees the focus is taken to it.
    if (to?.querySelector(":focus-visible")) to.scrollIntoView({ block: "nearest" });
  }, [rows, editing, timing]);
  useEffect(() => () => { if (document.activeElement === document.body) document.getElementById("main-content")?.focus({ preventScroll: true }); }, []);

  const comesBack = useComeback((id) => list.current?.querySelector(`[data-id="${id}"] .adm-menu > button`));
  /** Puts back what an action changed, and only that: another may have followed it. */
  const undo = (t: ThoughtRow, was: Partial<ThoughtRow>, verb: string, says: string) => ({
    label: "Undo",
    run: async () => {
      comesBack(t.id);
      if (await change(t, was, verb, "Could not undo it")) toast(says);
    },
  });

  /** A poll half written has to be finished before it can go out. */
  const ready = (t: ThoughtRow) => {
    if (!Object.keys(check(fromThought(t, ""), "publish", null)).length) return true;
    toast("Finish it first: something is missing or too long.", "warn");
    setEditing(t);
    return false;
  };

  const publish = async (t: ThoughtRow) => {
    if (!ready(t)) return;
    const created = outOn(t);
    if (await change(t, placement("publish", null, created), "publish", "Could not publish it"))
      toast(created === t.created_at ? `Live again, under its old date of ${dateLabel(created, zone())}.` : "Published. Readers can see it now.", "ok", seeOnSite);
  };
  const schedule = async (t: ThoughtRow, at: string) => {
    const ok = await change(t, placement("schedule", at, t.created_at), "schedule", "Could not schedule it");
    if (ok) toast(`Scheduled for ${momentLabel(at, zone())}.`);
    return ok;
  };
  const withdraw = async (t: ThoughtRow) => {
    const live = t.state === "live";
    // A time that never came is no date for a draft.
    const created = Date.parse(t.created_at) > Date.now() ? new Date().toISOString() : t.created_at;
    if (await change(t, placement("draft", null, created), live ? "unpublish" : "draft", live ? "Could not take it offline" : "Could not make it a draft"))
      toast(live ? "Taken offline. It is among your drafts." : "It is a draft now.", "ok", undo(t, { published: t.published, scheduled_at: t.scheduled_at, created_at: t.created_at }, live ? "publish" : "update", live ? "Live again." : "Put back as it was."));
  };
  const pin = async (t: ThoughtRow) => {
    if (await change(t, { pinned: !t.pinned }, t.pinned ? "unpin" : "pin", t.pinned ? "Could not unpin it" : "Could not pin it"))
      toast(t.pinned ? "Unpinned." : "Pinned to the top of the page.", "ok", undo(t, { pinned: t.pinned }, t.pinned ? "pin" : "unpin", t.pinned ? "Pinned again." : "Unpinned."));
  };
  const erase = async (t: ThoughtRow) => {
    const goes = [t.views && count(t.views, "view"), reactionsOf(t) && count(reactionsOf(t), "reaction"), votesOf(t.poll) && count(votesOf(t.poll), "vote")].filter(Boolean) as string[];
    const list = goes.length > 1 ? `${goes.slice(0, -1).join(", ")} and ${goes[goes.length - 1]}` : goes[0];
    if (!(await ask({ title: "Delete this thought?", yes: "Delete thought", danger: true, body: (
      <><blockquote className="th-quote adm-clip two">{nameOf(t, 160)}</blockquote><p>{list ? `Its ${list} go with it. ` : ""}This can’t be undone.</p></>
    ) }))) return;
    const gone = await remove(t);
    if (gone === "held") {
      const out = t.published;
      toast(`It can’t be deleted, because readers have commented on it. ${out ? "Off the site, nobody sees it or its comments." : "Nobody sees it, though: it is not on the site."}`, "bad", out ? { label: "Take offline", run: () => withdraw(t) } : undefined);
    } else if (gone) toast("Thought deleted.");
  };

  return (
    <>
      <ul className="adm-card adm-list th-list" ref={list}>
        {rows.map((t, i) => {
          const look = THOUGHT_STATE[t.state], off = busy === t.id, idle = t.state === "draft" || t.state === "stuck";
          const reactions = reactionsOf(t), votes = votesOf(t.poll);
          const text = t.poll && t.content.trim() === t.poll.question.trim() ? "" : t.content;
          return (
            <li key={t.id} data-id={t.id} aria-busy={off || undefined} onFocus={() => { at.current = { id: t.id, i }; }}>
              <div className="th-meta">
                <Status tone={look.tone} icon={look.icon}>{look.label}</Status>
                <span className="adm-row-s">
                  {t.state === "scheduled" ? <When at={t.scheduled_at} as="moment" /> : t.state === "stuck" ? <>Was due <When at={t.scheduled_at} as="moment" /></> : t.state === "draft" ? <>Written <When at={t.created_at} as="ago" /></> : <When at={t.created_at} as="ago" />}
                </span>
                {t.pinned && <span className="th-pin"><Icon name="pin" size={15} />Pinned</span>}
              </div>
              <div className={`th-body${text && t.poll ? " both" : ""}`}>
                {text && <div className="th-words" dangerouslySetInnerHTML={{ __html: listHtml(text) }} />}
                {t.poll && <Results poll={t.poll} />}
              </div>
              {(t.state === "live" || t.views > 0 || reactions > 0) && (
                <p className="th-facts num">
                  <span><Icon name="eye" size={16} />{t.views ? count(t.views, "view") : "No views yet"}</span>
                  {(reactions > 0 || t.views > 0) && <span><Icon name="heart" size={16} />{reactions ? count(reactions, "reaction") : "No reactions"}</span>}
                  {t.poll && <span><Icon name="poll" size={16} />{votes ? count(votes, "vote") : "No votes yet"}</span>}
                </p>
              )}
              <div className="adm-actions th-do">
                {idle && <Button small icon="send" busy={off && verb === "publish"} disabled={off} onClick={() => publish(t)}>Publish now</Button>}
                {t.state === "stuck" && <Button small icon="clock" disabled={off} onClick={() => setTiming(t)}>New time</Button>}
                {t.state !== "stuck" && <Button small icon="write" disabled={off} onClick={() => setEditing(t)}>Edit</Button>}
                <Menu small busy={off && !(idle && verb === "publish")} label={`More for “${nameOf(t, 40)}”`}>
                  {t.state === "stuck" && <button type="button" onClick={() => setEditing(t)}><Icon name="write" />Edit</button>}
                  {t.state === "scheduled" && <button type="button" onClick={() => publish(t)}><Icon name="send" />Publish now</button>}
                  {t.state === "scheduled" && <button type="button" onClick={() => setTiming(t)}><Icon name="clock" />Change the time</button>}
                  {t.state === "draft" && <button type="button" onClick={() => { if (ready(t)) setTiming(t); }}><Icon name="clock" />Schedule</button>}
                  {!idle && <button type="button" onClick={() => pin(t)}><Icon name="pin" />{t.pinned ? "Unpin" : "Pin to the top"}</button>}
                  {t.state !== "draft" && <button type="button" onClick={() => withdraw(t)}><Icon name={t.state === "live" ? "ban" : "draft"} />{t.state === "live" ? "Take offline" : "Make it a draft"}</button>}
                  <hr />
                  <button type="button" className="danger" onClick={() => erase(t)}><Icon name="trash" />Delete</button>
                </Menu>
              </div>
            </li>
          );
        })}
      </ul>

      {editing && <EditWindow key={editing.id} thought={editing} onDone={() => setEditing(null)} />}
      {timing && <TimeWindow key={timing.id} thought={timing} onClose={() => setTiming(null)} onSave={(at) => schedule(timing, at)} />}
    </>
  );
}
