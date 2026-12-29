// Whether the homepage opens with an intro, and with which one.

/** The four openings, in the order a returning reader meets them. */
export const OPENINGS = ["strands", "tide", "lathe", "dots"] as const;
export type OpeningName = (typeof OPENINGS)[number];

/** Same key in both storages: this visit has had its opening, and which one was the last. */
export const SEEN = "fb-opening";
/** Milliseconds after which the page shows itself if none of its own code has arrived. */
export const PATIENCE = 4500;

/**
 * Runs in the page's first script, before anything is painted, and marks <html> with
 * data-opening. app/opening.css then holds the page back until the opening hands it over.
 * Without this mark nothing is ever hidden: not without JavaScript, not on other pages, not
 * for readers who asked for less motion or less data, and not twice in one visit.
 * `?opening=tide` plays one of them on demand.
 */
export const OPENING_SCRIPT = `(function(){try{
var d=document.documentElement,l=location,all=${JSON.stringify(OPENINGS)},want=new URLSearchParams(l.search).get("opening"),c=navigator.connection||{};
if(l.pathname!=="/"||l.hash||document.hidden)return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
if(all.indexOf(want)<0){
if(c.saveData||/2g/.test(c.effectiveType||"")||/bot|crawl|spider|slurp|preview/i.test(navigator.userAgent)||sessionStorage.getItem("${SEEN}"))return;
want=all[(all.indexOf(localStorage.getItem("${SEEN}"))+1)%all.length];
sessionStorage.setItem("${SEEN}","1");localStorage.setItem("${SEEN}",want)}
d.dataset.opening=want;
window.__openingPatience=setTimeout(function(){delete d.dataset.opening},${PATIENCE})
}catch(e){}})();`;
