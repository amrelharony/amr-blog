// What every scene is exposed on: an antialiased picture that ends up on the canvas,
// with bright lines glowing on dark paper. On light paper, ink doesn't glow.
import { COVER, program, release, target, type Program, type Target } from "./gl";
import { FINISH_FRAGMENT, GLOW_FRAGMENT } from "./shaders";

export class Film {
  width = 0;
  height = 0;
  private frame: WebGLFramebuffer | null = null;
  private buffers: WebGLRenderbuffer[] = [];
  private flat: Target | null = null;
  private glow: Target[] = [];

  static create(gl: WebGL2RenderingContext): Film | null {
    const glow = program(gl, COVER, GLOW_FRAGMENT);
    const finish = program(gl, COVER, FINISH_FRAGMENT);
    return glow && finish && new Film(gl, glow, finish, gl.createVertexArray());
  }

  private constructor(
    private gl: WebGL2RenderingContext,
    private bloom: Program,
    private finish: Program,
    private empty: WebGLVertexArrayObject,
  ) {}

  /** Sets the size in device pixels. Returns whether anything changed. */
  resize(width: number, height: number): boolean {
    const { gl } = this;
    if (this.width === width && this.height === height) return false;
    this.discard();
    this.width = width;
    this.height = height;
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    this.frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    for (const [format, spot] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
      const buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, buffer);
      this.buffers.push(buffer);
    }
    this.flat = target(gl, width, height);
    this.glow = [4, 4, 10, 10].map((by) => target(gl, Math.max(1, Math.round(width / by)), Math.max(1, Math.round(height / by))));
    return true;
  }

  /** Clears the film and points the drawing calls that follow at it. */
  begin() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  /** Develops the picture onto the canvas. */
  end(light: boolean) {
    const { gl, flat, glow } = this;
    if (!flat) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.frame);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.empty);
    const sample = (p: Program, name: string, unit: number, texture: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(p.at[name], unit);
    };
    if (!light) {
      const p = this.bloom;
      gl.useProgram(p.handle);
      let from = flat;
      glow.forEach((to, i) => {
        sample(p, "image", 0, from.texture);
        gl.uniform2f(p.at.cell, 1.5 / to.width, 1.5 / to.height);
        gl.uniform1f(p.at.threshold, i === 0 ? 0.62 : -1);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
        gl.viewport(0, 0, to.width, to.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        from = to;
      });
    }
    const p = this.finish;
    gl.useProgram(p.handle);
    sample(p, "image", 0, flat.texture);
    sample(p, "near", 1, glow[1].texture);
    sample(p, "wide", 2, glow[3].texture);
    gl.uniform1f(p.at.glow, light ? 0 : 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // A texture that is still bound could not be drawn into on the next frame.
    for (const unit of [2, 1, 0]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  private discard() {
    const { gl } = this;
    gl.deleteFramebuffer(this.frame);
    this.buffers.forEach((b) => gl.deleteRenderbuffer(b));
    this.buffers = [];
    release(gl, this.flat, ...this.glow);
  }

  destroy() {
    this.discard();
    this.gl.deleteVertexArray(this.empty);
    this.gl.deleteProgram(this.bloom.handle);
    this.gl.deleteProgram(this.finish.handle);
  }
}
