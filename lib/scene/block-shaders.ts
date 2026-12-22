// Shaders for scenes built from blocks (lib/scene/blocks.ts): towers of windows, bars of
// sound and stacks of cases, standing on engraved ground that mirrors them.
import { RULED } from "./ruled";

/** Reads the shadow map (lib/scene/shades.ts). */
export const SUNNY = `
uniform mat4 sun;
uniform highp sampler2DShadow shades;
/** How much sun reaches a point, 0 to 1, with a soft edge. */
float sunny(vec3 p, vec3 n) {
  vec3 at = (sun * vec4(p + n * 0.02, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(at, vec3(0.0))) || any(greaterThan(at, vec3(1.0)))) return 1.0;
  float cell = 1.4 / float(textureSize(shades, 0).x);
  float sum = 0.0;
  for (int i = 0; i < 9; i++) sum += textureLod(shades, vec3(at.xy + vec2(i % 3 - 1, i / 3 - 1) * cell, at.z - 0.0016), 0.0);
  return sum / 9.0;
}`;

export const BLOCK_VERTEX = `
layout(location = 0) in vec3 corner;  // of a box one unit wide that stands on zero
layout(location = 1) in vec3 facing;
layout(location = 2) in vec3 foot;    // where the middle of the block's foot is
layout(location = 3) in vec3 size;
layout(location = 4) in vec4 look;    // ink (0 to 1), brightness, windows in ink 0, windows in all
uniform mat4 view;
uniform float flip;
out vec3 world, normal;
out vec2 face;           // position on this side, in world units
flat out vec2 span;      // size of this side
flat out vec4 kind;
flat out int side;
invariant gl_Position;
void main() {
  world = foot + corner * size;
  normal = facing;
  kind = look;
  if (abs(facing.y) > 0.5) { face = (corner.xz + 0.5) * size.xz; span = size.xz; side = 4; }
  else if (abs(facing.z) > 0.5) {
    face = vec2((corner.x * sign(facing.z) + 0.5) * size.x, corner.y * size.y);
    span = size.xy;
    side = facing.z > 0.0 ? 0 : 2;
  } else {
    face = vec2((0.5 - corner.z * sign(facing.x)) * size.z, corner.y * size.y);
    span = size.zy;
    side = facing.x > 0.0 ? 1 : 3;
  }
  gl_Position = view * vec4(world.x, world.y * flip, world.z, 1.0);
}`;

/** Fills the shadow map, which has no colour. */
export const DEPTH_FRAGMENT = `void main() {}`;

export const BLOCK_FRAGMENT = `
in vec3 world, normal;
in vec2 face;
flat in vec2 span;
flat in vec4 kind;
flat in int side;
uniform vec3 eye, lamp, inks[2];
uniform float gap, light, mirror, rule, storey, pixel, dim;
out vec4 result;
${RULED}
${SUNNY}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  vec3 n = normalize(normal);
  vec3 v = normalize(eye - world);
  float facing = max(dot(n, v), 0.0);
  float sunlit = mirror > 0.5 ? 0.8 : sunny(world, n);
  // Blocks shade each other's feet.
  float open = 0.62 + 0.38 * smoothstep(0.0, 0.7, world.y);
  float lit = max(dot(n, lamp), 0.0) * sunlit;
  float sheen = pow(max(dot(n, normalize(lamp + v)), 0.0), 24.0) * sunlit;
  float bright = (0.12 + 0.80 * lit) * open + 0.35 * sheen + 0.22 * kind.y;

  // Colour-shifting ink: a side seen at a grazing angle leans towards the other ink.
  float lean = smoothstep(0.55, 1.0, 1.0 - facing) * 0.4;
  vec3 ink = mix(inks[0], inks[1], mix(kind.x, 1.0 - kind.x, lean));

  float tone = mix(bright, 1.0 - 0.86 * bright, light);
  float ruling = ruled((side == 4 ? face.x : world.y) * rule, 0.10 + 0.72 * clamp(tone, 0.0, 1.0), gap);
  float dark = mix(smoothstep(0.34, 0.05, bright), smoothstep(0.50, 0.12, bright), light);
  float cross_ = ruled((side == 4 ? face.y : face.x) * rule, 0.30 * dark, gap * 1.2) * mix(0.35, 0.8, light);
  vec2 rim = min(face, span - face) / max(fwidth(face), vec2(1e-5));
  float edge = 1.0 - smoothstep(0.4 * pixel, 1.3 * pixel, min(rim.x, rim.y));
  float body = mix(0.07 + 0.24 * bright, 0.10 + 0.20 * (1.0 - bright), light);
  float cover = max(max(ruling * (kind.w > 0.0 ? 0.42 : 0.72 + 0.28 * kind.y), cross_), max(body, edge * mix(0.70, 0.9, light)));
  vec3 color = mix(ink, mix(vec3(1.0), ink * 0.6, light), clamp(sheen * 0.4 + kind.y * 0.25, 0.0, 1.0));

  // One window for every article: twelve to a storey, three on each side.
  if (kind.w > 0.0 && side < 4) {
    vec2 cell = vec2(face.x / span.x * 3.0, face.y / storey);
    float number = floor(cell.y) * 12.0 + float(side) * 3.0 + floor(cell.x);
    vec2 in_ = abs(fract(cell) - 0.5);
    vec2 soft = fwidth(cell) * 0.7 + 1e-5;
    vec2 pane = smoothstep(vec2(0.33, 0.29) + soft, vec2(0.33, 0.29) - soft, in_);
    // Far away the panes blur into an even glow instead of flickering.
    float shape = mix(pane.x * pane.y, 0.38, smoothstep(0.30, 0.75, max(fwidth(cell.x), fwidth(cell.y))));
    float there = step(number, kind.w - 0.5);
    vec3 glass = number < kind.z ? inks[0] : inks[1];
    float glow = mix(0.50 + 0.50 * hash(number * 1.7 + kind.w), 1.0, kind.y);
    float on = shape * there * glow * mix(1.0, 0.8 + 0.2 * sunlit, light);
    color = mix(color, mix(mix(glass, vec3(1.0, 0.98, 0.92), 0.28 * glow), glass * 0.92, light), on);
    cover = max(cover * (1.0 - 0.6 * shape), on);
  }
  // Blocks without windows get a firm line at every storey instead.
  if (kind.w == 0.0 && storey > 0.0 && side < 4) {
    float step_ = abs(fract(face.y / storey + 0.5) - 0.5) * storey / max(fwidth(face.y), 1e-5);
    float line = (1.0 - smoothstep(0.4 * pixel, 1.3 * pixel, step_)) * step(storey * 0.5, face.y);
    cover = max(cover, line * mix(0.75, 0.95, light));
  }
  // What the pointer rests on stands out because everything else steps back.
  cover *= 1.0 - dim * (1.0 - kind.y);
  if (mirror > 0.5) cover *= exp(-world.y * 1.15) * mix(0.42, 0.34, light);
  result = vec4(color * cover, cover);
}`;

/** The ground: a sheet ruled across, in which shadows leave out lines or add them. */
export const FLOOR_VERTEX = `
uniform mat4 view;
uniform vec4 ground; // middle x and z, half its width and depth
out vec3 world;
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  world = vec3(ground.x + at.x * ground.z, 0.0, ground.y + at.y * ground.w);
  gl_Position = view * vec4(world, 1.0);
}`;
export const FLOOR_FRAGMENT = `
in vec3 world;
in vec2 at;
uniform vec3 inks[2];
uniform float gap, light;
out vec4 result;
${RULED}
${SUNNY}
void main() {
  float shadow = 1.0 - sunny(world, vec3(0.0, 1.0, 0.0));
  float fade = smoothstep(1.0, 0.45, length(at));
  float line = ruled(world.z * 22.0, mix(0.20 - 0.14 * shadow, 0.14 + 0.52 * shadow, light), gap * 1.3);
  float lines = line * mix(0.42, 0.42 + 0.35 * shadow, light) * fade;
  float under = shadow * fade * mix(0.50, 0.05, light);
  float cover = lines + under * (1.0 - lines);
  result = vec4(mix(inks[0], inks[1], 0.12) * lines, cover);
}`;
