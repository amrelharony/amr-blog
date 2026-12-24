// Filters on the article table that more than one page of the console uses.

/** Lacks an excerpt, a summary or tags. For `.or()`. */
export const INCOMPLETE = "excerpt.is.null,excerpt.eq.,tldr.is.null,tldr.eq.,tags.is.null,tags.eq.{}";
