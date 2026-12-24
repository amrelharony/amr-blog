// The few helpers that all the WebGL2 scenes and the relief plates share.

export type Uniforms = Record<string, WebGLUniformLocation | null>;
export interface Program { handle: WebGLProgram; at: Uniforms }

/**
 * Compiles a program and looks up its uniforms, or returns null when the driver refuses.
 * `written` names what the vertex shader writes back to a buffer, one after the other.
 */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string, written?: string[]): Program | null {
  const handle = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, "#version 300 es\nprecision highp float; precision highp int;\n" + source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    // Freed with the program, once it is deleted.
    gl.deleteShader(shader);
  }
  if (written) gl.transformFeedbackVaryings(handle, written, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") {
      for (const shader of gl.getAttachedShaders(handle) ?? []) console.error(gl.getShaderInfoLog(shader));
      console.error(gl.getProgramInfoLog(handle));
    }
    gl.deleteProgram(handle);
    return null;
  }
  const at: Uniforms = {};
  const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(handle, i)!.name;
    at[name.replace("[0]", "")] = gl.getUniformLocation(handle, name);
  }
  return { handle, at };
}

export interface Target { texture: WebGLTexture; frame: WebGLFramebuffer; width: number; height: number }

/** A texture that can be drawn into and then sampled. */
export function target(gl: WebGL2RenderingContext, width: number, height: number, float = false): Target {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, width, height, 0, gl.RG, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { texture, frame, width, height };
}

export function release(gl: WebGL2RenderingContext, ...targets: (Target | null | undefined)[]) {
  for (const t of targets) {
    if (!t) continue;
    gl.deleteTexture(t.texture);
    gl.deleteFramebuffer(t.frame);
  }
}

/** One triangle that covers the viewport. Draw it with drawArrays(TRIANGLES, 0, 3). */
export const COVER = `
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

/** "#80d7c6" as three numbers between 0 and 1. */
export function rgb(css: string): [number, number, number] {
  const n = parseInt(css.trim().slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** The site's two inks at this element, as six numbers. */
export function inksOf(element: Element): Float32Array {
  const css = getComputedStyle(element);
  return new Float32Array([...rgb(css.getPropertyValue("--ink-tech")), ...rgb(css.getPropertyValue("--ink-business"))]);
}

/** Whether the page is on light or sepia paper now. */
export function onLightPaper(): boolean {
  const root = document.documentElement.classList;
  return root.contains("light-mode") || root.contains("lb-sepia");
}

/**
 * Browsers take the graphics memory of a picture away, often while another app is in front,
 * and mostly give it back. Calls `lost`, then `back`, or `gone` when nothing came back within
 * a few seconds of someone looking at the page.
 */
export function watchContext(canvas: HTMLCanvasElement, on: { lost(): void; back(): void; gone(): void }): () => void {
  let timer = 0;
  const wait = () => {
    const seen = !document.hidden;
    timer = window.setTimeout(() => (seen && !document.hidden ? on.gone() : wait()), 4000);
  };
  const lost = (e: Event) => {
    // Without this the browser would not give it back.
    e.preventDefault();
    delete canvas.dataset.drawn;
    on.lost();
    clearTimeout(timer);
    wait();
  };
  const back = () => {
    clearTimeout(timer);
    on.back();
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);
  return () => {
    clearTimeout(timer);
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", back);
  };
}

/**
 * Hands a context back once its canvas has left the page. Browsers allow only a few, and
 * would otherwise take away the oldest one, which the plates still use.
 */
export function retire(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  setTimeout(() => {
    if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
  });
}
