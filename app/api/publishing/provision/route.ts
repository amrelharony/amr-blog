import { secretMatches, bearerToken } from "@/lib/auth/secret";
import { linkedinStep, provision, stageConnection } from "@/lib/publishing/linkedin";

export const runtime = "nodejs";
export const maxDuration = 60;

// Manual, master-only GitHub workflow. Never echoes request or provider data.
export async function POST(req: Request) {
  const result = (status: number) => Response.json({ ok: status === 200 }, {
    status, headers: { "Cache-Control": "no-store" },
  });
  if (process.env.VERCEL_ENV !== "production" ||
      !secretMatches(bearerToken(req.headers.get("authorization")), process.env.CRON_SECRET))
    return result(401);
  if (req.headers.get("content-type") !== "application/json" ||
      Number(req.headers.get("content-length")) > 10000) return result(400);
  try {
    const body = await req.json();
    if (body?.action === "stage") return result(await stageConnection(body) ? 200 : 422);
    if (body?.action === "check") return result((await linkedinStep(true)).ok ? 200 : 502);
    if (body?.action !== "provision") return result(400);
    return result(await provision(body) ? 200 : 422);
  } catch {
    return result(502);
  }
}
