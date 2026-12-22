// Shaders for the sea of lines at the foot of the page (lib/scene/tide.ts).

/** Eye height, horizon and how fast things shrink with distance. tide.ts needs them to find the pointer's place. */
export const EYE = 2.47, HORIZON = 1.22, SHRINK = 0.22;

const SEA = `
uniform float time, middle;    // middle: half the width of the strip where the two seas mix
const float EYE = ${EYE}, HORIZON = ${HORIZON}, SHRINK = ${SHRINK};
/** 0 where the first ink rules, 1 where the second one does. The border wanders. */
float share(vec2 p) {
  return smoothstep(-middle, middle, p.x + middle * (0.42 * sin(p.y * 0.62 + time * 0.31) + 0.24 * sin(p.y * 1.7 - time * 0.23)));
}`;

export const TIDE_VERTEX = `
uniform ivec2 grid;           // columns and rows of the net
uniform float aspect, deep, rise;
uniform vec3 finger;          // where the pointer rests, and how much it lifts there
uniform vec3 drops[4];        // where someone tapped, and for how many seconds the ring has run
out vec3 normal;
out vec2 at;
out float far, across;
${SEA}
float height(vec2 p) {
  float s = share(p);
  // Two seas run towards each other. Each has a swell of its own, and both reach the middle.
  float one = sin(p.x * 1.05 - time * 0.72 + sin(p.y * 0.8 + time * 0.2)) * 0.6 + sin(p.x * 2.3 - time * 1.1 - p.y * 1.4) * 0.24;
  float two = sin(p.x * 0.88 + time * 0.64 + p.y * 0.9) * 0.55 + sin(p.y * 2.1 + p.x * 1.7 + time * 0.9) * 0.27;
  float meet = 4.0 * s * (1.0 - s);
  float h = one * (1.0 - s * 0.75) + two * (0.25 + s * 0.75) + meet * (0.55 + 0.35 * sin(p.y * 1.3 - time * 0.8));
  h *= 0.36;
  vec2 off = p - finger.xy;
  h += finger.z * 0.62 * exp(-dot(off, off) * 0.9);
  for (int i = 0; i < 4; i++) {
    float age = drops[i].z;
    if (age < 0.0) continue;
    float d = length(p - drops[i].xy), front = d - age * 2.6;
    h += 0.5 * sin(front * 4.6) * exp(-front * front * 1.1) * exp(-age * 0.85) * smoothstep(0.0, 0.2, age);
  }
  return h * rise;
}
void main() {
  // One strip of triangles, row after row. Each row's first and last point come twice, so
  // that the way back to the next row has no surface.
  int turn = 2 * grid.x + 4, row = gl_VertexID / turn, step = clamp(gl_VertexID % turn - 1, 0, 2 * grid.x + 1);
  int column = step / 2, up = step & 1;
  vec2 uv = vec2(float(column) / float(grid.x) * 2.0 - 1.0, float(row + up) / float(grid.y));
  // The nearest rows lie under the picture, so that no wave lifts the edge into it.
  float z = deep * uv.y * uv.y * 0.6 + deep * uv.y * 0.4 - 1.1;
  float w = 1.0 + z * SHRINK;
  at = vec2(uv.x * 1.04 * aspect * w, z);
  float h = height(at), e = 0.05;
  normal = normalize(vec3(h - height(at + vec2(e, 0.0)), e, h - height(at + vec2(0.0, e))));
  far = uv.y;
  across = uv.x;
  // Everything is divided by w, as in any perspective, so lines stay straight between points.
  gl_Position = vec4(at.x / aspect, HORIZON * w + h - EYE, (uv.y * 1.8 - 0.9) * w, w);
}`;

export const TIDE_FRAGMENT = `
in vec3 normal;
in vec2 at;
in float far, across;
uniform vec3 inks[2], lamp;
uniform float light, open;   // open: how far both inks have come in from their sides, 0 to 1
out vec4 color;
${SEA}
float hash(float n) { return fract(sin(n * 91.345) * 47453.545); }
/** One family of ruled lines: how much of this pixel they cover, given their half width. */
float ruled(float r, float wide, float blur) {
  float line = 1.0 - smoothstep(wide - blur, wide + blur, abs(fract(r) - 0.5));
  return mix(line, min(1.0, wide * 2.0), smoothstep(0.35, 0.9, blur));
}
/** Messages that run along the lines: bright at the head, with a tail behind it. */
float message(float line, float way) {
  float road = 30.0, own = hash(line);
  float x = mod(way * at.x - time * (1.7 + own * 1.6) + own * 311.0, road) - road * 0.5;
  return exp(-abs(x) * (x > 0.0 ? 9.0 : 1.1)) * step(0.35, hash(line + 7.0));
}
void main() {
  vec3 n = normalize(normal);
  float s = share(at);
  float r = at.y * 7.4, blur = max(fwidth(r) * 0.75, 1e-4);
  float lit = max(dot(n, lamp), 0.0);
  float tone = mix(0.16 + 0.95 * lit * lit, 1.02 - 0.86 * lit, light);
  float wide = 0.05 + 0.20 * clamp(tone, 0.0, 1.0);
  vec2 rule = vec2(1.0 - s, s);
  rule = smoothstep(0.02, 0.6, rule);
  vec2 sent = vec2(message(floor(r), -1.0), message(floor(r + 0.5) + 40.0, 1.0)) * (1.0 - far * 0.6);
  vec2 ink = vec2(ruled(r, wide + sent.x * 0.12, blur), ruled(r + 0.5, wide + sent.y * 0.12, blur));
  ink *= max(rule * mix(0.66, 0.84, light), min(sent * 1.3, 1.0));
  // A message changes its ink as it crosses over.
  vec3 there = mix(inks[0], inks[1], s);
  vec3 a = mix(inks[0], there, min(1.0, sent.x * 2.0)), b = mix(inks[1], there, min(1.0, sent.y * 2.0));
  float gain = 1.0 - light;
  a *= 1.0 + gain * (sent.x * 0.5 + tone * 0.12);
  b *= 1.0 + gain * (sent.y * 0.5 + tone * 0.12);
  float alpha = max(ink.x, ink.y);
  vec3 hue = (a * ink.x + b * ink.y) / max(ink.x + ink.y, 1e-4);
  // The far lines dissolve in the paper, and both inks come in from their own side.
  alpha *= (1.0 - smoothstep(0.55, 1.0, far)) * smoothstep(1.0 - open * 1.25, 1.12 - open * 1.25, abs(across) + 0.12 * hash(floor(r)));
  color = vec4(min(hue, vec3(1.0)) * alpha, alpha);
}`;
