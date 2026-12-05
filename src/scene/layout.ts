export type Vec3 = [number, number, number];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export interface Basis {
  right: Vec3;
  up: Vec3;
  forward: Vec3;
}

export function lookAt(pos: Vec3, target: Vec3, roll = 0): Basis {
  const forward = normalize(sub(target, pos));
  let right = normalize(cross(forward, [0, 1, 0]));
  let up = cross(right, forward);
  if (roll !== 0) {
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    const r = add(scale(right, c), scale(up, s));
    up = add(scale(up, c), scale(right, -s));
    right = r;
  }
  return { right, up, forward };
}

// World units: black hole Schwarzschild radius = 1, black hole at the origin.
export const CAM_POS: Vec3 = [0, 3.8, 48];
export const CAM_TARGET: Vec3 = [-2, 0, 0];
export interface Shot {
  pos: Vec3;
  target: Vec3;
  roll: number;
  /** Field-of-view divisor: > 1 is a longer lens. */
  zoom: number;
  /** Scale of the idle camera drift; tight shots need far less of it. */
  sway: number;
  /** Sky exposure: shots exposed for the bright inner disk let the stars fall away. */
  sky: number;
}

export const SHOTS = {
  /** Establishing shot: the whole disk, small in a field of stars. */
  wide: { pos: CAM_POS, target: CAM_TARGET, roll: 0, zoom: 1, sway: 1, sky: 1 },
  /** The whole disk from just above its plane, slightly off-axis. */
  close: { pos: [6, 4.4, 20], target: [-1.2, -0.7, 0], roll: -0.09, zoom: 1, sway: 0.4, sky: 0.8 },
  /** Low inside the disk: the lensed arc fills the frame to its top edge, with the swirling dust deck across the bottom third. */
  arc: { pos: [3.2, 0.34, 9.0], target: [1.9, 0.8, 0], roll: 0.07, zoom: 1.38, sway: 0.1, sky: 0.6 },
  /** Low over the disk with the hole cut by the frame edge and the dust lane running diagonally. */
  limb: { pos: [6.2, 0.95, 10], target: [5.5, 0.6, 0], roll: 0.24, zoom: 1.35, sway: 0.05, sky: 0.25 },
} satisfies Record<string, Shot>;

export type ShotName = keyof typeof SHOTS;

export const FOV_Y = (50 * Math.PI) / 180;

/** A small moon just above the disk, placed for the `limb` shot. */
export const MOON = { pos: [6.3, 2.0, 1.5] as Vec3, radius: 0.12 };
