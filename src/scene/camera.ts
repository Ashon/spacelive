import { add, FOV_Y, lookAt, SHOTS, type Shot, type ShotName, type Vec3 } from './layout';

export interface CameraState {
  pos: Vec3;
  /** Column-major mat3: right, up, forward. */
  mat: Float32Array;
  tanFov: number;
  skyGain: number;
}

export type ShotMode = 'tour' | ShotName;
export type Look = '' | 'hole' | 'star';

const mat = new Float32Array(9);

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Tour timeline: hold each shot, then dolly to the next; loops back to the first.
const TOUR: { shot: ShotName; hold: number }[] = [
  { shot: 'arc', hold: 90 },
  { shot: 'limb', hold: 90 },
];
const TRAVEL = 36;
const TOUR_LENGTH = TOUR.reduce((s, k) => s + k.hold + TRAVEL, 0);

function blendShots(a: Shot, b: Shot, t: number): Shot {
  return {
    pos: mix(a.pos, b.pos, t),
    target: mix(a.target, b.target, t),
    roll: lerp(a.roll, b.roll, t),
    // Interpolate focal length geometrically so the zoom rate looks constant.
    zoom: a.zoom * Math.pow(b.zoom / a.zoom, t),
    sway: lerp(a.sway, b.sway, t),
    sky: lerp(a.sky, b.sky, t),
  };
}

function currentShot(t: number, mode: ShotMode): Shot {
  if (mode !== 'tour') return SHOTS[mode];
  let u = ((t % TOUR_LENGTH) + TOUR_LENGTH) % TOUR_LENGTH;
  for (let i = 0; i < TOUR.length; i++) {
    const from = SHOTS[TOUR[i].shot];
    if (u < TOUR[i].hold) return from;
    u -= TOUR[i].hold;
    if (u < TRAVEL) return blendShots(from, SHOTS[TOUR[(i + 1) % TOUR.length].shot], smooth(u / TRAVEL));
    u -= TRAVEL;
  }
  return SHOTS.arc;
}

/** Distance from the hole of the craft that flies `mode`, without the idle drift. */
export function stationRange(t: number, mode: ShotMode): number {
  const [x, y, z] = currentShot(t, mode).pos;
  return Math.hypot(x, y, z);
}

/** Where the tour is: holding `from`, or `progress` of the way to `to`. */
export function tourPhase(t: number, mode: ShotMode): { from: ShotName; to: ShotName | null; progress: number } {
  if (mode !== 'tour') return { from: mode, to: null, progress: 0 };
  let u = ((t % TOUR_LENGTH) + TOUR_LENGTH) % TOUR_LENGTH;
  for (let i = 0; i < TOUR.length; i++) {
    if (u < TOUR[i].hold) return { from: TOUR[i].shot, to: null, progress: 0 };
    u -= TOUR[i].hold;
    if (u < TRAVEL) return { from: TOUR[i].shot, to: TOUR[(i + 1) % TOUR.length].shot, progress: smooth(u / TRAVEL) };
    u -= TRAVEL;
  }
  return { from: 'arc', to: null, progress: 0 };
}

/**
 * Slow handheld-style drift around the current shot, plus pointer parallax.
 * Incommensurate frequencies keep the motion from visibly looping.
 */
export function computeCamera(
  t: number,
  pointerX: number,
  pointerY: number,
  aspect: number,
  mode: ShotMode = 'tour',
  look: Look = '',
  zoom = 1,
  star?: Vec3,
): CameraState {
  const shot = currentShot(t, mode);
  const sway = shot.sway;
  const pos = add(shot.pos, [
    (Math.sin(t * 0.021) * 3.2 + Math.sin(t * 0.0083 + 1.3) * 1.6 + pointerX * 1.4) * sway,
    (Math.sin(t * 0.017 + 0.7) * 1.1 + pointerY * 0.9) * sway,
    Math.cos(t * 0.013) * 2.4 * sway,
  ]);
  let target = add(shot.target, [
    (Math.sin(t * 0.011 + 2.0) * 1.2 + pointerX * 1.5) * sway,
    (Math.sin(t * 0.009) * 0.6 + pointerY * 1.0) * sway,
    0,
  ]);
  if (look === 'star' && star) target = star;
  else if (look === 'hole') target = [0, 0, 0];
  const b = lookAt(pos, target, Math.sin(t * 0.007) * 0.02 * Math.min(1, sway * 3) + shot.roll);
  mat.set([...b.right, ...b.up, ...b.forward]);

  // Hold the horizontal field of view on narrow (portrait) screens so the
  // composition is cropped less aggressively.
  let tanFov = Math.tan(FOV_Y / 2);
  if (aspect < 1.5) tanFov *= Math.min(2.2, 1.5 / aspect);
  return { pos, mat, tanFov: tanFov / (zoom * shot.zoom), skyGain: shot.sky };
}
