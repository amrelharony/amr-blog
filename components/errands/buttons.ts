import type { Errand } from "@/lib/companion/errands";
import { buttons as around, closest, inView, isButton, type Group } from "./way";

/** Held down for so many milliseconds, it is a long press, and he comes to help. */
const HELD = 350;
/** The pointer rests on a button for this long before he polishes it. */
const RESTS = 1500;
/** Someone who reads has not scrolled for this long. A little earlier his pictures are asked for, and if he is busy he tries again. */
const SETTLED = 9500, SOON = 4000, AGAIN = 1500;
/** He hops off again if the page moves by so many pixels. */
const MOVED = 60;
/** More articles are asked for. "Try again" in the search looks the same and is something else. */
const MORE = ".lb-feed-sentinel .lb-load-more";
/** Where there is no button with free space above it he lands on one of these, the best first. Their upper right end is nearly always free. */
const LEDGES = [".lb-tldr", ".lb-read-next-card", ".lb-related-card", ".lb-content .fb-plate", ".lb-card-v2", ".lb-search-hit"];
/** An empty place this far above or beside a button is meant for it, in pixels. */
const ABOVE = 130, BESIDE = 90;

const works = (element: Element) => !element.matches(":disabled, [aria-disabled=true]");
const FORMS = "form, .lb-comment-form, .lb-comment-reply-form";
/** Whether the visitor is about to use it, or fills in the form that it sends. */
const wanted = (element: Element) => element.matches("a, button, summary") && (element.matches(":hover, :focus, :focus-within") || !!element.closest(FORMS)?.matches(":focus-within"));

/** He presses, stamps on, polishes and leans on the real buttons, and has a seat on them. */
export const buttons: Group = {
  watch(way) {
    // What someone presses first is not to wait for his leap, and a seat is what he takes nearly everywhere.
    way.soon("land");

    // A long press: he hangs on to it with the visitor, and is thrown off when it is let go.
    let hold = 0, held: Errand | null = null, helped: Element | null = null;
    const release = () => { window.clearTimeout(hold); held?.over(true); held = null; };
    const press = (button: Element | null) => {
      release();
      helped = null;
      if (!isButton(button) || !works(button)) return;
      way.soon("press");
      // His pictures may still be on their way, so he is asked for a few times while it is down.
      const come = (tries: number) => {
        if (!button.isConnected) return;
        held = way.send("press", button, { direct: true });
        if (held) helped = button;
        else if (tries) hold = way.later(250, () => come(tries - 1));
      };
      hold = way.later(HELD, () => come(6));
    };
    document.addEventListener("pointerdown", (event) => {
      if (event.button || !event.isPrimary) return;
      // A finger that rests on a link opens the menu of the browser.
      press(closest(event.target, event.pointerType === "mouse" ? "button, a, summary" : "button, summary"));
    }, way.on);
    document.addEventListener("keydown", (event) => {
      if (event.key === " " && !event.repeat) press(closest(event.target, "button, summary"));
    }, way.on);
    for (const type of ["pointerup", "pointercancel", "dragstart", "keyup"]) document.addEventListener(type, release, way.on);
    window.addEventListener("blur", release, way.on);

    // More articles are asked for: he jumps on it, or waits.ts lets him haul them up, in turns.
    document.addEventListener("click", (event) => {
      const button = closest(event.target, MORE);
      if (!button || button === helped) return;
      // He may be on his way home from something else, so he is asked once more a moment later.
      const jump = (done: () => void, again = true) => {
        if (way.send("stomp", button, { direct: true, every: 4 })) done();
        else if (again) way.later(300, () => { if (button.isConnected && !way.errand()) jump(done, false); });
      };
      if (way.turns.turn("more", ["stomp", "haul"]) === "stomp") jump(() => way.turns.move("more"));
      // It was the turn of the other one, which waits.ts has asked for just before this, but he did not go for it.
      else way.later(0, () => { if (way.errand()?.name !== "haul") jump(() => {}); });
    }, way.on);
    // Nobody rests on a button with a finger, so his pictures are asked for when it is not far any more.
    let look = 0;
    window.addEventListener("scroll", () => {
      look ||= way.later(400, () => {
        look = 0;
        const more = document.querySelector(MORE);
        if (more && more.getBoundingClientRect().top < innerHeight * 1.7) way.soon(way.turns.turn("more", ["stomp", "haul"]));
      });
    }, way.on);

    // The pointer rests on a large button, and he shines it. As soon as it goes on he puts the cloth away.
    let over: Element | null = null, rest = 0, shine: Errand | null = null;
    document.addEventListener("pointerover", (event) => {
      if (event.pointerType !== "mouse") return;
      const button = closest(event.target, "button, a, summary");
      if (button === over) return;
      over = button;
      window.clearTimeout(rest);
      shine?.over();
      shine = null;
      if (!isButton(button) || !works(button)) return;
      // This one is for his jump.
      if (button.matches(MORE)) return;
      way.soon("polish");
      // He may still be busy, so he looks again as long as the pointer stays.
      const rub = (tries: number) => {
        if (!button.isConnected || !works(button)) return;
        shine = way.send("polish", button, { every: 60, once: button, state: { rubs: 1 } });
        if (!shine && tries) rest = way.later(RESTS / 2, () => rub(tries - 1));
      };
      rest = way.later(RESTS, () => rub(3));
    }, way.on);
    document.addEventListener("pointerdown", (event) => {
      if (over?.contains(event.target as Node)) shine?.tell({ pressed: true }, true);
      window.clearTimeout(rest);
    }, way.on);

    // He has a seat on something, looks around for a while and hops off again: at once if it is in the way or the page moves on.
    let seat: { on: Element; errand: Errand; y: number } | null = null;
    const land = (element: Element, direct: boolean) => {
      const errand = way.send("land", element, direct ? { direct, every: 30, key: "called" } : { every: 180, once: element });
      if (errand) seat = { on: element, errand, y: scrollY };
      return !!errand;
    };
    const free = () => { seat?.errand.drop(); seat = null; };
    document.addEventListener("pointermove", (event) => {
      if (!seat) return;
      const him = document.querySelector("[data-amr-work] .amr-figure")?.getBoundingClientRect();
      const under = event.target instanceof Element && seat.on.matches("a, button, summary") && seat.on.contains(event.target);
      if (under || him && event.clientX > him.left && event.clientX < him.right && event.clientY > him.top && event.clientY < him.bottom) free();
    }, way.on);
    document.addEventListener("pointerdown", (event) => { if (seat?.on.contains(event.target as Node)) free(); }, way.on);
    document.addEventListener("focusin", free, way.on);

    // The page has come to a rest, and someone reads.
    let still = 0;
    const wait = () => {
      window.clearTimeout(still);
      if (seat && Math.abs(scrollY - seat.y) > MOVED) free();
      still = way.later(SETTLED - SOON, () => {
        // Where there is no page he looks under the picture first (cards.ts).
        if (document.hidden || !way.turns.free("land", 180) || document.querySelector("main .fb-plate-lost")) return;
        way.soon("land");
        const look = (tries: number) => {
          if (document.hidden) return;
          const places = [...around(), ...LEDGES.flatMap((ledge) => [...document.querySelectorAll(ledge)])];
          if (!places.some((place) => works(place) && !wanted(place) && land(place, false)) && tries) still = way.later(AGAIN, () => look(tries - 1));
        };
        still = way.later(SOON, () => look(4));
      });
    };
    wait();
    for (const type of ["scroll", "pointerdown", "keydown"]) window.addEventListener(type, wait, way.on);

    // A press on an empty place right above or beside a button: he takes it for a call and lands on the button.
    document.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element) || event.button || event.detail !== 1 || target.closest("a, button, input, textarea, select, label, summary, canvas, img, video, audio, dialog, [role=button], [role=dialog], [tabindex='0'], .amr-launcher, .amr-bubble, .amr-chat, .lb-content")) return;
      // Words are pressed to be read or copied.
      if ([...target.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) || !getSelection()?.isCollapsed) return;
      const { clientX: x, clientY: y } = event;
      const near = around().filter(works).find((button) => {
        const box = button.getBoundingClientRect();
        return x > box.left - BESIDE && x < box.right + BESIDE && y > box.top - ABOVE && y < box.bottom && (y < box.top || x < box.left || x > box.right);
      });
      if (near) land(near, true);
    }, way.on);
  },
  answers: {
    // Nobody has moved for a while, and he leans on a button as if he had nothing to do. Moving surprises him.
    idle({ stage }, way) {
      if (stage !== 2) { if (stage === 1) way.soon("lean"); return null; }
      for (const button of around()) {
        const errand = inView(button) && works(button) && !wanted(button) ? way.send("lean", button, { every: 90 }) : null;
        if (!errand) continue;
        const ends = new AbortController();
        for (const type of ["pointermove", "keydown", "scroll", "touchstart"]) window.addEventListener(type, () => { errand.tell({ moved: true }); ends.abort(); }, { passive: true, signal: ends.signal });
        void errand.done.then(() => ends.abort());
        return errand;
      }
      return null;
    },
  },
};
