"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useConsole } from "@/components/admin/Console";
import { Button, Card } from "@/components/admin/kit";
import { fromLocalInput, momentLabel } from "@/lib/admin/time";
import { EMPTY, check, placement, toPoll, type Problems } from "@/lib/admin/thought-form";
import WriteBox from "./WriteBox";
import Timing, { useScheduleLabel } from "./Timing";
import { useThoughtForm } from "./useThoughtForm";
import { useThoughtActions } from "./useThoughtActions";

export const seeOnSite = { label: "See it on the site", run: () => { window.open("/thoughts", "_blank", "noopener"); } };

function Composer({ live }: { live: boolean }) {
  const { toast } = useConsole();
  const { form, setForm, dirty, restored, reset } = useThoughtForm(live ? "adm-thought-new" : "", EMPTY);
  const { busy, create } = useThoughtActions();
  const [problems, setProblems] = useState<Problems>({});
  const [doing, setDoing] = useState<"go" | "draft" | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const label = useScheduleLabel(form.at);

  // "Post a thought" elsewhere in the console leads here, ready to type.
  useEffect(() => {
    if (live && location.hash === "#new") box.current?.focus();
  }, [live]);

  const save = async (as: "publish" | "schedule" | "draft") => {
    if (busy) return;
    const at = fromLocalInput(form.at), found = check(form, as, at);
    setProblems(found);
    if (Object.keys(found).length) {
      if (found.text) box.current?.focus();
      return;
    }
    setDoing(as === "draft" ? "draft" : "go");
    const { created_at, ...place } = placement(as, at, "");
    // The database's own clock dates what goes out now.
    const fields = { content: form.text.trim(), poll: toPoll(form.poll), ...place, ...(as === "schedule" && { created_at }) };
    const ok = await create(fields, as, as === "draft" ? "Could not save the draft" : as === "schedule" ? "Could not schedule it" : "Could not publish it");
    setDoing(null);
    if (!ok) return;
    reset();
    // The form shrinks, which on a phone can leave one far down the list and past the new thought.
    requestAnimationFrame(() => {
      const list = document.getElementById("your-thoughts");
      if (list && list.getBoundingClientRect().top < 80) list.scrollIntoView();
    });
    if (as === "publish") toast("Published. Readers can see it now.", "ok", seeOnSite);
    else toast(as === "draft" ? "Saved as a draft." : `Scheduled for ${momentLabel(at, Intl.DateTimeFormat().resolvedOptions().timeZone)}.`);
  };

  return (
    <Card className="th-new">
      <form noValidate onSubmit={(e) => { e.preventDefault(); save(form.later ? "schedule" : "publish"); }}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(form.later ? "schedule" : "publish"); } }}>
        <WriteBox id="new" box={box} form={form} onChange={(f) => { setForm(f); setProblems({}); }} problems={problems} />
        <div className="th-bar">
          <Timing form={form} onChange={(f) => { setForm(f); setProblems({}); }} error={problems.at} />
          <div className="adm-actions">
            {restored && dirty && <span className="adm-row-s th-kept">Kept from your last visit.</span>}
            {dirty && <Button look="quiet" disabled={!!doing} onClick={(e) => { const was = form; (e.currentTarget.nextElementSibling as HTMLElement).focus(); reset(); setProblems({}); toast("Cleared.", "info", { label: "Undo", run: () => setForm(was) }); }}>Clear</Button>}
            <Button busy={doing === "draft"} disabled={!!doing} onClick={() => save("draft")}>Save as draft</Button>
            <Button type="submit" look="primary" icon={form.later ? "clock" : "send"} busy={doing === "go"} disabled={!!doing}>{form.later ? label : "Publish now"}</Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

const never = () => () => {};

/** The form for a new thought. What was typed before is only known in the browser, so it starts over once there. */
export default function NewThought() {
  const live = useSyncExternalStore(never, () => true, () => false);
  return <Composer key={live ? "live" : "first"} live={live} />;
}
