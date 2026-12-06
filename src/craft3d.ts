/**
 * The craft as a line drawing that can be turned by hand.
 *
 * Craft axes, in metres: f forward (toward the hole), l to the side, u up.
 * The sheet lies in the l-u plane at f = 0 and the hull runs through its
 * centre, which is what makes hidden lines cheap: the sheet splits the craft
 * into a forward half and an aft half, so whichever half faces away is drawn
 * first, then the sheet, then the half that faces the viewer. Within a half
 * the hull is a convex prism, drawn after whatever lies behind the axis and
 * before whatever lies in front of it.
 */

type V3 = [number, number, number]; // f, l, u
type P2 = [number, number];

const HUB = 1.54;
const COLLAR = 1.85;
const NOSE = 3.0;
const AFT = -2.6;
const THICK = -0.22; // the sheet's back face
const NOSE_RING = NOSE - 0.35;
const MAST_COLLAR = -5.6;
const MAST_TIP = -6.5;

const rad = (deg: number): number => (deg * Math.PI) / 180;
const hex = (r: number, turn = 0): P2[] => [0, 1, 2, 3, 4, 5].map((i) => [r * Math.cos(rad(turn + 60 * i)), r * Math.sin(rad(turn + 60 * i))]);
const at = (f: number, p: P2): V3 => [f, p[0], p[1]];

const HULL = hex(HUB);
const OUTER = hex(7.0, 30);
const RIM = 7.0 * Math.cos(rad(30)); // centre to the middle of a rim edge

// The fold is a wrapping fold: the way a flat membrane goes round a hub
// without stretching (Guest and Pellegrino, 1992). It is worked out from the
// stowed state backwards. Stowed, the sheet lies against the hull's six sides,
// so unrolling those sides gives a flat strip in which the sheet is simply
// folded flat. Each side of the hull has a frame: x along the side, w outward.
const SIDE = HUB;                     // a regular hexagon's side equals its corner radius
const T30 = Math.tan(rad(30));
const T60 = Math.tan(rad(60));
/** Height of the stowed band. The deepest point of a panel lies 3.05 m from its side, so one cross-fold halves it. */
const BAND = 1.53;
const frame = (i: number): { o: P2; ex: P2; out: P2 } => {
  const th = rad(120 + 60 * i);
  return { o: HULL[((i % 6) + 6) % 6], ex: [Math.cos(th), Math.sin(th)], out: [Math.sin(th), -Math.cos(th)] };
};
const along = (p: P2, d: P2, t: number): P2 => [p[0] + d[0] * t, p[1] + d[1] * t];
/** Where a ray from p along d leaves the sheet. */
const toRim = (p: P2, d: P2): P2 => {
  let t = Infinity;
  for (let k = 0; k < 6; k++) {
    const n: P2 = [Math.cos(rad(60 * k)), Math.sin(rad(60 * k))];
    const nd = n[0] * d[0] + n[1] * d[1];
    if (nd > 1e-9) t = Math.min(t, (RIM - n[0] * p[0] - n[1] * p[1]) / nd);
  }
  return along(p, d, t);
};
// From every corner of the hull: one crease running on along the hull's side
// (a mountain), and one thirty degrees round from it (a valley). The valley
// carries one joint, where the two cross-folds that double the sheet back meet
// it at equal angles, like a ray off a mirror. Three folds one way and one
// the other at that joint, and opposite angles summing to a half turn, are
// what let it fold flat.
const MOUNTAIN: [P2, P2][] = [];
const VALLEY: [P2, P2][] = [];
for (let i = 0; i < 6; i++) {
  const { o, ex, out } = frame(i);
  const prev = frame(i - 1).ex;
  const valley: P2 = [ex[0] * Math.cos(rad(30)) + out[0] * 0.5, ex[1] * Math.cos(rad(30)) + out[1] * 0.5];
  const joint = along(o, valley, 2 * BAND);
  MOUNTAIN.push([along(o, ex, SIDE), toRim(along(o, ex, SIDE), ex)]);
  MOUNTAIN.push([joint, toRim(joint, ex)]);
  VALLEY.push([o, toRim(o, valley)]);
  VALLEY.push([joint, toRim(joint, prev)]);
}

/** Keeps the part of a polygon where n . p <= c. */
const clip = (poly: P2[], n: P2, c: number): P2[] => {
  const res: P2[] = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k];
    const b = poly[(k + 1) % poly.length];
    const da = n[0] * a[0] + n[1] * a[1] - c;
    const db = n[0] * b[0] + n[1] * b[1] - c;
    if (da <= 0) res.push(a);
    if (da * db < 0) res.push(along(a, [b[0] - a[0], b[1] - a[1]], da / (da - db)));
  }
  return res;
};

/** One flat piece of the stowed sheet, lying against one side of the hull. */
interface Piece {
  side: number;    // which side of the hull it lies against
  layer: number;   // how many layers lie between it and the hull
  pts: V3[];
}
const LAYERS = 12;       // layers in one thickness of the wound sheet, at most
const PITCH = 0.011;     // metres from one layer to the next: 3.6 m across the wound band
const PIECES: Piece[] = [];
for (let i = 0; i < 6; i++) {
  const { o, ex, out } = frame(i);
  // The sheet's outline in this side's frame.
  const rim = OUTER.map((p): P2 => [(p[0] - o[0]) * ex[0] + (p[1] - o[1]) * ex[1], (p[0] - o[0]) * out[0] + (p[1] - o[1]) * out[1]]);
  // The panel hangs from this side: the wedge between the side's own line and the valley.
  const panel = clip(clip(rim, [0, -1], 0), [-T30, 1], 0);
  // The pleat next to it is folded back over the panel, about the valley.
  const pleat = clip(clip(rim, [T30, -1], 0), [-T60, 1], 0).map(([x, w]): P2 => {
    const r = Math.hypot(x, w);
    const psi = rad(60) - Math.atan2(w, x);
    return [r * Math.cos(psi), r * Math.sin(psi)];
  });
  [panel, pleat].forEach((shape, kind) => {
    for (let level = 0; level < 2; level++) {
      const band = clip(clip(shape, [0, -1], -level * BAND), [0, 1], (level + 1) * BAND);
      for (let m = 0; m < 6; m++) {
        const part = clip(clip(band, [-1, 0], -m * SIDE), [1, 0], (m + 1) * SIDE);
        if (part.length < 3) continue;
        const side = (i + m) % 6;
        const f = frame(side);
        // Each side a panel passes, it rides over the panel and pleat rooted
        // there; the doubled-back half lies outside all of that, in reverse order.
        const inner = 2 * m + kind;
        const layer = level === 0 ? inner : 2 * LAYERS - 1 - inner;
        const off = 0.03 + PITCH * layer;
        PIECES.push({
          side,
          layer,
          pts: part.map(([x, w]): V3 => {
            const lu = along(along(f.o, f.ex, x - m * SIDE), f.out, off);
            return [level === 0 ? -w : w - 2 * BAND, lu[0], lu[1]];
          }),
        });
      }
    }
  });
}


/** The view the card's drawing uses: from ahead, above and to one side. */
const HOME = { yaw: rad(45), pitch: rad(35.26) };

export function createCraftView(): { canvas: HTMLCanvasElement; setStowed(stowed: boolean): void } {
  const canvas = document.createElement('canvas');
  canvas.className = 'craft3d';
  const ctx = canvas.getContext('2d')!;
  let yaw = HOME.yaw;
  let pitch = HOME.pitch;
  let size = 0;
  let scale = 1;
  let line = 1;   // device pixels per unit of line width
  // Zoom, and where the craft's centre sits from the middle of the canvas, in device pixels.
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let stowed = false;

  const css = getComputedStyle(document.documentElement);
  const accent = css.getPropertyValue('--hud-accent').trim() || '#d9b48a';
  const ink = (alpha: number): string => `rgba(236, 231, 222, ${alpha})`;
  const LINE = ink(0.62);
  const FAINT = ink(0.34);

  // Rotation, then a straight-on projection. z grows toward the viewer.
  let cy = 1, sy = 0, cp = 1, sp = 0;
  const turn = (v: V3): V3 => {
    const x = v[1] * cy - v[0] * sy;
    const z = v[1] * sy + v[0] * cy;
    return [x, v[2] * cp - z * sp, v[2] * sp + z * cp];
  };
  const px = (v: V3): P2 => {
    const t = turn(v);
    return [size / 2 + panX + t[0] * scale, size / 2 + panY - t[1] * scale];
  };
  const depth = (v: V3): number => turn(v)[2];

  const path = (pts: V3[], close: boolean): void => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [x, y] = px(p);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (close) ctx.closePath();
  };
  const stroke = (pts: V3[], style = LINE, width = 1.3, close = false, dash: number[] = []): void => {
    path(pts, close);
    ctx.setLineDash(dash.map((d) => d * scale * 0.06));
    ctx.strokeStyle = style;
    ctx.lineWidth = width * line;
    ctx.stroke();
    ctx.setLineDash([]);
  };
  /** Paints a face dark enough to hide what is behind it, then tints it. */
  const face = (pts: V3[], cover: number, tint: number): void => {
    path(pts, true);
    ctx.fillStyle = `rgba(13, 14, 16, ${cover})`;
    ctx.fill();
    ctx.fillStyle = ink(tint);
    ctx.fill();
  };
  const circle = (centre: V3, r: number, style = LINE, fill = false): void => {
    const [x, y] = px(centre);
    ctx.beginPath();
    ctx.arc(x, y, r * scale, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = 'rgba(13, 14, 16, 0.95)';
      ctx.fill();
    }
    ctx.strokeStyle = style;
    ctx.lineWidth = 1.1 * line;
    ctx.stroke();
  };
  /**
   * A round part lying along the craft's axis direction, from station f0 to
   * f1, centred l, u off the axis: a cylinder, or a cone when the radii
   * differ. Returns whether its f1 end is the one facing the viewer.
   */
  const tube = (f0: number, f1: number, r0: number, r1: number, l = 0, u = 0): boolean => {
    // Its outline runs along the two lines where the surface turns away from the eye.
    const vl = turn([0, 1, 0])[2];
    const vu = turn([0, 0, 1])[2];
    const n = Math.hypot(vl, vu) || 1;
    const sl = -vu / n;
    const su = vl / n;
    const ring = (f: number, r: number): V3[] => hoop(f, r, 20).map((p): V3 => [p[0], p[1] + l, p[2] + u]);
    const end1Near = depth([f1, l, u]) > depth([f0, l, u]);
    const far = end1Near ? ring(f0, r0) : ring(f1, r1);
    const near = end1Near ? ring(f1, r1) : ring(f0, r0);
    face(far, 0.95, 0.1);
    stroke(far, LINE, 1, true);
    const side = (k: number): V3[] => [[f0, l + k * sl * r0, u + k * su * r0], [f1, l + k * sl * r1, u + k * su * r1]];
    face([...side(1), ...side(-1).reverse()], 0.95, 0.1);
    stroke(side(1), LINE, 1);
    stroke(side(-1), LINE, 1);
    face(near, 0.95, 0.1);
    stroke(near, LINE, 1, true);
    return end1Near;
  };
  /** A circle standing square to the craft's axis at station f. */
  const hoop = (f: number, r: number, n = 36): V3[] => Array.from({ length: n }, (_, k) => [f, r * Math.cos((2 * Math.PI * k) / n), r * Math.sin((2 * Math.PI * k) / n)] as V3);

  /** One stretch of the hull, f0 to f1 (f1 being the free end), with what sits on it. */
  const hull = (f0: number, f1: number, bands: number[], endFaces: boolean, onEnd: () => void, onSides: (visible: boolean[]) => void): void => {
    const visible: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      const a = HULL[i];
      const b = HULL[(i + 1) % 6];
      // Outward normal of this side, in the l-u plane.
      const n = turn([0, a[0] + b[0], a[1] + b[1]]);
      visible.push(n[2] > 0);
      if (!visible[i]) continue;
      face([at(f0, a), at(f0, b), at(f1, b), at(f1, a)], 0.95, 0.1);
      stroke([at(f0, a), at(f1, a), at(f1, b), at(f0, b)]);
      for (const f of bands) stroke([at(f, a), at(f, b)], FAINT, 1);
    }
    onSides(visible);
    if (endFaces) {
      face(HULL.map((p) => at(f1, p)), 0.95, 0.1);
      stroke(HULL.map((p) => at(f1, p)), LINE, 1.3, true);
      onEnd();
    }
  };

  /** A small box on the hull's top face: a star tracker. */
  const tracker = (l: number): void => {
    const w = 0.16;
    const u0 = HUB * Math.cos(rad(30));
    const corner = (df: number, dl: number, du: number): V3 => [1.5 + df + (du > 0 ? 0.1 : 0), l + dl, u0 + du];
    const quads: V3[][] = [
      [corner(w, -w, 0), corner(w, w, 0), corner(w, w, 0.34), corner(w, -w, 0.34)],
      [corner(-w, -w, 0), corner(-w, w, 0), corner(-w, w, 0.34), corner(-w, -w, 0.34)],
      [corner(w, w, 0), corner(-w, w, 0), corner(-w, w, 0.34), corner(w, w, 0.34)],
      [corner(w, -w, 0), corner(-w, -w, 0), corner(-w, -w, 0.34), corner(w, -w, 0.34)],
      [corner(w, -w, 0.34), corner(w, w, 0.34), corner(-w, w, 0.34), corner(-w, -w, 0.34)],
    ];
    // Far faces first; the box is convex, so that is all the sorting it needs.
    const mid = (q: V3[]): number => q.reduce((s, p) => s + depth(p), 0) / q.length;
    for (const q of quads.sort((a, b) => mid(a) - mid(b))) {
      face(q, 0.95, 0.1);
      stroke(q, LINE, 1, true);
    }
  };

  const fore = (facing: boolean): void => {
    const stays = OUTER.map((corner, i): [V3, V3] => [at(0, corner), at(NOSE_RING, [HULL[i][0] * 1.06, HULL[i][1] * 1.06])]);
    const axisZ = depth([NOSE_RING / 2, 0, 0]);
    const near = (s: [V3, V3]): boolean => (depth(s[0]) + depth(s[1])) / 2 > axisZ;
    if (!stowed) for (const s of stays) if (!near(s)) stroke(s, FAINT, 1);
    const top = turn([0, 0, 1])[2] > 0;
    if (!top) [-0.3, 0.3].forEach(tracker);
    hull(0, NOSE, [1, 2], facing,
      () => {
        // The mouth: a dark well with the baffle rings and the lens down inside it.
        const mouth = HULL.map((p) => at(NOSE, [p[0] * 0.86, p[1] * 0.86]));
        path(mouth, true);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fill();
        ctx.save();
        path(mouth, true);
        ctx.clip();
        for (const i of [1, 2, 3]) stroke(hoop(NOSE - 0.28 * i, 1.3 - 0.07 * i), FAINT, 1, true);
        stroke(hoop(NOSE - 1.1, 1.0), accent, 2.2, true);
        ctx.restore();
        stroke(mouth, LINE, 1, true);
      },
      (visible) => {
        // The ring the forward stays are tied to, just behind the mouth.
        for (let i = 0; i < 6; i++) {
          if (!visible[i]) continue;
          const a = HULL[i];
          const b = HULL[(i + 1) % 6];
          stroke([at(NOSE_RING, [a[0] * 1.06, a[1] * 1.06]), at(NOSE_RING, [b[0] * 1.06, b[1] * 1.06])], LINE, 2.6);
        }
      });
    if (top) [-0.3, 0.3].forEach(tracker);
    if (!stowed) for (const s of stays) if (near(s)) stroke(s, FAINT, 1);
  };

  // Where the six rear stays end: small reels round the collar part-way down the mast.
  const reel = (i: number): V3 => [MAST_COLLAR, 0.3 * Math.cos(rad(30 + 60 * i)), 0.3 * Math.sin(rad(30 + 60 * i))];
  const TOP = HUB * Math.cos(rad(30)); // height of the hull's top face

  /** Everything that stands clear of the stern: engines, mast canister, the mast and what it carries. */
  const sternParts = (): { z: number; draw: () => void }[] => {
    const parts: { z: number; draw: () => void }[] = [];
    const add = (centre: V3, draw: () => void): void => void parts.push({ z: depth(centre), draw });

    // Four gimballed ion engines, each with a grid at its mouth and a neutraliser beside it.
    for (const [l, u] of [[0.8, 0.62], [-0.8, 0.62], [-0.8, -0.62], [0.8, -0.62]]) {
      add([AFT - 0.4, l, u], () => {
        const out = Math.hypot(l, u);
        tube(AFT, AFT - 0.5, 0.045, 0.045, l * (1 + 0.42 / out), u * (1 + 0.42 / out));
        tube(AFT, AFT - 0.2, 0.17, 0.17, l, u);
        if (tube(AFT - 0.2, AFT - 0.62, 0.19, 0.31, l, u)) {
          const ring = (r: number): V3[] => hoop(AFT - 0.62, r, 20).map((p): V3 => [p[0], p[1] + l, p[2] + u]);
          stroke(ring(0.24), FAINT, 1, true);
          stroke(ring(0.13), FAINT, 1, true);
          stroke([[AFT - 0.62, l - 0.31, u], [AFT - 0.62, l + 0.31, u]], FAINT, 1);
          stroke([[AFT - 0.62, l, u - 0.31], [AFT - 0.62, l, u + 0.31]], FAINT, 1);
        }
      });
    }

    // The can the mast was coiled in, with the two latches that held it shut.
    add([AFT - 0.4, 0, 0], () => {
      tube(AFT, AFT - 0.78, 0.36, 0.36);
      stroke(hoop(AFT - 0.2, 0.36, 20), FAINT, 1, true);
      for (const k of [1, -1]) stroke([[AFT - 0.5, 0.36 * k, 0], [AFT - 0.62, 0.52 * k, 0], [AFT - 0.86, 0.52 * k, 0], [AFT - 0.78, 0.36 * k, 0]], LINE, 1);
    });

    // Stowed, the mast is still coiled inside its can.
    if (stowed) return parts.sort((p, q) => p.z - q.z);

    // The coilable mast: three thin rails, braced bay by bay.
    const railAt = (f: number, k: number): V3 => [f, 0.15 * Math.cos(rad(90 + 120 * k)), 0.15 * Math.sin(rad(90 + 120 * k))];
    const boomStart = AFT - 0.78;
    const boomEnd = MAST_COLLAR + 0.1;
    const bays = 8;
    add([(boomStart + boomEnd) / 2, 0, 0], () => {
      for (let k = 0; k < 3; k++) stroke([railAt(boomStart, k), railAt(boomEnd, k)], LINE, 1);
      for (let j = 0; j <= bays; j++) {
        const f = boomStart + ((boomEnd - boomStart) * j) / bays;
        stroke([railAt(f, 0), railAt(f, 1), railAt(f, 2)], FAINT, 0.8, true);
        if (j === bays) break;
        const next = boomStart + ((boomEnd - boomStart) * (j + 1)) / bays;
        for (let k = 0; k < 3; k++) stroke([railAt(f, k), railAt(next, (k + 1 + (j % 2)) % 3)], FAINT, 0.8);
      }
    });

    // The collar the rear stays are reeled to.
    add([MAST_COLLAR, 0, 0], () => {
      tube(MAST_COLLAR + 0.12, MAST_COLLAR - 0.12, 0.2, 0.2);
      for (let i = 0; i < 6; i++) {
        stroke([[MAST_COLLAR, 0.2 * Math.cos(rad(30 + 60 * i)), 0.2 * Math.sin(rad(30 + 60 * i))], reel(i)], LINE, 1);
        circle(reel(i), 0.055, LINE, true);
      }
    });

    // Past the collar a single rod carries the sensors clear of the craft's own noise:
    // an amplifier, the two plasma-wave whiskers, and the magnetometer at the very tip.
    add([MAST_TIP - 0.2, 0, 0], () => {
      stroke([[MAST_COLLAR - 0.12, 0, 0], [MAST_TIP, 0, 0]]);
      tube(MAST_TIP, MAST_TIP - 0.34, 0.11, 0.11);
      for (const k of [1, -1]) {
        const tip: V3 = [-7.45, 0.62 * k, 0.5 * k];
        stroke([[MAST_TIP - 0.17, 0.11 * k, 0], tip], accent, 1.5);
        circle(tip, 0.045, accent, true);
      }
      stroke([[MAST_TIP - 0.34, 0, 0], [MAST_TIP - 0.5, 0, 0]]);
      circle([MAST_TIP - 0.64, 0, 0], 0.14, LINE, true);
    });
    return parts.sort((p, q) => p.z - q.z);
  };

  /** What rides on the hull's top face behind the sheet: the backup antenna and the disk sensor's dome. */
  const sternTop = (): void => {
    stroke([[-2.15, 0.45, TOP], [-2.15, 0.45, TOP + 0.5]], LINE, 1);
    circle([-2.15, 0.45, TOP + 0.56], 0.07, LINE, true);
    stroke(hoop(-1.95, 0.16, 16).map((p): V3 => [p[0] + p[1], -0.45, TOP + Math.abs(p[2])]), LINE, 1, true);
    stroke(hoop(0, 0.16, 16).map((p): V3 => [-1.95 + p[1], -0.45 + p[2], TOP]), FAINT, 1, true);
  };

  /**
   * The wound sheet, on the sides of the hull that face away from the viewer
   * or toward them. Far sides are drawn from the outermost layer in, near
   * sides from the hull out, so each layer covers what is behind it.
   */
  const band = (nearSides: boolean): void => {
    const shown = PIECES.filter((p) => turn([0, ...frame(p.side).out])[2] > 0 === nearSides);
    shown.sort((p, q) => (nearSides ? p.layer - q.layer : q.layer - p.layer));
    for (const p of shown) {
      face(p.pts, 0.93, 0.06);
      stroke(p.pts, FAINT, 0.8, true);
    }
  };

  const aft = (facing: boolean): void => {
    const stays = OUTER.map((corner, i): [V3, V3] => [at(0, corner), reel(i)]);
    const axisZ = depth([MAST_COLLAR / 2, 0, 0]);
    const near = (s: [V3, V3]): boolean => (depth(s[0]) + depth(s[1])) / 2 > axisZ;
    if (!stowed) for (const s of stays) if (!near(s)) stroke(s, FAINT, 1);
    const parts = sternParts();
    const top = turn([0, 0, 1])[2] > 0;
    // Seen from ahead, the stern's end is the far end: what stands on it is behind the hull.
    if (!facing) parts.forEach((p) => p.draw());
    if (stowed) band(false);
    if (!top) sternTop();
    hull(0, AFT, [-1.58], facing,
      () => {},
      (visible) => {
        // Louvred radiator plates standing just off the hull, in the sheet's shadow,
        // aft of the stretch the stowed sheet is wound on.
        for (let i = 0; i < 6; i++) {
          if (!visible[i] || i === 1) continue;
          const a = HULL[i];
          const b = HULL[(i + 1) % 6];
          const n = Math.hypot(a[0] + b[0], a[1] + b[1]);
          const off: P2 = [((a[0] + b[0]) / n) * 0.13, ((a[1] + b[1]) / n) * 0.13];
          const along = (t: number): P2 => [a[0] + (b[0] - a[0]) * t + off[0], a[1] + (b[1] - a[1]) * t + off[1]];
          const plate = [at(-1.7, along(0.14)), at(-1.7, along(0.86)), at(-2.45, along(0.86)), at(-2.45, along(0.14))];
          face(plate, 0.95, 0.16);
          stroke(plate, LINE, 1, true);
          for (let k = 1; k < 5; k++) stroke([at(-1.7 - 0.15 * k, along(0.14)), at(-1.7 - 0.15 * k, along(0.86))], FAINT, 0.8);
          for (const t of [0.14, 0.86]) for (const f of [-1.7, -2.45]) stroke([at(f, [along(t)[0] - off[0], along(t)[1] - off[1]]), at(f, along(t))], FAINT, 0.8);
        }
      });
    if (top) sternTop();
    if (stowed) band(true);
    if (facing) parts.forEach((p) => p.draw());
    if (!stowed) for (const s of stays) if (near(s)) stroke(s, FAINT, 1);
  };

  const sheet = (fromAhead: boolean): void => {
    const nearF = fromAhead ? 0 : THICK;
    const farF = fromAhead ? THICK : 0;
    if (stowed) {
      // Only the collar the sheet is hinged to stands out from the hull.
      const ring = hex(COLLAR).map((p) => at(nearF, p));
      face(ring, 0.9, 0.12);
      stroke(ring, LINE, 1, true);
      for (const p of ring) circle(p, 0.11);
      return;
    }
    // The far face only shows as the rim's back edge.
    for (let i = 0; i < 6; i++) {
      const a = OUTER[i];
      const b = OUTER[(i + 1) % 6];
      if (turn([0, a[0] + b[0], a[1] + b[1]])[2] <= 0) continue;
      const quad = [at(nearF, a), at(nearF, b), at(farF, b), at(farF, a)];
      face(quad, 0.9, 0.08);
      stroke(quad, LINE, 1, true);
    }
    face(OUTER.map((p) => at(nearF, p)), 0.86, 0.05);
    // Folds read the other way round from behind: a mountain there is a valley here.
    const solid = fromAhead ? MOUNTAIN : VALLEY;
    const dashed = fromAhead ? VALLEY : MOUNTAIN;
    for (const [a, b] of solid) stroke([at(nearF, a), at(nearF, b)], FAINT, 1);
    for (const [a, b] of dashed) stroke([at(nearF, a), at(nearF, b)], ink(0.26), 1, false, [7, 6]);
    stroke(OUTER.map((p) => at(nearF, p)), LINE, 1.5, true);
    const collar = hex(COLLAR).map((p) => at(nearF, p));
    face(collar, 0.9, 0.12);
    stroke(collar, LINE, 1, true);
    for (const p of collar) circle(p, 0.11);
  };

  const draw = (): void => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const side = Math.round(canvas.clientWidth * ratio);
    if (side === 0) return;
    if (canvas.width !== side || canvas.height !== side) canvas.width = canvas.height = side;
    size = side;
    // Stowed, the craft is a third the size: bring it closer.
    scale = (side / 2 / (stowed ? 4.2 : 7.9)) * zoom;
    line = ratio * 1.25;
    cy = Math.cos(yaw); sy = Math.sin(yaw); cp = Math.cos(pitch); sp = Math.sin(pitch);
    ctx.clearRect(0, 0, side, side);
    ctx.lineJoin = ctx.lineCap = 'round';
    // Which way the nose points decides the order: far half, sheet, near half.
    const fromAhead = turn([1, 0, 0])[2] > 0;
    if (fromAhead) aft(false);
    else fore(false);
    sheet(fromAhead);
    if (fromAhead) fore(true);
    else aft(true);
  };

  // Drag to turn. The pointer is captured so a drag can leave the drawing.
  let last: P2 | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    last = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('turning');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    yaw -= (e.clientX - last[0]) * 0.01;
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + (e.clientY - last[1]) * 0.01));
    last = [e.clientX, e.clientY];
    draw();
  });
  const release = (): void => {
    last = null;
    canvas.classList.remove('turning');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  // The wheel zooms about the point under the cursor, so a part can be brought close.
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const next = Math.max(1, Math.min(5, zoom * Math.exp(-e.deltaY * 0.0015)));
    const box = canvas.getBoundingClientRect();
    const ratio = canvas.width / box.width;
    const mx = (e.clientX - box.left) * ratio - canvas.width / 2;
    const my = (e.clientY - box.top) * ratio - canvas.height / 2;
    const k = next / zoom;
    panX = next === 1 ? 0 : mx - (mx - panX) * k;
    panY = next === 1 ? 0 : my - (my - panY) * k;
    zoom = next;
    draw();
  }, { passive: false });
  canvas.addEventListener('dblclick', () => {
    yaw = HOME.yaw;
    pitch = HOME.pitch;
    zoom = 1;
    panX = panY = 0;
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  return {
    canvas,
    setStowed: (next) => {
      stowed = next;
      zoom = 1;
      panX = panY = 0;
      draw();
    },
  };
}
