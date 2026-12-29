"use client";
import { visitorReaction } from "@/lib/companion/visitor";
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import type { AmrController, Reaction, Side } from "./Mascot";
import { createDirector } from "@/lib/companion/director";
import { goInside, goOut, HIDDEN, READY } from "@/lib/companion/place";
import { onTellFirst } from "@/lib/companion/signals";
import { answerTool, NEXT, type ToolEvent } from "@/lib/companion/tools";
import type { Topic } from "@/lib/companion/topics";

export interface Guide { look: (element: Element | null) => void }

const LINES = "amr-lines-off";
const read = (key: string) => { try { return localStorage.getItem(key) === "1"; } catch { return false; } };
/** These outlast a tool, so they are for the one in the corner, who comes back when it closes. */
const LASTING = new Set(["listening", "reading", "arrived", "idle", "woke", "weather", "returned", "leaving"]);
/** A pointer on its way over a picture passes a lot. Only what it stops at gets an answer. */
const PASSING = 170;

/**
 * Amr inside a tool. He watches the hand of the visitor, shows what is under it and answers
 * what is done with the tool (lib/companion/tools.ts). While he is here he is not in his
 * corner. Everything he shows is in the tool itself too, so screen readers and keyboards
 * don't stop at him.
 */
export default function ToolGuide({ ref, event = null, fit = "tile", side = "right", rest, ask, leaves = false, className = "" }: {
  ref?: Ref<Guide>;
  /** What was just done, or what the visitor is at now. */
  event?: ToolEvent | null;
  /** Standing in a picture, looking over the edge of a panel, or in a small window of his own. */
  fit?: "scene" | "peek" | "tile";
  /** The side of the tool he is on. */
  side?: Side;
  /** What he does all the time. */
  rest?: Reaction;
  /** What he is asked when he is pressed. `true` only opens his window. */
  ask?: Topic | true;
  /** He comes out of it to work at its buttons (components/errands). The place he left has data-out meanwhile. */
  leaves?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const host = useRef<HTMLSpanElement>(null);
  const amr = useRef<AmrController | null>(null);
  const inScene = useRef(false);
  const [here, setHere] = useState(false);
  const [say, setSay] = useState("");
  const director = useMemo(() => createDirector(), []);

  useImperativeHandle(ref, () => ({ look: (element) => amr.current?.look?.(element) }), []);

  // Not for someone who sent him away, or who saves data.
  useEffect(() => {
    const check = () => {
      const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
      setHere(!!window.AmrSprite && !read(HIDDEN) && !connection?.saveData);
    };
    check();
    window.addEventListener(READY, check);
    window.addEventListener("amr:hidden", check);
    return () => {
      window.removeEventListener(READY, check);
      window.removeEventListener("amr:hidden", check);
    };
  }, []);

  useLayoutEffect(() => {
    if (!here || !host.current || !window.AmrSprite) return;
    const sprite = window.AmrSprite.mount(host.current, { assets: "/amr/", site: "blog", inline: true, helps: fit === "scene", side });
    amr.current = sprite;
    if (rest) sprite.settle?.(rest);
    return () => {
      sprite.destroy();
      amr.current = null;
    };
  }, [here, side, rest, fit]);

  // A panel has him for as long as it is open, and a picture while it is on the screen.
  useEffect(() => {
    if (!here || !box.current) return;
    if (fit !== "scene") return goInside();
    let leave: (() => void) | null = null;
    const watch = new IntersectionObserver(([entry]) => {
      inScene.current = entry.intersectionRatio >= 0.5;
      if (inScene.current) leave ??= goInside();
      else {
        leave?.();
        leave = null;
      }
    }, { threshold: [0, 0.5] });
    watch.observe(box.current);
    return () => {
      watch.disconnect();
      inScene.current = false;
      leave?.();
    };
  }, [here, fit]);

  // The same thing again is not told twice, however often the tool renders.
  const key = event ? JSON.stringify(event) : "";
  useEffect(() => {
    if (!here) return;
    if (!key) {
      const timer = window.setTimeout(() => setSay(""), 1200);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      const event = JSON.parse(key) as ToolEvent, answer = answerTool(event);
      amr.current?.react(visitorReaction({ type: "tool", event }, answer.pose));
      amr.current?.rehearse?.(NEXT[event.tool]);
      // His lines are in English, and the Arabic pages are not.
      setSay(fit === "scene" && !read(LINES) && !location.pathname.startsWith("/ar/") ? answer.say ?? "" : "");
    }, fit === "scene" ? PASSING : 0);
    return () => window.clearTimeout(timer);
  }, [here, key, fit]);

  // What the rest of the page tells is for him as well while he is here.
  useEffect(() => {
    if (!here) return;
    return onTellFirst((signal) => {
      if ((fit === "scene" && !inScene.current) || LASTING.has(signal.type)) return false;
      if (leaves && host.current && goOut(signal, host.current)) return true;
      const reply = director.decide(signal, performance.now(), false);
      if (reply?.direct) amr.current?.react(reply.thrown ? reply.pose : visitorReaction(signal, reply.pose, host.current));
      return !!reply?.direct;
    });
  }, [here, director, fit, leaves]);

  if (!here) return null;
  return (
    <span ref={box} className={`amr-guide ${className}`} data-fit={fit} data-side={side} aria-hidden="true">
      <span className="amr-guide-window" data-ask={ask ? "" : undefined} onClick={ask ? () => window._openMascotChat?.(ask === true ? undefined : ask) : undefined}>
        <span ref={host} className="amr-guide-host" />
      </span>
      {say && <span key={say} className="amr-guide-says">{say}</span>}
    </span>
  );
}
