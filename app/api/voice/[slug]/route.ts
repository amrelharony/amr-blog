// The sound of an article. It is kept in the repository's releases, which send every file
// as a download of unknown type, and Safari plays only what is said to be sound.
import { recordingFile } from "@/lib/reader/recording";
import { decodeRouteParam } from "@/lib/route-param";

const PASSED = ["content-length", "content-range", "etag", "last-modified"];

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeRouteParam((await params).slug);
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) return new Response("No such recording", { status: 404 });
  const range = request.headers.get("range");
  let sound: Response;
  try {
    sound = await fetch(recordingFile(slug, "mp3"), {
      headers: range ? { range } : undefined,
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return new Response("The recording could not be fetched", { status: 502 });
  }
  if (!sound.ok && sound.status !== 416) {
    return new Response("No such recording", { status: sound.status === 404 ? 404 : 502 });
  }
  const headers = new Headers({
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=604800",
  });
  for (const name of PASSED) {
    const value = sound.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(sound.body, { status: sound.status, headers });
}
