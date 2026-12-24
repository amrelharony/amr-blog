"use client";
// The feedback under a private draft (app/review/[token]): what was written through the
// link so far, and a form for more.
import { useEffect, useRef, useState, type FormEvent } from "react";
import When from "@/components/admin/When";
import { LONGEST, NO_NAME, wasKept, type Remark } from "@/lib/admin/reviews";
import { getBrowserClient } from "@/lib/supabase/browser";

const NAME = "review-name";
/** Feedback that was not sent yet waits in this browser, for one who closes the page halfway. */
const recall = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const remember = (key: string, value: string) => { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* private mode */ } };

interface Kept { state?: string; remarks?: Remark[] }

export default function ReviewComments({ link, initial }: { /** The last part of the page's address: the token and its signature. */ link: string; initial: Remark[] }) {
  const token = link.split(".")[0];
  const [remarks, setRemarks] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ bad?: boolean; text: string } | null>(null);
  const who = useRef<HTMLInputElement>(null), what = useRef<HTMLTextAreaElement>(null);
  const unsent = `review-text:${token}`;

  useEffect(() => {
    if (who.current && !who.current.value) who.current.value = recall(NAME);
    if (what.current && !what.current.value) what.current.value = recall(unsent);
  }, [unsent]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const box = what.current, name = who.current?.value.trim() ?? "", text = box?.value.trim() ?? "";
    if (!box || busy) return;
    if (!text) {
      setSaid({ bad: true, text: "Write your feedback first." });
      box.focus();
      return;
    }
    setBusy(true);
    setSaid(null);
    remember(NAME, name);
    const { error } = await getBrowserClient().rpc("add_review_comment", { p_token: token, p_reviewer: name || NO_NAME, p_comment_text: text, p_paragraph_index: 0 });
    // No error does not mean that it was kept: the database is silent about a link that has ended.
    const now: Kept | null = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link }) }).then((r) => r.json(), () => null).catch(() => null);
    setBusy(false);
    if (now?.remarks) setRemarks(now.remarks);
    if (now?.remarks && wasKept({ name, text }, remarks, now.remarks)) {
      box.value = "";
      remember(unsent, "");
      setSaid({ text: "Thank you. Your feedback was sent." });
    } else if (now?.state === "ended") {
      setSaid({ bad: true, text: "This link has ended, so your feedback was not kept. Copy it from the box above and send it another way." });
    } else if (error) {
      setSaid({ bad: true, text: "Your feedback could not be sent. It is still in the box above, so please try again." });
    } else {
      setSaid({ bad: true, text: "This page can’t tell whether your feedback arrived. Reload it to look, and keep a copy of what is in the box above." });
    }
  };

  return (
    <section className="rv-back" id="feedback" aria-labelledby="feedback-title">
      <h2 id="feedback-title">Feedback</h2>
      <p>What is clear, what is not, and what would you change? Everyone who has this link can read what is written here.</p>
      {remarks.length > 0 && (
        <ul>
          {remarks.map((r, i) => (
            <li key={i}>
              <div><b>{r.name}</b><When at={r.at} as="ago" /></div>
              <p dir="auto">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form className="rv-send" onSubmit={send} noValidate>
        <label htmlFor="review-name">Your name <span>(if you like)</span></label>
        <input id="review-name" ref={who} autoComplete="name" maxLength={60} dir="auto" />
        <label htmlFor="review-text">Your feedback</label>
        <textarea id="review-text" ref={what} maxLength={LONGEST} dir="auto" onInput={(e) => remember(unsent, e.currentTarget.value)} />
        <button type="submit" disabled={busy}>{busy ? "Sending" : "Send feedback"}</button>
        <p className={`rv-said ${said?.bad ? "bad" : ""}`} role={said?.bad ? "alert" : "status"}>{said?.text}</p>
      </form>
    </section>
  );
}
