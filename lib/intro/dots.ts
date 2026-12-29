// The fourth opening: a chip and a bank in stipple, the engraver's other technique. Each is
// made of ink dots, which let go of it and become the strand of the same ink in the ring.
import { seeded, type Motif } from "@/lib/engraving";
import { program } from "@/lib/scene/gl";
import type { Extra } from "@/lib/scene/hero";
import { sculpt } from "@/lib/scene/sculpture";
import { CAMERA, STRANDS } from "@/lib/scene/shaders";
import { scatter } from "@/lib/scene/stipple";

/** Technology on the left, business on the right. */
const FIGURES: Motif[] = ["chip", "colonnade"];
/** How wide and how tall a figure may be, in the scene's units: the ring is 2.6 tall. */
const WIDE = 2.5, TALL = 1.9;
/** Cosine and sine of how far the chip is tipped towards the reader. */
const TIP = [Math.cos(1.2), Math.sin(1.2)];
/** Seconds that `own` of the pose stands for (PLAN in ./poses.ts). */
const LENGTH = 3;

const VERTEX = `
layout(location = 0) in vec4 from;  // a place on the figure, and a number of its own, 0 to 1
layout(location = 1) in vec4 look;  // the normal there, and which figure, plus a half for its darker parts
layout(location = 2) in vec2 to;    // how far along the strand, and at which angle around it
uniform float own, light, flip, size, print;
uniform vec3 lamp, inks[2];
${CAMERA}
${STRANDS}
flat out vec4 color;
vec3 spun(vec3 p, float by) { return vec3(cos(by) * p.x + sin(by) * p.z, p.y, cos(by) * p.z - sin(by) * p.x); }
void main() {
  float t = own * ${LENGTH.toFixed(1)}, side = floor(look.w) * 2.0 - 1.0;
  // The figures stand on the water, as far apart as the window is wide.
  float room = min(1.0, 2.16 / lens.x), show = (0.5 - t * 0.14) * -side;
  vec3 stand = spun(from.xyz, show) * room + vec3(side * 1.62 * room, 0.04, 0.0);
  float printed = smoothstep(0.0, 0.3, t - 0.1 - from.w * 0.3 - from.y * 0.16);

  // They leave for the beginning of the strand, one after the other, and run along it to
  // their place. The first have the shortest way there and the last go all around.
  float strand = floor(look.w) * 0.5 * TAU, way = look.w < 1.0 ? to.x : 1.0 - to.x;
  float gone = t - 0.8 - way * 0.5 - from.w * 0.1;
  float e = smoothstep(0.0, 0.62, gone), run = min(way, max(gone - 0.12, 0.0) * 1.15), loose = 4.0 * e * (1.0 - e);
  float s = (0.25 + (look.w < 1.0 ? run : 1.0 - run)) * TAU;
  vec3 n = awayFrom(s, strand, to.y * TAU);
  float girth = girthAt(s, strand) * (1.0 + min(1.0, 6.0 * (way - run)) * 0.5 * from.w) + 0.012;
  vec3 goal = turn(spine(s, strand) + girth * n) + vec3(0.0, lift, 0.0);
  vec3 p = mix(stand, goal, e) + loose * vec3(0.12 * sin(from.w * 40.0 + t * 3.0), 0.25 * from.w, 0.6 * side * from.w);
  n = normalize(mix(spun(look.xyz, show), turn(n), e));

  vec3 v = eye - p;
  float away = length(v);
  v /= away;
  float facing = dot(n, v), lit = max(dot(n, normalize(lamp - p)), 0.0);
  float sheen = pow(max(dot(n, normalize(normalize(lamp - p) + v)), 0.0), 26.0);
  float bright = 0.14 + 0.78 * lit + 0.6 * sheen;
  bright = mix(bright * (1.0 - fract(look.w) * (1.0 - e) * (1.0 - light)), 0.45, loose * 0.8);
  // Light is a matter of size: larger dots where it is bright on dark paper, and where it is dark on light paper.
  float tone = clamp(mix(bright, 1.12 - 0.92 * bright, light), 0.0, 1.0);
  int ink = int(look.w);
  vec3 base = mix(inks[ink] * mix(0.8, 1.0, light), mix(vec3(1.0), inks[ink] * 0.7, light), clamp(sheen * 0.3, 0.0, 1.0));
  // The far side of a figure can't be seen through it.
  float seen = max(smoothstep(-0.05, 0.12, facing), loose);
  float cover = mix(0.42 + 0.55 * bright, 1.0, light) * printed * seen * (1.0 - smoothstep(0.45, 1.0, print));
  if (flip < 0.0) cover *= 0.8;
  color = vec4(base, clamp(cover, 0.0, 1.0));
  gl_Position = project(vec3(p.x, p.y * flip, p.z));
  gl_PointSize = mix(0.3 + 0.8 * tone, 0.42 + 0.8 * tone, light) * (0.8 + 0.4 * from.w) * mix(room, 0.9, e) * size * lens.y / away;
  if (cover < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  // Below a pixel, a dot gets fainter instead of smaller.
  if (gl_PointSize < 1.4) { color.a *= gl_PointSize / 1.4; gl_PointSize = 1.4; }
}`;
const FRAGMENT = `
flat in vec4 color;
out vec4 result;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float cover = (1.0 - smoothstep(0.55, 1.0, dot(p, p))) * color.a;
  if (cover < 0.02) discard;
  result = vec4(color.rgb * cover, cover);
}`;

/** Dots worked out at a time, so that the title keeps moving meanwhile. */
const BATCH = 4000;
const pause = () => new Promise((go) => { setTimeout(go); });

/** For each dot its place on the figure, how it looks there, and its place on the strand. */
async function dots(each: number) {
  const facts = new Float32Array(each * FIGURES.length * 10);
  let area = 0;
  for (const [which, motif] of FIGURES.entries()) {
    const figure = sculpt("opening", motif);
    if (!figure) return null;
    await pause();
    const scale = Math.min(WIDE / 2 / figure.radius, TALL / (which ? figure.height : figure.radius * 2));
    const homes = new Float32Array(each * 4), looks = new Float32Array(each * 4), heights = new Float64Array(each);
    for (let from = 0; from < each; from += BATCH) {
      const spread = scatter(figure, Math.min(BATCH, each - from), `${motif} ${from}`, 0);
      // The chip was drawn lying on a table. Here it stands up and shows its face.
      if (!which) for (let i = 0; i < spread.homes.length; i += 4) for (const list of [spread.homes, spread.looks]) {
        const y = list[i + 1] - (list === spread.homes ? figure.height / 2 : 0), z = list[i + 2];
        list[i + 1] = y * TIP[0] - z * TIP[1] + (list === spread.homes ? figure.radius * 1.02 : 0);
        list[i + 2] = y * TIP[1] + z * TIP[0];
      }
      homes.set(spread.homes, from * 4);
      looks.set(spread.looks, from * 4);
      if (!from) area += spread.area * scale * scale;
      await pause();
    }
    // The top of a figure leaves first. A height in whole steps and the dot's number make one number to sort.
    for (let i = 0; i < each; i++) heights[i] = Math.round((figure.height + figure.radius * 3 - homes[i * 4 + 1]) * 1e4) * each + i;
    heights.sort();
    const random = seeded(motif + " strand");
    heights.forEach((height, rank) => {
      const from = (height % each) * 4, at = (which * each + rank) * 10, way = (rank + random()) / each;
      for (let k = 0; k < 3; k++) {
        facts[at + k] = homes[from + k] * scale;
        facts[at + 4 + k] = looks[from + k];
      }
      facts[at + 3] = homes[from + 3];
      facts[at + 7] = which + (looks[from + 3] === which ? 0.5 : 0);
      facts[at + 8] = which ? 1 - way : way;
      facts[at + 9] = random();
    });
    await pause();
  }
  // Dots of full size would cover this share of the figures, whatever their number.
  return { facts, each, across: 2 * Math.sqrt((0.62 * area) / (each * FIGURES.length * Math.PI)) };
}
let ready: Awaited<ReturnType<typeof dots>> = null;

/** Works out all the dots, before the scene begins. */
export async function prepare() {
  ready = await dots(matchMedia("(pointer: coarse)").matches || window.innerWidth < 740 ? 12_000 : 26_000);
}

export function create(gl: WebGL2RenderingContext): Extra | null {
  const dot = ready && program(gl, "#define OPENING\n" + VERTEX, FRAGMENT);
  if (!ready || !dot) return null;
  const { facts, each, across } = ready;
  ready = null;
  const array = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, facts, gl.STATIC_DRAW);
  [[4, 0], [4, 16], [2, 32]].forEach(([many, start], at) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, many, gl.FLOAT, false, 40, start);
  });
  gl.bindVertexArray(null);
  return {
    draw(pose, bind, height) {
      if (pose.own >= 1 || pose.print >= 1) return;
      bind(dot);
      gl.uniform1f(dot.at.own, pose.own);
      gl.uniform1f(dot.at.size, (across * height) / 2);
      gl.bindVertexArray(array);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, each * FIGURES.length);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    },
    destroy() {
      gl.deleteProgram(dot.handle);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(array);
    },
  };
}
