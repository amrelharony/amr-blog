// Artwork is drawn again when the site theme or the reader's sepia setting changes. Both
// are classes on <html>, so one observer serves everything on the page.
const listeners = new Set<() => void>();
let observer: MutationObserver | undefined;

/** Calls `redraw` whenever the paper changes colour. Returns how to stop that. */
export function onTheme(redraw: () => void): () => void {
  listeners.add(redraw);
  observer ??= new MutationObserver(() => listeners.forEach((fn) => fn()));
  if (listeners.size === 1) observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => {
    listeners.delete(redraw);
    if (listeners.size === 0) observer?.disconnect();
  };
}
