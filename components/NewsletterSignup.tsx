"use client";
import { useState } from "react";
import { tell } from "@/lib/companion/signals";
import { DotFigure } from "./Exhibit";

// Newsletter sign-up. The server saves the address and emails a confirmation link
// (app/api/newsletter/confirm), and also checks for a company address and a job title.
export default function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [job, setJob] = useState("");
  const [phone, setPhone] = useState("");
  const [frequency, setFrequency] = useState<"digest" | "instant">("digest");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  const [status, setStatus] = useState<{ t: string; err: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/newsletter/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, jobTitle: job, phone, frequency }),
      });
      const answer = await res.json().catch(() => null);
      if (!res.ok) throw new Error(answer?.error || "Subscription failed. Please try again in a moment.");
      if (answer?.subscribed) {
        setStatus({ t: "You're already subscribed. 🎉", err: false });
        return;
      }
      setStatus({ t: "Almost there — check your inbox to confirm. 📬", err: false });
      setSent((n) => n + 1);
      tell({ type: "subscribed" });
      setEmail("");
      setJob("");
      setPhone("");
    } catch (err) {
      setStatus({ t: (err as Error).message || "Subscription failed.", err: true });
      tell({ type: "refused" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lb-newsletter lb-reveal">
      <DotFigure className="fb-plate-letter" seed="newsletter" motif="letter" sent={sent} />
      <div className="lb-newsletter-title">Biweekly Digest</div>
      <div className="lb-newsletter-sub">
        New articles on Agile, FinTech &amp; Digital Transformation — straight to your inbox. Corporate email required.
      </div>
      <form className="lb-newsletter-form" onSubmit={submit}>
        <input type="email" required aria-label="Work email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="lb-newsletter-fields">
          <input type="text" required aria-label="Job title" autoComplete="organization-title" placeholder="Job title" value={job} onChange={(e) => setJob(e.target.value)} />
          <input type="tel" aria-label="Phone (optional)" autoComplete="tel" placeholder="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <fieldset className="lb-newsletter-freq">
          <legend className="lb-visually-hidden">Email frequency</legend>
          <label>
            <input
              type="radio"
              name="nl-frequency"
              checked={frequency === "digest"}
              onChange={() => setFrequency("digest")}
            />
            📬 Biweekly digest
          </label>
          <label>
            <input
              type="radio"
              name="nl-frequency"
              checked={frequency === "instant"}
              onChange={() => setFrequency("instant")}
            />
            ⚡ Every new article
          </label>
        </fieldset>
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
