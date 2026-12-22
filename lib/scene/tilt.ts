// Where a phone or tablet leans, for scenes that a pointer would otherwise light.

type Listener = (x: number, y: number) => void;

const listeners = new Set<Listener>();
/** How the reader usually holds it. It follows slowly, so any way of sitting or lying is level. */
let rest: { x: number; y: number } | null = null;
let sent = { x: 0, y: 0 };

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

function onLean({ beta, gamma }: DeviceOrientationEvent) {
  if (beta === null || gamma === null) return;
  // The sensor counts from the upright screen, whichever way that has been turned since.
  const turned = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
  const across = gamma * Math.cos(turned) + beta * Math.sin(turned);
  const along = beta * Math.cos(turned) - gamma * Math.sin(turned);
  // Beyond upright the angles jump, which is no movement of the hand.
  if (!rest || Math.hypot(across - rest.x, along - rest.y) > 70) rest = { x: across, y: along };
  rest.x += (across - rest.x) * 0.012;
  rest.y += (along - rest.y) * 0.012;
  const x = clamp((across - rest.x) / 22), y = clamp((along - rest.y) / 22);
  // A phone in the hand always trembles. Redrawing for that would only drain the battery.
  if (Math.hypot(x - sent.x, y - sent.y) < 0.035) return;
  sent = { x, y };
  for (const tell of listeners) tell(x, y);
}

/**
 * Calls `listener` as the device leans, with -1 to 1 rightwards and towards the reader.
 * iPhones only report it once the visitor has allowed motion, which the site asks for
 * elsewhere, when they tap the figure of Amr. Until then, nothing happens. Returns the function that stops it.
 */
export function onTilt(listener: Listener): () => void {
  if (typeof DeviceOrientationEvent === "undefined" || !matchMedia("(pointer: coarse)").matches) return () => {};
  if (!listeners.size) window.addEventListener("deviceorientation", onLean, { passive: true });
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener("deviceorientation", onLean);
    rest = null;
    sent = { x: 0, y: 0 };
  };
}
