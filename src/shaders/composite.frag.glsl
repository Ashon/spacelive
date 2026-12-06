// Final grade: lens effects, bloom, filmic tonemap, grain, output dither.
#include "lib/common.glsl"

uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uStreak;
uniform sampler2D uVeil;    // coarsest bloom level: a frame-wide glow
uniform vec2 uSceneTexel;
uniform vec2 uRes;
uniform float uFrame;
uniform float uExposure;
uniform float uFade;
uniform float uBloomAmt;
uniform float uStreakAmt;
uniform float uFlareAmt;
uniform float uShadowHold;
uniform float uDof;
uniform float uGrain;
uniform float uChroma;
uniform float uSharpen;
uniform float uHdrPeak;   // brightest output as a multiple of SDR white; 1 = SDR display

in vec2 vUv;
out vec4 fragColor;

// ACES fit by Stephen Hill.
const mat3 ACES_IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 ACES_OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);

vec3 aces(vec3 c) {
  c = ACES_IN * c;
  vec3 a = c * (c + 0.0245786) - 0.000090537;
  vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081;
  return max(ACES_OUT * (a / b), 0.0);
}

vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// Bicubic B-spline magnification from four bilinear taps: round, ring-free.
vec4 sampleCubic(sampler2D tex, vec2 uv, vec2 texel) {
  vec2 p = uv / texel - 0.5;
  vec2 f = fract(p);
  p -= f;
  vec2 w0 = f * (f * (-f + 3.0) - 3.0) + 1.0;
  vec2 w1 = f * f * (3.0 * f - 6.0) + 4.0;
  vec2 w2 = f * (f * (-3.0 * f + 3.0) + 3.0) + 1.0;
  vec2 w3 = f * f * f;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 h0 = (w1 / g0 - 0.5 + p) * texel;
  vec2 h1 = (w3 / g1 + 1.5 + p) * texel;
  return (g0.y * (g0.x * texture(tex, vec2(h0.x, h0.y)) + g1.x * texture(tex, vec2(h1.x, h0.y))) +
          g1.y * (g0.x * texture(tex, vec2(h0.x, h1.y)) + g1.x * texture(tex, vec2(h1.x, h1.y)))) / 36.0;
}

// The scene at a point, magnified the same way wherever it is read.
vec4 sceneAt(vec2 uv) {
  return uSharpen > 0.0 ? sampleCubic(uScene, uv, uSceneTexel) : texture(uScene, uv);
}

// Perceptual-ish luma for edge detection: compresses HDR so a white-hot
// highlight next to a bright one still counts as a small step.
float aaLuma(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  return sqrt(l / (1.0 + l));
}

void main() {
  vec2 c = vUv - 0.5;
  float aspect = uRes.x / uRes.y;
  float r2 = dot(c * vec2(aspect, 1.0), c * vec2(aspect, 1.0));

  // Edge anti-aliasing (FXAA-style) on the HDR scene. The shadow's rim and
  // the photon ring are hard, hair-thin edges that the scene pass cannot
  // supersample; this finds the local edge direction and blends along it.
  // When the scene is rendered below display resolution, magnify it with a
  // cubic filter. Bilinear magnification turns each star into a small cross.
  vec4 midA = sceneAt(vUv);
  vec3 mid = midA.rgb;
  vec2 px = uSceneTexel;
  vec3 cNW = texture(uScene, vUv + px * vec2(-0.5, 0.5)).rgb;
  vec3 cNE = texture(uScene, vUv + px * vec2(0.5, 0.5)).rgb;
  vec3 cSW = texture(uScene, vUv + px * vec2(-0.5, -0.5)).rgb;
  vec3 cSE = texture(uScene, vUv + px * vec2(0.5, -0.5)).rgb;
  float lM = aaLuma(mid);
  float lNW = aaLuma(cNW);
  float lNE = aaLuma(cNE);
  float lSW = aaLuma(cSW);
  float lSE = aaLuma(cSE);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec3 col = mid;
  // A small bright feature whose surroundings a few texels out are all dark is
  // a point (a star), not an edge. Blending it along a guessed edge direction
  // smears every star into a little X, so points are left alone. An edge or
  // a hairline such as the photon ring stays bright along at least one axis.
  float span = lMax - lMin;
  bool isolated = false;
  if (span > max(0.03, lMax * 0.12)) {
    float far = max(max(aaLuma(texture(uScene, vUv + px * vec2(4.5, 0.0)).rgb), aaLuma(texture(uScene, vUv - px * vec2(4.5, 0.0)).rgb)),
                    max(aaLuma(texture(uScene, vUv + px * vec2(0.0, 4.5)).rgb), aaLuma(texture(uScene, vUv - px * vec2(0.0, 4.5)).rgb)));
    isolated = far < lMin + 0.35 * span;
  }
  if (!isolated && span > max(0.03, lMax * 0.12)) {
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
    dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -6.0, 6.0) * px;
    vec3 a = 0.5 * (texture(uScene, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uScene, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b2 = a * 0.5 + 0.25 * (texture(uScene, vUv - dir * 0.5).rgb + texture(uScene, vUv + dir * 0.5).rgb);
    float lB = aaLuma(b2);
    col = (lB < lMin || lB > lMax) ? a : b2;
  } else if (uSharpen > 0.0 && span < 0.18 * (lMax + 0.02)) {
    // Low-contrast texture only (the dust). Next to anything strongly
    // brighter, sharpening carves dark notches: around a star they sat on
    // its four sides and turned it into an X.
    // The four axis taps make the kernel round; diagonals alone ring in an X.
    vec3 axis = texture(uScene, vUv + px * vec2(0.7, 0.0)).rgb + texture(uScene, vUv - px * vec2(0.7, 0.0)).rgb +
                texture(uScene, vUv + px * vec2(0.0, 0.7)).rgb + texture(uScene, vUv - px * vec2(0.0, 0.7)).rgb;
    vec3 detail = mid - (cNW + cNE + cSW + cSE + axis) * 0.125;
    col += clamp(detail * uSharpen, -0.5 * col, col);
  }

  // Lateral chromatic aberration grows towards the corners.
  // Red and blue focus at slightly different magnifications, so they part
  // ways away from the centre. Two taps per channel spread the fringe into a
  // short smear, as a real lens does, instead of a single displaced copy.
  vec2 ca = c * r2 * 0.0042 * uChroma;
  // The shifted taps go through the same filter as the unshifted picture.
  // Mixing a cubic green with bilinear red and blue left a green rim round
  // anything bright and small when the scene is rendered below display size.
  col.r += 0.5 * (sceneAt(vUv + ca).r + sceneAt(vUv + ca * 0.5).r) - mid.r;
  col.b += 0.5 * (sceneAt(vUv - ca).b + sceneAt(vUv - ca * 0.5).b) - mid.b;
  col = max(col, 0.0);

  // Depth of field, foreground only. The hole and disk sit at optical infinity
  // and stay sharp; only dust drifting past the lens goes soft. Each tap
  // spreads onto this pixel if its own blur disc reaches here, so out-of-focus
  // dust bleeds over the sharp background the way a real foreground blur does.
  if (uDof > 0.0) {
    float radius = 9.0 * uDof;   // blur disc radius for fully near dust, in scene texels
    vec3 acc = col;
    float wsum = 1.0;
    // Two concentric rings: an even, symmetric disc. A sparse spiral left
    // its own shape (an X) printed around every bright spot.
    for (int i = 0; i < 24; i++) {
      bool inner = i < 8;
      float rr = radius * (inner ? 0.45 : 0.92);
      float th = inner ? float(i) * (TAU / 8.0) : (float(i - 8) + 0.5) * (TAU / 16.0);
      vec4 tap = texture(uScene, vUv + vec2(cos(th), sin(th)) * rr * uSceneTexel);
      float w = saturate(max(tap.a, 0.0) * radius - rr + 1.0);
      acc += tap.rgb * w;
      wsum += w;
    }
    col = acc / wsum;
  }

  // Lens model. A real lens washes glare over the black hole's shadow like
  // anywhere else. uShadowHold keeps part of it out so the hole stays deep:
  // 0 = physical lens, 1 = pure black void.
  float lens = 1.0 - uShadowHold * max(-midA.a, 0.0);
  vec3 base = col;

  // Bloom carries a little warmth, like halation in film stock.
  col += texture(uBloom, vUv).rgb * vec3(1.0, 0.94, 0.87) * uBloomAmt;

  // Veiling flare: light scattered inside a big lens lifts the whole frame
  // into a soft glow around anything bright.
  col += texture(uVeil, vUv).rgb * vec3(1.0, 0.90, 0.78) * (0.04 * uFlareAmt);

  // Anamorphic streak across the brightest highlights.
  col += texture(uStreak, vUv).rgb * vec3(0.34, 0.55, 1.0) * uStreakAmt * uFlareAmt;

  // Ghosts: highlights reflected between lens elements reappear mirrored
  // through the frame centre, each at its own scale and tint.
  vec2 gc = 0.5 - vUv;
  // Sampled from the wide streak buffer so each ghost is a soft smear, not a
  // hard-edged copy of the highlight.
  vec3 ghosts = texture(uStreak, 0.5 + gc * 0.62).rgb * vec3(0.25, 0.75, 0.70)
              + texture(uStreak, 0.5 + gc * 1.35).rgb * vec3(0.85, 0.50, 0.25) * 0.7
              + texture(uStreak, 0.5 - gc * 0.42).rgb * vec3(0.55, 0.40, 0.95) * 0.6;
  col += ghosts * (0.012 * uFlareAmt) * smoothstep(0.75, 0.2, length(gc));
  col = base + (col - base) * lens;

  col *= uExposure * uFade;
  col *= mix(1.0, 0.38, smoothstep(0.08, 0.95, r2));   // vignette

  vec3 sdr = min(aces(col), 1.0);
  if (uHdrPeak > 1.0) {
    // HDR display: run the same curve with its white point moved up to the
    // peak, so highlights keep their colour and rise above SDR white, while
    // shadows and mids still follow the SDR grade exactly.
    vec3 hdr = aces(col / uHdrPeak) * uHdrPeak;
    float lin = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(sdr, hdr, smoothstep(0.35, 2.0, lin));
  } else {
    col = sdr;
  }

  // Grade: cool shadows, warm highlights, a touch more contrast.
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col *= mix(vec3(0.93, 1.0, 1.08), vec3(1.05, 1.0, 0.94), smoothstep(0.0, 0.6, l));
  col = max(mix(vec3(l), col, 1.08), 0.0);
  vec3 sc = saturate(col);
  col += (sc * sc * (3.0 - 2.0 * sc) - sc) * 0.18;   // S-curve on the SDR range only

  // Extended sRGB encoding: values above 1 stay above SDR white.
  col = toSrgb(col);
  l = min(l, 1.0);

  // Film grain (stronger in the mids) and a final dither against banding.
  float gr = hash12(gl_FragCoord.xy + mod(uFrame, 97.0) * 13.7) - 0.5;
  col += gr * 0.035 * uGrain * (1.0 - 0.6 * l) * uFade;
  col += (ign(gl_FragCoord.xy, uFrame) - 0.5) / 255.0;

  fragColor = vec4(col, 1.0);
}
