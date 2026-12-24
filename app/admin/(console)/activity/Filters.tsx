"use client";
// Everything here applies as soon as it is chosen, and stands in the address.
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Field } from "@/components/admin/kit";
import { useNow, useZone } from "@/components/admin/When";
import { dayIn, quickFrom, quickOf } from "@/lib/admin/activity-list";
import { activityQueryString, type ActivityFilters } from "@/lib/queries/activity";

interface Choice { value: string; label: string }
const QUICK = [["today", "Today"], ["7", "7 days"], ["30", "30 days"], ["any", "Any time"]] as const;

export default function Filters({ filters, actions, kinds }: { filters: ActivityFilters; actions: Choice[]; kinds: Choice[] }) {
  const router = useRouter();
  const zone = useZone();
  const now = useNow();
  const today = now ? dayIn(now, zone) : null;
  const [f, show] = useOptimistic(filters);
  const [busy, start] = useTransition();
  const [picking, setPicking] = useState(false);
  const quick = quickOf(f, today);
  const days = picking || (quick === "days" && !!today);

  const apply = (change: Partial<ActivityFilters>) => start(() => {
    const next = { ...f, ...change, page: 1, zone: zone === "UTC" ? undefined : zone };
    show(next);
    router.push(`/admin/activity${activityQueryString(next)}`, { scroll: false });
  });
  // While a year is being typed, the field already holds a date in the year 2.
  const pick = (end: "from" | "to", day: string) => { if (!day || day >= "2000") apply({ [end]: day }); };

  const list = (id: string, label: string, all: string, options: Choice[], value: string, key: "action" | "entity") => (
    <Field label={label} htmlFor={id}>
      <select id={id} className="adm-select" value={value} onChange={(e) => apply({ [key]: e.target.value })}>
        <option value="">{all}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );

  return (
    <div className="ac-filters" role="search" aria-label="Filter the activity" aria-busy={busy}>
      {list("ac-action", "What was done", "Anything", actions, f.action, "action")}
      {list("ac-entity", "To what", "Everything", kinds, f.entity, "entity")}
      <div className="adm-field">
        <span className="adm-label" id="ac-when">When</span>
        <div className="adm-seg" role="group" aria-labelledby="ac-when">
          {QUICK.map(([q, label]) => (
            <button key={q} type="button" aria-pressed={!days && quick === q} disabled={!today}
              onClick={() => { setPicking(false); apply(q === "any" ? { from: "", to: "" } : { from: quickFrom(q, today!), to: "" }); }}>{label}</button>
          ))}
          <button type="button" aria-pressed={days} aria-expanded={days} onClick={() => setPicking(true)}>Other days</button>
        </div>
      </div>
      {days && (
        <div className="ac-days">
          <Field label="First day" htmlFor="ac-from" error={f.from && f.to && f.from > f.to ? "This is after the last day." : undefined}>
            <input id="ac-from" key={`from${filters.from}`} type="date" className="adm-input" defaultValue={filters.from} max={today ?? undefined} onChange={(e) => pick("from", e.target.value)} />
          </Field>
          <Field label="Last day" htmlFor="ac-to">
            <input id="ac-to" key={`to${filters.to}`} type="date" className="adm-input" defaultValue={filters.to} max={today ?? undefined} onChange={(e) => pick("to", e.target.value)} />
          </Field>
        </div>
      )}
      {(f.action || f.entity || f.from || f.to) && (
        <Button look="quiet" icon="close" onClick={() => { setPicking(false); apply({ action: "", entity: "", from: "", to: "" }); }}>Clear filters</Button>
      )}
    </div>
  );
}
