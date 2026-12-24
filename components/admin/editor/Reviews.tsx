"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useConsole } from "@/components/admin/Console";
import Modal from "@/components/admin/Modal";
import When, { useNow } from "@/components/admin/When";
import { Button, Empty, Notice, Skeleton } from "@/components/admin/kit";
import { NO_NAME, byEnd, type Remark, type ReviewLink, type ReviewLinks } from "@/lib/admin/reviews";
import { count } from "@/lib/admin/time";
import "./windows.css";

const never = () => () => {};
const NO_SITE = "there is no connection to the site.";
const copy = (text: string) => (navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false));
/** Copies a text that is still on its way. Safari only allows copying that starts with the press itself, so it is handed the promise. */
const copySoon = async (text: Promise<string>) => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]);
    return true;
  } catch {
    return text.then(copy, () => false); // older browsers, which don't take promises
  }
};
/** Makes a link, or says why it can't. */
async function newLink(article: string): Promise<ReviewLink> {
  const r = await fetch("/api/review", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ article }) }).catch(() => null);
  const said = (await r?.json().catch(() => null)) as (ReviewLink & { error?: string }) | null;
  if (!said?.path) throw new Error(said?.error ?? NO_SITE);
  return said;
}

export default function Reviews({ open, onClose, articleId }: { open: boolean; onClose: () => void; articleId: string }) {
  return (
    <Modal open={open} onClose={onClose} title="Send for review" width={660} className="ew-reviews">
      <Links key={articleId} articleId={articleId} />
    </Modal>
  );
}

function Links({ articleId }: { articleId: string }) {
  const { toast, ask } = useConsole();
  const now = useNow();
  const [read, setRead] = useState<ReviewLinks | null>(null);
  const [failed, setFailed] = useState("");
  // Links made just now, so that they show even where the list can't be read.
  const [fresh, setFresh] = useState<ReviewLink[]>([]);
  const [making, setMaking] = useState(false);
  const [tries, setTries] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  /** The pressed button went away with what it did, so the focus goes to what comes next. */
  const goOn = (to: string) => requestAnimationFrame(() => { if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>(to)?.focus(); });
  const again = useCallback(() => setTries((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    fetch(`/api/review?article=${articleId}`)
      .then(async (r) => {
        const said = (await r.json().catch(() => null)) as (Partial<ReviewLinks> & { error?: string }) | null;
        if (!live) return;
        setFailed(said?.links ? "" : said?.error ?? "The site did not answer.");
        setRead((old) => (said?.links ? { links: said.links, opens: said.opens !== false } : old ?? { links: [], opens: said?.opens !== false }));
      })
      .catch(() => {
        if (!live) return;
        setFailed("There is no connection to the site.");
        setRead((old) => old ?? { links: [], opens: true });
      });
    return () => { live = false; };
  }, [articleId, tries]);

  const { open, ended } = useMemo(() => {
    const known = read?.links ?? [];
    return byEnd([...fresh.filter((f) => !known.some((l) => l.token === f.token)), ...known], now ?? 0);
  }, [read, fresh, now]);
  const past = useMemo(() => ended.flatMap((l) => l.remarks).sort((a, b) => Date.parse(b.at ?? "") - Date.parse(a.at ?? "") || 0), [ended]);

  const make = async () => {
    setMaking(true);
    const made = newLink(articleId);
    const copied = await copySoon(made.then((l) => location.origin + l.path));
    const link = await made.catch((e: Error) => e);
    setMaking(false);
    if (link instanceof Error) return toast(`Could not make a link: ${link.message}`, "bad");
    setFresh((all) => [link, ...all]);
    toast(copied ? "Link copied. It works for 7 days." : "The link is ready. It works for 7 days.");
    goOn(".ew-link button");
    again();
  };

  const end = async (link: ReviewLink) => {
    if (!(await ask({ title: "End this link now?", body: "Whoever has it can no longer open the draft. The feedback stays here.", yes: "End the link", danger: true }))) return;
    const r = await fetch("/api/review", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: link.token }) }).catch(() => null);
    const said = (await r?.json().catch(() => null)) as { ended?: string; error?: string } | null;
    if (!said?.ended) return toast(`Could not end the link: ${said?.error ?? NO_SITE}`, "bad");
    const over = (all: ReviewLink[]) => all.map((l) => (l.token === link.token ? { ...l, ends: said.ended! } : l));
    setFresh(over);
    setRead((old) => old && { ...old, links: over(old.links) });
    toast("The link has ended.");
    goOn(".adm-btn.primary");
  };

  if (!read) return <div className="adm-stack" aria-busy="true"><span className="adm-vh">Loading</span><Skeleton h={48} /><Skeleton h={132} /></div>;

  const button = read.opens && <Button look="primary" icon="link" busy={making} onClick={make}>{open.length ? "Make another link" : "Make a link"}</Button>;
  return (
    <div className="adm-stack" ref={box}>
      {!read.opens && (
        <Notice tone="warn" title="Review links do not open yet">The site needs its service key to show a draft to someone who is not signed in. Add SUPABASE_SERVICE_ROLE_KEY in Vercel; it is in Supabase, under Settings, API Keys.</Notice>
      )}
      {failed && (
        <Notice tone="warn" title="Earlier links could not be read" action={<Button small onClick={again}>Try again</Button>}>{read.opens && "You can still make a new one. "}{failed}</Notice>
      )}
      {open.length ? (
        <>
          <div className="ew-send"><p>Whoever has a link can read this article as you last saved it, and leave feedback.</p>{button}</div>
          <ul className="ew-links">{open.map((l) => <Open key={l.token} link={l} onEnd={read.opens ? () => end(l) : undefined} />)}</ul>
        </>
      ) : (
        <Empty icon="send" title={past.length ? "No link works at the moment" : "Let someone read it first"} action={button}>
          A review link opens this article as you last saved it, for 7 days, and whoever has the link can leave feedback.
        </Empty>
      )}
      {past.length > 0 && <section className="ew-past"><h3>From links that have ended</h3><Remarks of={past} /></section>}
    </div>
  );
}

function Open({ link, onEnd }: { link: ReviewLink; onEnd?: () => void }) {
  const { toast } = useConsole();
  const field = useRef<HTMLInputElement>(null);
  const shares = useSyncExternalStore(never, () => typeof navigator.share === "function", () => false);
  const url = link.path && location.origin + link.path, newest = [...link.remarks].reverse();

  const take = async (url: string) => {
    if (await copy(url)) return toast("Link copied.");
    field.current?.focus();
    field.current?.select();
    toast("This browser does not allow copying from here. The link is selected, so copy it yourself.", "warn");
  };
  const share = (url: string) => navigator.share({ title: "A draft to read", url }).catch((e: Error) => { if (e.name !== "AbortError") toast("This browser could not share the link. Copy it instead.", "bad"); });

  return (
    <li>
      <div className="ew-until">
        <p><b>Made <When at={link.made} as="ago" /></b><span>Works until <When at={link.ends} as="moment" /></span></p>
        {onEnd && <Button look="quiet" small onClick={onEnd}>End it now</Button>}
      </div>
      {url && (
        <div className="ew-link">
          <input ref={field} className="adm-input" readOnly value={url} aria-label="Review link" onFocus={(e) => e.currentTarget.select()} />
          <Button icon="copy" onClick={() => take(url)}><span>Copy</span></Button>
          {shares && <Button icon="send" onClick={() => share(url)}><span>Share</span></Button>}
        </div>
      )}
      {newest.length ? <><h3>{count(newest.length, "remark")}</h3><Remarks of={newest} /></> : <p className="ew-none">Nobody has left feedback yet.</p>}
    </li>
  );
}

const Remarks = ({ of }: { of: Remark[] }) => (
  <ul className="ew-remarks">
    {of.map((r, i) => (
      <li key={i}>
        <div><b dir="auto">{r.name === NO_NAME ? "No name given" : r.name}</b><When at={r.at} as="ago" /></div>
        <p dir="auto">{r.text}</p>
      </li>
    ))}
  </ul>
);
