# DeepSpaceLive

A procedural, cinematic 3D space live wallpaper. Everything on screen is generated
in shaders — no textures, models or runtime dependencies — and the build is a single
self-contained `index.html` (~290 kB) that any web-wallpaper host can load.

Live: https://deepspacelive.github.io/

- **Black hole** — photon paths integrated through a Schwarzschild field, so the
  accretion disk and the sky behind it are gravitationally lensed. The disk is a
  volumetric slab: hot inner gas that glows, and outer dust that is lit by that core,
  with billowing clumps that catch the light and shadow each other. Doppler beaming,
  gravitational redshift, spiral density waves, and a small moon traced through the
  same bent rays.
- **Volumetric nebula** — ray-marched with self-shadowed in-scattering and dust absorption.
- **Film post chain** — HDR, multi-scale bloom, anamorphic streak, chromatic
  aberration, vignette, ACES tonemap, grain.

## Run

```sh
npm install
npm run dev      # develop with hot reload
npm run build    # typecheck + bundle to dist/index.html
```

Open `dist/index.html` directly, or point a wallpaper host at the `dist` folder:

| Host | How |
| --- | --- |
| Wallpaper Engine | Editor → *Create Wallpaper* → pick `dist/index.html` (`project.json` is included) |
| Lively Wallpaper | Drag `dist/index.html` onto Lively |
| Plash (macOS) | Add `dist/index.html` as a local website |

## Options

Set through the host's property panel or the query string, e.g. `index.html?quality=high&fps=30`.

| Param | Default | Meaning |
| --- | --- | --- |
| `quality` | `ultra` | `low` / `medium` / `high` / `ultra`, or `auto` to pick from the GPU name |
| `theme` | `abyss` | `abyss` / `orchid` / `ember`: the nebula's colours. The panels are always amber |
| `seed` | `0` | Nebula layout |
| `fps` | `70` | Frame cap; `0` follows the display |
| `exposure` | `3.67` | Overall brightness |
| `speed` | `0.15` | Animation speed multiplier |
| `scale` | `0` | Fixed scene render scale (0–1]; `0` = dynamic resolution |
| `shot` | `limb` | `arc` / `limb` hold a framing; `tour` slowly dollies between the two |
| `parallax` | `0` | Camera reacts to the pointer |
| `doppler` | `0.67` | Doppler/redshift asymmetry of the disk: `0` = film look (symmetric), `1` = fully physical |
| `flare` | `0.9` | Lens flare strength (veiling glow, anamorphic streak, ghosts); `0` disables |
| `glow` | `0.45` | Faint cold rim at the photon sphere (artistic, not physical); `0` disables |
| `shadow` | `0.07` | Lens flare kept out of the hole's shadow: `0` = physical lens, `1` = pure black |
| `dust` | `0.41` | Dust detail filter: lower is crisper but shimmers in motion, higher is smoother and steadier |
| `grain` | `2.34` | Film grain strength; `0` disables |
| `chroma` | `2.68` | Chromatic aberration (colour fringing towards the frame edges); `0` disables |
| `dof` | `0` | Depth-of-field blur on dust right in front of the camera; `0` disables |
| `sound` | `1` | Background ambience (starts after the first click or key press, as browsers require) |
| `scopes` | `1` | Spectrogram and stereo phase scope of the ambience, in a small panel bottom-left |
| `volume` | `0.6` | Ambience volume, 0–1 |
| `hdr` | `auto` | HDR display output: `auto` / `on` / `off` (see below) |
| `hdrpeak` | `11.6` | Brightest HDR highlight as a multiple of SDR white |
| `ui` | `1` | Control panel, top-right. In a build it starts folded and fades out while the pointer is still. `H` hides it; `1` / `2` / `0` pick arc, limb or the tour |
| `debug` | `0` | HUD: fps, GPU ms, render scale |

Capture aids: `t=<sec>` start time, `still=1` freeze, `syncbake=1` bake the nebula in one
frame, `look=hole|moon` + `zoom=<n>` to frame a subject.

## HDR output

Rendering is always HDR internally (half-float buffers, filmic tonemap). On an HDR
display the final image can also be *shown* in HDR: the backbuffer becomes `RGBA16F`
with extended tone mapping, and highlights such as the inner disk, photon ring and
bright stars rise above SDR white while shadows and midtones keep the SDR grade.

This needs the WebGL `drawingBufferStorage` + `drawingBufferToneMapping` APIs. In
Chrome 158 the second one is still behind
`chrome://flags/#enable-experimental-web-platform-features`; without it (and in hosts
that lack the API) the wallpaper falls back to SDR automatically. The debug HUD shows
`HDR out` or `SDR out`.

## Sound

The background ambience is synthesised live, not played from a recording. The audio
engine of [Loopromeda](https://github.com/loopromeda/loopromeda.github.io) (a browser
synthesizer by the same author, MIT) runs in an AudioWorklet and plays a Loopromeda project,
`audio/jupiter.loopromeda.json`: low sine tones, a slowly swelling rumble and narrow
flickering noise bands under a long reverb, in the manner of the "Jupiter sounds" made
from Voyager's plasma-wave recordings. Its levels were set by measuring such a
recording (band energy, loudness, stereo width) and matching the synth's offline render
to it; no recorded audio is included.

```sh
npm run audio   # needs the Loopromeda repository next to this one (or $LOOPROMEDA)
```

regenerates the project file from `scripts/audio/jupiter.mjs`, converts it to the
engine's messages (`src/audio/jupiter.session.json`) and bundles the engine
(`src/audio/loopromeda-processor.js`). Both outputs are committed, so a normal build
does not need Loopromeda. The project file also opens in Loopromeda itself.

## How it stays fast

- **Baked sky.** The volumetric nebula march is the most expensive thing in the
  project, and the nebula is effectively at infinity. It is rendered once into an HDR
  cubemap (time-sliced into tiles so start-up never stalls); the realtime pass then
  needs a single fetch along the lensed ray.
- **Work follows the ray.** Integration steps grow with distance from the hole, the
  disk is only sampled where a step actually crosses its slab, and a ray stops as
  soon as the dust in front of it is opaque.
- **Dynamic resolution.** The scene pass scales along a fixed ladder to hold the
  frame budget (GPU timer queries when available, missed-frame detection otherwise),
  while post-processing and grain stay at display resolution.
- **Resolution-independent stars.** Stars are hashed per sky cell and drawn through
  the inverse screen-space Jacobian, so they stay sharp points at any render scale and
  under lensing, with no star texture.
- **Baked noise for the disk.** The disk volume samples a tileable 3D gradient-noise
  texture (one fetch per octave instead of eight hashes). Octaves are faded by the
  sample spacing and by the pixel's grazing-angle footprint, so lensed arcs do not
  alias; the vertical falloff is integrated analytically; each octave orbits rigidly
  at its own rate, so the field never winds up and needs no cross-faded second copy.
- **Second-order geodesics.** Leapfrog integration keeps neighbouring pixels on the
  same bent path at the same step budget, which removes stair-steps on lensed edges.
- **Cheap post.** Bloom is a 13-tap/tent mip chain in packed `R11F_G11F_B10F`.
- Rendering pauses while the page is hidden or the host reports it paused.

## Layout

```
src/main.ts              frame loop, input, wallpaper-host hooks
src/config.ts            presets, themes, query-string options
src/render/renderer.ts   pass orchestration
src/render/nebula.ts     cubemap baker
src/audio/                ambience player and the bundled synth engine
src/render/noiseTexture.ts  baked 3D noise for the disk
src/render/dynres.ts     dynamic resolution controller
src/scene/               camera and object placement
src/shaders/             GLSL (scene, nebula bake, bloom, streak, composite)
```

## Licence

© 2026 ashon. All rights reserved; see [LICENSE](LICENSE). Bundled software and its licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
