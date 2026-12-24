"use client";
import { useId, useState } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/admin/Icon";
import Menu from "@/components/admin/Menu";
import When from "@/components/admin/When";
import { Button, Field, Status, type Tone } from "@/components/admin/kit";
import { count } from "@/lib/admin/time";
import { MAX_REPLY, address, isAmr, type CommentCard, type CommentStatus } from "@/lib/admin/comments";

const LOOK: Record<CommentStatus, { label: string; tone: Tone; icon: IconName }> = {
  approved: { label: "Approved", tone: "ok", icon: "live" },
  pending: { label: "Waiting", tone: "info", icon: "clock" },
  spam: { label: "Spam", tone: "off", icon: "ban" },
};

/** The kit has no icon for hiding yet: its eye, struck through. */
export const Unseen = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12c2.500-4.500 6-7 10-7s7.500 2.500 10 7c-2.500 4.500-6 7-10 7S4.500 16.500 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 20 20 4" /></svg>
);

interface Reply { text: string; sending: boolean; onText: (text: string) => void; onSend: () => void; onClose: () => void }

function ReplyBox({ card: c, status, hiddenAbove, mailWorks, reply }: { card: CommentCard; status: CommentStatus; hiddenAbove: boolean; mailWorks: boolean; reply: Reply }) {
  const id = useId();
  const over = reply.text.trim().length - MAX_REPLY;
  const mail = isAmr(c) || c.wantsMail == null ? null
    : !c.wantsMail ? `${c.author_name} left no address to be told of replies.`
      : mailWorks ? `${c.author_name} gets an email about your reply.` : `${c.author_name} asked for an email about replies, but the site has no email key yet.`;
  return (
    <form className="co-reply" onSubmit={(e) => { e.preventDefault(); reply.onSend(); }}>
      <Field label={isAmr(c) ? "Your reply" : `Your reply to ${c.author_name}`} htmlFor={id} hint={hiddenAbove ? "It answers a hidden comment, so readers see your reply only once that one is approved too." : mail}
        count={over > -500 ? (over > 0 ? <span className="co-over">{count(over, "character")} too many</span> : `${-over} left`) : undefined}>
        <textarea id={id} className="adm-textarea" value={reply.text} autoFocus onChange={(e) => reply.onText(e.target.value)}
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (over <= 0) reply.onSend(); }
            if (e.key === "Escape") { e.preventDefault(); reply.onClose(); }
          }} />
      </Field>
      <div className="adm-actions">
        <Button type="submit" look="primary" icon="reply" busy={reply.sending} disabled={!reply.text.trim() || over > 0}>{status === "approved" ? "Send reply" : "Approve and send reply"}</Button>
        <Button look="quiet" onClick={reply.onClose}>Close</Button>
      </div>
    </form>
  );
}

export default function Comment({ card: c, status, named, answered, hiddenAbove, mailWorks, oneArticle, chosen, onChoose, reply, onReply, onStatus, onDelete }: {
  card: CommentCard;
  status: CommentStatus;
  /** Says the status on the card, where the tab does not. */
  named: boolean;
  answered: boolean;
  /** What it answers is hidden, so readers can't see it either. */
  hiddenAbove: boolean;
  mailWorks: boolean;
  /** The page shows one article's comments and has named it already. */
  oneArticle: boolean;
  chosen: boolean;
  onChoose: () => void;
  reply: Reply | null;
  onReply: () => void;
  onStatus: (to: CommentStatus) => void;
  onDelete: () => void;
}) {
  const [whole, setWhole] = useState(false);
  const long = c.content.length > 640 || c.content.split("\n").length > 8;
  const unshown = hiddenAbove && status === "approved";
  const look = LOOK[status], who = isAmr(c) ? "your comment" : `${c.author_name}’s comment`;
  return (
    <article className="adm-card co-card" tabIndex={-1} aria-label={isAmr(c) ? "Your comment" : `Comment by ${c.author_name}`}>
      <header>
        <label className="co-pick"><input type="checkbox" checked={chosen} onChange={onChoose} aria-label={`Choose ${who}`} /></label>
        <p>
          <b><bdi>{c.author_name}</bdi></b>{isAmr(c) && <span className="co-you">you</span>}
          <span className="adm-row-s"> <When at={c.created_at} as="ago" /></span>
        </p>
        {named && <Status tone={look.tone} icon={look.icon}>{look.label}</Status>}
      </header>
      <div className="co-in">
        <div className="co-says">
          {c.parent_id && <blockquote className="co-quote"><span className="adm-clip two">{c.parent ? <><b><bdi>{c.parent.name}</bdi>:</b> {c.parent.content}</> : "Answers a comment that can’t be read."}</span></blockquote>}
          <p className={`co-words${long && !whole ? " cut" : ""}`} dir="auto">{c.content}</p>
          {long && <button type="button" className="adm-link co-whole" onClick={() => setWhole(!whole)} aria-expanded={whole}>{whole ? "Show less" : "Show all of it"}</button>}
        </div>
        {(!oneArticle || c.likes || answered || unshown) && <p className="co-under">
          {!oneArticle && (c.article ? (
            <span className="co-where">Under {c.article.live
              ? <a className="adm-link" href={`/p/${encodeURIComponent(c.article.slug)}#lbCommentsSection`} target="_blank" rel="noopener">{c.article.title}</a>
              : <>{c.article.title}, which is not live</>}</span>
          ) : <span className="co-where">Under a deleted article</span>)}
          {!!c.likes && <span className="co-fact"><Icon name="heart" size={15} />{count(c.likes, "like")}</span>}
          {answered && <span className="co-fact"><Icon name="reply" size={15} />You replied</span>}
          {unshown && <span className="co-fact warn"><Icon name="warn" size={15} />Not shown, since it answers a hidden comment</span>}
        </p>}
        {reply && <ReplyBox card={c} status={status} hiddenAbove={hiddenAbove} mailWorks={mailWorks} reply={reply} />}
        {!reply && (
          <div className="co-do">
            {status !== "approved" && <Button small icon="check" onClick={() => onStatus("approved")}>Approve</Button>}
            {status === "approved" && <Button small onClick={() => onStatus("pending")}><Unseen />Hide</Button>}
            {status === "pending" && <Button small icon="ban" onClick={() => onStatus("spam")}>Spam</Button>}
            {c.article?.live && status !== "spam" && <Button small icon="reply" onClick={onReply}>Reply</Button>}
            <Menu small label={`More for ${who}`}>
              {status === "approved" && <button type="button" onClick={() => onStatus("spam")}><Icon name="ban" />Mark as spam</button>}
              {status === "spam" && <button type="button" onClick={() => onStatus("pending")}><Icon name="clock" />Move to Waiting</button>}
              {c.article && !oneArticle && <Link href={address({ show: "all", article: c.article_id })}><Icon name="filter" />All under this article</Link>}
              {c.article && <Link href={`/admin/write/${c.article_id}`}><Icon name="write" />Edit the article</Link>}
              <hr />
              <button type="button" className="danger" onClick={onDelete}><Icon name="trash" />Delete</button>
            </Menu>
          </div>
        )}
      </div>
    </article>
  );
}
