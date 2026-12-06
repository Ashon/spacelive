// Lateral chromatic aberration, applied at the scene's own resolution.
// Red and blue focus at slightly different magnifications, so they part ways
// away from the centre. Two taps per channel spread the fringe into a short
// smear, as a real lens does, instead of a single displaced copy.
//
// It runs here and not in the final grade because the grade works at display
// resolution, where every read of the scene is a four-tap magnification: on a
// high-density screen the four shifted reads were most of that pass's cost.
uniform sampler2D uTex;
uniform float uAspect;
uniform float uChroma;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
  vec2 ca = c * r2 * 0.0042 * uChroma;
  vec4 col = texture(uTex, vUv);
  col.r = 0.5 * (texture(uTex, vUv + ca).r + texture(uTex, vUv + ca * 0.5).r);
  col.b = 0.5 * (texture(uTex, vUv - ca).b + texture(uTex, vUv - ca * 0.5).b);
  fragColor = col;
}
