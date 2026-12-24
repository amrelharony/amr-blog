// Saves what an address of the console answers with as a file. Unlike a plain link, it
// can say so when something goes wrong.

/** Resolves to the answer's headers; throws in words that can be shown. */
export async function saveFile(href: string, name: string): Promise<Headers> {
  const res = await fetch(href, { cache: "no-store" }).catch(() => null);
  if (!res) throw new Error("the site did not answer");
  // Signed out, the console answers with its sign-in page.
  if (res.redirected || res.status === 401) throw new Error("you are signed out");
  if (!res.ok || !res.headers.get("content-type")?.startsWith("text/csv")) throw new Error("the site could not read the figures");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return res.headers;
}
