export interface Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

export function createTarget(gl: WebGL2RenderingContext, w: number, h: number, internalFormat: number): Target {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`framebuffer incomplete: 0x${status.toString(16)}`);
  }
  return { fbo, tex, w, h };
}

export function destroyTarget(gl: WebGL2RenderingContext, t: Target): void {
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex);
}

export interface HdrFormats {
  /** Scene buffer and nebula cubemap. */
  scene: number;
  /** Bloom chain: packed 32-bit float when available, halving bandwidth. */
  bloom: number;
  hdr: boolean;
}

export function pickFormats(gl: WebGL2RenderingContext): HdrFormats {
  if (gl.getExtension('EXT_color_buffer_float')) {
    return { scene: gl.RGBA16F, bloom: gl.R11F_G11F_B10F, hdr: true };
  }
  if (gl.getExtension('EXT_color_buffer_half_float')) {
    return { scene: gl.RGBA16F, bloom: gl.RGBA16F, hdr: true };
  }
  return { scene: gl.RGBA8, bloom: gl.RGBA8, hdr: false };
}
