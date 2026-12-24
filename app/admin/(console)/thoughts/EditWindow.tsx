"use client";
import { useEffect, useRef, useState } from "react";
import { useConsole } from "@/components/admin/Console";
import Modal from "@/components/admin/Modal";
import { Button } from "@/components/admin/kit";
import { count, fromLocalInput, momentLabel, toLocalInput } from "@/lib/admin/time";
import { check, fromThought, outOn, placement, pollChange, toPoll, votesKept, votesOf, type Problems, type ThoughtRow } from "@/lib/admin/thought-form";
import type { Poll } from "@/lib/types";
import WriteBox from "./WriteBox";
import Timing, { useScheduleLabel } from "./Timing";
import { useThoughtForm } from "./useThoughtForm";
import { because, useThoughtActions } from "./useThoughtActions";

type Votes = "keep" | "zero" | null;

/** A saved thought in a window. What is changed and not saved stays in this browser until it is thrown away. */
export default function EditWindow({ thought: t, onDone }: { thought: ThoughtRow; onDone: () => void }) {
  const { toast, ask, guard } = useConsole();
  const [base] = useState(() => fromThought(t, toLocalInput(t.scheduled_at)));
  const { form, setForm, dirty, restored, reset } = useThoughtForm(`adm-thought-${t.id}`, base);
  const { sb, change } = useThoughtActions();
  const [open, setOpen] = useState(true);
  const [problems, setProblems] = useState<Problems>({});
  const [doing, setDoing] = useState<"go" | "draft" | null>(null);
  const [asking, setAsking] = useState<{ done: (v: Votes) => void } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const label = useScheduleLabel(form.at);
  const live = t.state === "live";
  const votes = votesOf(t.poll), kept = votesKept(t.poll, form.poll);

  useEffect(() => {
    guard(dirty);
    return () => guard(false);
  }, [guard, dirty]);

  const close = async () => {
    if (doing || !open) return;
    setOpen(false);
    if (dirty && !(await ask({ title: "Throw away your changes?", body: "The thought stays as it was saved.", yes: "Throw away", no: "Keep editing", danger: true }))) return setOpen(true);
    reset();
    onDone();
  };

  /** The poll to save, asking first when votes are at stake. Undefined: nothing to change. False: called off. */
  const pollToSave = async (): Promise<Poll | null | undefined | false> => {
    const how = pollChange(t.poll, form.poll);
    if (how === "none") return undefined;
    let keep = true;
    if (votes && how === "removed" && !(await ask({ title: `Remove the poll and its ${count(votes, "vote")}?`, body: "The votes can’t be brought back.", yes: "Remove the poll", danger: true }))) return false;
    if (votes && how === "answers") {
      const say = await new Promise<Votes>((done) => setAsking({ done }));
      setAsking(null);
      if (!say) return false;
      keep = say === "keep";
    }
    if (!votes || !keep || !form.poll) return toPoll(form.poll);
    // Readers may have voted since this page was loaded.
    const { data, error } = await sb.from("microblog").select("poll").eq("id", t.id).single();
    if (error) {
      toast(`Could not save the changes: ${because(error)}`, "bad");
      return false;
    }
    return toPoll(form.poll, data.poll as Poll | null, true);
  };

  const save = async (as: "publish" | "schedule" | "draft") => {
    if (doing) return;
    const at = fromLocalInput(form.at), found = check(form, as, at);
    if (t.state === "scheduled" && form.at === base.at) delete found.at; // its time came while the window was open
    setProblems(found);
    if (Object.keys(found).length) return;
    const stays = live || (as === "draft" && t.state === "draft");
    setDoing(as === "draft" ? "draft" : "go");
    const poll = await pollToSave();
    const ok = poll !== false && await change(t, { content: form.text.trim(), ...(poll !== undefined && { poll }), ...(!stays && placement(as, at, outOn(t))) }, stays || (as === "schedule" && t.state === "scheduled") ? "update" : as,
      stays ? "Could not save the changes" : as === "publish" ? "Could not publish it" : as === "schedule" ? "Could not schedule it" : "Could not save the draft");
    setDoing(null);
    if (!ok) return;
    reset();
    onDone();
    const when = momentLabel(at, Intl.DateTimeFormat().resolvedOptions().timeZone);
    toast(stays ? "Changes saved." : as === "publish" ? "Published. Readers can see it now." : as === "schedule" ? `Scheduled for ${when}.` : "Saved as a draft.");
  };
  const main = () => save(live ? "publish" : form.later ? "schedule" : "publish");
  const sameTime = t.state === "scheduled" && form.later && form.at === base.at;

  return (
    <>
      <Modal open={open} onClose={close} width={1040} height={900} className="th-window" title={live ? "Edit a live thought" : t.state === "scheduled" ? "Edit a scheduled thought" : "Edit a draft"} footer={
        <div className="th-bar">
          {!live && <Timing form={form} onChange={(f) => { setForm(f); setProblems({}); }} error={problems.at} />}
          <div className="adm-actions">
            {!live && <Button busy={doing === "draft"} disabled={!!doing} onClick={() => save("draft")}>{t.state === "scheduled" ? "Make it a draft" : "Save as draft"}</Button>}
            <Button look="primary" icon={live || sameTime ? "check" : form.later ? "clock" : "send"} busy={doing === "go"} disabled={!!doing || ((live || sameTime) && !dirty)} onClick={main}>
              {live || sameTime ? "Save changes" : form.later ? label : "Publish now"}
            </Button>
          </div>
        </div>
      }>
        {restored && dirty && (
          <p className="th-back">These are changes you made before and did not save. <button type="button" className="adm-link" onClick={reset}>Show the saved thought</button></p>
        )}
        <div onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !((live || sameTime) && !dirty)) { e.preventDefault(); main(); } }}>
          <WriteBox id={`edit-${t.id}`} box={box} form={form} onChange={(f) => { setForm(f); setProblems({}); }} problems={problems} saved={t.poll} pinned={t.pinned} />
        </div>
      </Modal>

      <Modal open={!!asking} onClose={() => asking?.done(null)} title={`The answers have ${count(votes, "vote")}`} width={500} footer={
        <>
          <Button look="quiet" onClick={() => asking?.done(null)}>Go back</Button>
          <Button look="danger" onClick={() => asking?.done("zero")}>Start at zero</Button>
          {kept > 0 && <Button look="primary" autoFocus onClick={() => asking?.done("keep")}>{kept === votes ? "Keep the votes" : `Keep ${count(kept, "vote")}`}</Button>}
        </>
      }>
        <div className="adm-stack" style={{ gap: 10 }}>
          <p>{kept > 0 ? "Keep them if the answers still mean the same: each vote stays with its answer. " : "None of the old answers is left. "}{kept > 0 && kept < votes && `The ${count(votes - kept, "vote")} for what you removed ${votes - kept === 1 ? "is" : "are"} lost.`}</p>
          <p>If you start at zero, readers who have already voted can’t vote again in the same browser.</p>
        </div>
      </Modal>
    </>
  );
}
