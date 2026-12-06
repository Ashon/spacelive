import GUI from 'lil-gui';
import { DEFAULTS, THEMES, type Config } from './config';

/** Query-string name for each setting that loadConfig() reads back. */
const PARAM: Partial<Record<keyof Config, string>> = {
  quality: 'quality', theme: 'theme', seed: 'seed', shot: 'shot', fps: 'fps', exposure: 'exposure',
  speed: 'speed', doppler: 'doppler', flare: 'flare', horizonGlow: 'glow', shadowHold: 'shadow',
  sound: 'sound', scopes: 'scopes', volume: 'volume', dof: 'dof', grain: 'grain', chroma: 'chroma', dustDetail: 'dust', hdr: 'hdr', hdrPeak: 'hdrpeak', parallax: 'parallax', debug: 'debug', probe: 'probe',
};

/** Builds a shareable URL holding every setting that differs from its default. */
function settingsUrl(cfg: Config): string {
  const q = new URLSearchParams();
  for (const [key, name] of Object.entries(PARAM) as [keyof Config, string][]) {
    const v = cfg[key];
    if (v === DEFAULTS[key]) continue;
    q.set(name, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const qs = q.toString();
  return location.origin + location.pathname + (qs ? `?${qs}` : '');
}

/**
 * Live control panel (lil-gui), docked top-right. Most settings are read by
 * the renderer every frame; the ones that change shaders or the baked sky
 * call `rebuild`. Press H to hide or show it; 1 / 2 / 0 pick arc, limb or the tour.
 */
export function createControls(
  cfg: Config,
  rebuild: () => void,
  soundChanged: () => void,
  panelToggled: (visible: boolean) => void,
): GUI {
  const gui = new GUI({ title: 'Controls' });
  Object.assign(gui.domElement.style, { right: '12px', left: 'auto', top: '12px' });

  const camera = gui.addFolder('Camera');
  camera.add(cfg, 'shot', ['tour', 'arc', 'limb']).name('shot');
  camera.add(cfg, 'speed', 0, 5, 0.05).name('animation speed');
  camera.add(cfg, 'parallax').name('pointer parallax');
  camera.add(cfg, 'probe').name('observer card').onChange(soundChanged);

  const disk = gui.addFolder('Black hole');
  disk.add(cfg, 'doppler', 0, 1, 0.01).name('doppler asymmetry');
  disk.add(cfg, 'horizonGlow', 0, 5, 0.05).name('rim glow');
  disk.add(cfg, 'dustDetail', 0.3, 2, 0.01).name('dust smoothing');

  const lens = gui.addFolder('Lens');
  lens.add(cfg, 'exposure', 0.2, 4, 0.01);
  lens.add(cfg, 'flare', 0, 3, 0.01).name('flare');
  lens.add(cfg, 'shadowHold', 0, 1, 0.01).name('keep flare off shadow');
  lens.add(cfg, 'dof', 0, 3, 0.01).name('near-dust blur');
  lens.add(cfg, 'grain', 0, 3, 0.01).name('film grain');
  lens.add(cfg, 'chroma', 0, 4, 0.01).name('chromatic aberration');
  lens.add(cfg, 'hdrPeak', 1, 16, 0.1).name('HDR peak');

  const sound = gui.addFolder('Sound');
  sound.add(cfg, 'sound').name('ambience').onChange(soundChanged);
  sound.add(cfg, 'volume', 0, 1, 0.01).onChange(soundChanged);
  sound.add(cfg, 'scopes').name('spectrogram + phase').onChange(soundChanged);

  const render = gui.addFolder('Rendering');
  render.add(cfg, 'quality', ['auto', 'low', 'medium', 'high', 'ultra']).onChange(rebuild);
  render.add(cfg, 'theme', Object.keys(THEMES)).onChange(rebuild);
  render.add(cfg, 'seed', 0, 999, 1).name('nebula seed').onFinishChange(rebuild);
  render.add(cfg, 'hdr', ['auto', 'on', 'off']).name('HDR output').onChange(rebuild);
  render.add(cfg, 'fps', 0, 144, 1).name('fps cap (0 = display)');
  render.add(cfg, 'debug').name('stats').onChange(soundChanged);

  const actions = {
    copyUrl: () => void navigator.clipboard?.writeText(settingsUrl(cfg)),
    reset: () => {
      const rebuildNeeded = (['quality', 'theme', 'seed', 'hdr'] as const).some((k) => cfg[k] !== DEFAULTS[k]);
      for (const key of Object.keys(PARAM) as (keyof Config)[]) (cfg as unknown as Record<string, unknown>)[key] = DEFAULTS[key];
      gui.controllersRecursive().forEach((c) => c.updateDisplay());
      if (rebuildNeeded) rebuild();
      soundChanged();
    },
  };
  gui.add(actions, 'copyUrl').name('Copy settings URL');
  gui.add(actions, 'reset').name('Reset to defaults');

  if (!import.meta.env.DEV) {
    // Outside development the panel must not sit on a wallpaper: it starts
    // folded, and is only visible for a few seconds after the pointer moves.
    gui.close();
    const el = gui.domElement;
    el.style.transition = 'opacity 0.6s';
    let timer = 0;
    const wake = () => {
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (el.matches(':hover') || el.contains(document.activeElement)) return wake();
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      }, 3500);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    wake();
  }

  window.addEventListener('keydown', (e) => {
    // 1 and 2 pick a framing, 0 returns to the tour.
    const shot = ({ '1': 'arc', '2': 'limb', '0': 'tour' } as const)[e.key as '0' | '1' | '2'];
    if (shot && !(e.target instanceof HTMLInputElement)) {
      cfg.shot = shot;
      gui.controllersRecursive().forEach((c) => c.updateDisplay());
    }
    if (e.key === 'h' || e.key === 'H') {
      gui.show(gui._hidden);
      panelToggled(!gui._hidden);
    }
  });
  return gui;
}
