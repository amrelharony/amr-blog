import { deliver } from "./mail";
import { articleEmailHTML } from "./notify";

const check = "FB-HOURLY-20261226";
const fixture = {
  title: `[TEST] Fintech Bilinguals delivery check ${check}`,
  slug: "",
  excerpt: "This one-time test checks the hourly article notification email. It went only to the site owner. No action is needed.",
  tldr: null,
  tags: ["Owner test"],
  created_at: "2026-12-26T12:00:00.000Z",
};

/**
 * Caller must first claim the one-time job and pass only its privately stored
 * owner address. Never accept an address from an HTTP request. A true result
 * means the provider accepted the message. Verify receipt separately.
 */
export async function sendOwnerProbe(ownerEmail: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (typeof window !== "undefined" || !key?.trim()) return false;
  if (typeof ownerEmail !== "string" || ownerEmail.length > 254 ||
      !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(ownerEmail)) return false;

  try {
    const outcome = await deliver(key, {
      from: "Amr Elharony <noreply@updates.amrelharony.com>",
      to: [ownerEmail],
      subject: fixture.title,
      html: articleEmailHTML(fixture, null),
    }, `article/${check}/PREVIEW`);
    return outcome === "sent";
  } catch {
    return false;
  }
}
