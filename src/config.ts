export type QualityName = 'low' | 'medium' | 'high' | 'ultra';

export interface QualityPreset {
  /** Backbuffer pixel cap (post-processing runs at this size). */
  maxCanvasPx: number;
  /** Scene pass pixel cap; dynamic resolution scales below it. */
  maxScenePx: number;
  cubeSize: number;
  nebulaSteps: number;
  bhSteps: number;
  /** Volume samples per integration step inside the accretion disk slab. */
  diskSamples: number;
  /** Volume samples allowed per integration step; near-camera dust uses the most. */
  diskMaxSamples: number;
  /** Finest spacing between dust samples, right in front of the camera (world units). */
  diskNearSpacing: number;
  /** Octaves of dust detail, from cloud-sized lumps down to grit. */
  diskClumpOctaves: number;
  diskOctaves: number;
  starLayers: number;
  bloomMips: number;
}

export const PRESETS: Record<QualityName, QualityPreset> = {
  low: {
    maxCanvasPx: 2.1e6, maxScenePx: 0.95e6, cubeSize: 512, nebulaSteps: 28,
    bhSteps: 84, diskSamples: 1, diskMaxSamples: 10, diskNearSpacing: 0.07, diskClumpOctaves: 3, diskOctaves: 3, starLayers: 2, bloomMips: 5,
  },
  medium: {
    maxCanvasPx: 3.7e6, maxScenePx: 2.1e6, cubeSize: 1024, nebulaSteps: 36,
    bhSteps: 118, diskSamples: 2, diskMaxSamples: 20, diskNearSpacing: 0.045, diskClumpOctaves: 4, diskOctaves: 4, starLayers: 3, bloomMips: 6,
  },
  high: {
    maxCanvasPx: 8.3e6, maxScenePx: 3.7e6, cubeSize: 1024, nebulaSteps: 44,
    bhSteps: 156, diskSamples: 2, diskMaxSamples: 40, diskNearSpacing: 0.03, diskClumpOctaves: 5, diskOctaves: 4, starLayers: 3, bloomMips: 6,
  },
  ultra: {
    maxCanvasPx: 14.8e6, maxScenePx: 8.3e6, cubeSize: 2048, nebulaSteps: 56,
    bhSteps: 224, diskSamples: 3, diskMaxSamples: 64, diskNearSpacing: 0.018, diskClumpOctaves: 6, diskOctaves: 5, starLayers: 3, bloomMips: 7,
  },
};

export interface Theme {
  nebulaA: [number, number, number];
  nebulaB: [number, number, number];
  nebulaCore: [number, number, number];
  accent: [number, number, number];
}

export const THEMES: Record<string, Theme> = {
  abyss: { nebulaA: [0.02, 0.26, 0.50], nebulaB: [0.52, 0.06, 0.30], nebulaCore: [1.0, 0.55, 0.28], accent: [0.15, 0.95, 0.80] },
  orchid: { nebulaA: [0.34, 0.10, 0.60], nebulaB: [0.08, 0.22, 0.62], nebulaCore: [1.0, 0.42, 0.62], accent: [0.85, 0.35, 1.0] },
  ember: { nebulaA: [0.55, 0.14, 0.05], nebulaB: [0.10, 0.20, 0.40], nebulaCore: [1.0, 0.75, 0.40], accent: [1.0, 0.45, 0.12] },
};

export interface Config {
  quality: QualityName | 'auto';
  theme: string;
  seed: number;
  /** Frame-rate cap; 0 follows the display. */
  fps: number;
  exposure: number;
  /** Animation speed multiplier. */
  speed: number;
  /** Fixed scene scale (0..1]; 0 enables dynamic resolution. */
  scale: number;
  parallax: boolean;
  /** Doppler/redshift asymmetry of the disk: 0 = film look, 1 = physically lopsided. */
  doppler: number;
  /** Strength of lens flare (veiling glow, streak, ghosts); 0 disables it. */
  flare: number;
  /** Strength of the faint cold rim around the shadow (artistic, not physical). */
  horizonGlow: number;
  /** How much lens flare is kept out of the black hole's shadow: 0 = physical lens, 1 = pure black. */
  shadowHold: number;
  /** Dust detail filter: lower is crisper but shimmers as the dust moves, higher is smoother and steadier. */
  dustDetail: number;
  /** Film grain strength; it changes every frame, so high values read as a faint tremble on dark, smooth areas. */
  grain: number;
  /** Lateral chromatic aberration: colour fringing that grows towards the frame edges; 0 disables it. */
  chroma: number;
  /** Depth-of-field blur on dust right in front of the camera; 0 disables it. */
  dof: number;
  /** Background ambience synthesised by the built-in Loopromeda engine. */
  sound: boolean;
  /** Ambience volume, 0..1. */
  volume: number;
  /** Spectrogram and stereo phase scope of the ambience, in a small panel bottom-left. */
  scopes: boolean;
  /** HDR display output: `auto` uses it when the browser and the display support it. */
  hdr: 'auto' | 'on' | 'off';
  /** Brightest HDR highlight, as a multiple of SDR white. */
  hdrPeak: number;
  debug: boolean;
  /** Show the control panel. On by default while developing, off in a built wallpaper. */
  ui: boolean;
  /** Start time in seconds, for reproducible captures. */
  time: number;
  /** Freeze animation at `time`. */
  still: boolean;
  /** Bake the whole nebula in the first frame instead of time-slicing it. */
  syncBake: boolean;
  /** Camera move: slow tour between the wide and close shots, or hold one of them. */
  shot: 'tour' | 'wide' | 'close' | 'arc' | 'limb';
  /** Dev capture aids: aim the camera at a subject and narrow the field of view. */
  look: '' | 'hole' | 'moon';
  zoom: number;
  /** Dev: do not run by itself; a recorder steps one 60 fps frame at a time (`__spaceliveStep`). */
  capture: boolean;
  /** Dev: fixed dust-lattice phase (0..1) for a `still` frame, to measure frame-to-frame variation. */
  phase: number;
}

export const DEFAULTS: Config = {
  quality: 'auto',
  theme: 'abyss',
  seed: 7,
  fps: 0,
  exposure: 1,
  speed: 1,
  scale: 0,
  parallax: false,
  doppler: 0.65,
  flare: 1,
  horizonGlow: 1,
  shadowHold: 0,
  dof: 1,
  grain: 0.35,
  chroma: 1,
  dustDetail: 0.85,
  sound: true,
  volume: 0.6,
  scopes: true,
  hdr: 'auto',
  hdrPeak: 5,
  debug: false,
  ui: import.meta.env.DEV,
  time: 0,
  still: false,
  syncBake: false,
  shot: 'tour',
  look: '',
  zoom: 1,
  capture: false,
  phase: 0,
};

const QUALITIES = ['auto', 'low', 'medium', 'high', 'ultra'];

function num(v: string | null, fallback: number, min: number, max: number): number {
  if (v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Reads overrides from the query string, e.g. `?quality=high&fps=30&theme=orchid`. */
export function loadConfig(search = location.search): Config {
  const q = new URLSearchParams(search);
  const flag = (k: string, d: boolean) => (q.has(k) ? q.get(k) !== '0' && q.get(k) !== 'false' : d);
  const quality = q.get('quality') ?? '';
  const theme = q.get('theme') ?? '';
  return {
    quality: (QUALITIES.includes(quality) ? quality : DEFAULTS.quality) as Config['quality'],
    theme: theme in THEMES ? theme : DEFAULTS.theme,
    seed: num(q.get('seed'), DEFAULTS.seed, 0, 1e9),
    fps: num(q.get('fps'), DEFAULTS.fps, 0, 240),
    exposure: num(q.get('exposure'), DEFAULTS.exposure, 0.1, 8),
    speed: num(q.get('speed'), DEFAULTS.speed, 0, 20),
    scale: num(q.get('scale'), DEFAULTS.scale, 0, 1),
    parallax: flag('parallax', DEFAULTS.parallax),
    doppler: num(q.get('doppler'), DEFAULTS.doppler, 0, 1),
    flare: num(q.get('flare'), DEFAULTS.flare, 0, 3),
    horizonGlow: num(q.get('glow'), DEFAULTS.horizonGlow, 0, 5),
    shadowHold: num(q.get('shadow'), DEFAULTS.shadowHold, 0, 1),
    dof: num(q.get('dof'), DEFAULTS.dof, 0, 3),
    grain: num(q.get('grain'), DEFAULTS.grain, 0, 3),
    chroma: num(q.get('chroma'), DEFAULTS.chroma, 0, 4),
    dustDetail: num(q.get('dust'), DEFAULTS.dustDetail, 0.3, 2),
    sound: flag('sound', DEFAULTS.sound),
    volume: num(q.get('volume'), DEFAULTS.volume, 0, 1),
    scopes: flag('scopes', DEFAULTS.scopes),
    hdr: (['auto', 'on', 'off'].includes(q.get('hdr') ?? '') ? q.get('hdr') : DEFAULTS.hdr) as Config['hdr'],
    hdrPeak: num(q.get('hdrpeak'), DEFAULTS.hdrPeak, 1, 16),
    debug: flag('debug', DEFAULTS.debug),
    ui: flag('ui', DEFAULTS.ui),
    time: num(q.get('t'), DEFAULTS.time, 0, 1e7),
    still: flag('still', DEFAULTS.still),
    syncBake: flag('syncbake', DEFAULTS.syncBake),
    shot: (['tour', 'wide', 'close', 'arc', 'limb'].includes(q.get('shot') ?? '') ? q.get('shot') : DEFAULTS.shot) as Config['shot'],
    look: (['hole', 'moon'].includes(q.get('look') ?? '') ? q.get('look') : '') as Config['look'],
    zoom: num(q.get('zoom'), DEFAULTS.zoom, 0.2, 40),
    capture: flag('capture', DEFAULTS.capture),
    phase: num(q.get('phase'), DEFAULTS.phase, 0, 1),
  };
}

/** Picks a preset from the GPU name; dynamic resolution absorbs the remaining variance. */
export function resolveQuality(cfg: Config, gl: WebGL2RenderingContext): QualityName {
  if (cfg.quality !== 'auto') return cfg.quality;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (mobile) return 'low';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  if (/SwiftShader|llvmpipe|Software/i.test(name)) return 'low';
  if (/Apple M\d|RTX|Radeon RX|Radeon Pro|Arc\(TM\) A|GTX 1[06-9]|GTX 16/i.test(name)) return 'high';
  return 'medium';
}
