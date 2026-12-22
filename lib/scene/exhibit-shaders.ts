// Shaders for one figure on a turntable (lib/scene/exhibit.ts).
import { SUNNY } from "./block-shaders";
import { RULED } from "./ruled";

export const FIGURE_VERTEX = `
layout(location = 0) in vec3 point;
layout(location = 1) in vec3 facing;
layout(location = 2) in vec3 rule; // ruling, crossing, ink
uniform mat4 view;
uniform vec2 turn;  // cosine and sine
uniform float flip;
out vec3 world, normal;
out vec2 lines;
flat out int ink;
vec3 turned(vec3 p) { return vec3(turn.x * p.x + turn.y * p.z, p.y, turn.x * p.z - turn.y * p.x); }
void main() {
  world = turned(point);
  normal = turned(facing);
  lines = rule.xy;
  ink = int(rule.z);
  gl_Position = view * vec4(world.x, world.y * flip, world.z, 1.0);
}`;

export const FIGURE_FRAGMENT = `
in vec3 world, normal;
in vec2 lines;
flat in int ink;
uniform vec3 eye, lamp, inks[2];
uniform float gap, light, mirror, tall, cut; // cut: how far up the figure is finished, 0 to 1
out vec4 result;
${RULED}
${SUNNY}
void main() {
  vec3 v = normalize(eye - world);
  vec3 n = normalize(normal);
  if (dot(n, v) < 0.0) n = -n;
  float facing = max(dot(n, v), 0.0);
  float sunlit = mirror > 0.5 ? 0.85 : sunny(world, n);
  // Light bounces back up from the table, and corners near it stay dark.
  float open = 0.55 + 0.45 * smoothstep(0.0, tall * 0.4, world.y);
  float lit = max(dot(n, lamp), 0.0) * sunlit;
  float bounce = max(-n.y, 0.0) * 0.22;
  float sheen = pow(max(dot(n, normalize(lamp + v)), 0.0), 48.0) * sunlit;
  // A second, cooler light from behind picks out the outline.
  float rim = pow(1.0 - facing, 3.2) * (0.35 + 0.65 * max(dot(n, normalize(vec3(-lamp.x, 0.35, -lamp.z))), 0.0));
  float bright = (0.09 + 0.80 * lit + bounce) * open + 0.62 * sheen + 0.42 * rim;

  // The engraver works from the foot up. Above the cut there is only a first sketch.
  float edge = world.y / tall - (cut * 1.25 - 0.12) + 0.035 * sin(world.x * 21.0) * sin(world.z * 17.0);
  float done = 1.0 - smoothstep(-0.06, 0.05, edge);
  float spark = exp(-edge * edge * 700.0) * step(cut, 0.999);

  // Colour-shifting ink: a side seen at a grazing angle leans towards the other ink.
  vec3 color = mix(inks[ink], inks[1 - ink], smoothstep(0.4, 0.98, 1.0 - facing) * 0.6);
  float tone = mix(bright, 1.0 - 0.86 * bright, light);
  float ruling = ruled(lines.x, mix(0.05, 0.12 + 0.74 * clamp(tone, 0.0, 1.0), done), gap);
  float dark = mix(smoothstep(0.40, 0.05, bright), smoothstep(0.50, 0.12, bright), light) * done;
  float cross_ = ruled(lines.y, 0.34 * dark, gap * 1.15) * mix(0.4, 0.85, light);
  color = mix(color, mix(vec3(1.0), color * 0.55, light), clamp(sheen * 0.7 + spark, 0.0, 1.0));
  float body = mix(0.08 + 0.20 * bright, 0.09 + 0.14 * (1.0 - bright), light) * done;
  float cover = max(max(max(ruling, cross_), body), spark * 0.9);
  if (mirror > 0.5) cover *= exp(-world.y / tall * 2.4) * mix(0.46, 0.34, light) * done;
  result = vec4(color * cover, cover);
}`;

/** The table: guilloche rings that turn with the figure, a dial around them, and ruled ground beyond. */
export const TABLE_VERTEX = `
uniform mat4 view;
uniform vec2 ground; // half its width and depth
out vec3 world;
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  world = vec3(at.x * ground.x, 0.0, at.y * ground.y);
  gl_Position = view * vec4(world, 1.0);
}`;
export const TABLE_FRAGMENT = `
in vec3 world;
in vec2 at;
uniform vec3 inks[2];
uniform vec2 turn;
uniform float gap, light, disc, petals, cut, quiet; // quiet: a fainter pattern, 0 or 1
out vec4 result;
${RULED}
${SUNNY}
void main() {
  float shadow = 1.0 - sunny(world, vec3(0.0, 1.0, 0.0));
  vec2 p = vec2(turn.x * world.x - turn.y * world.z, turn.y * world.x + turn.x * world.z) / disc;
  float r = length(p);
  float a = atan(p.y, p.x);
  float near = max(length(dFdx(p)), length(dFdy(p)));
  // Two families of waves cross each other, as they do on a banknote.
  float wave = 0.055 * sin(petals * a) * smoothstep(0.1, 0.5, r) + 0.018 * sin(petals * 3.0 * a) * smoothstep(0.4, 0.9, r);
  float slope = near * 30.0 * (1.0 + 0.055 * petals / max(r, 0.2));
  float tone = mix(0.17 - 0.12 * shadow, 0.15 + 0.50 * shadow, light);
  float one = ruledAt((r + wave) * 30.0, slope, tone, gap * 1.25);
  float two = ruledAt((r - wave) * 30.0, slope, tone, gap * 1.25);
  float inside = 1.0 - smoothstep(0.985, 1.0, r);
  float pixel = near * 1.2;
  float rings = 1.0 - smoothstep(0.0, pixel * 1.5, min(abs(r - 1.0), abs(r - 1.115)));
  // A dial: a stroke for every three degrees, and a longer one for every fifteen.
  float ticks = 0.0;
  float every = fract(a / 6.2831853 * 120.0 + 0.5) - 0.5;
  float which = mod(floor(a / 6.2831853 * 120.0 + 0.5), 5.0);
  float long_ = which < 0.5 ? 1.0 : 0.0;
  float wide = near * 120.0 / 6.2831853 / max(r, 0.2);
  ticks = (1.0 - smoothstep(0.35, 1.25, abs(every) / wide)) * step(1.015, r) * step(r, mix(1.055, 1.095, long_)) * min(1.0, 0.45 / wide);
  float beyond = smoothstep(1.13, 1.2, r);
  float fade = smoothstep(1.0, 0.3, length(at));
  float lines = ruled(world.z * 34.0 / disc * 0.55, mix(0.18 - 0.13 * shadow, 0.13 + 0.50 * shadow, light), gap * 1.35) * beyond * fade * 0.42;
  float grown = smoothstep(0.0, 0.5, cut);
  float ink = max(max(max(one, two) * inside * mix(0.50, 0.62, light) * mix(1.0, 0.42 + 0.58 * shadow, quiet), max(rings, ticks) * mix(0.62, 0.8, light)) * grown, lines);
  float under = shadow * mix(0.55, 0.06, light) * max(inside, fade);
  float cover = ink + under * (1.0 - ink);
  float copper = r > 1.0 && r < 1.12 ? 1.0 : two > one ? 0.85 : 0.0;
  result = vec4(mix(inks[0], inks[1], copper * step(r, 1.13)) * ink, cover);
}`;
