// Shared math, hashing and noise.

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float saturate(float x) { return clamp(x, 0.0, 1.0); }
vec3 saturate(vec3 x) { return clamp(x, 0.0, 1.0); }

// Sin-free hashes (Dave Hoskins), stable across GPUs.
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

// Interleaved gradient noise with a per-frame offset: cheap blue-ish dither.
float ign(vec2 px, float frame) {
  px += 5.588238 * mod(frame, 64.0);
  return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
}

// 1D value noise.
float n1(float x) {
  float i = floor(x);
  float f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), f);
}

// 3D gradient noise, quintic interpolation, roughly [-1, 1].
float gnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = x - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
#define GRAD(o) dot(hash33(i + o) * 2.0 - 1.0, f - o)
  float n = mix(
    mix(mix(GRAD(vec3(0, 0, 0)), GRAD(vec3(1, 0, 0)), u.x),
        mix(GRAD(vec3(0, 1, 0)), GRAD(vec3(1, 1, 0)), u.x), u.y),
    mix(mix(GRAD(vec3(0, 0, 1)), GRAD(vec3(1, 0, 1)), u.x),
        mix(GRAD(vec3(0, 1, 1)), GRAD(vec3(1, 1, 1)), u.x), u.y),
    u.z);
#undef GRAD
  return n * 1.7;
}

// Rotation between octaves hides lattice alignment.
const mat3 FBM_ROT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float fbm(vec3 p, int octaves) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < octaves; i++) {
    s += a * gnoise(p);
    p = FBM_ROT * p * 2.02;
    a *= 0.5;
  }
  return s;
}

// Henyey-Greenstein phase function.
float hg(float c, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5));
}

// Blackbody colour (linear RGB, unit-ish brightness) for 1000K..40000K.
vec3 blackbody(float kelvin) {
  float t = clamp(kelvin, 1000.0, 40000.0) / 100.0;
  vec3 c;
  c.r = t <= 66.0 ? 1.0 : saturate(1.292936186 * pow(t - 60.0, -0.1332047592));
  c.g = t <= 66.0
    ? saturate(0.39008157876 * log(t) - 0.63184144378)
    : saturate(1.129890861 * pow(t - 60.0, -0.0755148492));
  c.b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : saturate(0.54320678911 * log(t - 10.0) - 1.19625408914));
  return c * c;
}
