// After a change, the site's saved pages have to be made again. In the browser.

/**
 * Asks for fresh copies of the pages that show what changed: the front page, the feeds and
 * the list pages always, `slug` and `slugs` for articles, `tags` for their topic pages, and
 * `allTags` for every topic page. Never throws. Article pages also refresh on a daily fallback.
 */
export async function refreshSite(what: { slug?: string; slugs?: string[]; tags?: string[]; allTags?: boolean } = {}): Promise<void> {
  // An editor save can immediately navigate away. Ask the browser to finish
  // the invalidation anyway and retry one transient failure, never a denial.
  const body = JSON.stringify(what);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch("/api/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
      if (response.status < 500) return;
    } catch {
      // The mutation is already saved. Fall back to the page lifetime if both fail.
    }
  }
}
