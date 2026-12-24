// After a change, the site's saved pages have to be made again. In the browser.

/**
 * Asks for fresh copies of the pages that show what changed: the front page, the feeds and
 * the list pages always, `slug` and `slugs` for articles, `tags` for their topic pages, and
 * `allTags` for every topic page. Never throws; pages also renew themselves within an hour.
 */
export async function refreshSite(what: { slug?: string; slugs?: string[]; tags?: string[]; allTags?: boolean } = {}): Promise<void> {
  try {
    await fetch("/api/revalidate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(what) });
  } catch {
    // The change itself is saved. The pages follow later.
  }
}
