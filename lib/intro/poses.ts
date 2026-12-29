// The four openings as pure functions of time: where the camera is, what the two strands do
// and how far the water has come. lib/scene/hero.ts draws whatever this says, so an opening
// is not a film in front of the homepage. It is the homepage's own scene, which ends by
// standing exactly where the page has it.
import type { OpeningName } from "./gate";

export interface Pose {
  /** 0: the ring stands in the middle of the window. 1: at its place on the page. */
  land: number;
  /** Size compared to the ring as it will stand. */
  zoom: number;
  /** The eye: how far away, and how high above the water. */
  away: number;
  high: number;
  /** Height of the ring's centre above the water. */
  lift: number;
  /** Turned further than on the page, in radians. */
  yaw: number;
  pitch: number;
  /** How far the strands are curled up into a ring, 0 for a straight line, and twisted around each other. */
  curl: number;
  twist: number;
  /** From the middle line to each strand, and how much of each has come in from its own side. */
  apart: number;
  grow: number;
  /** How dark the lines on the strands are printed. */
  print: number;
  /** How far the water and the rosette behind it are printed. */
  sea: number;
  ground: number;
  /** Two waves roll in: their distance from the middle, their height, and how far each keeps its own ink. */
  front: number;
  crest: number;
  share: number;
  /** How far the pictures that belong to one opening alone are through, 0 to 1. */
  own: number;
}

/** The scene as it stands on the page. */
export const HOME: Pose = {
  land: 1, zoom: 1, away: 6.6, high: 0.62, lift: 1.04, yaw: 0, pitch: 0,
  curl: 1, twist: 1, apart: 0.265, grow: 1, print: 1,
  sea: 1, ground: 1, front: -14, crest: 0, share: 0, own: 1,
};

/** Seconds until everything sets out for its place, and until it is there. */
export const DEPART = 2.5, ARRIVE = 3.5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, by: number) => a + (b - a) * by;
/** From 0 to 1 between two moments, slow at both ends. */
const ease = (t: number, from: number, to: number) => {
  const x = clamp((t - from) / (to - from));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** The same, but it sets out at full speed. */
const settle = (t: number, from: number, to: number) => 1 - (1 - clamp((t - from) / (to - from))) ** 3;

/** `upright`: on a phone held upright less of the water can be seen to the left and right. */
const PLAN: Record<OpeningName, (t: number, upright: boolean) => Partial<Pose>> = {
  // Two strands come in from opposite sides, wind around each other and close into the ring.
  strands: (t) => {
    const back = ease(t, 0.5, 2.6);
    return {
      zoom: mix(1.7, 1, back), away: mix(4.4, HOME.away, back), high: mix(0.9, HOME.high, back),
      lift: mix(1.72, HOME.lift, ease(t, 1.1, 2.5)), yaw: mix(-0.62, 0, ease(t, 0.9, 2.9)),
      grow: settle(t, 0, 1.15), apart: mix(0.62, HOME.apart, ease(t, 0.55, 1.6)),
      twist: ease(t, 0.45, 1.8), curl: ease(t, 1.2, 2.7),
      sea: ease(t, 0.2, 1.7), ground: ease(t, 1.7, 3.2),
    };
  },
  // Two seas run towards each other. Where they meet, the ring rises out of the water.
  tide: (t, upright) => {
    const down = ease(t, 0.2, 2.7);
    return {
      zoom: mix(1.25, 1, down), away: mix(8.2, HOME.away, down), high: mix(2.5, HOME.high, down),
      lift: mix(-1.75, HOME.lift, ease(t, 1.05, 2.6)), yaw: mix(-1.5, 0, ease(t, 1.05, 3.1)),
      sea: 1, ground: ease(t, 1.7, 3.2),
      front: t >= ARRIVE ? HOME.front : (upright ? 3.5 : 5.6) - (upright ? 3.1 : 5) * t,
      crest: 0.8 * (1 - ease(t, 1.5, 2.7)),
      share: 1 - ease(t, 1.5, 3.1),
    };
  },
  // A geometric lathe cuts rosette after rosette. The eye goes through them to the last one.
  lathe: (t) => ({
    zoom: mix(1.12, 1, ease(t, 0.8, 2.6)), yaw: mix(-0.9, 0, ease(t, 1, 3)),
    grow: ease(t, 1.45, 2.75), sea: ease(t, 1.4, 2.7), ground: ease(t, 1.8, 3),
    own: clamp(t / 2.7),
  }),
  // Technology and business, a chip and a bank in ink dots, let go of their shape and become the strands.
  dots: (t) => ({
    zoom: mix(1.12, 1, ease(t, 1.2, 2.7)), high: mix(0.95, HOME.high, ease(t, 0.8, 2.4)),
    yaw: mix(-0.5, 0, ease(t, 1.2, 3)),
    print: ease(t, 2.3, 2.85), sea: ease(t, 0.1, 1.2), ground: ease(t, 1.7, 3.1),
    own: clamp(t / 3),
  }),
};

/** The scene `t` seconds into an opening. From ARRIVE on it is HOME. */
export function poseAt(name: OpeningName, t: number, upright = false): Pose {
  return { ...HOME, land: ease(t, DEPART, ARRIVE), ...PLAN[name](t, upright) };
}

/** A box in the window, in CSS pixels. */
export interface Box { left: number; top: number; width: number; height: number }

export const isUpright = (width: number, height: number) => height > width * 1.1;

/** Where the ring stands before it goes home: in the middle, with room for the title under it. */
export function middle(width: number, height: number): Box {
  const upright = isUpright(width, height);
  const tall = upright ? Math.min(height * 0.36, width * 0.86) : Math.min(height * 0.5, width * 0.4);
  const bottom = height * (upright ? 0.55 : 0.64);
  return { left: width / 2 - tall / 2, top: bottom - tall, width: tall, height: tall };
}

/** Where the ring stands at this pose, on its way from the middle to `home`. */
export function standAt(pose: Pose, from: Box, home: Box): Box {
  const height = mix(from.height, home.height, pose.land) * pose.zoom;
  const x = mix(from.left + from.width / 2, home.left + home.width / 2, pose.land);
  const bottom = mix(from.top + from.height, home.top + home.height, pose.land);
  return { left: x - height / 2, top: bottom - height, width: height, height };
}
