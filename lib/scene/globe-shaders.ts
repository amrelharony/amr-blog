// Shaders for the topic globe (lib/scene/globe.ts): engraved land, a pin for every topic
// and threads between topics that share articles.
import { RULED } from "./ruled";

export const LAND_VERTEX = `
layout(location = 0) in vec3 point;
layout(location = 1) in vec3 facing;
layout(location = 2) in vec4 print; // ruling, crossing, business ink, height
uniform mat4 view;
out vec3 world, normal;
out vec4 marks;
void main() {
  world = point;
  normal = facing;
  marks = print;
  gl_Position = view * vec4(point, 1.0);
}`;
export const LAND_FRAGMENT = `
in vec3 world, normal;
in vec4 marks;
uniform vec3 eye, lamp, inks[2];
uniform float gap, light, reveal;
out vec4 result;
${RULED}
void main() {
  vec3 n = normalize(normal), v = normalize(eye - world);
  float facing = max(dot(n, v), 0.0);
  float lit = max(dot(n, lamp), 0.0);
  float sheen = pow(max(dot(n, normalize(lamp + v)), 0.0), 26.0);
  float rim = pow(1.0 - max(dot(normalize(world), v), 0.0), 3.2);
  float land = smoothstep(0.004, 0.045, marks.w);
  float bright = 0.06 + (0.16 + 0.56 * land) * lit + 0.22 * sheen * land + 0.36 * rim;
  vec3 ink = mix(inks[0], inks[1], marks.z);
  float tone = mix(bright, 1.0 - 0.86 * bright, light) * mix(0.62, 1.0, land);
  float ruling = ruled(marks.x, 0.10 + 0.70 * clamp(tone, 0.0, 1.0), gap);
  float dark = mix(smoothstep(0.30, 0.05, bright), smoothstep(0.42, 0.12, bright), light) * land;
  float cross_ = ruled(marks.y, 0.30 * dark, gap * 1.2) * mix(0.35, 0.8, light);
  float body = mix(0.04 + 0.13 * bright, 0.04 + 0.12 * (1.0 - bright) + 0.10 * rim, light) + 0.05 * land;
  // It is printed from pole to pole when the page opens.
  float shown = smoothstep(0.0, 0.12, reveal * 1.2 - (0.5 - 0.5 * world.y));
  float cover = max(max(ruling * mix(0.42, mix(0.62, 0.9, light), land), cross_), body) * shown;
  result = vec4(mix(ink, mix(vec3(1.0), ink * 0.6, light), clamp(sheen * 0.35 * land, 0.0, 1.0)) * cover, cover);
}`;

export const PIN_VERTEX = `
layout(location = 0) in vec3 point; // of a unit ball
layout(location = 2) in vec4 seat;  // middle and radius
layout(location = 3) in vec2 look;  // ink, brightness
uniform mat4 view;
out vec3 world, normal;
out vec2 lines;
flat out vec2 kind;
void main() {
  normal = point;
  world = seat.xyz + point * seat.w;
  // Rulings run around the ball like the lines of latitude on the globe.
  lines = vec2(acos(clamp(point.y, -1.0, 1.0)) * seat.w, atan(point.z, point.x) * seat.w);
  kind = look;
  gl_Position = view * vec4(world, 1.0);
}`;
export const PIN_FRAGMENT = `
in vec3 world, normal;
in vec2 lines;
flat in vec2 kind;
uniform vec3 eye, lamp, inks[2];
uniform float gap, light, dim;
out vec4 result;
${RULED}
void main() {
  vec3 n = normalize(normal), v = normalize(eye - world);
  float facing = max(dot(n, v), 0.0);
  float lit = max(dot(n, lamp), 0.0);
  float sheen = pow(max(dot(n, normalize(lamp + v)), 0.0), 36.0);
  float rim = pow(1.0 - facing, 2.5);
  float bright = 0.22 + 0.70 * lit + 0.5 * sheen + 0.25 * rim + 0.35 * kind.y;
  vec3 ink = mix(inks[0], inks[1], mix(kind.x, 1.0 - kind.x, smoothstep(0.5, 1.0, 1.0 - facing) * 0.5));
  float tone = mix(bright, 1.0 - 0.80 * bright, light);
  float ruling = ruled(lines.x * 110.0, 0.20 + 0.72 * clamp(tone, 0.0, 1.0), gap);
  float body = mix(0.34 + 0.42 * bright, 0.52 + 0.3 * (1.0 - bright), light);
  float edge = smoothstep(0.42, 0.18, facing);
  float cover = clamp(max(ruling, max(body, edge * 0.9)), 0.0, 1.0) * (1.0 - dim * (1.0 - kind.y));
  result = vec4(mix(ink, mix(vec3(1.0), ink * 0.55, light), clamp(sheen * 0.8 + kind.y * 0.2, 0.0, 1.0)) * cover, cover);
}`;

/** Each thread is a strip that rises from the ground between its two topics. */
export const THREAD_VERTEX = `
layout(location = 0) in vec3 from;
layout(location = 1) in vec3 to;
layout(location = 2) in vec4 look; // ink at each end, strength, brightness
uniform mat4 view;
uniform vec2 screen;
uniform float width, steps;
out float along, across;
flat out vec4 kind;
vec3 bow(float t) {
  float turn = acos(clamp(dot(normalize(from), normalize(to)), -1.0, 1.0));
  vec3 p = (from * sin((1.0 - t) * turn) + to * sin(t * turn)) / max(sin(turn), 1e-4);
  return p * (1.0 + (0.05 + 0.20 * turn) * sin(t * 3.14159265));
}
void main() {
  float t = float(gl_VertexID >> 1) / steps;
  across = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec4 a = view * vec4(bow(t), 1.0);
  vec4 b = view * vec4(bow(min(t + 0.01, 1.0)), 1.0), c = view * vec4(bow(max(t - 0.01, 0.0)), 1.0);
  vec2 run = (b.xy / b.w - c.xy / c.w) * screen;
  run /= max(length(run), 1e-5);
  a.xy += vec2(-run.y, run.x) * across * width * (0.7 + look.z + look.w) / screen * a.w;
  along = t;
  kind = look;
  gl_Position = a;
}`;
export const THREAD_FRAGMENT = `
in float along, across;
flat in vec4 kind;
uniform vec3 inks[2];
uniform float light, time, dim, reveal;
out vec4 result;
void main() {
  if (along > reveal * 1.02) discard;
  vec3 ink = mix(inks[0], inks[1], mix(kind.x, kind.y, along));
  // Lit threads carry something from one topic to the other.
  float pulse = smoothstep(0.86, 1.0, fract(along * 1.5 - time * 0.35)) * kind.w;
  float strength = mix(0.30 + 0.45 * kind.z, 1.0, kind.w) * (1.0 - dim * (1.0 - kind.w));
  float cover = clamp(strength + pulse, 0.0, 1.0) * (1.0 - smoothstep(0.45, 1.0, abs(across)));
  result = vec4(mix(ink, mix(vec3(1.0), ink * 0.5, light), pulse * 0.7) * cover, cover);
}`;
