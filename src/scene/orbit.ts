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
 * Radii of the two circular orbits, 9.56 and 11.80 rs, taken from the two
 * framings. The camera drifts a few tenths of a radius about each as it holds
 * the shot, which is why the card's range reads a little differently.
 */
export const ARC_RADIUS = Math.hypot(...SHOTS.arc.pos);
export const LIMB_RADIUS = Math.hypot(...SHOTS.limb.pos);

/**
 * When the craft were deployed: the moment the site first went live at
 * deepspacelive.github.io. Their clocks have been falling behind ever since.
 */
export const DEPLOYED = Date.UTC(2026, 11, 6, 3, 40, 42);

/**
 * The hole is taken to weigh a hundred million suns, so its radius is about
 * two astronomical units. Its Hawking temperature, 6.17e-8 K divided by the
 * mass in suns, is then about 6e-16 K: colder than anything else in the
 * universe and radiated at wavelengths longer than the hole is wide. No
 * instrument on the craft could see it, which is why none claims to.
 */
export const HOLE_MASS_SUNS = 1e8;
export const HAWKING_KELVIN = 6.17e-8 / HOLE_MASS_SUNS;

/** Light takes this many seconds to cross one Schwarzschild radius of this hole: about 16 minutes. */
export const RS_SECONDS = 985.0 * (HOLE_MASS_SUNS / 1e8);

/** Far-away seconds since the craft were deployed. */
export const missionSeconds = (): number => Math.max(0, (Date.now() - DEPLOYED) / 1000);

/**
 * How fast each craft goes round, in radians per far-away second. The two on
 * circular orbits follow from their radii; the one on the stretched orbit
 * averages them. At this hole's size an orbit takes three to four days.
 */
export const CRAFT_RATE = {
  arc: orbitRate(ARC_RADIUS) / RS_SECONDS,
  limb: orbitRate(LIMB_RADIUS) / RS_SECONDS,
  tour: (orbitRate(ARC_RADIUS) + orbitRate(LIMB_RADIUS)) / 2 / RS_SECONDS,
} as const;

/** Where a craft is on its orbit at `seconds` after deployment, in radians. Nothing is sped up. */
/** The radius each craft's orbit is reckoned at; the stretched one by its mean. */
export const CRAFT_RADIUS = { arc: ARC_RADIUS, limb: LIMB_RADIUS, tour: (ARC_RADIUS + LIMB_RADIUS) / 2 } as const;

export const craftPhase = (craft: keyof typeof CRAFT_RATE, seconds: number): number => (CRAFT_RATE[craft] * seconds) % (2 * Math.PI);

const COMPANION_START = (-30 * Math.PI) / 180;

/**
 * Where SLV-1, on the inner orbit, is in the frame of SLV-2 on the outer one,
 * `seconds` after deployment. The inner orbit is the faster, so SLV-1 gains on
 * SLV-2 by about 1.4 degrees an hour: it comes up the dust lane from the far
 * side over three days, passes close by, pulls ahead out of the frame, and is
 * back about eleven days after it was last in the same place.
 */
export function companionPosition(seconds: number): Vec3 {
  const az = COMPANION_START + (CRAFT_RATE.arc - CRAFT_RATE.limb) * seconds;
  return [ARC_RADIUS * Math.cos(az), 0.45, ARC_RADIUS * Math.sin(az)];
}

// A star in orbit round the hole, closer in than the craft. A star like the
// sun survives here (the hole would only pull one apart inside about 1.1 rs),
// but at this hole's size it is 0.4 of a pixel across: a point, and by far
// the brightest thing in the sky, since it shines by itself.
const STAR_RADIUS = 6.78;
const STAR_TILT = Math.asin(2 / STAR_RADIUS); // its orbit is tilted about 17 degrees to the disk
const STAR_NODE = (-76.6 * Math.PI) / 180;
const STAR_START = Math.PI / 2;
/** Radians per far-away second: one orbit in about 43 hours, at 0.29 c. */
const STAR_RATE = orbitRate(STAR_RADIUS) / RS_SECONDS;

/**
 * Where the star is and which way it is going, `seconds` after deployment,
 * in the frame of a craft that has itself gone `framePhase` round the hole.
 */
export function starState(seconds: number, framePhase: number): { pos: Vec3; heading: Vec3; speed: number } {
  const t = STAR_START + STAR_RATE * seconds;
  const e1: Vec3 = [Math.cos(STAR_NODE), 0, Math.sin(STAR_NODE)];
  const e2: Vec3 = [-Math.sin(STAR_NODE) * Math.cos(STAR_TILT), Math.sin(STAR_TILT), Math.cos(STAR_NODE) * Math.cos(STAR_TILT)];
  const at = (a: number, b: number): Vec3 => [a * e1[0] + b * e2[0], a * e1[1] + b * e2[1], a * e1[2] + b * e2[2]];
  // Turn from the fixed sky's frame into the craft's: the inverse of the turn the sky lookup makes.
  const c = Math.cos(framePhase);
  const s = Math.sin(framePhase);
  const turn = (v: Vec3): Vec3 => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
  const p = at(Math.cos(t), Math.sin(t));
  return {
    pos: turn([p[0] * STAR_RADIUS, p[1] * STAR_RADIUS, p[2] * STAR_RADIUS]),
    heading: turn(at(-Math.sin(t), Math.cos(t))),
    speed: orbitSpeed(STAR_RADIUS),
  };
}

/**
 * Cinder: a small rocky body sharing SLV-2's orbit. It is not in orbit round
 * the craft: the hole lets a body hold on to things only within ten to twelve
 * of its own radii, and from there it would fill a third of the frame. It
 * goes round the hole on almost the same orbit instead, which from the craft
 * looks like a slow loop round it once per orbit, the craft staying outside
 * the body's reach (a quasi-satellite orbit). At about seventy radii off it
 * shows a disc under a degree across.
 */
export function rockView(seconds: number): { dir: Vec3; radius: number } {
  const a = CRAFT_RATE.limb * seconds;
  // The loop is twice as long along the orbit as across it.
  const az = (11 + 3 * Math.sin(a)) * (Math.PI / 180);
  const el = (8.5 + 1.2 * Math.cos(a)) * (Math.PI / 180);
  const dir: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  return { dir, radius: 0.014 / (1 + 0.15 * Math.cos(a)) };
}
