// Temporal accumulation. Each frame the scene pass shifts its sub-pixel
// position and its volume-sampling lattice; blending those frames together
// integrates what a single frame can only point-sample. That removes the
// crawl of dust moving through fixed sample positions, and anti-aliases
// hair-thin features such as the photon ring.
uniform sampler2D uCurrent;
uniform sampler2D uHistory;
uniform vec2 uTexel;
uniform float uBlend;   // weight of the new frame; 1 discards history

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec4 c = texture(uCurrent, vUv);
  vec4 n = texture(uCurrent, vUv + vec2(0.0, uTexel.y));
  vec4 s = texture(uCurrent, vUv - vec2(0.0, uTexel.y));
  vec4 e = texture(uCurrent, vUv + vec2(uTexel.x, 0.0));
  vec4 w = texture(uCurrent, vUv - vec2(uTexel.x, 0.0));
  // Full 3x3 neighbourhood. With only the four axis neighbours, a star that
  // lands on a diagonal neighbour after the sub-pixel shift is clamped away
  // on the diagonals but kept on the axes, and accumulates into a cross.
  vec4 ne = texture(uCurrent, vUv + uTexel);
  vec4 sw = texture(uCurrent, vUv - uTexel);
  vec4 nw = texture(uCurrent, vUv + vec2(-uTexel.x, uTexel.y));
  vec4 se = texture(uCurrent, vUv + vec2(uTexel.x, -uTexel.y));
  vec4 lo = min(min(c, min(min(n, s), min(e, w))), min(min(ne, sw), min(nw, se)));
  vec4 hi = max(max(c, max(max(n, s), max(e, w))), max(max(ne, sw), max(nw, se)));
  // History is limited to what the current neighbourhood could plausibly
  // show, which stops moving content from leaving trails. The limit also
  // allows a relative tolerance: in smooth areas the neighbourhood range is
  // nearly zero, and clamping to it would throw history away every frame,
  // leaving the frame-to-frame sampling differences as visible flicker.
  vec4 pad = (hi - lo) * 0.75 + 0.2 * abs(c) + 0.003;
  vec4 h = clamp(texture(uHistory, vUv), lo - pad, hi + pad);
  fragColor = mix(h, c, uBlend);
}
