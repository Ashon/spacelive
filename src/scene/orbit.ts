// The craft do not hover: nothing with thrusters like theirs could. Each one is
// in orbit, and the picture is drawn in its own co-moving frame, so the hole
// and the disk keep their place while the sky turns slowly behind them.
//
import { SHOTS, type Vec3 } from './layout';

// Units: the hole's Schwarzschild radius rs = 1 and c = 1, so GM = 1/2.

/** Angular rate of a circular orbit at radius r, in radians per rs/c of far-away time. */
export const orbitRate = (r: number): number => Math.sqrt(0.5 / (r * r * r));

/** Orbital speed as a static observer at that radius measures it, as a fraction of c. */
export const orbitSpeed = (r: number): number => Math.sqrt(0.5 / Math.max(r - 1, 1e-3));

/** Far-away time for one orbit, in rs/c. */
export const orbitPeriod = (r: number): number => (2 * Math.PI) / orbitRate(r);

/** How fast a clock in circular orbit runs against one far away: sqrt(1 - 3 rs / 2r). */
export const clockRate = (r: number): number => Math.sqrt(Math.max(0, 1 - 1.5 / r));

/**
 * How much far-away time one second of animation stands for, in rs/c. The
 * disk's motion was tuned by eye, not derived, so this is a choice: it puts
 * one orbit at 12 rs at about ten minutes of animation time.
 */
export const TIME_SCALE = 0.588;

/**
 * When the craft were deployed: the moment the site first went live at
 * deepspacelive.github.io. Their clocks have been falling behind ever since.
 */
export const DEPLOYED = Date.UTC(2026, 11, 6, 3, 40, 42);

/** Radii of the two circular orbits, taken from the two framings. */
export const ARC_RADIUS = Math.hypot(...SHOTS.arc.pos);
export const LIMB_RADIUS = Math.hypot(...SHOTS.limb.pos);
const COMPANION_START = (40 * Math.PI) / 180;

/**
 * Where SLV-1, on the inner orbit, is in the frame of SLV-2 on the outer one,
 * at animation time t. The inner orbit is the faster, so SLV-1 comes up the
 * dust lane from the far side, passes close by and pulls ahead out of the
 * frame, then laps round again. It starts already in view.
 */
export function companionPosition(t: number): Vec3 {
  const az = COMPANION_START + (orbitRate(ARC_RADIUS) - orbitRate(LIMB_RADIUS)) * TIME_SCALE * t;
  return [ARC_RADIUS * Math.cos(az), 0.45, ARC_RADIUS * Math.sin(az)];
}

/**
 * The hole is taken to weigh a hundred million suns, so its radius is about
 * two astronomical units. Its Hawking temperature, 6.17e-8 K divided by the
 * mass in suns, is then about 6e-16 K: colder than anything else in the
 * universe and radiated at wavelengths longer than the hole is wide. No
 * instrument on the craft could see it, which is why none claims to.
 */
export const HOLE_MASS_SUNS = 1e8;
export const HAWKING_KELVIN = 6.17e-8 / HOLE_MASS_SUNS;
