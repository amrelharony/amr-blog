// The third opening: a geometric lathe, the machine that engraves the rosettes of banknotes.
// It cuts one rosette behind the other, line by line in both inks, and the eye goes through
// them to the last, which is the one the homepage has behind its ring.
//
// Dense rings that rush past the eye flicker. So there are few of them, each is gone before it
// fills the window, and the points of light are soft: no part of the window may flash more than
// three times in a second (WCAG 2.3.1).
import { program } from "@/lib/scene/gl";
import type { Extra } from "@/lib/scene/hero";
import { RULED } from "@/lib/scene/ruled";
import { CAMERA, DEPTH } from "@/lib/scene/shaders";

/** Rosettes, the nearest first: distance from the eye at the beginning, radius, and when it is cut, in seconds. */
const ROSETTES = [[6.5, 2.75, 0], [11.5, 2.4, 0.3], [32.6, 6.4, 0.7]] as const;
/** The way the eye goes, until the last rosette lies where the ground of the page has it. */
const WAY = 17;
/** Seconds that `own` of the pose stands for (PLAN in ./poses.ts). */
const LENGTH = 2.7;

const VERTEX = `
${CAMERA}
uniform vec4 rosette; // distance, radius
out vec2 at;
out float high;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  // In a narrow window the near ones are smaller, so that they fit.
  float fit = mix(min(1.0, 2.2 / lens.x), 1.0, step(5.0, rosette.y));
  // All of them have their middle on one line from the eye, which ends in the ground's (GROUND_VERTEX).
  vec3 middle = vec3(0.0, eye.y + 0.0564 * rosette.x, eye.z - rosette.x);
  vec3 p = middle + vec3(at * rosette.y * fit, 0.0);
  high = p.y;
  gl_Position = project(p);
}`;

const FRAGMENT = `
in vec2 at;
in float high;
uniform vec3 eye, inks[2];
uniform float time, gap, light;
uniform vec4 rosette; // distance, radius, how far the water has come, and how strongly it is printed
uniform float cut;   // how far it is cut, 0 to 1
uniform float kind;  // which one it is
out vec4 result;
${RULED}
${DEPTH}
const float TURN = 6.28318530718;
float r, a, pixel;

/** The line with the number k runs all around. Several are cut at a time, each by a point of light. */
vec2 cutting(float k, float lines) {
  float turn = fract((k * 5.0) / lines), way = fract(a / TURN + k * 0.381);
  float done = clamp((cut * 1.9 - turn) / 0.9, 0.0, 1.0);
  float behind = done - way;
  return vec2(step(0.0, behind), exp(-abs(behind) * r * 70.0) * step(done, 0.999) * step(0.001, done));
}
/** A band of the rosette: lines that swing 'lobes' times between its two edges, woven through each other. */
vec2 band(float middle, float swing, float lobes, float lines, float spin, float tone) {
  float x = (r - middle) / swing;
  if (abs(x) >= 1.0) return vec2(0.0);
  float bend = acos(x), base = lobes * a - spin;
  float steep = length(vec2(1.0 / (swing * sqrt(max(1.0 - x * x, 1e-3))), lobes / r)) * lines / TURN * pixel;
  vec2 sum = vec2(0.0);
  for (float side = -1.0; side < 2.0; side += 2.0) {
    float at = (side * bend - base) * lines / TURN;
    vec2 pen = cutting(mod(floor(at + 0.5), lines), lines);
    float line = ruledAt(at, steep, tone, gap * 1.2);
    float off = abs(fract(at + 0.5) - 0.5) / (steep * gap);
    sum = max(sum, vec2(line * pen.x, pen.y * exp(-off * off * 5.0)));
  }
  return sum;
}
void main() {
  r = length(at);
  if (r > 1.0) discard;
  a = atan(at.y, at.x) + TURN * 0.5;
  pixel = max(length(vec2(dFdx(at.x), dFdy(at.x))), 1e-6);
  float spin = time * 0.35 * (mod(kind, 2.0) * 2.0 - 1.0), lobes = 12.0 + 4.0 * mod(kind, 3.0);
  float tone = 0.20 + 0.06 * light;
  vec2 one = band(0.80, 0.19, lobes, 18.0, spin, tone);
  vec2 two = band(0.60, 0.17, lobes * 0.75, 14.0, -spin, tone);
  vec2 three = band(0.42, 0.13, lobes * 0.5, 12.0, spin, tone);
  bool flipped = mod(kind, 2.0) > 0.5;
  vec3 first = flipped ? inks[1] : inks[0], second = flipped ? inks[0] : inks[1];
  float ink = mix(0.72, 0.8, light);
  vec4 sum = vec4(first, 1.0) * max(one.x, three.x) * ink;
  sum = mix(sum, vec4(second, 1.0), two.x * ink);
  float point = max(one.y, max(two.y, three.y));
  sum = mix(sum, vec4(mix(vec3(1.0, 0.97, 0.9), first, light), 1.0), point * 0.75);
  // It stands in the water. What is under the surface goes as the water comes, and only
  // what stands in front of the surface hides it until then.
  float come = smoothstep(0.0, 0.4, rosette.z), level = 0.16 * (1.0 - come);
  float near = high < level ? rosette.x * (eye.y - level) / (eye.y - high) : rosette.x;
  gl_FragDepth = depthAt(near);
  result = sum * rosette.w * (1.0 - come * step(high, level));
}`;

const smooth = (v: number, from: number, to: number) => {
  const x = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

export function create(gl: WebGL2RenderingContext): Extra | null {
  const lathe = program(gl, VERTEX, FRAGMENT);
  if (!lathe) return null;
  return {
    draw(pose, bind, _, mirrored) {
      if (mirrored || pose.own >= 1) return;
      const t = pose.own * LENGTH;
      // Slowly at first, while it cuts, and then through all of them.
      const gone = 0.5 * Math.min(t, 2.25) + (WAY - 1.125) * smooth(t, 0.6, 2.25) ** 1.1;
      bind(lathe);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      // The farthest first, as they lie over each other.
      for (let i = ROSETTES.length - 1; i >= 0; i--) {
        const [from, radius, start] = ROSETTES[i], away = from - gone;
        const cut = Math.min(1, Math.max(0, (t - start) / 1.1));
        // One that comes too near blurs away. The last one leaves its place to the ground of the page.
        const seen = smooth(away, 2.7, 5.4) * (i === ROSETTES.length - 1 ? 0.55 * (1 - smooth(t, 1.9, LENGTH)) : 1);
        if (!cut || seen < 0.01) continue;
        gl.uniform4f(lathe.at.rosette, away, radius, pose.sea, seen);
        gl.uniform1f(lathe.at.cut, cut);
        gl.uniform1f(lathe.at.kind, i);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
    destroy() {
      gl.deleteProgram(lathe.handle);
    },
  };
}
