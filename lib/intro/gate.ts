// Whether the homepage opens with an intro, and with which one.

/** The four openings, in the order a returning reader meets them. */
export const OPENINGS = ["strands", "tide", "lathe", "dots"] as const;
export type OpeningName = (typeof OPENINGS)[number];

/** Same key in both storages: this visit has had its opening, and which one was the last. */
export const SEEN = "fb-opening";
/** Milliseconds after which the page shows itself if none of its own code has arrived. */
export const PATIENCE = 4500;
/** Milliseconds the page takes to appear for a reader who doesn't want to wait. */
export const HURRIED = 420;
/** What the window hears when this script has ended an opening itself. */
export const ENDED = "fb-opening-over";

/**
 * Runs in the page's first script, before anything is painted, and marks <html> with
 * data-opening. app/opening.css then holds the page back until the opening hands it over.
 * Without this mark nothing is ever hidden: not without JavaScript, not on other pages, not
 * for readers who asked for less motion or less data or who came for something on the page,
 * and not twice in one visit. `?opening=tide` plays one of them on demand.
 *
 * Until the page's own code is here (`take` in ./show.ts) this script also listens for a
 * reader who starts to use the page, and gives it to them.
 */
export const OPENING_SCRIPT = `(function(){try{
var d=document.documentElement,l=location,q=new URLSearchParams(l.search),all=${JSON.stringify(OPENINGS)},want=q.get("opening"),c=navigator.connection||{},came=performance.getEntriesByType("navigation")[0]||{};
if(l.pathname!=="/"||l.hash||document.hidden)return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
if(!CSS.registerProperty||!CSS.supports("color","color-mix(in srgb,red,red)"))return;
if(all.indexOf(want)<0){
if(q.get("q")||came.type==="back_forward"||c.saveData||/[23]g/.test(c.effectiveType||"")||/bot|crawl|spider|slurp|preview|google|headless/i.test(navigator.userAgent)||sessionStorage.getItem("${SEEN}"))return;
want=all[(all.indexOf(localStorage.getItem("${SEEN}"))+1)%all.length];
sessionStorage.setItem("${SEEN}","1");localStorage.setItem("${SEEN}",want)}
var signs=["pointerdown","wheel","touchmove","keydown","scroll"],timer=setTimeout(end,${PATIENCE});
function free(){clearTimeout(timer);signs.forEach(function(s){removeEventListener(s,hurry)})}
function hurry(){free();d.style.setProperty("--landing","${HURRIED}ms");d.dataset.act="hurry";timer=setTimeout(end,${HURRIED})}
function end(){free();delete d.dataset.opening;delete d.dataset.act;d.style.removeProperty("--landing");dispatchEvent(new Event("${ENDED}"))}
signs.forEach(function(s){addEventListener(s,hurry,{passive:true})});
document.addEventListener("DOMContentLoaded",function(){if(!document.querySelector(".fb-opening"))end()});
window.__openingFree=free;d.dataset.opening=want
}catch(e){}})();`;
