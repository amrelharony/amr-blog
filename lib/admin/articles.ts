// What more than one page of the console needs to know about articles.

/** Lacks an excerpt, a summary or tags. For `.or()`. */
export const INCOMPLETE = "excerpt.is.null,excerpt.eq.,tldr.is.null,tldr.eq.,tags.is.null,tags.eq.{}";

/**
 * Whether readers can never have seen the article. Its `created_at`, which they read as
 * the day it came out, is then only the day the draft was begun, and moves to the day it
 * goes live: otherwise it would sort below older articles and be missed by the newsletter
 * and by LinkedIn, which both look for recent dates.
 */
export const neverLive = (a: { published: boolean | null; views: number | null; linkedin_posted?: boolean | null }) =>
  !a.published && !a.views && !a.linkedin_posted;
