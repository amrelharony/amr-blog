import { createHash } from "node:crypto";
import { bearerToken } from "@/lib/auth/secret";
import { createServiceClient } from "@/lib/supabase/service";
import { sendOwnerProbe } from "@/lib/newsletter/owner-probe";
import { runSweep } from "@/lib/publishing/sweep";

export const runtime = "nodejs";
export const maxDuration = 180;

const probeOwner = "1666f8cbe217d0636c960e3ba8d98a8f60ee7a6287f04b7f14d5a477fbc24c86";
const reply = (status: number) => Response.json({ ok: status === 200 }, {
  status, headers: { "Cache-Control": "no-store" },
});

// The body is never consulted. The DB fixes the operation and atomically consumes
// the short-lived ticket. HTTP callers cannot schedule content or pick recipients.
export async function POST(req: Request) {
  const ticket = bearerToken(req.headers.get("authorization"));
  if (process.env.VERCEL_ENV !== "production" || !ticket ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(ticket))
    return reply(401);

  try {
    const db = createServiceClient();
    const { data: job, error } = await db.from("publishing_ticks")
      .update({ ticket: null, started_at: new Date().toISOString() })
      .eq("ticket", ticket).is("started_at", null)
      .gte("issued_at", new Date(Date.now() - 240_000).toISOString())
      .select("id,kind,attempts,sweep_ok,probe_address").maybeSingle();
    if (error) return reply(503);
    if (!job) return reply(401);

    const { id, attempts } = job;
    async function record(fields: Record<string, unknown>) {
      const result = await db.from("publishing_ticks").update(fields)
        .eq("id", id).eq("attempts", attempts).select("id").single();
      if (result.error || !result.data) throw new Error("Receipt unavailable");
    }

    if (job.kind === "owner_probe") {
      const address = job.probe_address;
      // Erase the destination before calling the provider, including on timeouts.
      await record({ probe_address: null });
      const accepted = typeof address === "string" &&
        createHash("sha256").update(address).digest("hex") === probeOwner &&
        await sendOwnerProbe(address);
      await record({ finished_at: new Date().toISOString(), summary: { accepted } });
      return reply(accepted ? 200 : 502);
    }

    if (job.kind !== "publish" && job.kind !== "check") return reply(400);
    // A ticket issued before the migration may target an already completed sweep.
    if (job.sweep_ok) {
      await record({ finished_at: new Date().toISOString() });
      return reply(200);
    }
    let ok = false;
    let sweep: { ok: boolean } = { ok: false };
    try {
      const response = await runSweep(job.kind === "check");
      const report = await response.json();
      if (typeof report?.ok === "boolean") sweep = report;
      ok = response.ok && sweep.ok;
    } catch {
      // Record the failure without exposing an exception to the client or the DB.
    }
    await record({ finished_at: new Date().toISOString(), summary: { sweep }, sweep_ok: ok });
    return reply(ok ? 200 : 502);
  } catch {
    return reply(503);
  }
}
