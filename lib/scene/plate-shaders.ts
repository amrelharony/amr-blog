// Shaders for the article plates (lib/scene/relief.ts): raised ink lines, and solids
// shaded with ruled lines the way the homepage ring is.
import { RULED } from "./ruled";

/** Plate space to clip space. The plate leans about its centre, in mild perspective. */
const LEAN = `
uniform vec2 plate; // width in plate heights, height in device pixels
uniform vec2 tilt;
const float DISTANCE = 2.6;
vec3 turned(vec3 p) {
  float c = cos(tilt.x), s = sin(tilt.x);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  c = cos(tilt.y); s = sin(tilt.y);
  return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
}
vec3 lean(vec3 p) { return turned(vec3(p.x - plate.x * 0.5, 0.5 - p.y, p.z)); }
vec2 flatten(vec3 p) { return p.xy * DISTANCE / (DISTANCE - p.z); }
vec4 place(vec2 p, float depth) { return vec4(p.x * 2.0 / plate.x, p.y * 2.0, -depth * 0.65, 1.0); }`;

/** The engraver works from the foot of a figure up. Above that there is only a first sketch. */
const GROWN = `
uniform float grown; // how far up it is finished, 0 to 1
float unfinished(float up) { return grown < 1.0 ? up - grown * 1.2 + 0.1 : -1.0; }`;

export const LINE_VERTEX = `
layout(location = 0) in vec4 from; // x, y, z and ink: 1 + alpha for technology, 3 + alpha for business
layout(location = 1) in vec4 to;
uniform vec3 lamp;   // in plate units
uniform float width; // in device pixels
uniform int pass;    // 0 shadow, 1 mask, 2 ink
out vec3 at;
out vec3 run;
out float up;
out float strength;
out float across;
flat out int ink;
${LEAN}
void main() {
  int end = gl_VertexID & 1;
  float edge = float(gl_VertexID >> 1) * 2.0 - 1.0;
  float code = floor(from.w);
  // A stroke's last point carries no ink, which leaves a gap before the next stroke.
  if (from.w == 0.0 || to.w == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  ink = code > 2.0 ? 1 : 0;
  strength = from.w - code;
  vec3 a = from.xyz, b = to.xyz;
  if (pass == 0) {
    // Lines on the ground behind a solid throw none.
    if (a.z < -0.4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    // Ink further above the paper throws its shadow further from the lamp.
    vec2 away = normalize(vec2(plate.x * 0.5, 0.5) - lamp.xy + 1e-4) * 0.42;
    a = vec3(a.xy + away * a.z, 0.0);
    b = vec3(b.xy + away * b.z, 0.0);
  }
  vec3 la = lean(a), lb = lean(b);
  vec2 pa = flatten(la), pb = flatten(lb);
  vec2 along = pb - pa;
  along = along / max(length(along), 1e-6);
  vec3 l = end == 0 ? la : lb;
  vec2 p = end == 0 ? pa : pb;
  // Nearer ink is wider. The mask is wider still: it clears a gap around the upper strand.
  float half_ = 0.5 * width * (pass == 0 ? 2.6 : pass == 1 ? 2.7 : 0.8 + 2.2 * max(l.z, 0.0));
  half_ = max(half_, 0.5);
  p += vec2(-along.y, along.x) * edge * half_ / plate.y + along * float(end * 2 - 1) * 0.3 / plate.y;
  at = l;
  up = 1.0 - (end == 0 ? a.y : b.y);
  run = normalize(lb - la);
  across = edge;
  // The mask sits just below its own strand, so a strand never hides itself or its neighbours.
  float depth = l.z - (pass == 1 ? 0.042 : 0.0);
  gl_Position = place(p, depth);
}`;

export const LINE_FRAGMENT = `
in vec3 at;
in vec3 run;
in float up;
in float strength;
in float across;
flat in int ink;
uniform vec3 lamp, inks[2];
uniform vec2 plate;
uniform float light;
uniform int pass;
out vec4 result;
${GROWN}
void main() {
  if (unfinished(up) > 0.0) discard;
  if (pass == 0) {
    float soft = (1.0 - across * across) * strength * mix(0.34, 0.11, light);
    result = vec4(mix(vec3(0.0), vec3(0.09, 0.16, 0.16), light) * soft, soft);
    return;
  }
  if (pass == 1) { result = vec4(0.0); return; }
  vec3 source = vec3(lamp.x - plate.x * 0.5, 0.5 - lamp.y, lamp.z);
  vec3 l = source - at;
  float reach = 1.0 / (1.0 + dot(l, l) * 0.3);
  l = normalize(l);
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  // Light on a thread depends on its direction, not on a surface normal.
  float t = dot(run, l), g = dot(run, h);
  float lit = sqrt(max(1.0 - t * t, 0.0)) * reach;
  float sheen = pow(sqrt(max(1.0 - g * g, 0.0)), 130.0) * reach;
  vec3 base = inks[ink], other = inks[1 - ink];
  // Colour-shifting ink: the edge of the sheen leans towards the other ink.
  vec3 shifted = mix(base, other, smoothstep(0.05, 0.4, sheen) * (1.0 - smoothstep(0.4, 0.9, sheen)) * 0.45);
  vec3 dark = shifted * (0.62 + 0.55 * lit) + mix(vec3(1.0), base, 0.5) * sheen * 0.62;
  vec3 paper = mix(shifted * (0.96 - 0.3 * lit), mix(base, vec3(1.0, 0.93, 0.80), 0.55), smoothstep(0.35, 0.95, sheen) * 0.42);
  vec3 color = mix(dark, paper, light);
  float cover = clamp(strength * mix(0.74 + 0.4 * lit + sheen, 0.92 + 0.2 * lit, light), 0.0, 1.0);
  result = vec4(color * cover, cover);
}`;

export const SOLID_VERTEX = `
layout(location = 0) in vec3 point;
layout(location = 1) in vec3 facing;
layout(location = 2) in vec3 rule; // ruling, crossing, ink
uniform vec3 lamp;
uniform int pass;     // 0 shadow, 1 depth only, 2 ink
uniform float layers; // of the shadow
invariant gl_Position;
out vec3 at, normal;
out vec2 lines;
out float up;
flat out int ink;
${LEAN}
void main() {
  vec3 p = point;
  up = 1.0 - p.y;
  if (pass == 0) {
    // The shadow lies on the paper behind the figure. Several of them, each from a
    // slightly larger lamp, make its edge soft.
    float layer = float(gl_InstanceID) / (layers - 1.0);
    vec2 away = normalize(vec2(plate.x * 0.5, 0.5) - lamp.xy + 1e-4) * (0.12 + 0.34 * layer);
    p = vec3(p.xy + away * (p.z + 0.62), -0.5);
  }
  at = lean(p);
  normal = turned(vec3(facing.x, -facing.y, facing.z));
  lines = rule.xy;
  ink = int(rule.z);
  gl_Position = place(flatten(at), pass == 0 ? -1.3 + float(gl_InstanceID) * 0.06 / layers : at.z);
}`;

export const SOLID_FRAGMENT = `
in vec3 at, normal;
in vec2 lines;
in float up;
flat in int ink;
uniform vec3 lamp, inks[2];
uniform vec2 plate;
uniform float light, gap, layers;
uniform int pass;
out vec4 result;
${RULED}
${GROWN}
void main() {
  float edge = unfinished(up);
  float done = 1.0 - smoothstep(-0.05, 0.03, edge);
  if (pass == 0) {
    float soft = mix(0.51, 0.18, light) / layers * done;
    result = vec4(mix(vec3(0.0), vec3(0.09, 0.16, 0.16), light) * soft, soft);
    return;
  }
  if (pass == 1) { result = vec4(0.0); return; }
  vec3 v = normalize(vec3(0.0, 0.0, 2.6) - at);
  vec3 n = normalize(normal);
  if (dot(n, v) < 0.0) n = -n;
  vec3 l = normalize(vec3(lamp.x - plate.x * 0.5, 0.5 - lamp.y, 1.15) - at);
  float facing = max(dot(n, v), 0.0);
  float lit = max(dot(n, l), 0.0);
  float sheen = pow(max(dot(n, normalize(l + v)), 0.0), 42.0);
  float rim = pow(1.0 - facing, 3.0);
  // Whatever lies deeper is in the shade of what is in front of it.
  float deep = smoothstep(-0.55, 0.15, at.z);
  float bright = (0.10 + 0.78 * lit) * mix(0.55, 1.0, deep) + 0.5 * sheen + 0.30 * rim * deep;
  vec3 color = mix(inks[ink], inks[1 - ink], smoothstep(0.4, 0.98, 1.0 - facing) * 0.55);
  float tone = mix(bright, 1.0 - 0.86 * bright, light);
  float ruling = ruled(lines.x, mix(0.05, 0.12 + 0.74 * clamp(tone, 0.0, 1.0), done), gap);
  float dark = mix(smoothstep(0.40, 0.05, bright), smoothstep(0.50, 0.12, bright), light);
  float cross = ruled(lines.y, 0.34 * dark, gap * 1.15) * mix(0.4, 0.85, light);
  color = mix(color, mix(vec3(1.0), color * 0.55, light), clamp(sheen * 0.65 * done, 0.0, 1.0));
  float body = mix(0.08 + 0.17 * bright, 0.07 + 0.12 * (1.0 - bright), light);
  float cover = max(max(ruling, cross * done), body * done);
  result = vec4(color * cover, cover);
}`;
