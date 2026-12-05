// Horizontal blur used twice to build an anamorphic lens streak.
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uThreshold;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec3 s = vec3(0.0);
  float ws = 0.0;
  for (int i = -8; i <= 8; i++) {
    float w = exp(-float(i * i) / 24.0);
    vec3 c = texture(uTex, vUv + uStep * float(i)).rgb;
    float l = max(c.r, max(c.g, c.b));
    c *= max(l - uThreshold, 0.0) / max(l, 1e-4);
    s += c * w;
    ws += w;
  }
  fragColor = vec4(s / ws, 1.0);
}
