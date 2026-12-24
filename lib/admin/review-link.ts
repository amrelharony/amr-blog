// The address of a review link: /review/<token>.<signature>. The database lists its
// tokens to anyone who asks until its rules are tightened, so a token alone opens
// nothing. The signature is made with the service key and never stored; a new service
// key ends the links made with the old one. Server only: the author gets whole addresses.
import { createHmac } from "node:crypto";
import { secretMatches } from "@/lib/auth/secret";
import { isToken } from "./reviews";

const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY;

/** 16 bytes, 128 bits. Of that length base64url never ends in "-" or "_", which mail programs like to leave out of a link. */
const signature = (token: string, secret: string) => createHmac("sha256", secret).update(`review-link:${token}`).digest().subarray(0, 16).toString("base64url");

/** The path that opens the draft behind a token; null where the site has no service key. */
export function reviewPath(token: string, secret = key()): string | null {
  return secret && isToken(token) ? `/review/${token}.${signature(token, secret)}` : null;
}

/** The token in the last part of such a path, or null when the signature is not ours. */
export function signedToken(part: unknown, secret = key()): string | null {
  if (typeof part !== "string" || !secret) return null;
  const [token, signed, ...more] = part.split(".");
  return isToken(token) && !more.length && secretMatches(signed ?? null, signature(token, secret)) ? token : null;
}
