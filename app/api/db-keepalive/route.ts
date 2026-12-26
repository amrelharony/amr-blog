// Authenticated diagnostics. Scheduled work uses a separate one-use ticket.
import { NextRequest, NextResponse } from "next/server";
import { secretMatches, bearerToken } from "@/lib/auth/secret";
import { runSweep } from "@/lib/publishing/sweep";

export async function GET(req: NextRequest) {
  if (!secretMatches(bearerToken(req.headers.get("authorization")), process.env.CRON_SECRET))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return runSweep(true);
}
