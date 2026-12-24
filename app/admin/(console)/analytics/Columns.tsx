"use client";
// Upright bars from one baseline, for amounts by day.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ticks } from "@/components/admin/Trend";

const PAD = { top: 22, right: 4, bottom: 26, left: 36 };

export interface Column {
  key: string;
  /** Under the bar. Left out where labels would touch. */
  label: string;
  value: number;
  /** The value in words, in the box that follows the pointer. */
  says: string;
  /** Over it: which bar this is. */
  full: string;
  /** Under it, when there is more to know. */
  note?: string;
}

export default function Columns({ bars, height = 210, name }: { bars: Column[]; height?: number; /** Says what the chart shows, for screen readers. */ name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const n = bars.length;
  const most = Math.max(...bars.map((b) => b.value));
  const lines = ticks(most);
  const top = lines[lines.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right), h = height - PAD.top - PAD.bottom;
  const slot = w / n, thick = Math.max(2, Math.min(24, slot - Math.min(10, Math.max(2, slot * 0.3))));
  const mid = (i: number) => PAD.left + slot * (i + 0.5);
  const y = (v: number) => PAD.top + h - (v / top) * h;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / (n > 7 ? 74 : 32)))));
  const best = bars.findIndex((b) => b.value === most);
  const bar = (i: number) => {
    const tall = y(0) - y(bars[i].value), r = Math.min(4, tall, thick / 2), left = mid(i) - thick / 2;
    return `M${left} ${y(0)}V${y(0) - tall + r}q0 ${-r} ${r} ${-r}H${left + thick - r}q${r} 0 ${r} ${r}V${y(0)}Z`;
  };

  const point = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - PAD.left) / Math.max(1, slot)))));
  };
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(n - 1, to)));
  };
  const on = at == null ? null : bars[at];

  return (
    <div className="adm-trend an-columns" ref={box} style={{ height }} tabIndex={0} role="group" aria-label={`${name}. Use the arrow keys to read it bar by bar.`}
      onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }} onKeyDown={keys} onBlur={() => setAt(null)}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {lines.map((v) => (
            <g key={v}>
              <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} />
              <text x={PAD.left - 9} y={y(v) + 4} textAnchor="end">{v.toLocaleString("en")}</text>
            </g>
          ))}
          {at != null && <rect className="an-slot" x={PAD.left + slot * at} y={PAD.top} width={slot} height={h} />}
          {bars.map((b, i) => b.value > 0 && <path key={b.key} className="an-bar" d={bar(i)} />)}
          {most > 0 && at == null && <text className="an-most" x={mid(best)} y={y(most) - 7} textAnchor="middle">{Math.round(most).toLocaleString("en")}</text>}
          {bars.map((b, i) => i % every === 0 && (n - i > every / 2 || i === 0) && <text key={b.key} x={mid(i)} y={height - 6} textAnchor={n > 7 && i === 0 ? "start" : "middle"} dx={n > 7 && i === 0 ? -thick / 2 : 0}>{b.label}</text>)}
        </svg>
      )}
      {on && at != null && (
        <div className="adm-tip" role="status" style={{ transform: `translate(${mid(at) > width / 2 ? `calc(${mid(at) - slot / 2 - 8}px - 100%)` : `${mid(at) + slot / 2 + 8}px`}, ${PAD.top}px)` }}>
          <span>{on.full}</span>
          <b>{on.says}</b>
          {on.note && <span>{on.note}</span>}
        </div>
      )}
    </div>
  );
}
