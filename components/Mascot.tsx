"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import CompanionBubble from "./CompanionBubble";
import dynamic from "next/dynamic";
import type { Gesture } from "@/lib/companion/gestures";
import type { Errand, ErrandOptions, Job } from "@/lib/companion/errands";
import type { Thing } from "@/lib/companion/things";
import type { Topic } from "@/lib/companion/topics";
import { HIDDEN, READY, useInside } from "@/lib/companion/place";
import { isOpening, onOpening } from "@/lib/intro/show";
import { useCompanion } from "./useCompanion";

export type Reaction = "fb-hello" | "fb-welcome-back" | "fb-come-in" | "fb-ready"
  | "fb-glance" | "fb-coffee" | "fb-easy" | "fb-eyes-up"
  | "fb-present-left" | "fb-point-up-left" | "fb-point-down-left" | "fb-point-left"
  | "fb-present-right" | "fb-point-up-right" | "fb-point-down-right" | "fb-point-right"
  | "fb-search" | "fb-no-results" | "fb-compare" | "fb-clue"
  | "fb-detail" | "fb-two" | "fb-map" | "fb-reflect"
  | "fb-read" | "fb-hush" | "fb-halfway" | "fb-reread"
  | "fb-save" | "fb-library" | "fb-resume" | "fb-finished"
  | "fb-host" | "fb-guest" | "fb-listen" | "fb-tune"
  | "fb-immersed" | "fb-pause" | "fb-outro" | "fb-question"
  | "fb-note" | "fb-highlight" | "fb-quote" | "fb-pdf"
  | "fb-writing" | "fb-sent" | "fb-subscribed" | "fb-confirmed"
  | "fb-payments" | "fb-receipt" | "fb-bank" | "fb-savings"
  | "fb-chart" | "fb-access" | "fb-patience" | "fb-think"
  | "fb-thanks" | "fb-cheer" | "fb-love" | "fb-duck"
  | "fb-laugh" | "fb-approve" | "fb-grow" | "fb-wait"
  | "wave" | "listen" | "think" | "talk" | "nod" | "thanks" | "caution" | "rest" | "write"
  | "birthday" | "compare" | "memo" | "watch" | "sign" | "mini" | "calculate" | "search"
  | "approve" | "bashful" | "celebrate" | "cheer" | "coffee" | "cold" | "doze" | "eureka" | "glance" | "high-five" | "highlight"
  | "inform" | "lantern" | "look-around" | "night" | "point" | "rain" | "read" | "shrug" | "startle" | "sun"
  | "headphones" | "unplug" | "wake"
  | "company" | "standup" | "follow" | "leaf" | "leafback" | "gasp" | "glasses" | "turn" | "chuckle" | "note" | "noted" | "quote" | "lens" | "explain"
  | "present" | "pointdown" | "hush" | "hurry" | "easy" | "applaud" | "spin" | "lookup" | "trick" | "drawn"
  | "peek" | "laugh" | "pickup-book" | "wobble" | "microphone" | "host" | "puzzled" | "tapping" | "unsure" | "result"
  // Played from sheets with many small steps.
  | "catch" | "lean-in" | "turned" | "lean" | "folded" | "stretch" | "sneeze" | "floor" | "dizzy" | "ears" | "slip" | "dance" | "goodbye" | "yawn"
  | "paper-plane" | "climb" | "ponder" | "idea" | "tell" | "told"
  | "weigh-left" | "weigh-right" | "pull-left" | "pull-right" | "typing" | "sent"
  | `say-${Gesture}` | `with-${Thing}` | `am-${Movement | Job}`;
/** The movements of public/amr-live/moves.js. */
type Movement = "look-around" | "shift" | "catch" | "high-five" | "talk" | "walk" | "lifted" | "fall" | "knock" | "caught" | "lamp-on" | "lamp-off"
  | "read" | "music" | "type" | "thumb" | "fist" | "thumbs" | "gust" | "ledge" | "leave" | "sleep" | "tickle" | "handshake" | "hair" | "bow" | "heels"
  | "dizzy" | "tear" | "throw" | "pay" | "plant" | "sprout" | "sapling" | "peek" | "rock" | "yawn" | "tap" | "tap-right" | "leap" | "cable" | "coin" | "scroll" | "robot";
/** What can fly into his hands. */
export type Thrown = "paper" | "link" | "book";
export type Side = "left" | "right";
export interface AmrController {
  setOpen(open: boolean): void;
  react(reaction: Reaction, options?: { narration?: boolean }): void;
  /** A drawn gesture has finished and the mouth can follow the first word. */
  speechReady?(reaction: Reaction): boolean;
  /** Plays a reaction if this is a moment for it, and tells whether it was. `thrown` flies to him from the pointer first. */
  perform?(reaction: Reaction, direct: boolean, thrown?: Thrown): boolean;
  /** Another page is opened: he leaves on his skateboard, and rolls in again when it is there. */
  depart?(): boolean;
  arrive?(): void;
  /** Something he does for as long as it lasts, between his answers. Nothing ends it. */
  settle?(lasting?: Reaction): void;
  /** Moves his mouth through a word that is read aloud. Nothing stops it. */
  speak?(word?: string): void;
  moveTo?(side: Side): void;
  side?(): Side;
  /** He is in a tool on this page, so his usual place is empty. */
  setAway?(away: boolean): void;
  /** Turns his eyes to something on the page. */
  look?(element: Element | null): void;
  prepareReply?(question: string): void;
  /** The page is about to get light or dark. If he switches his lamp for it, `change` is called as he clicks and this tells so. */
  light?(on: boolean, change: () => void): boolean;
  /** Sends him to something on the page, where he works at it (public/amr-live/work.js). Null if he does not go. */
  work?(name: Job, element: Element, options?: ErrandOptions): Errand | null;
  /** Loads what such a thing takes. True if it is here already. */
  equip?(name: Job): boolean;
  /** What he will probably be asked for next, so that it is there in time. */
  rehearse?(reactions: Reaction[]): void;
  enableMotion(): Promise<boolean>;
  disableMotion(): void;
  motionStatus(): { enabled: boolean; available: boolean; offer: boolean };
  markOffered(): void;
  destroy(): void;
}
declare global {
  interface Window {
    AmrSprite?: {
      motionStatus?: AmrController["motionStatus"];
      replyPose?(question: string): Reaction | null;
      mount(host: HTMLElement, options: { assets: string; site: "blog"; inline?: boolean; directed?: boolean; helps?: boolean; side?: Side }): AmrController;
    };
    _toggleMascotChat?: () => void;
    /** Opens the window of Amr, with the answer to a question if one is given. */
    _openMascotChat?: (topic?: Topic) => void;
  }
}

const MascotChat = dynamic(() => import("./MascotChat"));

export default function Mascot() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/auth/")) return null;
  return <Assistant pathname={pathname} />;
}

function Assistant({ pathname }: { pathname: string }) {
  const [loaded, setReady] = useState(false);
  const [motion, setMotion] = useState(false);
  const [wide, setWide] = useState(false);
  const ready = loaded && motion && wide;

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const gutter = matchMedia("(min-width: 1460px) and (min-height: 520px)");
    const check = () => {
      const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
      setMotion(!reduce.matches && !connection?.saveData);
      setWide(gutter.matches);
    };
    check();
    reduce.addEventListener("change", check);
    gutter.addEventListener("change", check);
    return () => {
      reduce.removeEventListener("change", check);
      gutter.removeEventListener("change", check);
    };
  }, []);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const actor = useRef<AmrController | null>(null);
  const inside = useInside();
  // He greets a visitor once the homepage has opened (lib/intro).
  const waiting = useSyncExternalStore(onOpening, isOpening, () => false);
  const wasOpen = useRef(false);

  useEffect(() => {
    try { setHidden(localStorage.getItem(HIDDEN) === "1"); } catch {}
    const toggle = () => {
      setTopic(null);
      setOpen((current) => !current);
    };
    window._toggleMascotChat = toggle;
    window._openMascotChat = (asked) => {
      setTopic(asked ?? null);
      setOpen(true);
    };
    window.addEventListener("mascot:toggle-chat", toggle);
    return () => {
      window.removeEventListener("mascot:toggle-chat", toggle);
      delete window._toggleMascotChat;
      delete window._openMascotChat;
    };
  }, []);

  useLayoutEffect(() => {
    if (!ready || !launcher.current || !window.AmrSprite) return;
    const sprite = window.AmrSprite.mount(launcher.current, { assets: "/amr/", site: "blog", directed: true });
    actor.current = sprite;
    return () => {
      sprite.destroy();
      actor.current = null;
    };
  }, [ready]);

  useLayoutEffect(() => {
    actor.current?.setOpen(open || hidden);
    if (!open && wasOpen.current) {
      const focus = hidden
        ? document.querySelector<HTMLButtonElement>(".sc-btn[data-command-palette]")
        : launcher.current;
      focus?.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open, ready, hidden]);

  useLayoutEffect(() => { actor.current?.setAway?.(inside); }, [inside, ready]);

  const { line, hush, silent, toggleSilent } = useCompanion({ ready: ready && !waiting, pathname, active: ready && !waiting && !open && !hidden && !inside, inside: inside && !open && !hidden, launcher, actor });
  // He takes his words along by not saying them while he walks.
  useEffect(() => {
    const host = launcher.current;
    const quiet = (event: Event) => hush(false, (event as CustomEvent).detail === "errand");
    host?.addEventListener("amr:moved", quiet);
    return () => host?.removeEventListener("amr:moved", quiet);
  }, [hush]);

  function toggleHidden() {
    try {
      if (hidden) localStorage.removeItem(HIDDEN);
      else localStorage.setItem(HIDDEN, "1");
    } catch {}
    setHidden(!hidden);
    // The small one on a phone (components/reader/Trail.tsx) goes with him.
    window.dispatchEvent(new Event("amr:hidden"));
  }

  return (
    <>
      {open && motion && <Script src="/amr-sprite.js?v=fb-portrait-15" strategy="afterInteractive" onReady={() => { setReady(true); window.dispatchEvent(new Event(READY)); }} />}
      <button
        lang="en" dir="ltr"
        className="amr-launcher"
        data-still={!ready || undefined}
        ref={launcher}
        type="button"
        hidden={open || hidden}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Ask Amr"
        onClick={() => setOpen(true)}
      >
        <span className="amr-label">Ask Amr</span>
      </button>
      {line && !open && !hidden && (!inside || line.asked) && <CompanionBubble key={line.id} line={line} onGone={hush} />}
      {open && <MascotChat
        key={pathname}
        topic={topic}
        close={() => {
          setOpen(false);
          setTopic(null);
        }}
        pathname={pathname}
        actor={actor}
        ready={loaded && motion}
        hidden={hidden}
        toggleHidden={toggleHidden}
        silent={silent}
        toggleSilent={toggleSilent}
      />}
    </>
  );
}
