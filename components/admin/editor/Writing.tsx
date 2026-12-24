"use client";
// The title, the excerpt and the text, with the tools that work on the text.
import { useEffect, useRef, useState, useSyncExternalStore, type ClipboardEvent, type KeyboardEvent, type RefObject } from "react";
import Icon, { type IconName } from "@/components/admin/Icon";
import { useConsole } from "@/components/admin/Console";
import { count } from "@/lib/admin/time";
import { readingTime } from "@/lib/format";
import { wordCount } from "@/lib/admin/checklist";
import { footnote, insertBlock, linePrefix, link, numbered, onEnter, onTab, wrap, type Edit } from "@/lib/admin/editing";
import { htmlToMarkdown } from "@/lib/admin/paste";
import { edit, useSettled, useStore, type Store } from "./store";
import { grow, isMac, never, put } from "./textarea";

type Act = (value: string, start: number, end: number) => Edit | null;

/** The box readers see around a note. Words that are selected go inside. */
const note: Act = (value, start, end) => {
  const inside = value.slice(start, end).trim() || "Your note";
  const lead = "> [!NOTE]\n> ", body = inside.replace(/\n/g, "\n> ");
  return insertBlock(value, start, end, lead + body, lead.length, lead.length + body.length);
};
const code: Act = (value, start, end) => {
  const inside = value.slice(start, end);
  return inside.includes("\n") ? insertBlock(value, start, end, `\`\`\`\n${inside.replace(/^\n+|\n+$/g, "")}\n\`\`\``, 3, 3) : wrap(value, start, end, "`", "`", "code");
};

/** Drawings that the shared set lacks: two sizes of heading, and lines of text with a small number above them. */
const DRAWN = {
  heading2: "M4 6v12M12 6v12M4 12h8M16 11.500a2.300 2.300 0 1 1 4 1.500l-4 5h4.500",
  heading3: "M4 6v12M12 6v12M4 12h8M16 9.500h4.500l-2.700 3.400a2.600 2.600 0 1 1-2.200 4",
  footnote: "M4 8h9M4 13.500h16M4 19h11M17.500 5l2-1.300V10",
};
const isDrawn = (icon: string): icon is keyof typeof DRAWN => icon in DRAWN;

/** `keys` as written on a Windows keyboard. */
interface Tool { icon: IconName | keyof typeof DRAWN; label: string; keys: string; act: Act; gap?: boolean }
const TOOLS: Tool[] = [
  { icon: "bold", label: "Bold", keys: "Ctrl+B", act: (v, a, b) => wrap(v, a, b, "**", "**", "bold words") },
  { icon: "italic", label: "Italic", keys: "Ctrl+I", act: (v, a, b) => wrap(v, a, b, "*", "*", "words in italics") },
  { icon: "link", label: "Link", keys: "Ctrl+K", act: (v, a, b) => link(v, a, b) },
  { icon: "heading2", label: "Heading", keys: "Ctrl+Alt+2", act: (v, a, b) => linePrefix(v, a, b, "## "), gap: true },
  { icon: "heading3", label: "Smaller heading", keys: "Ctrl+Alt+3", act: (v, a, b) => linePrefix(v, a, b, "### ") },
  { icon: "quote", label: "Quote", keys: "Ctrl+Shift+9", act: (v, a, b) => linePrefix(v, a, b, "> ") },
  { icon: "list", label: "List", keys: "Ctrl+Shift+8", act: (v, a, b) => linePrefix(v, a, b, "- "), gap: true },
  { icon: "numbers", label: "Numbered list", keys: "Ctrl+Shift+7", act: (v, a, b) => numbered(v, a, b) },
  { icon: "code", label: "Code", keys: "Ctrl+E", act: code, gap: true },
  { icon: "note", label: "Note box", keys: "Ctrl+Alt+N", act: note },
  { icon: "footnote", label: "Footnote", keys: "Ctrl+Alt+F", act: (v, _, b) => footnote(v, b) },
];

/**
 * The key pressed, by its place on the keyboard where the layout writes other letters:
 * Ctrl+B is the same key when the keyboard is set to Arabic.
 */
function keyOf(e: KeyboardEvent | globalThis.KeyboardEvent): string {
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  return /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : e.code.replace(/^Key/, "");
}
export const pressed = (e: KeyboardEvent | globalThis.KeyboardEvent, keys: string) => {
  const want = keys.split("+");
  return (e.ctrlKey || e.metaKey) && e.shiftKey === want.includes("Shift") && e.altKey === want.includes("Alt") && keyOf(e) === want.at(-1);
};

const ADDRESS = /^(https?:\/\/|mailto:)\S+$/i;

const BLOCK = /^ {0,3}(#{1,6} |[-*+] |\d+[.)] |> ?|```|\||---)/, EMPTY_ITEM = /^\s*([-*+]|\d+[.)])\s+$/;
/** Where pasted Markdown goes and with which blank lines: a heading or a list only is one at the start of a line. */
function fitted(value: string, from: number, to: number, made: string): { from: number; text: string } {
  const start = value.lastIndexOf("\n", from - 1) + 1, before = value.slice(start, from), after = value.slice(to).split("\n", 1)[0];
  const block = BLOCK.test(made);
  const tail = after.trim() && (block || made.includes("\n")) ? "\n\n" : "";
  if (block && EMPTY_ITEM.test(before)) return { from: start, text: made + tail };
  return { from, text: (block && before.trim() ? "\n\n" : "") + made + tail };
}

export default function Writing({ store, area, visible }: { store: Store; area: RefObject<HTMLTextAreaElement | null>; visible: boolean }) {
  const { toast } = useConsole();
  const title = useStore(store, (s) => s.form.title);
  const excerpt = useStore(store, (s) => s.form.excerpt);
  const problem = useStore(store, (s) => s.problems.title);
  const [first] = useState(() => store.get().form.content);
  const plain = useRef(false);
  const titleBox = useRef<HTMLTextAreaElement>(null), excerptBox = useRef<HTMLTextAreaElement>(null);

  // The text field looks after itself while it is typed in. It is only written to when
  // the text comes from somewhere else, such as an earlier version.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    grow(el);
    return store.subscribe(() => {
      const { content } = store.get().form;
      if (el.value === content) return;
      if (el.offsetParent) put(el, { from: 0, to: el.value.length, text: content, select: [0, 0] });
      if (el.value !== content) el.value = content;
      grow(el);
    });
  }, [store, area]);
  useEffect(() => { grow(titleBox.current); grow(excerptBox.current); if (visible) grow(area.current); }, [title, excerpt, visible, area]);

  const act = (run: Act): boolean => {
    const el = area.current;
    const e = el && run(el.value, el.selectionStart, el.selectionEnd);
    if (el && e) put(el, e);
    return !!e;
  };

  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.ctrlKey || e.metaKey) {
      plain.current = e.shiftKey && keyOf(e) === "V";
      const tool = TOOLS.find((t) => pressed(e, t.keys));
      if (!tool) return;
      e.preventDefault();
      act(tool.act);
    } else if (!e.altKey && ((e.key === "Enter" && !e.shiftKey && act(onEnter)) || (e.key === "Tab" && act((v, a, b) => onTab(v, a, b, e.shiftKey))))) e.preventDefault();
  };

  const paste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget, text = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"), html = e.clipboardData.getData("text/html");
    const asPlain = plain.current;
    plain.current = false;
    const { selectionStart: from, selectionEnd: to, value } = el;
    const picked = value.slice(from, to);
    if (ADDRESS.test(text.trim()) && picked.trim() && !picked.includes("\n") && !ADDRESS.test(picked.trim())) {
      e.preventDefault();
      put(el, link(value, from, to, text.trim()));
      return;
    }
    if (!text && !html && e.clipboardData.files.length) toast("Articles can’t show pictures. If this one is online, you can link to it: [what is on it](its address).", "info");
    if (asPlain || !html) return;
    const made = htmlToMarkdown(html).trim();
    if (!made || made === text.trim()) return;
    e.preventDefault();
    const fit = fitted(value, from, to, made), end = fit.from + fit.text.length, was = value.slice(fit.from, from);
    put(el, { from: fit.from, to, text: fit.text, select: [end, end] });
    toast("Pasted with its headings, links and lists.", "info", text.trim() ? {
      label: "Paste as plain text",
      run: () => {
        if (el.value.slice(fit.from, end) !== fit.text) return toast("The pasted text has changed since, so it stays as it is.", "warn");
        const at = fit.from + was.length + text.length;
        put(el, { from: fit.from, to: end, text: was + text, select: [at, at] });
      },
    } : undefined);
  };

  /** Enter goes on to the next field. */
  const onward = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    (e.currentTarget === titleBox.current ? excerptBox : area).current?.focus();
  };
  const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ");

  return (
    <>
      <textarea ref={titleBox} id="ed-title" className="ed-title" dir="auto" aria-label="Title" placeholder="Title" rows={1} value={title} autoComplete="off"
        aria-invalid={!!problem || undefined} aria-describedby={problem ? "ed-title-problem" : undefined}
        onChange={(e) => edit(store, { title: oneLine(e.target.value) })} onKeyDown={onward} />
      {problem && <p className="adm-err ed-problem" id="ed-title-problem" role="alert">{problem}</p>}
      <textarea ref={excerptBox} id="ed-excerpt" className="ed-excerpt" dir="auto" aria-label="Excerpt" placeholder="One or two sentences that make people want to read it" rows={1} value={excerpt} autoComplete="off"
        onChange={(e) => edit(store, { excerpt: oneLine(e.target.value) })} onKeyDown={onward} />
      <Toolbar store={store} act={act} />
      <textarea ref={area} id="ed-text" className="ed-text" dir="auto" aria-label="Text of the article, in Markdown" placeholder="Write here, or paste from Word, Google Docs or a web page" defaultValue={first} autoComplete="off" spellCheck
        onChange={(e) => { edit(store, { content: e.target.value }); grow(e.target); }} onKeyDown={keys} onPaste={paste} />
    </>
  );
}

function Toolbar({ store, act }: { store: Store; act: (run: Act) => boolean }) {
  const [at, setAt] = useState(0);
  const mac = useSyncExternalStore(never, isMac, () => false);
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (at + step + TOOLS.length) % TOOLS.length;
    setAt(next);
    e.currentTarget.querySelectorAll("button")[next]?.focus();
  };
  return (
    <div className="ed-tools">
      <div role="toolbar" aria-label="Formatting" aria-controls="ed-text" onKeyDown={arrows}>
        {TOOLS.map((t, i) => (
          <button key={t.label} type="button" className={t.gap ? "gap" : undefined} aria-label={t.label} aria-keyshortcuts={t.keys.replace("Ctrl", mac ? "Meta" : "Control")} tabIndex={i === at ? 0 : -1}
            onPointerDown={(e) => e.preventDefault()} onFocus={() => setAt(i)} onClick={() => act(t.act)}>
            {isDrawn(t.icon) ? (
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DRAWN[t.icon]} /></svg>
            ) : <Icon name={t.icon} size={19} />}
            <span className="tip" aria-hidden="true">{t.label}<kbd>{(mac ? t.keys.replace("Ctrl", "⌘").replace("Alt", "⌥").replace("Shift", "⇧") : t.keys).replaceAll("+", " ")}</kbd></span>
          </button>
        ))}
      </div>
      <Length store={store} />
    </div>
  );
}

export function Length({ store }: { store: Store }) {
  const text = useSettled(store, (s) => s.form.content);
  const words = wordCount(text);
  return <span className="ed-length num">{words ? `${count(words, "word")}, ${readingTime(text)}` : "No words yet"}</span>;
}
