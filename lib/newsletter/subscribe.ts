// Newsletter sign-up, run on the server with the service key.
//
// The form used to call the database's sign-up function from the browser. That
// function answers with the confirmation token, so anyone could confirm an address
// that wasn't theirs. The token now stays here and only leaves in the email.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Signup {
  email: string;
  frequency: "digest" | "instant";
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** The form's fields, cleaned, or the sentence to show next to it. */
export function parseSignup(body: unknown): Signup | { problem: string } {
  const form = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const email = text(form.email, 255).toLowerCase();
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
    return { problem: "Please enter a valid email address." };
  }
  return {
    email,
    frequency: form.frequency === "instant" ? "instant" : "digest",
  };
}

export type SignupResult =
  | { state: "pending"; token: string }
  | { state: "subscribed" }
  | { state: "blocked" };

/**
 * Save the sign-up as unconfirmed and return the token for its email. Someone who is
 * still unconfirmed, or who left before, gets a new token, so signing up again always
 * sends a working email.
 */
export async function saveSignup(sb: SupabaseClient, signup: Signup): Promise<SignupResult> {
  const { email, frequency } = signup;

  const blocked = await sb
    .from("blocked_email_domains")
    .select("domain")
    .eq("domain", email.slice(email.lastIndexOf("@") + 1))
    .limit(1);
  if (blocked.error) throw blocked.error;
  if (blocked.data.length > 0) return { state: "blocked" };

  // Twice, because the same address can be saved by another request in between.
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = await sb
      .from("newsletter_subscribers")
      .select("id,confirmed,unsubscribed_at")
      .eq("email", email)
      .maybeSingle();
    if (found.error) throw found.error;
    if (found.data?.confirmed && !found.data.unsubscribed_at) return { state: "subscribed" };

    const token = crypto.randomUUID();
    const row = {
      frequency,
      confirmed: false,
      unsubscribed_at: null,
      confirmation_token: token,
    };
    const saved = found.data
      ? await sb.from("newsletter_subscribers").update(row).eq("id", found.data.id)
      : await sb.from("newsletter_subscribers").insert({ email, ...row });
    if (!saved.error) return { state: "pending", token };
    if (saved.error.code !== "23505") throw saved.error;
  }
  throw new Error("sign-up kept colliding with another one for the same address");
}
