"use client";
// Keeps the editor and the address together. A new article gets its own address with the
// first save, without a new page: what is typed, the undo steps and the caret all stay.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Editor from "./Editor";
import type { Setup, Start } from "./store";

const NEW = "/admin/write";

export default function Desk({ setup, start }: { setup: Setup; start: Start }) {
  const path = usePathname();
  const [here, setHere] = useState({ path, round: 0 });
  // "Write" pressed in the menu after that first save: the same page, but another article.
  if (here.path !== path) setHere({ path, round: here.round + (!start.row && path === NEW ? 1 : 0) });
  // Coming back through the history to an article that began here brings its address with
  // the page for a new one. Only the server has its text.
  const [astray] = useState(() => !start.row && path !== NEW);
  useEffect(() => { if (astray) location.reload(); }, [astray]);
  if (astray) return null;
  return <Editor key={`${here.round}:${start.slot}`} setup={setup} start={start} path={path} />;
}
