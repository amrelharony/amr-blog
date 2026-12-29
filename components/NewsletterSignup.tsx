"use client";
import Link from "next/link";
import { useState } from "react";
import { tell } from "@/lib/companion/signals";
import { DotFigure } from "./Exhibit";

// Newsletter sign-up. The server saves the address and emails a confirmation link.
export default function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [frequency, setFrequency] = useState<"digest" | "instant">("digest");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  const [status, setStatus] = useState<{ t: string; err: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    let wrong = false;
    try {
      const res = await fetch("/api/newsletter/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, frequency }),
      });
      const answer = await res.json().catch(() => null);
      wrong = res.status === 400;
      if (!res.ok) throw new Error(answer?.error || "Subscription failed. Please try again in a moment.");
      if (answer?.subscribed) {
        setStatus({ t: "You're already subscribed. 🎉", err: false });
        return;
      }
      if (answer?.ok !== true) throw new Error("Please try again in a moment.");
      document.dispatchEvent(new CustomEvent("ae:outcome", { detail: { action: "requested", content: "newsletter" } }));
      setStatus({ t: "Almost there — check your inbox to confirm. 📬", err: false });
      setSent((n) => n + 1);
      tell({ type: "subscribed" });
      setEmail("");
    } catch (err) {
      setStatus({ t: (err as Error).message || "Subscription failed.", err: true });
      tell({ type: "refused", field: wrong ? "email" : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="newsletter" className="lb-newsletter lb-reveal">
      <DotFigure className="fb-plate-letter" seed="newsletter" motif="letter" sent={sent} />
      <div className="lb-newsletter-title">Fintech Bilinguals by email</div>
      <div className="lb-newsletter-sub">
        The digest goes out on the 1st and 15th, only when there are new articles. Or choose an email for each new article.
      </div>
      <details className="fb-sample">
        <summary>Preview a sample issue</summary>
        <p>One article from the archive</p>
        <Link prefetch={false} href="/p/how-credit-card-companies-use-big-data-to-detect-fraud">
          How Credit Card Companies Use Big Data to Detect Fraud
        </Link>
        <p>Two card payments look identical. Which record tells you whether a customer paid twice?</p>
      </details>
      <form className="lb-newsletter-form" onSubmit={submit}>
        <label htmlFor="newsletter-email">Email address</label>
        <input id="newsletter-email" type="email" required maxLength={254} aria-describedby="newsletter-privacy"
          autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <fieldset className="lb-newsletter-freq">
          <legend className="lb-visually-hidden">Email frequency</legend>
          <label>
            <input
              type="radio"
              name="nl-frequency"
              checked={frequency === "digest"}
              onChange={() => setFrequency("digest")}
            />
            Digest on the 1st and 15th
          </label>
          <label>
            <input
              type="radio"
              name="nl-frequency"
              checked={frequency === "instant"}
              onChange={() => setFrequency("instant")}
            />
            Every new article
          </label>
        </fieldset>
        <p className="lb-newsletter-sub" id="newsletter-privacy">
          We save your email and delivery preference to send a confirmation link and your chosen updates.
          Confirm first, then unsubscribe from any issue.
        </p>
        <button type="submit" disabled={busy}>
          {busy ? "…" : "Subscribe"}
        </button>
      </form>
      {status && (
        <div role={status.err ? "alert" : "status"} className={"lb-newsletter-status visible" + (status.err ? " error" : "")}>
          {status.t}
        </div>
      )}
    </div>
  );
}
