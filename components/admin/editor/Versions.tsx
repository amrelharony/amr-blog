"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import Icon from "@/components/admin/Icon";
import Modal from "@/components/admin/Modal";
import When from "@/components/admin/When";
import { Button, Empty, Notice, Skeleton } from "@/components/admin/kit";
import { amounts, diffText, folded, paragraphs, type Paragraph, type Piece } from "@/lib/admin/diff";
import { count } from "@/lib/admin/time";
import "./windows.css";

interface Text { title: string; excerpt: string; content: string; tags: string[] }
interface Kept { id: string; version_number: number; created_at: string; title: string | null }
interface Full extends Kept { excerpt: string | null; content: string | null; tags: string[] | null }

interface Props {
  open: boolean;
  onClose: () => void;
  articleId: string;
  /** What the editor holds now. */
  current: Text;
  /** Puts the version in the editor, unsaved. */
  onRestore: (v: Text & { number: number }) => void;
}

export default function Versions(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Versions" width={1040} height={900} className="ew-versions" bare>
      <Shelf key={props.articleId} {...props} />
    </Modal>
  );
}

function Shelf({ articleId, current, onClose, onRestore }: Props) {
  const [list, setList] = useState<Kept[] | null>(null);
  const [failed, setFailed] = useState("");
  const [tries, setTries] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [texts, setTexts] = useState<Record<string, Text | string | null>>({});
  const [plain, setPlain] = useState(false);
  const box = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let live = true;
    getBrowserClient().rpc("list_article_versions", { p_article_id: articleId }).then(({ data, error }: { data: Kept[] | null; error: { message: string } | null }) => {
      if (!live) return;
      setFailed(error?.message ?? "");
      setList(error ? null : data ?? []);
    });
    return () => { live = false; };
  }, [articleId, tries]);

  // The newest is open from the start. On a phone the list comes first, so nothing is chosen yet.
  const id = chosen ?? list?.[0]?.id ?? null, text = id ? texts[id] : null;
  useEffect(() => {
    if (!id || text != null) return;
    let live = true;
    getBrowserClient().rpc("get_article_version", { p_version_id: id }).then(({ data, error }: { data: Full[] | null; error: { message: string } | null }) => {
      const v = data?.[0];
      if (live) setTexts((all) => ({ ...all, [id]: v ? { title: v.title ?? "", excerpt: v.excerpt ?? "", content: v.content ?? "", tags: v.tags ?? [] } : error ? `The database said: ${error.message}` : "It is not there any more." }));
    });
    return () => { live = false; };
  }, [id, text]);

  const keys = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all = [...(box.current?.querySelectorAll("button") ?? [])];
    all[all.indexOf(document.activeElement as HTMLButtonElement) + step]?.focus();
  };
  const back = () => {
    const last = chosen;
    setChosen(null);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-id="${last}"]`)?.focus());
  };
  const shown = list?.find((v) => v.id === id);

  return (
    <>
      <header>
        <h2>Versions</h2>
        <Button look="quiet" small icon="close" label="Close" onClick={onClose} />
      </header>
      {failed ? (
        <div className="body"><Notice tone="bad" title="The versions could not be read" action={<Button small onClick={() => { setFailed(""); setTries(tries + 1); }}>Try again</Button>}>The database said: {failed}</Notice></div>
      ) : !list ? (
        <div className="body adm-stack" aria-busy="true"><span className="adm-vh">Loading</span><Skeleton h={52} /><Skeleton h={52} /><Skeleton h={52} /></div>
      ) : !list.length ? (
        <div className="body"><Empty icon="history" title="No earlier versions yet">Each time you save this article, the text from before is kept here. You can then see what changed and go back to it.</Empty></div>
      ) : (
        <div className="ew-two" data-chosen={chosen ? "" : undefined}>
          <ul className="ew-list" ref={box} onKeyDown={keys}>
            {list.map((v, i) => {
              const title = v.title?.trim() || "Untitled", later = i ? list[i - 1].title?.trim() || "Untitled" : current.title.trim() || "Untitled";
              return (
                <li key={v.id}>
                  <button type="button" data-id={v.id} aria-current={v.id === id ? "true" : undefined} onClick={() => setChosen(v.id)}>
                    <b>Version {v.version_number}</b><span><When at={v.created_at} as="ago" /></span>
                    {title !== later && <small><span className="adm-vh">Its title: </span>{title}</small>}
                    <Icon name="next" size={17} />
                  </button>
                </li>
              );
            })}
          </ul>
          <section className="ew-view" aria-label={shown && `Version ${shown.version_number}`}>
            <div className="ew-bar">
              {chosen && <Button look="quiet" small icon="back" className="ew-back" autoFocus onClick={back}>All versions</Button>}
              {shown && <p><b>Version {shown.version_number}</b><span>The text until <When at={shown.created_at} as="moment" /></span></p>}
              <div className="adm-seg" role="group" aria-label="What to show">
                <button type="button" aria-pressed={!plain} onClick={() => setPlain(false)}>Changes</button>
                <button type="button" aria-pressed={plain} onClick={() => setPlain(true)}>Full text</button>
              </div>
            </div>
            {typeof text === "string" ? (
              <div className="ew-text"><Notice tone="bad" title="This version could not be read" action={<Button small onClick={() => setTexts({ ...texts, [id!]: null })}>Try again</Button>}>{text}</Notice></div>
            ) : text && shown ? (
              <Version key={id} number={shown.version_number} own={text} current={current} plain={plain} onRestore={onRestore} />
            ) : (
              <div className="ew-text adm-stack" aria-busy="true"><Skeleton h={26} w="60%" /><Skeleton h={90} /><Skeleton h={120} /></div>
            )}
          </section>
        </div>
      )}
    </>
  );
}

const Words = ({ of }: { of: Piece[] }) => of.map((p, i) => (p.kind === "added" ? <ins key={i}>{p.text}</ins> : p.kind === "removed" ? <del key={i}>{p.text}</del> : <span key={i}>{p.text}</span>));

/** Lines of a list or a table stand close together, headings stand out. */
function Lines({ of }: { of: Paragraph[] }) {
  return of.map((p, i) => {
    const text = p.map((x) => x.text).join("");
    return <p key={i} dir="auto" className={/^\s*#{1,6}\s/.test(text) ? "head" : /^\s*(?:[-*+>|]|\d+[.)])/.test(text) ? "close" : undefined}><Words of={p} /></p>;
  });
}

function Fold({ of }: { of: Paragraph[] }) {
  const [open, setOpen] = useState(false);
  if (open) return <Lines of={of} />;
  return <button type="button" className="ew-fold" onClick={() => setOpen(true)}><Icon name="down" size={16} />{count(of.length, "paragraph")} unchanged</button>;
}

/** From what the editor holds to what the version holds; null where they agree. */
function compare(now: Text, then: Text) {
  const from = (a: string, b: string) => (a.trim() === b.trim() ? null : diffText(a, b));
  const title = from(now.title, then.title), excerpt = from(now.excerpt, then.excerpt), content = from(now.content, then.content);
  const tags = then.tags.join("\n") !== now.tags.join("\n");
  return { title, excerpt, tags, content: content && { parts: folded(paragraphs(content)), words: amounts(content) }, same: !title && !excerpt && !tags && !content };
}

function Version({ number, own, current, plain, onRestore }: { number: number; own: Text; current: Text; plain: boolean; onRestore: Props["onRestore"] }) {
  const changes = useMemo(() => compare(current, own), [current, own]);
  const { title, excerpt, content } = own, words = changes.content?.words;

  return (
    <>
      <div className="ew-text" tabIndex={0} role="region" aria-label={plain ? "Full text" : "Changes"}>
        {plain ? (
          <>
            <h3 className="ew-title">{title || "Untitled"}</h3>
            {excerpt && <p className="ew-excerpt">{excerpt}</p>}
            {own.tags.length > 0 && <p className="ew-tags">{own.tags.map((t) => <span className="adm-chip" key={t}>{t}</span>)}</p>}
            <div className="ew-words">{content.trim() ? <Lines of={paragraphs([{ kind: "same", text: content }])} /> : <p className="none">This version has no text.</p>}</div>
          </>
        ) : changes.same ? (
          <Empty icon="live" title="Nothing differs">This version and the editor hold the same title, excerpt, tags and text.</Empty>
        ) : (
          <>
            <p className="ew-key"><ins>Only in version {number}</ins><del>Only in the editor now</del></p>
            {changes.title && <section><h3>Title</h3><div className="ew-words"><p><Words of={changes.title} /></p></div></section>}
            {changes.excerpt && <section><h3>Excerpt</h3><div className="ew-words"><Lines of={paragraphs(changes.excerpt)} /></div></section>}
            {changes.tags && (
              <section>
                <h3>Tags</h3>
                <p className="ew-tags">
                  {own.tags.map((t) => <span className="adm-chip" key={t}>{current.tags.includes(t) ? t : <ins>{t}</ins>}</span>)}
                  {current.tags.filter((t) => !own.tags.includes(t)).map((t) => <span className="adm-chip" key={t}><del>{t}</del></span>)}
                </p>
              </section>
            )}
            {changes.content && words && (
              <section>
                <h3>Text<small>{[words.added && `${count(words.added, "word")} only here`, words.removed && `${count(words.removed, "word")} only in the editor`].filter(Boolean).join(", ") || "Signs and spaces only"}</small></h3>
                <div className="ew-words">{changes.content.parts.map((p, i) => ("fold" in p ? <Fold key={i} of={p.fold} /> : <Lines key={i} of={[p.show]} />))}</div>
              </section>
            )}
          </>
        )}
      </div>
      <footer>
        <p>A version holds the title, excerpt, tags and text. Category, address, series and summary stay as they are now.</p>
        <Button look="primary" disabled={changes.same} onClick={() => onRestore({ number, ...own })}>Use this version</Button>
      </footer>
    </>
  );
}
