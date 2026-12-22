"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clip, passageUrl } from "@/lib/reader/passages";
import { articleText, copyText, marksOf, offsetOf } from "./dom";
import { Icon } from "./icons";
import QuoteCard from "./QuoteCard";
import { COLORS, type Highlights } from "./useHighlights";

interface Passage { text: string; start: number; end: number }
interface Box { top: number; bottom: number; left: number; right: number }

const boxOf = ({ top, bottom, left, right }: DOMRect): Box =>
  ({ top: top + scrollY, bottom: bottom + scrollY, left, right });

/** The reader's selection, if it lies in the article's text, without the white space around it. */
function selected(): { passage: Passage; box: Box } | null {
  const selection = getSelection();
  const content = articleText();
  if (!content || !selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0).cloneRange();
  if (!range.intersectsNode(content)) return null;
  // A third click selects up to the start of the next block, or past the article's last one.
  if (!content.contains(range.startContainer)) range.setStart(content, 0);
  if (!content.contains(range.endContainer)) range.setEnd(content, content.childNodes.length);
  const words = range.toString();
  const trimmed = words.trim();
  if (trimmed.length < 2) return null;
  const start = offsetOf(content, range.startContainer, range.startOffset) + words.length - words.trimStart().length;
  return {
    // The selection's own text has line breaks between paragraphs, which the range's has not.
    passage: { text: selection.toString().trim() || trimmed, start, end: start + trimmed.length },
    box: boxOf(range.getBoundingClientRect()),
  };
}

/** Beside the words for a pointer, and at the foot of the screen for a thumb. */
function Floating({ box, label, children, onClose }: { box: Box; label: string; children: React.ReactNode; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    const left = Math.min(innerWidth - width - 12, Math.max(12, (box.left + box.right - width) / 2));
    const above = box.top - height - 10;
    element.style.setProperty("--left", `${left}px`);
    // A passage taller than the screen leaves no room on either side: then over it, in sight.
    const top = Math.min(above > scrollY + 8 ? above : box.bottom + 10, scrollY + innerHeight - height - 12);
    element.style.setProperty("--top", `${top}px`);
    // Only once it is in place, or the page scrolls to where it was.
    element.querySelector<HTMLElement>("[data-focus]")?.focus({ preventScroll: true });
  }, [box]);
  useEffect(() => {
    if (!onClose) return;
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [onClose]);
  return createPortal(<div ref={ref} className="rd-floating" role="group" aria-label={label}>{children}</div>, document.body);
}

function Colors({ value, onPick }: { value?: string; onPick: (color: string) => void }) {
  return COLORS.map((color) => (
    <button key={color} type="button" className="rd-color" data-color={color} aria-pressed={value ? value === color : undefined}
      aria-label={`${value ? "Change to" : "Highlight in"} ${color}`} title={`Highlight in ${color}`} onClick={() => onPick(color)}><span /></button>
  ));
}

function TextActions({ onAsk, onShare, onCopy }: { onAsk: () => void; onShare: () => void; onCopy: () => void }) {
  return (
    <>
      <button type="button" onClick={onAsk}><Icon name="ask" size={18} />Ask Amr</button>
      <button type="button" onClick={onShare}><Icon name="image" size={18} />Share</button>
      <button type="button" onClick={onCopy}><Icon name="copy" size={18} />Copy</button>
    </>
  );
}

/** Everything a reader can do with some words of an article. */
export default function Passages({ highlights, title, url, slug }: { highlights: Highlights; title: string; url: string; slug: string }) {
  const [picked, setPicked] = useState<{ passage: Passage; box: Box } | null>(null);
  const [open, setOpen] = useState<{ id: string; box: Box } | null>(null);
  const [quote, setQuote] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const note = useRef<HTMLTextAreaElement>(null);
  const { list, add, change, remove } = highlights;
  const item = open && list.find((other) => other.id === open.id);

  // Pointers, touch handles and the keyboard all end in a selection change, and that
  // comes many times while the reader is still dragging.
  useEffect(() => {
    let timer: number | undefined, down = false;
    const look = () => {
      window.clearTimeout(timer);
      if (!down) timer = window.setTimeout(() => {
        // Words that are selected in the note or in the bar itself are not the article's.
        if (document.activeElement?.closest?.(".rd-floating, dialog")) return;
        setPicked(selected());
      }, 180);
    };
    const press = (event: PointerEvent) => { down = event.pointerType === "mouse"; };
    const release = () => { down = false; look(); };
    document.addEventListener("selectionchange", look);
    document.addEventListener("pointerdown", press);
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", look);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
    };
  }, []);

  useEffect(() => {
    const content = articleText();
    if (!content) return;
    const show = (event: Event) => {
      const target = event.target as Element;
      const element = target.closest<HTMLElement>("mark.rd-mark");
      if (!element?.dataset.id || target.closest("a")) return;
      if (event instanceof KeyboardEvent ? event.key !== "Enter" : !getSelection()?.isCollapsed) return;
      setOpen({ id: element.dataset.id, box: boxOf(element.getBoundingClientRect()) });
    };
    content.addEventListener("click", show);
    content.addEventListener("keydown", show);
    return () => {
      content.removeEventListener("click", show);
      content.removeEventListener("keydown", show);
    };
  }, []);

  // A link from the reader's library names the highlight it wants.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !list.length) return;
    arrived.current = true;
    const id = decodeURIComponent(location.hash).match(/^#hl-(.+)$/)?.[1];
    const content = articleText();
    if (id && content) marksOf(content, id)[0]?.scrollIntoView({ block: "center" });
  }, [list]);

  const say = useCallback((text: string) => {
    setSaid(text);
    window.setTimeout(() => setSaid((now) => now === text ? "" : now), 2200);
  }, []);
  const done = useCallback(() => {
    getSelection()?.removeAllRanges();
    setPicked(null);
  }, []);
  const shut = useCallback(() => {
    if (open && note.current) change(open.id, { note: note.current.value.trim() || null });
    setOpen(null);
  }, [open, change]);

  async function copy(text: string) {
    say(await copyText(text) ? "Copied" : "Select the text to copy it");
  }
  function ask(text: string) {
    window._openMascotChat?.(`Can you explain this part: “${clip(text, 380)}”`);
  }
  const highlight = (color: string) => {
    if (picked) add(picked.passage, color);
    done();
  };
  return (
    <>
      {picked && !item && (
        <Floating box={picked.box} label="Selected text">
          {/* Pressing a button must not take the selection away. */}
          <div className="rd-actions" onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()}>
            <span className="rd-colors">
              <Colors onPick={highlight} />
            </span>
            <button type="button" onClick={() => {
              const { id } = add(picked.passage, COLORS[0]);
              setOpen({ id, box: picked.box });
              done();
            }}><Icon name="note" size={18} />Note</button>
            <TextActions onAsk={() => { ask(picked.passage.text); done(); }} onShare={() => { setQuote(picked.passage.text); done(); }}
              onCopy={() => { void copy(picked.passage.text); done(); }} />
          </div>
        </Floating>
      )}
      {open && item && (
        <Floating box={open.box} label="Highlight" onClose={shut}>
          <div className="rd-note">
            <textarea key={item.id} ref={note} defaultValue={item.note ?? ""} rows={3} maxLength={2000} aria-label="Your note"
              placeholder="Add a note for yourself" data-focus={item.note ? undefined : ""} />
            <div className="rd-actions">
              <span className="rd-colors"><Colors value={item.color} onPick={(color) => change(item.id, { color })} /></span>
              <TextActions onAsk={() => { ask(item.text); shut(); }} onShare={() => { setQuote(item.text); shut(); }}
                onCopy={() => { void copy(item.text); shut(); }} />
              <button type="button" onClick={() => { setOpen(null); remove(item.id); }}><Icon name="bin" size={18} />Remove</button>
              <button type="button" className="rd-done" onClick={shut}>Done</button>
            </div>
          </div>
        </Floating>
      )}
      {quote && <QuoteCard quote={quote} title={title} slug={slug} url={passageUrl(url, quote)} onClose={() => setQuote(null)} />}
      <div className="rd-said" role="status" data-on={said ? "" : undefined}>{said}</div>
    </>
  );
}
