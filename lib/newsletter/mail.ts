// One email through Resend, for the senders that go through a list of people.

export interface Mail {
  from: string;
  to: string[];
  subject: string;
  html: string;
}

/**
 * - sent: accepted, now or by an earlier try with the same key.
 * - refused: Resend won't take this one, for example a malformed address. Go on.
 * - down: delivery is blocked or still pending. Stop and resume with this person.
 */
export type Delivery = "sent" | "refused" | "down";

const TIMEOUT_MS = 15_000;
const TRIES = 3;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * `key` names this email to this person. Resend remembers it for 24 hours and doesn't
 * send the same one twice, so a run that was cut off can safely repeat its last batch.
 */
export async function deliver(apiKey: string, mail: Mail, key: string): Promise<Delivery> {
  const body = JSON.stringify(mail);
  for (let attempt = 1; ; attempt++) {
    let pause = 500 * attempt;
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": key.slice(0, 256),
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return "sent";
      if (res.status === 401 || res.status === 403) return "down";
      if (res.status === 409) {
        // A successful replay returns the original 2xx. Only an in-flight
        // request can be retried safely here, with the same key and body.
        const conflict = await res.json().catch(() => null);
        if (conflict?.name !== "concurrent_idempotent_requests") return "refused";
      } else if (res.status === 429) {
        // The daily and monthly limits also answer 429, and waiting doesn't help those.
        if (/quota/.test(await res.text().catch(() => ""))) return "down";
        pause = Math.min(5, Number(res.headers?.get("retry-after")) || 1) * 1000;
      } else if (res.status < 500) {
        return "refused";
      }
    } catch (e) {
      // A second 15 s wait would eat the whole run.
      if ((e as Error)?.name === "TimeoutError") return "down";
    }
    if (attempt >= TRIES) return "down";
    await wait(pause);
  }
}

// The digest route may run for 60 s. Stop early enough to save where we are.
const RUN_BUDGET_MS = 40_000;

/** Send to these people in order. `done` is how many of them need nothing more. */
export async function deliverAll<T>(
  apiKey: string,
  people: T[],
  compose: (person: T) => { mail: Mail; key: string },
): Promise<{ done: number; sent: number; down: boolean }> {
  const started = Date.now();
  let done = 0;
  let sent = 0;
  for (const person of people) {
    if (Date.now() - started > RUN_BUDGET_MS) break;
    const { mail, key } = compose(person);
    const outcome = await deliver(apiKey, mail, key);
    if (outcome === "down") return { done, sent, down: true };
    if (outcome === "sent") sent++;
    done++;
  }
  return { done, sent, down: false };
}
