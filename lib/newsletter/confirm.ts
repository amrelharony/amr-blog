// Pure helpers for the confirmation link (app/api/newsletter/confirm). Kept free of
// Supabase/Next so the token check and the PostgREST result shape are unit-testable.

/** GET-side confirm token: URL-safe charset, bounded length. */
export function isValidConfirmToken(token: string | null): boolean {
  return !!token && token.length <= 500 && /^[\w-]+$/.test(token);
}

/** confirm_newsletter returns a boolean — false for an unknown/expired/used
 *  token — and PostgREST replies HTTP 200 even when it returns false, so
 *  `res.ok` alone isn't a success signal. Treat ONLY an explicit `false` as
 *  failure so any other return shape can't regress valid confirmations. */
export function confirmationSucceeded(resOk: boolean, body: unknown): boolean {
  if (!resOk) return false;
  return body !== false;
}
