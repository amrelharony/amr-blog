"use client";
import { useState, type ReactNode } from "react";
import { Button, Card } from "@/components/admin/kit";

export interface TableTwin {
  /** Names the table for screen readers. */
  caption: string;
  head: string[];
  /** The first cell of a row says what the row is; the others are figures. */
  rows: (string | number)[][];
}

/** A chart in a card, with the same numbers as a table one press away. */
export default function ChartCard({ title, sub, lead, chart, foot, table, className }: {
  title: string;
  sub?: ReactNode;
  /** Stays above both the chart and the table. */
  lead?: ReactNode;
  chart: ReactNode;
  /** Belongs to the chart: its legend. */
  foot?: ReactNode;
  table: TableTwin;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card title={title} sub={sub} className={className} action={
      <Button className="an-swap" look="quiet" small icon={asTable ? "chart" : "numbers"} onClick={() => setAsTable(!asTable)}>{asTable ? "Show the chart" : "Show as a table"}</Button>
    }>
      {lead}
      {asTable ? (
        <div className="an-table" tabIndex={0} role="group" aria-label={table.caption}>
          <table className="adm-table">
            <caption className="adm-vh">{table.caption}</caption>
            <thead><tr>{table.head.map((h, i) => <th key={h} scope="col" className={i ? "r" : ""}>{h}</th>)}</tr></thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={String(r[0])}>{r.map((c, i) => (i ? <td key={i} className="r">{typeof c === "number" ? c.toLocaleString("en") : c}</td> : <th key={i} scope="row">{c}</th>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <>{chart}{foot}</>}
    </Card>
  );
}
