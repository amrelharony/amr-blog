// Shaders for figures made of ink dots (lib/scene/stipple.ts). The first pair moves the
// dots and writes them back to a buffer. The second draws them.

const HOME = `
uniform vec2 turn; // cosine and sine
vec3 turned(vec3 p) { return vec3(turn.x * p.x + turn.y * p.z, p.y, turn.x * p.z - turn.y * p.x); }`;

export const MOVE_VERTEX = `
layout(location = 0) in vec3 place;
layout(location = 1) in vec3 speed;
layout(location = 2) in vec4 home;   // and a number of its own, 0 to 1
uniform float time, elapsed, since, reach; // since: seconds the dots have had to gather
uniform vec3 eye, ray;               // the pointer's line through the scene
uniform float gust, loose;         // a gust blows them all off, 1 to 0. Loose: the share that never settles
uniform float push, spin;           // spin: how fast the figure turns, in radians a second
out vec3 nextPlace, nextSpeed;
${HOME}
/** A flow that neither gathers nor thins the dots out: the curl of a few waves. */
vec3 flow(vec3 p) {
  vec3 q = p * 2.3 + vec3(0.0, time * 0.23, time * 0.11);
  return vec3(
    cos(q.y * 1.3 + sin(q.z)) - sin(q.z * 1.1 - q.x * 0.4),
    cos(q.z * 1.2 + sin(q.x)) - sin(q.x * 1.4 + q.y * 0.3),
    cos(q.x * 1.1 + sin(q.y)) - sin(q.y * 1.2 - q.z * 0.5));
}
void main() {
  vec3 there = turned(home.xyz), goal = there - place;
  float far = length(goal);
  // They don't all set out at once: first the foot of the figure, then the rest.
  float called = smoothstep(0.0, 0.9, since - 0.15 - home.w * 0.7 - home.y * 0.55 / reach);
  // A gust takes some dots sooner than others, and lets go of them again.
  float blown = gust * smoothstep(0.0, 0.25, gust + home.w * 0.2 - 0.1);
  called *= (1.0 - smoothstep(0.0, 0.35, blown)) * (1.0 - step(1.0 - loose, fract(home.w * 7.31)));
  vec3 force = goal * mix(1.2, 34.0 + 10.0 * home.w, called);
  force += flow(place / reach) * reach * (min(far / reach, 1.0) * 7.0 + (1.0 - called) * 5.0);
  force += vec3(0.9, 1.5 + home.w, -0.5) * reach * 26.0 * blown * blown;
  // The pointer parts them.
  vec3 off = place - eye;
  off -= ray * dot(off, ray);
  float near = length(off) / (reach * 0.34);
  force += off / max(length(off), 1e-4) * exp(-near * near * 2.2) * push * reach * 62.0;
  // Gathered dots turn with the figure, and trail a little when it is spun hard.
  vec3 along = vec3(there.z, 0.0, -there.x) * spin * 0.88 * called;
  vec3 v = along + (speed + force * elapsed - along) * exp(-elapsed * mix(2.6, 8.5, called));
  nextSpeed = v;
  nextPlace = place + v * elapsed;
}`;
export const MOVE_FRAGMENT = `
void main() {}`;

export const DOT_VERTEX = `
layout(location = 0) in vec3 drifted;
layout(location = 2) in vec4 home;
layout(location = 3) in vec4 look;   // normal, and ink: 0 or 1, plus 2 for the ground
uniform mat4 view;
uniform vec3 eye, lamp, inks[2];
uniform float size, light, flip, reach, tall, still; // still: no drifting, every dot is home
flat out vec4 color;
${HOME}
void main() {
  float ground = step(1.5, look.w);
  vec3 place = mix(drifted, turned(home.xyz), still);
  vec3 n = turned(look.xyz);
  vec3 v = eye - place;
  float away = length(v);
  v /= away;
  if (dot(n, v) < 0.0) n = -n;
  // Dots in flight glow, and nothing hides them. Settled ones belong to a surface.
  float flying = smoothstep(0.04, 0.24, length(turned(home.xyz) - place) / reach);
  float facing = dot(n, v);
  float lit = max(dot(n, lamp), 0.0);
  float sheen = pow(max(dot(n, normalize(lamp + v)), 0.0), 26.0);
  float open = 0.6 + 0.4 * smoothstep(0.0, tall * 0.35, home.y);
  float bright = (0.14 + 0.78 * lit) * open + 0.6 * sheen + 0.35 * pow(1.0 - abs(facing), 3.0);
  bright = mix(mix(bright, 0.34, ground), 0.42, flying);
  float tone = mix(bright, 1.12 - 0.92 * bright, light);
  float big = mix(0.42 + 0.72 * clamp(tone, 0.0, 1.0), 0.42 + 0.95 * clamp(tone, 0.0, 1.0), light) * mix(1.0, 0.75, ground) * (0.8 + 0.4 * home.w);
  int ink = int(mod(look.w, 2.0));
  vec3 base = mix(inks[ink], inks[1 - ink], (1.0 - abs(facing)) * 0.35 * (1.0 - ground));
  base = mix(base, mix(vec3(1.0), base * 0.7, light), clamp(sheen * 0.4, 0.0, 1.0));
  float cover = mix(0.36 + 0.60 * bright, 1.0, light) * mix(1.0, 0.7, ground);
  if (flip < 0.0) cover *= 0.24 * exp(-place.y / tall * 2.6) * (1.0 - ground);
  color = vec4(base, clamp(cover, 0.0, 1.0));
  gl_Position = view * vec4(place.x, place.y * flip, place.z, 1.0);
  // A dot lies on the solid it belongs to, not half inside it.
  vec3 above = place + v * reach * 0.045;
  vec4 lifted = view * vec4(above.x, above.y * flip, above.z, 1.0);
  gl_Position.z = mix(lifted.z / lifted.w, -0.98, step(0.5, flying)) * gl_Position.w;
  gl_PointSize = big * size / away;
  if (cover < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  // Below a pixel, a dot gets fainter instead of smaller.
  if (gl_PointSize < 1.4) { color.a *= gl_PointSize / 1.4; gl_PointSize = 1.4; }
}`;
export const DOT_FRAGMENT = `
flat in vec4 color;
out vec4 result;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  float cover = (1.0 - smoothstep(0.55, 1.0, r)) * color.a;
  if (cover < 0.02) discard;
  result = vec4(color.rgb * cover, cover);
}`;
