// 13-tap downsample (Jimenez, "Next Generation Post Processing in Call of Duty").
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uKaris;

in vec2 vUv;
out vec4 fragColor;

float karis(vec3 c) {
  return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)));
}

void main() {
  vec2 t = uTexel;
  vec3 a = texture(uTex, vUv + t * vec2(-2.0, 2.0)).rgb;
  vec3 b = texture(uTex, vUv + t * vec2(0.0, 2.0)).rgb;
  vec3 c = texture(uTex, vUv + t * vec2(2.0, 2.0)).rgb;
  vec3 d = texture(uTex, vUv + t * vec2(-2.0, 0.0)).rgb;
  vec3 e = texture(uTex, vUv).rgb;
  vec3 f = texture(uTex, vUv + t * vec2(2.0, 0.0)).rgb;
  vec3 g = texture(uTex, vUv + t * vec2(-2.0, -2.0)).rgb;
  vec3 h = texture(uTex, vUv + t * vec2(0.0, -2.0)).rgb;
  vec3 i = texture(uTex, vUv + t * vec2(2.0, -2.0)).rgb;
  vec3 j = texture(uTex, vUv + t * vec2(-1.0, 1.0)).rgb;
  vec3 k = texture(uTex, vUv + t * vec2(1.0, 1.0)).rgb;
  vec3 l = texture(uTex, vUv + t * vec2(-1.0, -1.0)).rgb;
  vec3 m = texture(uTex, vUv + t * vec2(1.0, -1.0)).rgb;

  vec3 col;
  if (uKaris > 0.5) {
    // Luma-weighted groups on the first pass: stops sub-pixel highlights from flickering.
    vec3 g0 = (a + b + d + e) * 0.25;
    vec3 g1 = (b + c + e + f) * 0.25;
    vec3 g2 = (d + e + g + h) * 0.25;
    vec3 g3 = (e + f + h + i) * 0.25;
    vec3 g4 = (j + k + l + m) * 0.25;
    float w0 = 0.125 * karis(g0);
    float w1 = 0.125 * karis(g1);
    float w2 = 0.125 * karis(g2);
    float w3 = 0.125 * karis(g3);
    float w4 = 0.5 * karis(g4);
    col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else {
    col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  }
  fragColor = vec4(max(col, 0.0), 1.0);
}
