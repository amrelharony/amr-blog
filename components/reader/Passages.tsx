"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { tell } from "@/lib/companion/signals";
import { passageUrl } from "@/lib/reader/passages";
import { termsIn } from "@/lib/reader/terms";
import { articleText, copyText, marksOf, offsetOf, takesTerm } from "./dom";
import { Floating, boxOf, type Box } from "./Floating";
import { Icon } from "./icons";
import QuoteCard from "./QuoteCard";
import { COLORS, type Highlights } from "./useHighlights";

interface Passage { text: string; start: number; end: number }

const LETTER = /[\p{Script=Latin}\p{M}\p{N}'’]/u;

/** Moves the ends out to whole words, which a link to the passage needs, and returns what that added. */
function wholeWords(range: Range): [before: string, after: string] {
  const { startContainer: first, startOffset, endContainer: last, endOffset } = range;
  let from = startOffset, to = endOffset;
  if (first instanceof Text && LETTER.test(first.data[from] ?? "")) while (from > 0 && LETTER.test(first.data[from - 1])) from--;
  if (last instanceof Text && LETTER.test(last.data[to - 1] ?? "")) while (to < last.length && LETTER.test(last.data[to])) to++;
  range.setStart(first, from);
  range.setEnd(last, to);
  return [(first.nodeValue ?? "").slice(from, startOffset), (last.nodeValue ?? "").slice(endOffset, to)];
}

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
  const [before, after] = wholeWords(range);
  const words = range.toString();
  const trimmed = words.trim();
  if (trimmed.length < 2) return null;
  const start = offsetOf(content, range.startContainer, range.startOffset) + words.length - words.trimStart().length;
  return {
    // The selection's own text has line breaks between paragraphs, which the range's has not.
    passage: { text: `${before}${selection.toString()}${after}`.trim() || trimmed, start, end: start + trimmed.length },
    box: boxOf(range.getBoundingClientRect()),
  };
}

function Colors({ value, onPick }: { value?: string; onPick: (color: string) => void }) {
  return COLORS.map((color) => (
    <button key={color} type="button" className="rd-color" data-color={color} aria-pressed={value ? value === color : undefined}
      aria-label={`${value ? "Change to" : "Highlight in"} ${color}`} title={`Highlight in ${color}`} onClick={() => onPick(color)}><span /></button>
  ));
}

function TextActions({ onAsk, onShare, onCopy }: {
  /** Missing where there is no term that he could explain. */
  onAsk?: () => void;
  onShare: () => void;
  onCopy: () => void;
}) {
  return (
    <>
      {onAsk && <button type="button" onClick={onAsk}><Icon name="ask" size={18} />Ask Amr</button>}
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
      // A term inside a longer highlight explains itself (Terms.tsx).
      const term = target.closest(".rd-term");
      if (term && !takesTerm(event, content, term)) return;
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
    if (open && note.current) {
      const words = note.current.value.trim() || null;
      if (words && words !== item?.note) tell({ type: "noted" });
      change(open.id, { note: words });
    }
    setOpen(null);
  }, [open, item?.note, change]);

  async function copy(text: string) {
    const copied = await copyText(text);
    say(copied ? "Copied" : "Select the text to copy it");
    if (copied) tell({ type: "copied" });
  }
  function quoteOf(text: string) {
    setQuote(text);
    tell({ type: "quoting" });
  }
  /** Has him explain the terms in some words of the article. */
  function ask(text: string) {
    window._openMascotChat?.({ on: "part", text });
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
            <TextActions onAsk={termsIn(picked.passage.text).length ? () => { ask(picked.passage.text); done(); } : undefined} onShare={() => { quoteOf(picked.passage.text); done(); }}
              onCopy={() => { void copy(picked.passage.text); done(); }} />
          </div>
        </Floating>
      )}
      {open && item && (
        <Floating box={open.box} label="Highlight" onClose={shut}>
          <div className="rd-note">
            <textarea key={item.id} ref={note} defaultValue={item.note ?? ""} rows={3} maxLength={2000} aria-label="Your note"
              placeholder="Add a note for yourself" onInput={(event) => {
                if (event.currentTarget.value.length % 40 === 1) tell({ type: "noting" });
              }} data-focus={item.note ? undefined : ""} />
            <div className="rd-actions">
              <span className="rd-colors"><Colors value={item.color} onPick={(color) => change(item.id, { color })} /></span>
              <TextActions onAsk={termsIn(item.text).length ? () => { ask(item.text); shut(); } : undefined} onShare={() => { quoteOf(item.text); shut(); }}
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
