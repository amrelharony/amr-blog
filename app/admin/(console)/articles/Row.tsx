"use client";
import { useState, type MouseEvent, type SyntheticEvent } from "react";
import Link from "next/link";
import Icon from "@/components/admin/Icon";
import Menu from "@/components/admin/Menu";
import When from "@/components/admin/When";
import { Status } from "@/components/admin/kit";
import { CATEGORY_LABELS } from "@/lib/categories";
import { ARTICLE_STATE } from "@/lib/admin/status";
import { markWords, missingWords, type ArticleRow, type ListState, type Order } from "@/lib/admin/article-list";
import Plate from "./Plate";
import type { Work } from "./work";

/** Focus goes back to the menu's button first, so that it is still there after a question. */
const act = (run: () => unknown) => (e: MouseEvent<HTMLElement>) => {
  e.currentTarget.closest(".adm-menu")?.querySelector<HTMLElement>(":scope > button")?.focus({ preventScroll: true });
  void run();
};

function Actions({ row, work }: { row: ArticleRow; work: Work }) {
  // The list opens upwards where there is no room for it below.
  const [up, setUp] = useState(false);
  const place = (e: SyntheticEvent<HTMLElement>) => {
    const { top, bottom } = e.currentTarget.getBoundingClientRect();
    setUp(window.innerHeight - bottom < 340 && top > 340);
  };
  if (work.busy.has(row.id)) return <span className="ar-menu"><span className="adm-spin" role="status" aria-label="Saving" /></span>;
  return (
    <span className="ar-menu" onPointerDown={place} onFocus={place}>
      <Menu label={`More for “${row.title}”`} small up={up}>
        <Link href={`/admin/write/${row.id}`} prefetch={false}><Icon name="write" size={17} />Edit</Link>
        {row.published && <a href={`/p/${row.slug}`} target="_blank" rel="noopener"><Icon name="out" size={17} />Open on the site</a>}
        {row.state !== "draft" && <button type="button" onClick={act(() => work.copyLink(row))}><Icon name="link" size={17} />Copy the link</button>}
        <Link href={`/admin/write?copy=${row.id}`} prefetch={false}><Icon name="copy" size={17} />Make a copy</Link>
        <hr />
        {!row.published && <button type="button" onClick={act(() => work.publish([row]))}><Icon name="live" size={17} />{row.state === "draft" ? "Publish" : "Publish now"}</button>}
        {row.state !== "draft" && <button type="button" onClick={act(() => work.takeOffline([row]))}><Icon name="ban" size={17} />{row.published ? "Take offline" : "Cancel the schedule"}</button>}
        <button type="button" className="danger" onClick={act(() => work.remove([row]))}><Icon name="trash" size={17} />Delete</button>
      </Menu>
    </span>
  );
}

export default function Row({ row, state, order, work, chosen, leaving, picking, current, onPick, onSort, onHere }: {
  row: ArticleRow;
  state: ListState;
  order: Order;
  work: Work;
  chosen: boolean;
  /** Folding away, because it no longer belongs here. */
  leaving: boolean;
  /** On phones: a press anywhere on the card selects it. */
  picking: boolean;
  /** The row that the number keys are for. */
  current: boolean;
  onPick: (id: string, on: boolean, range: boolean) => void;
  /** Set where articles are being given their category. */
  onSort?: (row: ArticleRow, category: string) => void;
  onHere: (id: string) => void;
}) {
  const look = ARTICLE_STATE[row.state];
  const lacks = missingWords(row.missing);
  const status = <Status tone={look.tone} icon={look.icon}>{look.label}</Status>;
  const edited = order === "edited" || row.state === "draft";
  return (
    <li className={`ar-row ${leaving ? "leaving" : ""} ${chosen ? "chosen" : ""} ${current ? "now" : ""}`} inert={leaving} onFocus={() => onHere(row.id)}>
      <div className={`ar-in ${state.status === "live" || state.status === "draft" ? "ar-same" : ""}`}>
        <label className="ar-check">
          <input type="checkbox" checked={chosen} aria-label={`Select “${row.title}”`}
            onChange={(e) => onPick(row.id, e.target.checked, (e.nativeEvent as globalThis.MouseEvent).shiftKey)} />
        </label>
        <Link className="ar-link" id={`ar-${row.id}`} href={`/admin/write/${row.id}`} prefetch={false} aria-labelledby={`ar-t-${row.id}`} aria-describedby={`ar-s-${row.id}`}
          onClick={(e) => { if (picking) { e.preventDefault(); onPick(row.id, !chosen, false); } }}>
          <Plate slug={row.slug} />
          <span className="ar-text">
            <span className="ar-title" id={`ar-t-${row.id}`}>
              {markWords(row.title, state.q).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}
            </span>
            {onSort ? (
              <span className="ar-sub adm-clip two" id={`ar-s-${row.id}`}>{row.excerpt || row.tags.join(", ") || missingWords(row.missing.filter((m) => m !== "category"))}</span>
            ) : (
              <span className="ar-sub ar-dots" id={`ar-s-${row.id}`}>
                {state.needs === "details" && lacks && <b>{lacks}</b>}
                {row.category && <span>{row.category}</span>}
                {row.series && <span>{row.series}</span>}
                {state.needs !== "details" && lacks && <span>{lacks}</span>}
              </span>
            )}
          </span>
        </Link>
        {onSort ? (
          <div className="ar-sort" role="group" aria-label={`Category for “${row.title}”`}>
            {row.state !== "live" && status}
            {CATEGORY_LABELS.map((c, i) => <button key={c} type="button" className="adm-btn small" onClick={() => onSort(row, c)}>{c}<kbd aria-hidden="true">{i + 1}</kbd></button>)}
          </div>
        ) : (
          <div className="ar-meta">
            <span className="ar-views num">{(row.published || row.views > 0) && <>{row.views.toLocaleString("en")}<small> {row.views === 1 ? "view" : "views"}</small></>}</span>
            <span className="ar-date">{edited ? <>Edited <When at={row.updated_at} as="ago" /></> : row.published ? <When at={row.created_at} /> : <When at={row.scheduled_at} as="moment" />}</span>
            <span className="ar-status">{status}</span>
          </div>
        )}
        <Actions row={row} work={work} />
      </div>
    </li>
  );
}
