// Shaders for the homepage scene (lib/scene/hero.ts).
//
// Nothing is a texture or a downloaded model. The ring, the water and the rosette
// behind them are functions, and light is drawn the way an engraver draws it: the
// tone at each point sets how wide the ruled lines are there.
//
// Compiled with OPENING defined, the same shaders can also come apart: the strands uncurl
// and part, and the water rolls in from both sides. lib/intro/poses.ts says when. At the
// end of an opening they draw the same picture as without it.

import { RULED } from "./ruled";

/** The camera never turns, it only moves and shifts its lens, so uprights stay upright. */
export const CAMERA = `
uniform vec3 eye;
uniform vec4 lens; // focal length x, y, then lens shift x, y
vec4 project(vec3 p) {
  vec3 v = p - eye;
  float w = -v.z;
  return vec4(v.xy * lens.xy + lens.zw * w, w * 1.004 - 0.2, w);
}`;
/** What project() leaves in the depth buffer for a point this far in front of the eye. */
export const DEPTH = `
float depthAt(float away) { return 1.002 - 0.1 / away; }`;

const WATER = `
uniform float time;
uniform sampler2D ripples;
const float POOL = 4.2; // half the width of the simulated square around the ring
float swell(vec2 p) {
  float calm = exp(-dot(p, p) * 0.02);
  return 0.030 * sin(p.x * 0.9 + p.y * 1.7 + time * 0.62)
       + 0.021 * sin(-p.x * 1.6 + p.y * 2.3 + time * 0.81)
       + 0.012 * sin(p.x * 3.1 + p.y * 1.2 - time * 1.1) * calm
       + 0.008 * sin(p.x * 2.2 - p.y * 4.4 + time * 1.5) * calm;
}
#ifdef OPENING
uniform vec4 tides; // distance of the two waves from the middle, their height, how far each keeps its ink, and the lamp's glint
/** A wave: steep in front, and a long back with smaller ones behind it. */
float wave(float d) {
  return d < 0.0 ? exp(-d * d * 5.0) : exp(-d * d * 0.9) + 0.34 * sin(d * 2.6) * exp(-d * 0.42);
}
float rolling(vec2 p) {
  float bend = 0.35 * sin(p.y * 0.7) + 0.2 * sin(p.y * 1.9 + 1.0);
  float a = wave(-p.x - tides.x + bend), b = wave(p.x - tides.x - bend * 0.8);
  // Where they run into each other they pile up, though not to twice the height. Towards the eye they are lower.
  return tides.y * (a + b - 0.6 * max(a, 0.0) * max(b, 0.0)) * mix(1.0, 0.3, smoothstep(0.5, eye.z - 1.0, p.y));
}
#endif
float surface(vec2 p) {
  vec2 q = p / (2.0 * POOL) + 0.5;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.12), q) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - q);
  float h = swell(p) + textureLod(ripples, q, 0.0).r * edge.x * edge.y;
#ifdef OPENING
  h += rolling(p);
#endif
  return h;
}`;

/** Where the middle of each strand runs, and how the ring is turned. */
export const STRANDS = `
uniform float time, lift;
uniform vec2 pose; // pitch, yaw
const float TAU = 6.28318530718;
#ifdef OPENING
uniform vec4 form; // how far the strands are curled up, twisted, apart from the middle line and grown
// The ring is cut open at its top. Uncurled it is a straight line that touches it at the bottom.
vec4 bow(float s) {
  float f = s - 0.75 * TAU, k = max(form.x, 1e-3), sag = sin(0.5 * k * f);
  return vec4(sin(k * f) / k, 2.0 * sag * sag / k - 1.0, sin(k * f), -cos(k * f));
}
vec3 spine(float s, float side) {
  float wind = 3.0 * (s - 0.75 * TAU) * form.y + 0.25 * TAU + side + time * 0.16;
  vec4 at = bow(s);
  return vec3(at.xy + at.zw * form.z * cos(wind), form.z * sin(wind));
}
vec3 outwards(float s) { return vec3(bow(s).zw, 0.0); }
#else
vec3 spine(float s, float side) {
  float wind = 3.0 * s + side + time * 0.16;
  float r = 1.0 + 0.265 * cos(wind);
  return vec3(r * cos(s), r * sin(s), 0.265 * sin(wind));
}
vec3 outwards(float s) { return vec3(cos(s), sin(s), 0.0); }
#endif
vec3 turn(vec3 p) {
  float c = cos(pose.x), s = sin(pose.x);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  c = cos(pose.y); s = sin(pose.y);
  return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
}
float girthAt(float s, float side) { return 0.168 * (1.0 + 0.3 * cos(6.0 * s - time * 0.3 + side)); }
/** The direction away from the strand's middle, at the angle a around it. */
vec3 awayFrom(float s, float side, float a) {
  vec3 forward = normalize(spine(s + 0.004, side) - spine(s - 0.004, side)), outward = outwards(s);
  outward = normalize(outward - forward * dot(outward, forward));
  return cos(a) * outward + sin(a) * cross(forward, outward);
}`;

export const RING_VERTEX = `
layout(location = 0) in vec2 grid;
uniform float reveal, flip;
${CAMERA}
${STRANDS}
out vec2 along;
out vec3 normal, world;
out float shade;
flat out int strand;
void main() {
  strand = gl_InstanceID;
  float side = float(strand) * 0.5 * TAU;
  float s = grid.x * TAU, a = grid.y * TAU;
#ifdef OPENING
  s += 0.25 * TAU;
#endif
  vec3 c = spine(s, side), n = awayFrom(s, side, a);
  float girth = girthAt(s, side);
  // The strand grows along its length when the page opens, tapering at the tip.
#ifdef OPENING
  // One comes from the left and the other from the right. Their ends are pointed until they meet.
  float way = strand == 0 ? grid.x : 1.0 - grid.x, end = min(grid.x, 1.0 - grid.x);
  girth *= smoothstep(0.0, 0.07, form.w * 1.08 - way) * mix(smoothstep(-0.004, 0.05, end), 1.0, smoothstep(0.93, 1.0, form.x) * smoothstep(0.75, 0.98, form.w));
#else
  girth *= smoothstep(0.0, 0.05, reveal * 1.06 - grid.x);
#endif
  vec3 p = c + girth * n;
  // Where the strands pass each other they block each other's light.
  float gap = length(p - spine(s, side + 0.5 * TAU));
  shade = smoothstep(0.14, 0.5, gap);
  along = vec2(s, a);
  normal = turn(n);
  world = turn(p) + vec3(0.0, lift, 0.0);
  gl_Position = project(vec3(world.x, world.y * flip, world.z));
}`;

export const RING_FRAGMENT = `
in vec2 along;
in vec3 normal, world;
in float shade;
flat in int strand;
uniform vec3 eye, lamp, inks[2];
uniform float time, reveal, gap, light, mirror;
#ifdef OPENING
uniform float print; // how dark the strands are printed yet
#endif
out vec4 result;
${RULED}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  if (mirror > 0.5 && world.y < 0.0) discard;
#ifndef OPENING
  if (along.x / 6.28318530718 > reveal * 1.06) discard;
#endif
  vec3 n = normalize(normal);
  vec3 v = normalize(eye - world);
  vec3 l = normalize(lamp - world);
  float facing = max(dot(n, v), 0.0);
  float lit = max(dot(n, l), 0.0);
  float bounce = max(-n.y, 0.0) * 0.22 * smoothstep(1.6, 0.0, world.y);
  float sheen = pow(max(dot(n, normalize(l + v)), 0.0), 48.0);
  float rim = pow(1.0 - facing, 3.0);
  float bright = (0.10 + 0.72 * lit + bounce) * mix(0.32, 1.0, shade) + 0.5 * sheen + 0.35 * rim * shade;

  // Optically variable ink, as on a banknote: each strand turns towards the other
  // strand's colour as the surface curves away from the reader.
  vec3 ink = mix(inks[strand], inks[1 - strand], smoothstep(0.35, 0.95, 1.0 - facing) * 0.62);

  // The water wants the ink and how strongly to print it, not lines.
  if (mirror > 0.5) {
    float strength = clamp(mix(bright, 1.05 - 0.75 * bright, light), 0.0, 1.0);
#ifdef OPENING
    strength *= print;
#endif
    result = vec4(ink, 1.0) * strength;
    return;
  }

  // 64 rulings run the length of the strand with a slow twist. Deep shade adds a
  // second set across them.
  float side = strand == 0 ? 1.0 : -1.0;
  float rule = (along.y + side * along.x * 2.0) / 6.28318530718 * 64.0;
  float tone = mix(bright, 1.0 - 0.86 * bright, light);
  float wide = 0.10 + 0.74 * clamp(tone, 0.0, 1.0);
#ifdef OPENING
  wide *= print;
#endif
  float lines = ruled(rule, wide, gap);
  float dark = mix(smoothstep(0.42, 0.05, bright), smoothstep(0.55, 0.12, bright), light);
  float cross = ruled(along.x * 58.0, 0.34 * dark, gap * 1.15) * mix(0.45, 0.9, light);

  // Messages travelling in both directions: a bright dash on some of the rulings.
  float id = mod(floor(rule + 0.5), 64.0) + float(strand) * 64.0;
  float trip = fract(along.x / 6.28318530718 * 2.0 * side - time * (0.05 + 0.05 * hash(id + 7.0)) + hash(id));
  float message = smoothstep(0.93, 1.0, trip) * step(0.62, hash(id + 3.0));
  float carried = ruled(rule, 0.66, gap) * message * mix(0.4, 1.0, facing);

  float wet = smoothstep(0.075, 0.0, abs(world.y)) * 0.6;
  vec3 color = mix(ink, mix(vec3(1.0), ink * 0.55, light), clamp(sheen * 0.7 + carried * 0.75, 0.0, 1.0));
  float body = mix(0.07 + 0.16 * bright, 0.05 + 0.10 * (1.0 - bright), light);
  float cover = max(max(lines, cross), max(carried, wet * 0.7));
  cover = max(cover, body);
#ifdef OPENING
  // What is still deep in the water can't be seen.
  cover *= smoothstep(0.0, 0.35, print) * smoothstep(-0.8, -0.5, world.y);
#endif
  result = vec4(color * cover, cover);
}`;

export const SEA_VERTEX = `
layout(location = 0) in vec2 grid;
${CAMERA}
${WATER}
out vec3 world, normal;
void main() {
  float depth = pow(grid.y, 1.7);
  vec2 p = vec2((grid.x * 2.0 - 1.0) * mix(5.0, 30.0, depth), mix(4.9, -26.0, depth));
#ifdef OPENING
  // The whole window is open to it, so the water nearest to the eye reaches under it.
  p.y += max(eye.z - 5.15, 0.0) * (1.0 - smoothstep(0.0, 0.12, grid.y));
#endif
  float h = surface(p);
  const float e = 0.045;
  normal = vec3(h - surface(p + vec2(e, 0.0)), e, h - surface(p + vec2(0.0, e)));
  world = vec3(p.x, h, p.y);
  gl_Position = project(world);
}`;

export const SEA_FRAGMENT = `
in vec3 world, normal;
uniform vec3 eye, lamp, inks[2];
uniform vec2 screen;
uniform float gap, light, reveal;
uniform sampler2D reflection;
#ifdef OPENING
uniform vec4 tides;
#endif
out vec4 result;
${RULED}
void main() {
  vec3 n = normalize(normal);
  vec3 v = normalize(eye - world);
  vec3 l = normalize(vec3(lamp.x * 0.4, 1.9, -7.0) - world);
  float far = smoothstep(5.0, 24.0, eye.z - world.z);
  float glint = pow(max(dot(n, normalize(l + v)), 0.0), 260.0);
#ifdef OPENING
  glint *= tides.w;
#endif
  float slope = clamp(0.5 + n.x * 2.4 + n.z * 1.6, 0.0, 1.0);

  // The ring's mirror image, broken up by the slope of the water.
  vec2 at = gl_FragCoord.xy / screen + n.xz * vec2(0.16, 0.30) * mix(1.0, 0.3, far);
  vec4 seen = texture(reflection, at);

  float bright = 0.10 + 0.34 * slope * slope + 0.85 * glint + 0.80 * seen.a;
  float tone = mix(bright, 0.10 + 0.30 * (1.0 - slope) + 0.55 * seen.a, light);
#ifdef OPENING
  // The waves stand up in the light, printed darker than the water that lies.
  float raised = smoothstep(0.03, 0.5, world.y) * min(1.0, tides.y * 2.5);
  float lit = clamp(0.25 + 0.9 * dot(n, normalize(lamp - world)), 0.0, 1.0);
  tone += raised * mix(0.62 * lit * lit, 0.75 * (1.0 - lit), light);
#endif
  float lines = ruled(world.z * 44.0, clamp(tone, 0.0, 0.92), gap * 1.1);
  vec3 water = inks[0];
#ifdef OPENING
  // Each wave brings the ink of its side. The paper in front of them is still empty.
  float border = world.x + 0.5 * sin(world.z * 0.8) + 0.25 * sin(world.z * 2.1 + 1.0);
  water = mix(inks[0], inks[1], smoothstep(-0.9, 0.9, border) * tides.z);
  lines *= smoothstep(tides.x - 0.7, tides.x + 0.1, abs(world.x));
#endif
  vec3 ink = mix(water, seen.rgb / max(seen.a, 0.01), smoothstep(0.0, 0.25, seen.a));
  ink = mix(ink, mix(vec3(1.0, 0.96, 0.88), inks[1], 0.5 + 0.5 * light), clamp(glint, 0.0, 0.8));
  float fade = (1.0 - far) * smoothstep(0.0, 0.7, reveal);
  float cover = lines * fade * mix(0.42 + 0.58 * clamp(1.3 * seen.a + glint, 0.0, 1.0), mix(0.62, 1.0, seen.a), light);
#ifdef OPENING
  cover = max(cover, lines * fade * raised * 0.9);
#endif
  result = vec4(ink * cover, cover);
}`;

/** A large, faint rosette far behind the ring, like the printed ground of a note. */
export const GROUND_VERTEX = `
${CAMERA}
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  gl_Position = project(vec3(at * 6.4 + vec2(0.0, 1.5), -9.0));
}`;
export const GROUND_FRAGMENT = `
in vec2 at;
uniform vec3 inks[2];
uniform float time, gap, light, reveal;
out vec4 result;
${RULED}
void main() {
  float r = length(at) * 6.4;
  float a = atan(at.y, at.x);
  float wave = 0.16 * r * cos(12.0 * a + time * 0.03) + 0.05 * r * cos(36.0 * a - time * 0.05);
  float one = ruled((r + wave) * 9.0, 0.16, gap * 1.5);
  float two = ruled((r - wave) * 9.0, 0.16, gap * 1.5);
  float fade = smoothstep(6.2, 3.0, r) * smoothstep(1.7, 3.0, r) * smoothstep(0.2, 1.0, reveal) * mix(0.17, 0.30, light);
  float cover = max(one, two) * fade;
  result = vec4((one > two ? inks[0] : inks[1]) * cover, cover);
}`;

/** One step of the wave equation. Red holds the height now, green the height before. */
export const RIPPLE_FRAGMENT = `
in vec2 uv;
uniform sampler2D ripples;
uniform vec4 drops[6]; // x, y in texture space, radius, strength
out vec4 result;
void main() {
  vec2 cell = 1.0 / vec2(textureSize(ripples, 0));
  vec2 here = texture(ripples, uv).rg;
  float around = texture(ripples, uv + vec2(cell.x, 0.0)).r + texture(ripples, uv - vec2(cell.x, 0.0)).r
               + texture(ripples, uv + vec2(0.0, cell.y)).r + texture(ripples, uv - vec2(0.0, cell.y)).r;
  float next = (2.0 * here.r - here.g + 0.24 * (around - 4.0 * here.r)) * 0.988;
  for (int i = 0; i < 6; i++) {
    vec2 d = (uv - drops[i].xy) / max(drops[i].z, 1e-4);
    next += drops[i].w * exp(-dot(d, d));
  }
  result = vec4(clamp(next, -0.12, 0.12), here.r, 0.0, 1.0);
}`;

export const GLOW_FRAGMENT = `
in vec2 uv;
uniform sampler2D image;
uniform vec2 cell;
uniform float threshold;
out vec4 result;
vec3 tap(vec2 o) {
  vec3 c = texture(image, uv + o * cell).rgb;
  return c * smoothstep(threshold, threshold + 0.25, max(c.r, max(c.g, c.b)) + (threshold < 0.0 ? 1.0 : 0.0));
}
void main() {
  vec3 sum = tap(vec2(0.0)) * 4.0 + tap(vec2(1.0, 1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, -1.0));
  result = vec4(sum / 8.0, 1.0);
}`;

export const FINISH_FRAGMENT = `
in vec2 uv;
uniform sampler2D image, near, wide;
uniform float glow;
out vec4 result;
void main() {
  vec4 c = texture(image, uv);
  // Added light carries no coverage, so it brightens the page behind the canvas.
  c.rgb += (texture(near, uv).rgb * 0.7 + texture(wide, uv).rgb * 1.1) * glow;
  result = c;
}`;
