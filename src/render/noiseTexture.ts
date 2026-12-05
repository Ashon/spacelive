/** Lattice period of the baked noise; world coordinates wrap every PERIOD cells. */
export const NOISE_PERIOD = 32;
/** Texture edge length; scene.frag.glsl hard-codes the same value in tnoise(). */
export const NOISE_SIZE = 128;
const TEXELS_PER_CELL = 4;

/**
 * Bakes tileable 3D gradient noise (about +-0.7) into an R16F texture. One trilinear fetch
 * then replaces eight hashed gradients per octave in the hot disk shader.
 * Four texels per lattice cell keep the filtered result smooth.
 */
export function createNoiseTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const P = NOISE_PERIOD;
  const N = P * TEXELS_PER_CELL;

  // Random unit gradients on the lattice (xorshift, fixed seed: deterministic look).
  let state = 0x9e3779b9;
  const rand = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const grad = new Float32Array(P * P * P * 3);
  for (let i = 0; i < P * P * P; i++) {
    const z = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z);
    grad.set([s * Math.cos(a), s * Math.sin(a), z], i * 3);
  }

  const fade = new Float32Array(TEXELS_PER_CELL);
  const frac = new Float32Array(TEXELS_PER_CELL);
  for (let i = 0; i < TEXELS_PER_CELL; i++) {
    const f = i / TEXELS_PER_CELL;
    frac[i] = f;
    fade[i] = f * f * f * (f * (f * 6 - 15) + 10);
  }
  const dot = (ix: number, iy: number, iz: number, fx: number, fy: number, fz: number) => {
    const g = (((iz % P) * P + (iy % P)) * P + (ix % P)) * 3;
    return grad[g] * fx + grad[g + 1] * fy + grad[g + 2] * fz;
  };

  const data = new Float32Array(N * N * N);
  let o = 0;
  for (let z = 0; z < N; z++) {
    const iz = z >> 2, fz = frac[z & 3], wz = fade[z & 3];
    for (let y = 0; y < N; y++) {
      const iy = y >> 2, fy = frac[y & 3], wy = fade[y & 3];
      for (let x = 0; x < N; x++) {
        const ix = x >> 2, fx = frac[x & 3], wx = fade[x & 3];
        const x00 = dot(ix, iy, iz, fx, fy, fz) * (1 - wx) + dot(ix + 1, iy, iz, fx - 1, fy, fz) * wx;
        const x10 = dot(ix, iy + 1, iz, fx, fy - 1, fz) * (1 - wx) + dot(ix + 1, iy + 1, iz, fx - 1, fy - 1, fz) * wx;
        const x01 = dot(ix, iy, iz + 1, fx, fy, fz - 1) * (1 - wx) + dot(ix + 1, iy, iz + 1, fx - 1, fy, fz - 1) * wx;
        const x11 = dot(ix, iy + 1, iz + 1, fx, fy - 1, fz - 1) * (1 - wx) + dot(ix + 1, iy + 1, iz + 1, fx - 1, fy - 1, fz - 1) * wx;
        const v = (x00 * (1 - wy) + x10 * wy) * (1 - wz) + (x01 * (1 - wy) + x11 * wy) * wz;
        data[o++] = v;
      }
    }
  }

  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_3D, tex);
  // Half float: 8 bits band visibly once the disk shader shapes the noise.
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, N, N, N, 0, gl.RED, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
  return tex;
}
