import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { LinkedInRunError, runLinkedIn } from "@/scripts/publish-linkedin.mjs";

const context = Buffer.from("fintechbilinguals:linkedin:v1");
const renewal = Buffer.from("fintechbilinguals:linkedin:renewal:v1");
type Credentials = { LINKEDIN_ACCESS_TOKEN: string; LINKEDIN_PERSON_URN: string };
type Connection = { digest: string; author: string; clientId: string; secret: string; expires: number };

// Never forward arbitrary environment overrides (including a database host).
function credentials(input: unknown): Credentials {
  if (!input || typeof input !== "object") throw new Error("Invalid credentials");
  const { LINKEDIN_ACCESS_TOKEN: token, LINKEDIN_PERSON_URN: author } = input as Credentials;
  if (typeof token !== "string" || !/^[\x21-\x7e]{16,8192}$/.test(token) ||
      typeof author !== "string" || !/^urn:li:person:[\w-]{1,150}$/.test(author))
    throw new Error("Invalid credentials");
  return { LINKEDIN_ACCESS_TOKEN: token, LINKEDIN_PERSON_URN: author };
}

function wrappingKey() {
  const value = process.env.PUBLISHING_WRAP_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw new Error("Missing wrapping key");
  return Buffer.from(value, "hex");
}

function seal(data: Credentials | Connection, aad = context) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", wrappingKey(), nonce);
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64");
}

function open(sealed: string, aad: Buffer) {
  const bytes = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", wrappingKey(), bytes.subarray(0, 12));
  decipher.setAAD(aad);
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
}

async function stored() {
  const { data, error } = await createServiceClient().from("publishing_config")
    .select("sealed").eq("name", "linkedin").maybeSingle();
  if (error) throw new Error("Configuration unavailable");
  return data ? credentials(open(data.sealed, context)) : null;
}

function run(account: Credentials, checkOnly: boolean) {
  return runLinkedIn({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ...account,
  }, { checkOnly });
}

export async function provision(input: unknown, expiresAt: string | null = null) {
  const next = credentials(input);
  const current = await stored();
  if (current && current.LINKEDIN_PERSON_URN !== next.LINKEDIN_PERSON_URN) return false;
  const report = await run(next, true);
  if (!report.ok || !report.checkOnly) return false;
  const { error } = await createServiceClient().from("publishing_config")
    .upsert({ name: "linkedin", sealed: seal(next), changed_at: new Date().toISOString(), expires_at: expiresAt });
  if (error) return false;
  const saved = await stored();
  return saved?.LINKEDIN_PERSON_URN === next.LINKEDIN_PERSON_URN &&
    saved.LINKEDIN_ACCESS_TOKEN === next.LINKEDIN_ACCESS_TOKEN;
}

export async function linkedinStep(checkOnly: boolean) {
  try {
    const account = await stored();
    if (account) return await run(account, checkOnly);
  } catch (error) {
    if (error instanceof LinkedInRunError) return error.report;
  }
  return { ok: false, checkOnly, uncertain: 0 };
}

// The operator workflow knows a digest, never the local helper's bearer.
// The local helper never receives the app secret or the member's tokens.
export async function stageConnection(input: Partial<Connection>) {
  const { digest, author, clientId, secret } = input;
  if (typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest) ||
      typeof author !== "string" || !/^urn:li:person:[\w-]{1,150}$/.test(author) ||
      typeof clientId !== "string" || !/^[a-zA-Z0-9_-]{4,128}$/.test(clientId) ||
      typeof secret !== "string" || !/^[\x21-\x7e]{8,2048}$/.test(secret)) return false;
  const current = await stored();
  if (current && current.LINKEDIN_PERSON_URN !== author) return false;
  const sealed = seal({ digest, clientId, secret, author, expires: Date.now() + 900_000 }, renewal);
  const { error } = await createServiceClient().from("publishing_config")
    .upsert({ name: "linkedin_oauth", sealed, changed_at: new Date().toISOString() });
  return !error;
}

export async function authorize(bearer: string, code: string | null) {
  const db = createServiceClient();
  const digest = createHash("sha256").update(bearer).digest("hex");
  const { data, error } = await db.from("publishing_config")
    .select("sealed,changed_at").eq("name", "linkedin_oauth").maybeSingle();
  if (error || !data?.sealed) return null;
  const session: Connection = open(data.sealed, renewal);
  if (session.digest !== digest || session.expires <= Date.now()) return null;
  if (code === null) return { ok: true, clientId: session.clientId };

  // Clear the encrypted client secret before exchange. A second callback or
  // concurrent replacement cannot complete this same authorization.
  const result = await db.from("publishing_config").update({ sealed: "" })
    .eq("name", "linkedin_oauth").eq("changed_at", data.changed_at)
    .neq("sealed", "").select("name").maybeSingle();
  if (result.error || !result.data) return null;
  const token = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code,
      client_id: session.clientId, client_secret: session.secret, redirect_uri: "http://localhost:8765/callback" }),
  });
  if (!token.ok) return { ok: false, reason: "exchange_failed" };
  const { access_token: access, expires_in: lifetime, scope } = await token.json();
  const expiresAt = Number.isFinite(lifetime) && lifetime > 0
    ? new Date(Date.now() + lifetime * 1000).toISOString() : null;
  if (typeof scope === "string" && !scope.split(/[,\s]+/).includes("w_member_social"))
    return { ok: false, reason: "missing_permission" };
  try {
    const ok = await provision({ LINKEDIN_ACCESS_TOKEN: access, LINKEDIN_PERSON_URN: session.author }, expiresAt);
    if (ok) return { ok: true };
  } catch (e) {
    if (e instanceof LinkedInRunError && e.message.includes("different account"))
      return { ok: false, reason: "account_mismatch" };
  }
  return { ok: false, reason: "verification_failed" };
}
