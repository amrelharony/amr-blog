// The console's shared parts that need no state, so server and client pages can
// both use them. Styles are in app/admin/admin.css.
import Link from "next/link";
import type { ButtonHTMLAttributes, CSSProperties, MouseEvent, ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

export type Tone = "ok" | "warn" | "bad" | "info" | "off";
const TONE_ICON: Record<Tone, IconName> = { ok: "live", warn: "warn", bad: "bad", info: "info", off: "draft" };

/** The top of every page: its name, one sentence on where things stand, and what can be done. */
export function PageHead({ title, sub, back, children }: {
  title: ReactNode;
  sub?: ReactNode;
  back?: { href: string; label: string };
  /** Buttons, on the right. */
  children?: ReactNode;
}) {
  return (
    <header className="adm-head">
      <div>
        {back && <Link className="adm-back" href={back.href}><Icon name="back" size={16} />{back.label}</Link>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="adm-actions">{children}</div>}
    </header>
  );
}

export function Card({ title, sub, action, className = "", id, children }: {
  title?: ReactNode;
  sub?: ReactNode;
  /** A link or button at the right of the card's title. */
  action?: ReactNode;
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section className={`adm-card ${className}`} id={id}>
      {(title || action) && (
        <div className="adm-card-head">
          {title && <h2>{title}</h2>}
          {action}
          {sub && <p>{sub}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

export interface StatItem {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
}

/** A row of figures in one frame. */
export function Stats({ items }: { items: StatItem[] }) {
  return (
    <div className="adm-stats">
      {items.map((s) => {
        const inside = <><span className="t">{s.label}</span><span className="v">{s.value}</span>{s.note != null && <span className="n">{s.note}</span>}</>;
        return s.href
          ? <Link key={s.label} className="adm-stat" href={s.href}>{inside}</Link>
          : <div key={s.label} className="adm-stat">{inside}</div>;
      })}
    </div>
  );
}

/** Up or down against a period before, as a share. Nothing when there is nothing to compare with. */
export function Delta({ now, before, label }: { now: number; before: number | null; label?: string }) {
  if (!before) return null;
  const share = (now - before) / before;
  const flat = Math.abs(share) < 0.005;
  return (
    <span className={`adm-delta ${flat ? "" : share > 0 ? "up" : "down"}`}>
      {!flat && <Icon name={share > 0 ? "up" : "down"} size={14} />}
      {flat ? "No change" : `${Math.abs(share) >= 0.1 ? Math.round(Math.abs(share) * 100) : (Math.abs(share) * 100).toFixed(1)}% ${share > 0 ? "more" : "less"}`}
      {label ? ` ${label}` : ""}
    </span>
  );
}

/** A state in words, with its own shape as well as its colour. */
export function Status({ tone, icon, children, title }: { tone: Tone; icon?: IconName; children: ReactNode; title?: string }) {
  return <span className={`adm-status ${tone}`} title={title}><Icon name={icon ?? TONE_ICON[tone]} size={15} />{children}</span>;
}

export function Notice({ tone = "info", icon, title, action, children }: {
  tone?: Exclude<Tone, "off">;
  icon?: IconName;
  title?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`adm-notice ${tone}`} role={tone === "bad" ? "alert" : "status"}>
      <Icon name={icon ?? TONE_ICON[tone]} size={18} />
      <div>
        {title && <b>{title}</b>}
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ icon = "spark", tone, title, action, children }: { icon?: IconName; /** For an empty list that is good news. */ tone?: "ok"; title: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`adm-empty ${tone ?? ""}`}>
      <Icon name={icon} size={30} />
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action && <div className="adm-actions">{action}</div>}
    </div>
  );
}

type Look = "primary" | "quiet" | "danger";
export const btn = (look?: Look | "" | (Look | "")[], small = false, icon = false) =>
  ["adm-btn", ...(Array.isArray(look) ? look : [look]), small && "small", icon && "icon"].filter(Boolean).join(" ");

export function Button({ look, small, icon, label, busy, children, className = "", ...rest }: {
  look?: Look | (Look | "")[];
  small?: boolean;
  icon?: IconName;
  /** Names a button that shows only an icon. */
  label?: string;
  /** While its own work runs. It ignores presses but keeps the focus, which a disabled button would lose. */
  busy?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`${btn(look, small, !children)} ${className}`} aria-label={label} title={rest.title ?? label}
      {...(busy && { "aria-busy": true, "aria-disabled": true, disabled: false, onClick: (e: MouseEvent) => e.preventDefault() })}>
      {busy ? <span className="adm-spin" aria-hidden="true" /> : icon && <Icon name={icon} size={small ? 16 : 18} />}
      {children}
    </button>
  );
}

/** A label over its control, with a hint or an error under it. */
export function Field({ label, htmlFor, count, hint, error, children, className = "" }: {
  label: ReactNode;
  htmlFor?: string;
  /** At the right of the label, such as "42 of 160". */
  count?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`adm-field ${className}`}>
      <label className="adm-label" htmlFor={htmlFor}>{label}{count != null && <small>{count}</small>}</label>
      {children}
      {error ? <span className="adm-err" role="alert">{error}</span> : hint && <span className="adm-hint">{hint}</span>}
    </div>
  );
}

export interface BarRow { key: string; label: ReactNode; value: number; shown?: ReactNode; href?: string; external?: boolean }

/** Amounts side by side, one ink, longest first as given. A full bar is `of`, or the longest when there is no whole to be a part of. */
export function Bars({ rows, unit, of }: { rows: BarRow[]; unit?: string; of?: number }) {
  const max = of || Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="adm-bars">
      {rows.map((r) => (
        <li key={r.key}>
          {r.href ? <Link className="adm-clip" href={r.href} target={r.external ? "_blank" : undefined}>{r.label}</Link> : <span className="adm-clip">{r.label}</span>}
          <span>{r.shown ?? `${r.value.toLocaleString("en")}${unit ? ` ${unit}` : ""}`}</span>
          <i style={{ "--w": `${(r.value / max) * 100}%` } as CSSProperties} />
        </li>
      ))}
    </ul>
  );
}

export function Skeleton({ h, w }: { h: number; w?: number | string }) {
  return <div className="adm-skel" style={{ height: h, width: w }} />;
}

/** While a page loads: its head, then blocks of about the right size. */
export function PageLoading({ blocks = [96, 320] }: { blocks?: number[] }) {
  return (
    <div aria-busy="true" className="adm-stack">
      <span className="adm-vh">Loading</span>
      <div className="adm-stack" style={{ gap: 10, marginBottom: 8 }}><Skeleton h={36} w="min(100%, 260px)" /><Skeleton h={18} w="min(100%, 420px)" /></div>
      {blocks.map((h, i) => <Skeleton key={i} h={h} />)}
    </div>
  );
}
