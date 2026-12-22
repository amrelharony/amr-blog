// Draws many blocks at once, with a sun that casts their shadows on each other and on
// engraved ground, and their mirror image in it.
import { sunlight, type Camera, type V3 } from "./camera";
import { program, type Program } from "./gl";
import { BLOCK_FRAGMENT, BLOCK_VERTEX, DEPTH_FRAGMENT, FLOOR_FRAGMENT, FLOOR_VERTEX } from "./block-shaders";
import type { View } from "./stage";

/** Numbers per block: foot x, y, z, size x, y, z, ink, brightness, windows in ink 0, all windows. */
const STRIDE = 10;
const SHADES = 1024;

export interface Block {
  /** The middle of the block's foot. */
  at: V3;
  size: V3;
  /** 0 for the technology ink, 1 for the business ink, or a mix. */
  ink: number;
  /** 0 to 1: how much it stands out. */
  glow?: number;
  /** How many lit windows it has, and how many of those are in the technology ink. */
  windows?: [tech: number, all: number];
}

/** A unit box without its underside: position and normal for each corner of five faces. */
function box(): Float32Array {
  const out: number[] = [];
  const face = (n: V3, a: V3, b: V3, c: V3, d: V3) => [a, b, c, a, c, d].forEach((p) => out.push(...p, ...n));
  const h = 0.5;
  face([0, 0, 1], [-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]);
  face([1, 0, 0], [h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]);
  face([0, 0, -1], [h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]);
  face([-1, 0, 0], [-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]);
  face([0, 1, 0], [-h, 1, h], [h, 1, h], [h, 1, -h], [-h, 1, -h]);
  return new Float32Array(out);
}

export interface Setting {
  /** Direction towards the sun. */
  sun: V3;
  /** A ball that holds everything that casts a shadow. */
  middle: V3;
  radius: number;
  /** The ground's middle x and z, and half its width and depth. */
  ground: [number, number, number, number];
  /** Engraved lines per unit on the blocks. */
  rule: number;
  /** Height of a storey: a row of windows, or a firm line on blocks without them. */
  storey?: number;
  /** 0 to 1: how far blocks without brightness step back. */
  dim?: number;
}

export class Blocks {
  private data: Float32Array;
  private corners: WebGLBuffer;
  private store: WebGLBuffer;
  private array: WebGLVertexArrayObject;
  private empty: WebGLVertexArrayObject;
  private shades: WebGLTexture;
  private dark: WebGLFramebuffer;

  static create(gl: WebGL2RenderingContext, room: number): Blocks | null {
    const block = program(gl, BLOCK_VERTEX, BLOCK_FRAGMENT);
    const depth = program(gl, BLOCK_VERTEX, DEPTH_FRAGMENT);
    const floor = program(gl, FLOOR_VERTEX, FLOOR_FRAGMENT);
    return block && depth && floor && new Blocks(gl, block, depth, floor, room);
  }

  private constructor(
    private gl: WebGL2RenderingContext,
    private block: Program,
    private depth: Program,
    private floor: Program,
    room: number,
  ) {
    this.data = new Float32Array(room * STRIDE);
    this.array = gl.createVertexArray();
    this.empty = gl.createVertexArray();
    gl.bindVertexArray(this.array);
    this.corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(gl.ARRAY_BUFFER, box(), gl.STATIC_DRAW);
    this.store = gl.createBuffer();
    const attribute = (at: number, count: number, stride: number, offset: number, step: number) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(at, step);
    };
    attribute(0, 3, 6, 0, 0);
    attribute(1, 3, 6, 3, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.store);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    attribute(2, 3, STRIDE, 0, 1);
    attribute(3, 3, STRIDE, 3, 1);
    attribute(4, 4, STRIDE, 6, 1);
    gl.bindVertexArray(null);

    this.shades = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shades);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADES, SHADES);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    this.dark = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.dark);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shades, 0);
    gl.drawBuffers([gl.NONE]);
  }

  /** Draws the scene onto the film, which must be cleared and bound. */
  draw(view: View, camera: Camera, blocks: Block[], { sun, middle, radius, ground, rule, storey = 0, dim = 0 }: Setting) {
    const { gl, data } = this;
    const count = Math.min(blocks.length, data.length / STRIDE);
    for (let i = 0; i < count; i++) {
      const { at, size, ink, glow = 0, windows } = blocks[i];
      const o = i * STRIDE;
      data[o] = at[0]; data[o + 1] = at[1]; data[o + 2] = at[2];
      data[o + 3] = size[0]; data[o + 4] = size[1]; data[o + 5] = size[2];
      data[o + 6] = ink; data[o + 7] = glow;
      data[o + 8] = windows ? windows[0] : 0; data[o + 9] = windows ? windows[1] : 0;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.store);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * STRIDE);
    const cast = sunlight(sun, middle, radius);
    const all = () => gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, count);

    // What the sun sees.
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.bindVertexArray(this.array);
    gl.useProgram(this.depth.handle);
    gl.uniformMatrix4fv(this.depth.at.view, false, cast);
    gl.uniform1f(this.depth.at.flip, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.dark);
    gl.viewport(0, 0, SHADES, SHADES);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    all();
    view.film.begin();

    const start = ({ handle, at }: Program) => {
      gl.useProgram(handle);
      gl.uniformMatrix4fv(at.view, false, camera.matrix);
      gl.uniformMatrix4fv(at.sun, false, cast);
      gl.uniform3fv(at.inks, view.inks);
      gl.uniform1f(at.light, view.light ? 1 : 0);
      gl.uniform1f(at.gap, 3.4 * view.scale);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shades);
      gl.uniform1i(at.shades, 0);
      return at;
    };
    const at = start(this.block);
    const eye = (y: number) => gl.uniform3f(at.eye, camera.eye[0], y, camera.eye[2]);
    gl.uniform3f(at.lamp, ...sun);
    gl.uniform1f(at.rule, rule);
    gl.uniform1f(at.storey, storey);
    gl.uniform1f(at.pixel, view.scale);
    gl.uniform1f(at.dim, dim);
    // The mirror image: the same blocks upside down, seen from below the ground.
    eye(-camera.eye[1]);
    gl.uniform1f(at.flip, -1);
    gl.uniform1f(at.mirror, 1);
    all();

    const on = start(this.floor);
    gl.uniform4f(on.ground, ...ground);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.block.handle);
    eye(camera.eye[1]);
    gl.uniform1f(at.flip, 1);
    gl.uniform1f(at.mirror, 0);
    gl.bindVertexArray(this.array);
    all();
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  destroy() {
    const { gl } = this;
    for (const p of [this.block, this.depth, this.floor]) gl.deleteProgram(p.handle);
    for (const b of [this.corners, this.store]) gl.deleteBuffer(b);
    for (const a of [this.array, this.empty]) gl.deleteVertexArray(a);
    gl.deleteTexture(this.shades);
    gl.deleteFramebuffer(this.dark);
  }
}

/** The first block a ray meets, or -1. */
export function hit(eye: V3, ray: V3, blocks: readonly Block[]): number {
  let found = -1, nearest = Infinity;
  blocks.forEach(({ at, size }, i) => {
    let enter = 0, leave = Infinity;
    for (let k = 0; k < 3; k++) {
      const low = k === 1 ? at[1] : at[k] - size[k] / 2, high = low + size[k];
      const a = (low - eye[k]) / ray[k], b = (high - eye[k]) / ray[k];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter <= leave && enter < nearest) {
      nearest = enter;
      found = i;
    }
  });
  return found;
}
