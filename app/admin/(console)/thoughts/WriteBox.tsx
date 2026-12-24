"use client";
// Writing a thought: the words, what can be put into them, the poll, and beside it all
// the post as it will stand on the site.
import { flushSync } from "react-dom";
import { useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useConsole } from "@/components/admin/Console";
import type { IconName } from "@/components/admin/Icon";
import { Button, Field } from "@/components/admin/kit";
import { count } from "@/lib/admin/time";
import {
  LEAST_ANSWERS, MAX, MOST_ANSWERS, mark, newPoll, putVideo, readPollCode, videoId,
  type Change, type Mark, type PollForm, type Problems, type ThoughtForm,
} from "@/lib/admin/thought-form";
import type { Poll } from "@/lib/types";
import Preview from "./Preview";

const TOOLS: { kind: Mark; icon: IconName; label: string }[] = [
  { kind: "bold", icon: "bold", label: "Bold" },
  { kind: "italic", icon: "italic", label: "Italic" },
  { kind: "code", icon: "code", label: "Code" },
  { kind: "topic", icon: "tag", label: "Topic" },
  { kind: "hidden", icon: "eye", label: "Hidden" },
];

function PollFields({ poll, saved, problems, onChange, onRemove }: { poll: PollForm; saved?: Poll | null; problems: Problems; onChange: (p: PollForm) => void; onRemove: () => void }) {
  const id = useId();
  const list = useRef<HTMLOListElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const answers = poll.answers;
  const full = answers.length >= MOST_ANSWERS;
  const focus = (i: number) => list.current?.querySelectorAll("input")[i]?.focus();
  const add = () => {
    if (full) return;
    // Drawn at once, so that the next letter typed already lands in it.
    flushSync(() => onChange({ ...poll, answers: [...answers, { key: Math.max(0, ...answers.map((a) => a.key)) + 1, text: "" }] }));
    focus(answers.length);
  };
  const drop = (key: number) => {
    // Its button goes with it, so the next one takes the focus.
    flushSync(() => onChange({ ...poll, answers: answers.filter((x) => x.key !== key) }));
    more.current?.querySelector("button")?.focus({ preventScroll: true });
  };
  // Enter goes on to the next answer, and makes one while there is room.
  const enter = (e: KeyboardEvent, i: number) => {
    if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (i + 1 < answers.length) focus(i + 1);
    else if (answers[i]?.text.trim()) add();
  };
  return (
    <fieldset className="th-poll">
      <legend className="adm-vh">Poll</legend>
      <Field label="Question" htmlFor={`${id}q`} error={problems.question}>
        <input id={`${id}q`} className="adm-input" value={poll.question} autoFocus={!poll.question && !saved} aria-invalid={!!problems.question || undefined}
          onChange={(e) => onChange({ ...poll, question: e.target.value })} onKeyDown={(e) => enter(e, -1)} />
      </Field>
      <div className="adm-field">
        <span className="adm-label">Answers</span>
        <ol ref={list}>
          {answers.map((a, i) => {
            const votes = a.from != null ? saved?.options[a.from]?.votes : 0;
            return (
              <li key={a.key}>
                <input className="adm-input" aria-label={`Answer ${i + 1}`} value={a.text} aria-invalid={!!problems.answers || undefined}
                  onChange={(e) => onChange({ ...poll, answers: answers.map((x) => (x.key === a.key ? { ...x, text: e.target.value } : x)) })} onKeyDown={(e) => enter(e, i)} />
                {!!votes && <small className="num">{count(votes, "vote")}</small>}
                {answers.length > LEAST_ANSWERS && <Button look="quiet" icon="close" label={`Remove answer ${i + 1}`} onClick={() => drop(a.key)} />}
              </li>
            );
          })}
        </ol>
        {problems.answers && <span className="adm-err" role="alert">{problems.answers}</span>}
      </div>
      <div className="adm-actions" ref={more}>
        {!full && <Button small icon="plus" onClick={add}>Add an answer</Button>}
        <Button look="quiet" small icon="trash" onClick={onRemove}>Remove the poll</Button>
      </div>
    </fieldset>
  );
}

export default function WriteBox({ form, onChange, problems, saved, pinned, box, id }: {
  form: ThoughtForm;
  onChange: (form: ThoughtForm) => void;
  problems: Problems;
  /** The poll as it is saved, for the votes it has. */
  saved?: Poll | null;
  pinned?: boolean;
  box: RefObject<HTMLTextAreaElement | null>;
  id: string;
}) {
  const { toast } = useConsole();
  const [link, setLink] = useState<{ url: string; wrong?: boolean } | null>(null);
  const tools = useRef<HTMLDivElement>(null);
  const left = MAX - form.text.trim().length;

  const write = (text: string) => {
    const code = form.poll ? null : readPollCode(text);
    if (!code) return onChange({ ...form, text });
    onChange({ ...form, text: code.rest, poll: code.poll });
    toast("The poll code is now a poll with its own fields.", "info");
  };
  /** Types into the field as a person would, so that Ctrl Z takes it back. */
  const put = (c: Change) => {
    const el = box.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(c.from, c.to);
    if (!document.execCommand("insertText", false, c.put)) {
      el.setRangeText(c.put, c.from, c.to);
      write(el.value);
    }
    el.setSelectionRange(...c.select);
  };
  const wrap = (kind: Mark) => {
    const el = box.current;
    if (el) put(mark(kind, el.value, el.selectionStart, el.selectionEnd));
  };
  const video = () => {
    const el = box.current;
    if (!el || !link) return;
    const found = videoId(link.url);
    if (!found) return setLink({ ...link, wrong: true });
    setLink(null);
    put(putVideo(found, el.value, el.selectionStart, el.selectionEnd));
  };
  const dropPoll = () => {
    flushSync(() => onChange({ ...form, poll: null }));
    tools.current?.querySelector<HTMLElement>("button:last-child")?.focus({ preventScroll: true }); // the one that makes a poll
  };
  const keys = (e: KeyboardEvent) => {
    const kind = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && ({ b: "bold", i: "italic" } as Record<string, Mark>)[e.key.toLowerCase()];
    if (!kind) return;
    e.preventDefault();
    wrap(kind);
  };

  return (
    <div className="th-write">
      <div className="th-fields">
        <Field label="Your thought" htmlFor={id} error={problems.text}
          count={<span className={left < 0 ? "th-over" : ""}>{left < 0 ? `${count(-left, "character")} too many` : `${left} left`}</span>}>
          <textarea id={id} ref={box} data-autofocus className="adm-textarea th-text" value={form.text} aria-invalid={!!problems.text || left < 0 || undefined}
            onChange={(e) => write(e.target.value)} onKeyDown={keys} />
        </Field>
        <div className="th-tools" role="group" aria-label="Put into the text" ref={tools}>
          {TOOLS.map((t) => <Button key={t.kind} look="quiet" small icon={t.icon} onClick={() => wrap(t.kind)}>{t.label}</Button>)}
          <Button look="quiet" small aria-expanded={!!link} onClick={() => setLink(link ? null : { url: "" })}><VideoIcon />Video</Button>
          {!form.poll && <Button look="quiet" small icon="poll" onClick={() => onChange({ ...form, poll: newPoll() })}>Poll</Button>}
        </div>
        {link && (
          <div className="th-link">
            <Field label="YouTube link" htmlFor={`${id}v`} error={link.wrong ? "This is not a link to a YouTube video." : undefined}>
              <input id={`${id}v`} className="adm-input" type="url" inputMode="url" autoFocus value={link.url} aria-invalid={link.wrong || undefined}
                onChange={(e) => setLink({ url: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); video(); }
                  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setLink(null); box.current?.focus(); }
                }} />
            </Field>
            <Button onClick={video} disabled={!link.url.trim()}>Add video</Button>
          </div>
        )}
        {form.poll && <PollFields poll={form.poll} saved={saved} problems={problems} onChange={(poll) => onChange({ ...form, poll })} onRemove={dropPoll} />}
      </div>
      <Preview form={form} pinned={pinned} />
    </div>
  );
}

const VideoIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5.500h18v13H3zM10 9.200v5.600l4.800-2.800z" /></svg>
);

