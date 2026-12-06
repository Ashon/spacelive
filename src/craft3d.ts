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

// The crease pattern: four rings of six corner points and six mid points.
// The turn of each ring was solved so that every joint folds flat (alternate
// angles round it sum to a half turn); these are that solution's angles.
const RING_R = [1.54, 3.36, 5.18, 7.0];
const RINGS: [P2[], P2[]][] = [
  [hex(RING_R[0], 0), hex(RING_R[0] * Math.cos(rad(30)), 30)],
  [hex(RING_R[1], 34.0455), hex(RING_R[1] * 0.93, 65.6746)],
  [hex(RING_R[2], 26.2166), hex(RING_R[2] * 0.93, 57.2203)],
  [hex(RING_R[3], 30), hex(RING_R[3] * Math.cos(rad(30)), 60)],
];
const ringPoints = (k: number): P2[] => RINGS[k][0].flatMap((c, i) => [c, RINGS[k][1][i]]);
const OUTER = RINGS[3][0];
const MOUNTAIN: [P2, P2][] = [];
const VALLEY: [P2, P2][] = [];
for (let k = 0; k < 3; k++) {
  const a = ringPoints(k);
  const b = ringPoints(k + 1);
  for (let j = 0; j < 12; j++) (j % 2 === 0 ? MOUNTAIN : VALLEY).push([a[j], b[j]]);
}
for (const k of [1, 2]) {
  const a = ringPoints(k);
  for (let j = 0; j < 12; j++) (j % 2 === 0 ? VALLEY : MOUNTAIN).push([a[j], a[(j + 1) % 12]]);
}
const HULL = hex(HUB);

/** The view the card's drawing uses: from ahead, above and to one side. */
const HOME = { yaw: rad(45), pitch: rad(35.26) };

export function createCraftView(): HTMLCanvasElement {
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
    for (const s of stays) if (!near(s)) stroke(s, FAINT, 1);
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
    for (const s of stays) if (near(s)) stroke(s, FAINT, 1);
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
    stroke(hoop(-0.75, 0.16, 16).map((p): V3 => [p[0] + p[1], -0.45, TOP + Math.abs(p[2])]), LINE, 1, true);
    stroke(hoop(0, 0.16, 16).map((p): V3 => [-0.75 + p[1], -0.45 + p[2], TOP]), FAINT, 1, true);
  };

  const aft = (facing: boolean): void => {
    const stays = OUTER.map((corner, i): [V3, V3] => [at(0, corner), reel(i)]);
    const axisZ = depth([MAST_COLLAR / 2, 0, 0]);
    const near = (s: [V3, V3]): boolean => (depth(s[0]) + depth(s[1])) / 2 > axisZ;
    for (const s of stays) if (!near(s)) stroke(s, FAINT, 1);
    const parts = sternParts();
    const top = turn([0, 0, 1])[2] > 0;
    // Seen from ahead, the stern's end is the far end: what stands on it is behind the hull.
    if (!facing) parts.forEach((p) => p.draw());
    if (!top) sternTop();
    hull(0, AFT, [-0.3, -2.35], facing,
      () => {},
      (visible) => {
        // Louvred radiator plates standing just off the hull, in the sheet's shadow.
        for (let i = 0; i < 6; i++) {
          if (!visible[i] || i === 1) continue;
          const a = HULL[i];
          const b = HULL[(i + 1) % 6];
          const n = Math.hypot(a[0] + b[0], a[1] + b[1]);
          const off: P2 = [((a[0] + b[0]) / n) * 0.13, ((a[1] + b[1]) / n) * 0.13];
          const along = (t: number): P2 => [a[0] + (b[0] - a[0]) * t + off[0], a[1] + (b[1] - a[1]) * t + off[1]];
          const plate = [at(-0.55, along(0.14)), at(-0.55, along(0.86)), at(-2.1, along(0.86)), at(-2.1, along(0.14))];
          face(plate, 0.95, 0.16);
          stroke(plate, LINE, 1, true);
          for (let k = 1; k < 7; k++) stroke([at(-0.55 - 0.2214 * k, along(0.14)), at(-0.55 - 0.2214 * k, along(0.86))], FAINT, 0.8);
          for (const t of [0.14, 0.86]) for (const f of [-0.55, -2.1]) stroke([at(f, [along(t)[0] - off[0], along(t)[1] - off[1]]), at(f, along(t))], FAINT, 0.8);
        }
      });
    if (top) sternTop();
    if (facing) parts.forEach((p) => p.draw());
    for (const s of stays) if (near(s)) stroke(s, FAINT, 1);
  };

  const sheet = (fromAhead: boolean): void => {
    const nearF = fromAhead ? 0 : THICK;
    const farF = fromAhead ? THICK : 0;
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
    scale = (side / 2 / 7.9) * zoom;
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
  return canvas;
}
