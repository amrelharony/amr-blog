"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useConsole } from "@/components/admin/Console";
import Modal from "@/components/admin/Modal";
import When, { useNow } from "@/components/admin/When";
import { Button, Empty, Notice, Skeleton } from "@/components/admin/kit";
import { NO_NAME, byEnd, type Remark, type ReviewLink, type ReviewLinks } from "@/lib/admin/reviews";
import { count } from "@/lib/admin/time";
import { getBrowserClient } from "@/lib/supabase/browser";
import "./windows.css";

const WEEK = 7 * 86_400_000;
const never = () => () => {};
const address = (token: string) => `${location.origin}/review/${token}`;
const copy = (text: string) => (navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false));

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
    const token = crypto.randomUUID();
    setMaking(true);
    // Copied at once: some browsers only allow it right after the press.
    const [copied, { error }] = await Promise.all([copy(address(token)), getBrowserClient().rpc("create_review_link", { p_article_id: articleId, p_token: token })]);
    setMaking(false);
    if (error) return toast(`Could not make a link: ${error.message}`, "bad");
    const at = Date.now();
    setFresh((all) => [{ token, made: new Date(at).toISOString(), ends: new Date(at + WEEK).toISOString(), remarks: [] }, ...all]);
    toast(copied ? "Link copied. It works for 7 days." : "The link is ready. It works for 7 days.");
    again();
  };

  const end = async (link: ReviewLink) => {
    if (!(await ask({ title: "End this link now?", body: "Whoever has it can no longer open the draft. The feedback stays here.", yes: "End the link", danger: true }))) return;
    const r = await fetch("/api/review", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: link.token }) }).catch(() => null);
    const said = (await r?.json().catch(() => null)) as { ended?: string; error?: string } | null;
    if (!said?.ended) return toast(`Could not end the link: ${said?.error ?? "there is no connection to the site."}`, "bad");
    const over = (all: ReviewLink[]) => all.map((l) => (l.token === link.token ? { ...l, ends: said.ended! } : l));
    setFresh(over);
    setRead((old) => old && { ...old, links: over(old.links) });
    toast("The link has ended.");
  };

  if (!read) return <div className="adm-stack" aria-busy="true"><span className="adm-vh">Loading</span><Skeleton h={48} /><Skeleton h={132} /></div>;

  const button = <Button look="primary" icon="link" busy={making} onClick={make}>{open.length ? "Make another link" : "Make a link"}</Button>;
  return (
    <div className="adm-stack">
      {!read.opens && (
        <Notice tone="warn" title="Review links do not open yet">The site needs its service key to show a draft to someone who is not signed in. Add SUPABASE_SERVICE_ROLE_KEY in Vercel; it is in Supabase, under Settings, API Keys.</Notice>
      )}
      {failed && (
        <Notice tone="warn" title="Earlier links could not be read" action={<Button small onClick={again}>Try again</Button>}>You can still make a new one. {failed}</Notice>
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
  const url = address(link.token), newest = [...link.remarks].reverse();

  const take = async () => {
    if (await copy(url)) return toast("Link copied.");
    field.current?.focus();
    field.current?.select();
    toast("This browser does not allow copying from here. The link is selected, so copy it yourself.", "warn");
  };
  const share = () => navigator.share({ title: "A draft to read", url }).catch((e: Error) => { if (e.name !== "AbortError") toast("This browser could not share the link. Copy it instead.", "bad"); });

  return (
    <li>
      <div className="ew-until">
        <p><b>Made <When at={link.made} as="ago" /></b><span>Works until <When at={link.ends} as="moment" /></span></p>
        {onEnd && <Button look="quiet" small onClick={onEnd}>End it now</Button>}
      </div>
      <div className="ew-link">
        <input ref={field} className="adm-input" readOnly value={url} aria-label="Review link" onFocus={(e) => e.currentTarget.select()} />
        <Button icon="copy" onClick={take}><span>Copy</span></Button>
        {shares && <Button icon="send" onClick={share}><span>Share</span></Button>}
      </div>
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
