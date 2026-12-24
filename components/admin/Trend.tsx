"use client";
// Visits per day as an engraver would cut them: a line, and under it the fine level
// strokes that shade a banknote. The days before, for comparison, are one thin line.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Gap, Point } from "@/lib/admin/views";
import { count, dateLabel } from "@/lib/admin/time";

const PAD = { top: 14, right: 8, bottom: 26, left: 40 };

/** Round steps for the axis: three or four lines from zero to just above the most. */
export function ticks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / 3, unit = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= rough && Number.isInteger(s)) ?? 1);
  const out = [0];
  while (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
}

const within = (day: string, gaps: Gap[]) => gaps.some((g) => day >= g.from && day <= g.to);

/** Whole stretches of counted days, by place; a gap ends one and starts the next. */
function stretches(line: Point[], gaps: Gap[]): number[][] {
  const runs: number[][] = [];
  line.forEach((p, i) => {
    if (within(p.day, gaps)) return;
    if (i && !within(line[i - 1].day, gaps) && runs.length) runs[runs.length - 1].push(i);
    else runs.push([i]);
  });
  return runs;
}

export default function Trend({ points, before, gaps = [], beforeGaps = [], unit = "visit", height = 230, name }: {
  points: Point[];
  /** The same number of days just before, drawn day under day. */
  before?: Point[] | null;
  /** Days when nothing was counted: the line breaks there and the days are shaded. */
  gaps?: Gap[];
  /** The same among the days before: their line breaks there too. */
  beforeGaps?: Gap[];
  unit?: string;
  height?: number;
  /** Says what the chart shows, for screen readers. */
  name: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const id = useId();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const n = points.length;
  const lines = ticks(Math.max(...points.map((p) => p.views), ...(before ?? []).map((p) => p.views)));
  const top = lines[lines.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right), h = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * w : w / 2);
  const y = (v: number) => PAD.top + h - (v / top) * h;
  const missing = (day: string) => within(day, gaps);

  const runs = stretches(points, gaps);
  const path = (run: number[], line = points) => run.map((i, k) => `${k ? "L" : "M"}${x(i).toFixed(1)} ${y(line[i].views).toFixed(1)}`).join("");
  const under = runs.map((r) => `${path(r)}L${x(r[r.length - 1]).toFixed(1)} ${y(0)}L${x(r[0]).toFixed(1)} ${y(0)}Z`).join("");
  const was = before && stretches(before, beforeGaps).map((r) => path(r, before)).join("");
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 92))));

  const point = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - PAD.left) / Math.max(1, w)) * (n - 1)))));
  };
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(n - 1, to)));
  };
  const on = at == null ? null : points[at];

  return (
    <div className="adm-trend" ref={box} style={{ height }} tabIndex={0} role="group" aria-label={`${name}. Use the arrow keys to read it day by day.`}
      onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }} onKeyDown={keys} onBlur={() => setAt(null)}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <clipPath id={`${id}u`}><path d={under} /></clipPath>
            <pattern id={`${id}h`} width="8" height="4" patternUnits="userSpaceOnUse"><path className="hatch" d="M0 .5H8" /></pattern>
          </defs>
          {lines.map((v) => (
            <g key={v}>
              <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} />
              <text x={PAD.left - 9} y={y(v) + 4} textAnchor="end">{v >= 10_000 ? `${v / 1000}k` : v.toLocaleString("en")}</text>
            </g>
          ))}
          {gaps.map((g) => {
            const a = points.findIndex((p) => p.day >= g.from), b = points.findLastIndex((p) => p.day <= g.to);
            const left = Math.max(PAD.left, x(a) - w / n / 2), right = Math.min(width - PAD.right, x(b) + w / n / 2);
            return (
              <g key={g.from}>
                <rect className="gap" x={left} y={PAD.top} width={Math.max(2, right - left)} height={h} />
                {right - left > 96 && <text className="gap-t" x={(left + right) / 2} y={PAD.top + 18} textAnchor="middle">Not counted</text>}
              </g>
            );
          })}
          <rect x={PAD.left} y={PAD.top} width={w} height={h} fill={`url(#${id}h)`} clipPath={`url(#${id}u)`} />
          {was && <path className="before" d={was} />}
          {runs.map((r) => (r.length > 1 ? <path key={r[0]} className="line" d={path(r)} /> : <circle key={r[0]} className="dot" cx={x(r[0])} cy={y(points[r[0]].views)} r={3.5} />))}
          {points.map((p, i) => i % every === 0 && (
            <text key={p.day} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i > n - 1 - every / 2 ? "end" : "middle"}>{dateLabel(p.day).slice(0, -5)}</text>
          ))}
          {on && at != null && (
            <>
              <line className="cross" x1={x(at)} x2={x(at)} y1={PAD.top} y2={PAD.top + h} />
              {!missing(on.day) && <circle className="dot" cx={x(at)} cy={y(on.views)} r={5} />}
            </>
          )}
        </svg>
      )}
      {on && at != null && (
        <div className="adm-tip" role="status" style={{ transform: `translate(${x(at) > width / 2 ? `calc(${x(at) - 12}px - 100%)` : `${x(at) + 12}px`}, ${PAD.top}px)` }}>
          <span>{dateLabel(on.day)}</span>
          <b>{missing(on.day) ? "Not counted" : count(on.views, unit)}</b>
          {before?.[at] && <span>{within(before[at].day, beforeGaps) ? "Not counted" : count(before[at].views, unit)} on {dateLabel(before[at].day).slice(0, -5)}</span>}
        </div>
      )}
    </div>
  );
}
