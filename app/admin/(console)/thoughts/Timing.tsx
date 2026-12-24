"use client";
import { useId } from "react";
import { useNow, useZone } from "@/components/admin/When";
import { fromLocalInput, momentLabel, toLocalInput } from "@/lib/admin/time";
import type { ThoughtForm } from "@/lib/admin/thought-form";

/** Tomorrow at nine, where the writer is. */
export function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return toLocalInput(d.toISOString());
}

export function TimeField({ value, onChange, error, first, label = "Day and hour" }: { value: string; onChange: (at: string) => void; error?: string; /** Has the focus when its window opens. */ first?: boolean; label?: string }) {
  const id = useId();
  const now = useNow();
  return (
    <div className="adm-field th-time">
      <label className="adm-label" htmlFor={id}>{label}</label>
      <input id={id} type="datetime-local" className="adm-input" value={value} min={now ? toLocalInput(new Date(now).toISOString()) : undefined} data-autofocus={first}
        aria-invalid={!!error || undefined} aria-describedby={`${id}h`} onChange={(e) => onChange(e.target.value)} />
      {error ? <span className="adm-err" role="alert" id={`${id}h`}>{error}</span> : <span className="adm-hint" id={`${id}h`}>It appears within about five minutes of this time.</span>}
    </div>
  );
}

/** "Schedule for Mon 28 Dec, 10:00", or without the time while none is chosen. */
export function useScheduleLabel(at: string): string {
  const zone = useZone(), now = useNow();
  const iso = fromLocalInput(at);
  return iso ? `Schedule for ${momentLabel(iso, zone, now ?? 0)}` : "Schedule";
}

/** Now or later, and when. */
export default function Timing({ form, onChange, error }: { form: ThoughtForm; onChange: (form: ThoughtForm) => void; error?: string }) {
  return (
    <div className="th-when">
      <div className="adm-seg" role="group" aria-label="When it goes out">
        <button type="button" aria-pressed={!form.later} onClick={() => onChange({ ...form, later: false })}>Now</button>
        <button type="button" aria-pressed={form.later} onClick={() => onChange({ ...form, later: true, at: form.at || tomorrow() })}>Later</button>
      </div>
      {form.later && <TimeField value={form.at} onChange={(at) => onChange({ ...form, at })} error={error} />}
    </div>
  );
}
