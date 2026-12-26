import { authorize } from "@/lib/publishing/linkedin";
import { bearerToken } from "@/lib/auth/secret";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const result = (status: number, data: object = { ok: false }) =>
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  const key = bearerToken(req.headers.get("authorization"));
  if (process.env.VERCEL_ENV !== "production" || !key || !/^[a-f0-9]{64}$/.test(key))
    return result(401);
  if (req.headers.get("content-type") !== "application/json" ||
      Number(req.headers.get("content-length")) > 8192) return result(400);
  try {
    const body = await req.json();
    if (body?.action !== "start" && (body?.action !== "finish" ||
        typeof body.code !== "string" || !body.code || body.code.length > 6000)) return result(400);
    const response = await authorize(key, body.action === "start" ? null : body.code);
    if (!response) return result(401);
    return result(response.ok ? 200 : 422, response);
  } catch {
    return result(502);
  }
}
