"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConsole } from "@/components/admin/Console";
import { Button } from "@/components/admin/kit";
import { getBrowserClient } from "@/lib/supabase/browser";
import { logActivity } from "@/lib/activity";
import { count } from "@/lib/admin/time";
import { answered, cannot, isAmr, nameOf, reach, repliesUnder, underHidden, undoSteps, withReplies, type CommentCard, type CommentStatus, type Node, type Show } from "@/lib/admin/comments";
import Comment, { Unseen } from "./Comment";

const unsent = (id: string) => `adm-reply-${id}`;
const kept = (id: string) => { try { return localStorage.getItem(unsent(id)) ?? ""; } catch { return ""; } };
const keep = (id: string, text: string) => { try { if (text) localStorage.setItem(unsent(id), text); else localStorage.removeItem(unsent(id)); } catch { /* only this visit, then */ } };

const DONE: Record<CommentStatus, { failed: string; many: string }> = {
  approved: { failed: "Could not approve", many: "approved" },
  spam: { failed: "Could not mark as spam", many: "marked as spam" },
  pending: { failed: "Could not hide", many: "hidden from readers" },
};

export default function Inbox({ cards, nodes, show, mailWorks, oneArticle }: {
  cards: CommentCard[];
  /** Every comment under the same articles, for what hangs together. */
  nodes: Node[];
  show: Show;
  /** Whether the site can send email at all. */
  mailWorks: boolean;
  oneArticle: boolean;
}) {
  const { toast, ask } = useConsole();
  const router = useRouter();
  const sb = getBrowserClient();
  const [, start] = useTransition();
  // What was done here since the page was read, so that a card leaves at once.
  const [moved, setMoved] = useState<Record<string, CommentStatus | "gone">>({});
  // Once the page itself says so it is forgotten, or it would hide what changes elsewhere later.
  const [read, setRead] = useState(nodes);
  if (read !== nodes) {
    setRead(nodes);
    setMoved(Object.fromEntries(Object.entries(moved).filter(([id, is]) => (nodes.find((n) => n.id === id)?.status ?? "gone") !== is)));
  }
  const [chosen, setChosen] = useState<string[]>([]);
  const [replying, setReplying] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  const thread = useMemo(() => nodes.filter((n) => moved[n.id] !== "gone").map((n) => ({ ...n, status: (moved[n.id] as CommentStatus) ?? n.status })), [nodes, moved]);
  const statusOf = (c: CommentCard) => moved[c.id] ?? c.status;
  const stays = (c: CommentCard) => { const s = statusOf(c); return s !== "gone" && (show === "all" || s === show); };
  const here = cards.filter(stays);
  const picked = chosen.filter((id) => here.some((c) => c.id === id));

  const refresh = () => {
    // Without a tab in the address the page would jump to another one when the last card leaves.
    const url = new URL(location.href);
    if (!url.searchParams.has("show")) {
      url.searchParams.set("show", show);
      window.history.replaceState(null, "", url);
    }
    start(() => router.refresh());
  };

  const focusOn = useCallback((id: string | undefined, scroll = true) => {
    const el = id && list.current?.querySelector<HTMLElement>(`[data-id="${id}"] > div > article`);
    if (!el) return;
    el.focus({ preventScroll: true });
    if (scroll) el.scrollIntoView({ block: "nearest" });
  }, []);
  // The message with “Undo” takes the focus away with it, so the comment that is back gets it.
  const back = useRef<string | null>(null);
  useEffect(() => {
    if (!back.current || !list.current?.querySelector(`li[data-id="${back.current}"]:not([inert])`)) return;
    if (document.activeElement === document.body) focusOn(back.current);
    back.current = null;
  }, [cards, moved, focusOn]);
  /** When cards leave, the one after them is next. */
  const goOn = (ids: string[]) => {
    const at = here.findIndex((c) => ids.includes(c.id));
    const next = here.slice(at).find((c) => !ids.includes(c.id)) ?? here.slice(0, at).findLast((c) => !ids.includes(c.id));
    if (next) focusOn(next.id);
    else document.getElementById("main-content")?.focus({ preventScroll: true });
  };

  /** The threads as they are now: readers may have answered since the page was read. */
  const readThreads = async (ids: string[]): Promise<Node[] | string> => {
    const under = [...new Set(cards.filter((c) => ids.includes(c.id)).map((c) => c.article_id))], all: Node[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("article_comments").select("id,article_id,parent_id,status,author_id").in("article_id", under).order("id").range(from, from + 999);
      if (error) return cannot(error.message);
      all.push(...(data as Node[]));
      if (data.length < 1000) return all;
    }
  };
  const mark = (which: Node[], as?: CommentStatus | "gone") => setMoved((m) => ({ ...m, ...Object.fromEntries(which.map((n) => [n.id, as ?? n.status])) }));
  const putBack = async (before: Node[], ids: string[]): Promise<string | null> => {
    for (const step of undoSteps(before, ids)) {
      const { error } = await sb.rpc("set_comment_status", { p_ids: step.ids, p_status: step.status });
      if (error) return cannot(error.message);
    }
    return null;
  };

  const setStatus = async (ids: string[], status: CommentStatus) => {
    const first = cards.find((c) => c.id === ids[0]);
    if (!first) return;
    const leaves = show !== "all" && show !== status;
    const was = reach(thread, ids, status).map((n) => ({ ...n }));
    if (leaves) goOn(ids);
    else focusOn(ids[0], false);
    mark(was, status);
    setChosen([]);
    if (replying && ids.includes(replying)) setReplying(null);
    const before = await readThreads(ids);
    const no = typeof before === "string" ? null : (await sb.rpc("set_comment_status", { p_ids: ids, p_status: status })).error;
    if (typeof before === "string" || no) {
      mark(was);
      toast(`${DONE[status].failed}: ${typeof before === "string" ? before : cannot(no!.message)}`, "bad");
      return;
    }
    const one = ids.length === 1, along = status === "approved" ? 0 : reach(before, ids, status).filter((n) => n.status === "approved" && !ids.includes(n.id)).length;
    const hidden = status === "approved" && one && underHidden(before, ids[0]);
    const whose = isAmr(first) ? "Your comment" : `${first.author_name}’s comment`;
    const says = one
      ? status === "approved" ? (hidden ? `${whose} is approved, but it answers a hidden one, so readers can’t see it yet.` : `Approved. Readers can see it now.`)
        : status === "spam" ? "Marked as spam." : before.find((n) => n.id === ids[0])?.status === "approved" ? "Hidden from readers. It is under Waiting now." : "Moved to Waiting."
      : `${count(ids.length, "comment")} ${DONE[status].many}.`;
    toast(`${says}${along ? ` ${count(along, "reply", "replies")} under ${one ? "it" : "them"} ${along === 1 ? "is" : "are"} hidden too.` : ""}`, hidden ? "warn" : "ok", {
      label: "Undo",
      run: async () => {
        const were = withReplies(before, ids);
        back.current = ids[0];
        mark(were);
        const failed = await putBack(before, ids);
        if (failed) {
          mark(were.filter((n) => was.some((w) => w.id === n.id)), status);
          toast(`Could not undo it: ${failed}`, "bad");
        } else {
          const old = were.find((n) => n.id === ids[0])!.status;
          await (one ? logActivity(sb, old, "comment", ids[0], nameOf(first)) : logActivity(sb, "bulk", "comment", null, `Put ${ids.length} comments back as they were`));
        }
        refresh();
      },
    });
    await logActivity(sb, status, "comment", one ? ids[0] : null, one ? nameOf(first) : `${ids.length} comment(s)`);
    refresh();
  };

  const remove = async (ids: string[]) => {
    const first = cards.find((c) => c.id === ids[0]);
    if (!first) return;
    const now = await readThreads(ids);
    if (typeof now === "string") return toast(`Could not delete: ${now}`, "bad");
    const replies = repliesUnder(now, ids), all = ids.length + replies, one = ids.length === 1;
    if (!(await ask({
      title: one ? `Delete ${isAmr(first) ? "your" : `${first.author_name}’s`} comment?` : `Delete ${count(ids.length, "comment")}?`,
      yes: all === 1 ? "Delete comment" : `Delete ${count(all, "comment")}`, danger: true,
      body: (
        <div className="adm-stack" style={{ gap: 12 }}>
          {one && <blockquote className="co-quote adm-clip two">{first.content}</blockquote>}
          {replies > 0 && <p><b className="co-strong">{count(replies, "reply", "replies")} under {one ? "it" : "them"} {replies === 1 ? "goes" : "go"} too.</b></p>}
          <p>This can’t be undone. Marking {one ? "it" : "them"} as spam also takes {one ? "it" : "them"} off the site{replies ? ", along with the replies," : ""} and can be undone.</p>
        </div>
      ),
    }))) return;
    const { error } = one ? await sb.rpc("delete_article_comment", { p_comment_id: ids[0] }) : await sb.rpc("delete_article_comments", { p_ids: ids });
    if (error) return toast(`Could not delete: ${cannot(error.message)}`, "bad");
    goOn(ids);
    mark(withReplies(now, ids), "gone");
    setChosen([]);
    if (replying && ids.includes(replying)) setReplying(null);
    toast(all === 1 ? "Comment deleted." : `${count(all, "comment")} deleted.`);
    await logActivity(sb, "delete", "comment", one && !replies ? ids[0] : null, one && !replies ? nameOf(first) : `${all} comment(s)`);
    refresh();
  };

  const openReply = (id: string) => {
    setReplying(id);
    setText(kept(id));
  };
  const closeReply = () => {
    if (replying) focusOn(replying, false);
    setReplying(null);
  };
  const send = async (c: CommentCard) => {
    const words = text.trim(), status = statusOf(c);
    if (!words || sending || status === "gone") return;
    setSending(true);
    const fail = (why: string) => {
      toast(`Could not send the reply: ${why}`, "bad");
      setSending(false);
    };
    // Only an approved comment can be answered.
    let before: Node[] | string = [];
    if (status !== "approved") {
      before = await readThreads([c.id]);
      if (typeof before === "string") return fail(before);
      const { error } = await sb.rpc("set_comment_status", { p_ids: [c.id], p_status: "approved" });
      if (error) return fail(cannot(error.message));
    }
    const { data: id, error } = await sb.rpc("post_article_comment", { p_article_id: c.article_id, p_parent_id: c.id, p_author: "Amr Elharony", p_content: words, p_notify_email: null });
    if (error) {
      const stuck = status !== "approved" && await putBack(before as Node[], [c.id]);
      if (stuck) mark([{ ...c, status: "approved" }]);
      return fail(`${cannot(error.message)}${stuck ? ` ${c.author_name}’s comment has been approved, though.` : ""}`);
    }
    const told = await fetch("/api/comments/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ comment_id: id }) }).then((r) => r.ok, () => false);
    keep(c.id, "");
    setText("");
    setReplying(null);
    setSending(false);
    const hidden = underHidden(thread, c.id), mail = c.wantsMail && !isAmr(c) && !hidden;
    if (show !== "all" && show !== "approved") goOn([c.id]);
    else focusOn(c.id, false);
    if (status !== "approved") mark([{ ...c, status: "approved" }]);
    toast([
      status === "approved" ? "Reply sent." : `Reply sent, and ${isAmr(c) ? "your" : `${c.author_name}’s`} comment is approved.`,
      hidden && "They answer a hidden comment, so readers can’t see them yet.",
      mail && (!mailWorks ? `${c.author_name} asked for an email, but the site has no email key yet, so none went out.` : told ? `${c.author_name} asked for an email about replies, and it is being sent.` : `The email to ${c.author_name} could not be started.`),
    ].filter(Boolean).join(" "), hidden || (mail && !(mailWorks && told)) ? "warn" : "ok");
    if (status !== "approved") await logActivity(sb, "approved", "comment", c.id, nameOf(c));
    await logActivity(sb, "reply", "comment", c.id, nameOf(c));
    refresh();
  };

  // J and K go through the cards; the other letters act on the one that has the focus.
  const act = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    act.current = (e) => {
      const at = e.target as HTMLElement;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || at.closest("textarea, select, input:not([type=checkbox]), .adm-menu, dialog") || document.querySelector("dialog[open]")) return;
      const now = here.findIndex((c) => c.id === document.activeElement?.closest<HTMLElement>("[data-id]")?.dataset.id);
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const step = key === "j" || (now >= 0 && key === "ArrowDown") ? 1 : key === "k" || (now >= 0 && key === "ArrowUp") ? -1 : 0;
      const card = here[now];
      if (step) {
        e.preventDefault();
        focusOn(here[Math.max(0, Math.min(here.length - 1, now + step))]?.id);
      } else if (card && key === "a" && statusOf(card) !== "approved") {
        e.preventDefault();
        setStatus([card.id], "approved");
      } else if (card && key === "s" && statusOf(card) !== "spam") {
        e.preventDefault();
        setStatus([card.id], "spam");
      } else if (card && key === "r" && card.article?.live && statusOf(card) !== "spam") {
        e.preventDefault();
        openReply(card.id);
      }
    };
  });
  useEffect(() => {
    const press = (e: KeyboardEvent) => act.current(e);
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  const every = here.length > 0 && picked.length === here.length;
  const offers = (s: CommentStatus) => here.some((c) => picked.includes(c.id) && statusOf(c) !== s);
  return (
    <>
      <div className={`co-bar${picked.length ? " on" : ""}`}>
        <label className="adm-check">
          <input type="checkbox" checked={every} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && !every; }} onChange={() => setChosen(every ? [] : here.map((c) => c.id))} disabled={!here.length} />
          {picked.length ? `${picked.length} chosen` : "Choose all"}
        </label>
        {picked.length ? (
          <div className="adm-actions">
            {offers("approved") && <Button small icon="check" onClick={() => setStatus(picked, "approved")}>Approve</Button>}
            {offers("spam") && <Button small icon="ban" onClick={() => setStatus(picked, "spam")}>Spam</Button>}
            {here.some((c) => picked.includes(c.id) && statusOf(c) === "approved") && <Button small onClick={() => setStatus(picked, "pending")}><Unseen />Hide</Button>}
            <Button small look="danger" icon="trash" onClick={() => remove(picked)}>Delete</Button>
          </div>
        ) : (
          <p className="co-keys"><span><kbd>J</kbd> <kbd>K</kbd> move</span><span><kbd>A</kbd> approve</span><span><kbd>S</kbd> spam</span><span><kbd>R</kbd> reply</span></p>
        )}
      </div>
      <ul className="co-list" ref={list}>
        {cards.map((c) => {
          const s = statusOf(c), out = !stays(c);
          return (
            <li key={c.id} data-id={c.id} className={out ? "out" : ""} inert={out}>
              <div>
                <Comment card={c} status={s === "gone" ? c.status : s} named={show === "all"} answered={answered(thread, c.id)} hiddenAbove={underHidden(thread, c.id)} mailWorks={mailWorks} oneArticle={oneArticle}
                  chosen={chosen.includes(c.id)} onChoose={() => setChosen(chosen.includes(c.id) ? chosen.filter((x) => x !== c.id) : [...chosen, c.id])}
                  reply={replying === c.id ? { text, sending, onText: (t) => { setText(t); keep(c.id, t); }, onSend: () => send(c), onClose: closeReply } : null}
                  onReply={() => (replying === c.id ? closeReply() : openReply(c.id))} onStatus={(to) => setStatus([c.id], to)} onDelete={() => remove([c.id])} />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
