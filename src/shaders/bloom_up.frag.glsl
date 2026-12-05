// 3x3 tent upsample, blended additively onto the next larger mip.
uniform sampler2D uTex;
uniform vec2 uTexel;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec2 t = uTexel;
  vec3 c = texture(uTex, vUv).rgb * 4.0;
  c += (texture(uTex, vUv + vec2(t.x, 0.0)).rgb + texture(uTex, vUv - vec2(t.x, 0.0)).rgb +
        texture(uTex, vUv + vec2(0.0, t.y)).rgb + texture(uTex, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  c += texture(uTex, vUv + t).rgb + texture(uTex, vUv - t).rgb +
       texture(uTex, vUv + vec2(t.x, -t.y)).rgb + texture(uTex, vUv + vec2(-t.x, t.y)).rgb;
  fragColor = vec4(c / 16.0, 1.0);
}
