"use client";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/reveal";
import Engraving from "./Engraving";

// The homepage figure: two strands of hairlines, technology and business, braided
// into one ring. Every point is computed in the vertex shader from its line and
// vertex number, so there is no model to download and no geometry to upload.
const LINES = 112;
const STEPS = 420;

const VERTEX = `#version 300 es
precision highp float;
uniform float time, pixel;
uniform vec2 tilt, fit;
uniform vec3 inks[2];
out vec4 color;
const float TAU = 6.28318530718;
void main() {
  float s = float(gl_VertexID) / ${(STEPS - 1).toFixed(1)} * TAU;
  int strand = gl_InstanceID % 2;
  float line = float(gl_InstanceID / 2) / ${(LINES / 2).toFixed(1)} * TAU;
  float side = float(strand) * 3.14159265359;

  // Each strand winds around the ring three times, half a turn from the other.
  float wind = 3.0 * s + side + time * 0.22;
  // The strand's own cross-section swells and narrows like guilloche.
  float swell = 0.165 * (1.0 + 0.42 * cos(9.0 * s - time * 0.35 + side));
  float a = line + 2.0 * s + time * 0.12;
  float r = 1.0 + 0.215 * cos(wind) + swell * cos(a);
  float z = 0.215 * sin(wind) + swell * sin(a);
  vec3 p = vec3(r * cos(s), r * sin(s), z);

  float cx = cos(tilt.x), sx = sin(tilt.x), cy = cos(tilt.y), sy = sin(tilt.y);
  p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
  p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);

  float near = 1.0 / (4.4 - p.z);
  gl_Position = vec4(p.xy * near * 2.85 * fit, 0.0, 1.0);
  float depth = smoothstep(-0.95, 0.95, p.z);
  float alpha = mix(0.1, 0.78, depth) * pixel;
  color = vec4(inks[strand] * alpha, alpha);
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 color;
out vec4 pixelColor;
void main() { pixelColor = color; }`;

function build(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function rgb(css: string): number[] {
  const n = parseInt(css.trim().slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export default function BraidedRing({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
    const program = gl && build(gl);
    if (!gl || !program) {
      setFlat(true);
      return;
    }
    const at = (name: string) => gl.getUniformLocation(program, name);
    const uniforms = { time: at("time"), pixel: at("pixel"), tilt: at("tilt"), fit: at("fit"), inks: at("inks") };
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const still = prefersReducedMotion();
    let visible = false;
    let frame = 0;
    let last = 0;
    let time = 4;
    const aim = { x: 0, y: 0 };
    const eased = { x: 0, y: 0 };

    const draw = () => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniforms.time, time);
      gl.uniform2f(uniforms.tilt, -0.5 + eased.y * 0.3 + Math.sin(time * 0.16) * 0.07, 0.32 + eased.x * 0.4);
      gl.drawArraysInstanced(gl.LINE_STRIP, 0, STEPS, LINES);
      canvas.dataset.drawn = "";
    };
    const paint = () => {
      const css = getComputedStyle(canvas);
      const inks = [...rgb(css.getPropertyValue("--ink-tech")), ...rgb(css.getPropertyValue("--ink-business"))];
      gl.uniform3fv(uniforms.inks, inks);
      draw();
    };
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const edge = Math.min(canvas.width, canvas.height) || 1;
      gl.uniform2f(uniforms.fit, edge / canvas.width, edge / canvas.height);
      // Lines are always one device pixel wide. Ease them back on small figures,
      // where the same number of lines shares far fewer pixels.
      gl.uniform1f(uniforms.pixel, Math.min(1, Math.max(0.5, canvas.width / 1000)));
      draw();
    };
    const loop = (now: number) => {
      const elapsed = Math.min(now - last, 50) / 1000;
      last = now;
      time += elapsed;
      eased.x += (aim.x - eased.x) * Math.min(1, elapsed * 3);
      eased.y += (aim.y - eased.y) * Math.min(1, elapsed * 3);
      draw();
      frame = visible ? requestAnimationFrame(loop) : 0;
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      aim.x = (e.clientX / window.innerWidth) * 2 - 1;
      aim.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      visible = false;
      cancelAnimationFrame(frame);
      setFlat(true);
    };

    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && !still;
      if (visible && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    });
    const sizer = new ResizeObserver(resize);
    const theme = new MutationObserver(paint);
    paint();
    sizer.observe(canvas);
    watcher.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    canvas.addEventListener("webglcontextlost", onLost);
    if (!still) window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      theme.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return (
    <div className={`fb-ring ${className}`} aria-hidden="true">
      {flat ? <Engraving seed="fintech-bilinguals" motif="rosette" focus={0.5} /> : <canvas ref={ref} />}
    </div>
  );
}
