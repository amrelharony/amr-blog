// One opening, played on the homepage scene. Loaded only when one is played.
import type { Extra, Opening } from "@/lib/scene/hero";
import type { OpeningName } from "./gate";
import { ARRIVE, DEPART, HOME, isUpright, middle, poseAt, standAt, type Box, type Pose } from "./poses";
import { begin, finish, HURRIED, land, onOpening } from "./show";

/** Two of them bring something of their own along. */
const EXTRA: Partial<Record<OpeningName, () => Promise<{ create(gl: WebGL2RenderingContext): Extra | null }>>> = {
  lathe: () => import("./lathe"),
  dots: () => import("./dots"),
};

/** Fetches all that this opening needs, and returns the one who plays it. */
export async function loadOpening(name: OpeningName) {
  const extra = await EXTRA[name]?.();
  return () => playOpening(name, extra?.create);
}

function playOpening(name: OpeningName, extra: Opening["extra"]): Opening & { stop(): void } {
  let t = 0, speed = 1, started = false, landing = false;
  // Whoever is in a hurry sees the rest of it at once, at a speed that ends with the title's.
  const stop = onOpening((act, hurried) => {
    if (act === "over") t = ARRIVE;
    if (act !== "land") return;
    landing = true;
    if (hurried) speed = Math.max(1, (ARRIVE - t) / (HURRIED / 1000));
    else if (t < DEPART) t = DEPART;
  });
  return {
    next(passed) {
      if (passed && !started) {
        started = true;
        begin();
      }
      t = Math.min(ARRIVE, t + passed * speed);
      if (t >= DEPART && !landing) land();
      if (t < ARRIVE) return { pose: poseAt(name, t, isUpright(window.innerWidth, window.innerHeight)), done: false };
      stop();
      finish();
      return { pose: HOME, done: true };
    },
    stand: (pose: Pose, home: Box) => standAt(pose, middle(window.innerWidth, window.innerHeight), home),
    extra,
    stop,
  };
}
