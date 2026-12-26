import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { LinkedInRunError, runLinkedIn } from "@/scripts/publish-linkedin.mjs";

const context = Buffer.from("fintechbilinguals:linkedin:v1");
type Credentials = { LINKEDIN_ACCESS_TOKEN: string; LINKEDIN_PERSON_URN: string };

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

function seal(data: Credentials) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", wrappingKey(), nonce);
  cipher.setAAD(context);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64");
}

async function stored() {
  const { data, error } = await createServiceClient().from("publishing_config")
    .select("sealed").eq("name", "linkedin").maybeSingle();
  if (error) throw new Error("Configuration unavailable");
  if (!data) return null;
  const bytes = Buffer.from(data.sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", wrappingKey(), bytes.subarray(0, 12));
  decipher.setAAD(context);
  decipher.setAuthTag(bytes.subarray(12, 28));
  return credentials(JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()));
}

function run(account: Credentials, checkOnly: boolean) {
  return runLinkedIn({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ...account,
  }, { checkOnly });
}

export async function provision(input: unknown) {
  const next = credentials(input);
  const current = await stored();
  if (current && current.LINKEDIN_PERSON_URN !== next.LINKEDIN_PERSON_URN) return false;
  const report = await run(next, true);
  if (!report.ok || !report.checkOnly) return false;
  const { error } = await createServiceClient().from("publishing_config")
    .upsert({ name: "linkedin", sealed: seal(next), changed_at: new Date().toISOString() });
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
