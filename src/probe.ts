import { stationRange, tourPhase, type CameraState, type ShotMode } from './scene/camera';
import { createDossier } from './dossier';
import { clockRate, CRAFT_RADIUS, missionSeconds, orbitPeriod, orbitSpeed, RS_SECONDS } from './scene/orbit';

const NS = 'http://www.w3.org/2000/svg';

/**
 * The craft in isometric view, seen from ahead, drawn from the design sheet's
 * geometry: the hull lies on the line of sight and passes through the centre
 * of one upright hexagonal origami sheet (shield, power and antenna in one).
 * Its spiral creases bounce off each ring, a pattern solved to fold flat at
 * every vertex, which is what lets the sheet wind round the hull.
 * The lens is sunk inside the nose behind rings of vanes; a ring behind the
 * mouth anchors the forward stays; two star trackers sit on the top face. The
 * tail mast runs out behind on the same axis to its stay collar and sensor
 * whiskers. Nothing is painted opaque: lines that pass behind the sheet or
 * the hull are masked out, so the panel's glass shows through.
 */
const CRAFT_SVG =
  `<svg xmlns="${NS}" viewBox="60 14 400 372" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">` +
  '<defs><mask id="behind-sheet"><path fill="#fff" d="M60 14H460V386H60Z"/><path fill="#000" d="M388.1 179.4L270 32.5L151.9 43.1L151.9 200.6L270 347.5L388.1 336.9Z"/></mask><mask id="behind-nose"><path fill="#fff" d="M60 14H460V386H60Z"/><path fill="#000" d="M181.5 206.4L196.5 185.1L255 151.3L285 168.7L300 207.3L285 228.7L226.5 262.4L196.5 245.1Z"/></mask><clipPath id="mouth"><path d="M237.4 238.6L224.4 205.4L198.6 190.5L185.7 208.9L198.6 242.1L224.4 257Z"/></clipPath></defs><g mask="url(#behind-sheet)"><path d="M388.1 179.4L379.1 127M270 32.5L379.1 127M151.9 43.1L379.1 127M151.9 200.6L379.1 127M270 347.5L379.1 127M388.1 336.9L379.1 127" opacity=".55" stroke-width="1.4"/><path d="M320.7 160.8L396.7 116.9"/><path d="M328.5 153.6L334.3 155.6M334.3 155.6L340.1 146.8M340.1 146.8L346 148.8M346 148.8L351.8 140.1M351.8 140.1L357.7 142.1M357.7 142.1L363.5 133.3" opacity=".55" stroke-width="1.4"/></g><circle cx="379.1" cy="127" r="3.5"/><path class="accent" d="M396.7 116.9L422 103.4M396.7 116.9L402.5 112.4"/><circle cx="404.4" cy="112.4" r="6" class="hull"/><g mask="url(#behind-nose)"><path class="sheet" d="M388.1 179.4L270 32.5L151.9 43.1L151.9 200.6L270 347.5L388.1 336.9Z"/><path d="M388.1 336.9L388.1 179.4L270 32.5L151.9 43.1L156.2 40.6L274.3 30L392.4 177L392.4 334.5Z"/><path d="" opacity=".35" stroke-width="1.4"/><path d="M300 207.3L324.2 179M285 168.7L265.4 111.9M255 151.3L211.1 122.9M240 172.7L215.8 201M255 211.3L274.6 268.1M285 228.7L328.9 257.1M324.2 179L360.5 190.8M265.4 111.9L276.7 77.5M211.1 122.9L186.1 76.8M215.8 201L179.5 189.2M274.6 268.1L263.3 302.5M328.9 257.1L353.9 303.2M360.5 190.8L388.1 179.4M276.7 77.5L270 32.5M186.1 76.8L151.9 43.1M179.5 189.2L151.9 200.6M263.3 302.5L270 347.5M353.9 303.2L388.1 336.9M295.1 140.4L265.4 111.9M234.5 112.4L211.1 122.9M209.4 162L215.8 201M244.9 239.6L274.6 268.1M305.5 267.6L328.9 257.1M330.6 218L324.2 179M320.8 128.2L276.7 77.5M227.1 68.8L186.1 76.8M176.2 130.6L179.5 189.2M219.2 251.8L263.3 302.5M312.9 311.2L353.9 303.2M363.8 249.4L360.5 190.8" opacity=".55" stroke-width="1.4"/><path d="M292.5 188L295.1 140.4M270 160L234.5 112.4M247.5 162L209.4 162M247.5 192L244.9 239.6M270 220L305.5 267.6M292.5 218L330.6 218M295.1 140.4L320.8 128.2M234.5 112.4L227.1 68.8M209.4 162L176.2 130.6M244.9 239.6L219.2 251.8M305.5 267.6L312.9 311.2M330.6 218L363.8 249.4M320.8 128.2L329.1 106M227.1 68.8L210.9 37.8M176.2 130.6L151.9 121.8M219.2 251.8L210.9 274M312.9 311.2L329.1 342.2M363.8 249.4L388.1 258.2M324.2 179L295.1 140.4M265.4 111.9L234.5 112.4M211.1 122.9L209.4 162M215.8 201L244.9 239.6M274.6 268.1L305.5 267.6M328.9 257.1L330.6 218M360.5 190.8L320.8 128.2M276.7 77.5L227.1 68.8M186.1 76.8L176.2 130.6M179.5 189.2L219.2 251.8M263.3 302.5L312.9 311.2M353.9 303.2L363.8 249.4" opacity=".4" stroke-width="1.4" stroke-dasharray="7 6"/><path d="M350.7 178.1L335.7 139.4L305.7 122.1L290.7 143.4L305.7 182.1L335.7 199.4ZM350.7 178.1L300 207.3M335.7 139.4L285 168.7M305.7 122.1L255 151.3M290.7 143.4L240 172.7M305.7 182.1L255 211.3M335.7 199.4L285 228.7" opacity=".4" stroke-width="1.4" stroke-dasharray="4 5"/><path class="hull" d="M306 210.8L288 164.4L252 143.5L234 169.2L252 215.6L288 236.5Z" stroke-width="1.4"/><circle cx="306" cy="210.8" r="2.6" stroke-width="1.4"/><circle cx="288" cy="164.4" r="2.6" stroke-width="1.4"/><circle cx="252" cy="143.5" r="2.6" stroke-width="1.4"/><circle cx="234" cy="169.2" r="2.6" stroke-width="1.4"/><circle cx="252" cy="215.6" r="2.6" stroke-width="1.4"/><circle cx="288" cy="236.5" r="2.6" stroke-width="1.4"/></g><path class="hull" stroke="none" d="M181.5 206.4L196.5 185.1L255 151.3L285 168.7L300 207.3L285 228.7L226.5 262.4L196.5 245.1Z"/><path d="M241.6 241.1L226.5 202.4L196.5 185.1L181.5 206.4L196.5 245.1L226.5 262.4ZM226.5 262.4L285 228.7M241.6 241.1L300 207.3M226.5 202.4L285 168.7M196.5 185.1L255 151.3"/><path d="M265.5 239.9L280.5 218.6L265.5 179.9L235.5 162.6M246 251.2L261 229.8L246 191.2L216 173.8" opacity=".55" stroke-width="1.4"/><path d="M228.7 173.5L234.9 177.1L241.2 173.5L239.2 167L233 163.4L226.7 167ZM226.7 167L233 170.6L239.2 167L233 163.4Z" stroke-width="1.4"/><path d="M240.4 180.2L246.6 183.8L252.9 180.2L250.9 173.7L244.7 170.1L238.4 173.7ZM238.4 173.7L244.7 177.3L250.9 173.7L244.7 170.1Z" stroke-width="1.4"/><path d="M234.3 260.8L250.2 238.2L234.3 197.2L202.5 178.8" stroke-width="3.2"/><path d="M388.1 179.4L250.2 238.2M270 32.5L234.3 197.2M151.9 43.1L202.5 178.8M151.9 200.6L186.6 201.4M270 347.5L202.5 242.4M388.1 336.9L234.3 260.8" opacity=".55" stroke-width="1.4"/><path class="mouth" d="M237.4 238.6L224.4 205.4L198.6 190.5L185.7 208.9L198.6 242.1L224.4 257Z" stroke-width="1.4"/><g clip-path="url(#mouth)"><path d="M241 234.4L240.2 226.8L237.8 218.7L233.9 210.8L229 203.6L223.2 197.4L217 192.9L210.8 190.3L205 189.7L200.1 191.2L196.2 194.8L193.9 200.1L193 206.8L193.9 214.4L196.2 222.5L200.1 230.4L205 237.6L210.8 243.8L217 248.3L223.2 250.9L229 251.5L233.9 250L237.8 246.4L240.2 241.1ZM245.1 230.5L244.3 223.3L242 215.7L238.4 208.2L233.8 201.4L228.3 195.6L222.5 191.3L216.6 188.9L211.2 188.3L206.5 189.8L202.9 193.1L200.6 198.1L199.9 204.4L200.6 211.6L202.9 219.2L206.5 226.7L211.2 233.5L216.6 239.3L222.5 243.5L228.3 246L233.8 246.6L238.4 245.1L242 241.8L244.3 236.8ZM249.2 226.6L248.4 219.8L246.3 212.7L242.9 205.6L238.5 199.2L233.4 193.8L227.9 189.8L222.4 187.4L217.3 186.9L212.9 188.3L209.5 191.4L207.4 196.1L206.7 202L207.4 208.8L209.5 215.9L212.9 223L217.3 229.4L222.4 234.8L227.9 238.8L233.4 241.2L238.5 241.7L242.9 240.3L246.3 237.2L248.4 232.5Z" opacity=".55" stroke-width="1.4"/><path class="accent" d="M252.5 222.6L251.8 216.4L249.9 209.9L246.8 203.4L242.7 197.5L238 192.6L233 188.9L227.9 186.7L223.2 186.3L219.2 187.5L216.1 190.4L214.2 194.7L213.5 200.1L214.2 206.3L216.1 212.9L219.2 219.3L223.2 225.2L227.9 230.2L233 233.9L238 236L242.7 236.5L246.8 235.2L249.9 232.4L251.8 228.1Z" stroke-width="3"/></g>' +
  '</svg>';

// Plan view, upright: the hole at the top, +z (toward the craft) running down, +x to the right.
const MAP_W = 82;
const MAP_H = 140;
const K = MAP_H / 19; // pixels per Schwarzschild radius
const mapX = (x: number): number => (x + 2.3) * K;
const mapY = (z: number): number => (z + 5) * K;

/**
 * Attitude dial: the disk's plane as the craft's imager sees it. The line
 * tilts with the craft's roll and rides up or down with its pitch; the fixed
 * mark in the middle is the line of sight.
 */
const ATTITUDE_SVG =
  `<svg xmlns="${NS}" viewBox="-34 -34 68 68" fill="none" stroke="currentColor" stroke-width="0.8" stroke-linecap="round">` +
  '<defs><clipPath id="dial"><circle r="26"/></clipPath></defs>' +
  '<g clip-path="url(#dial)"><g class="horizon">' +
  '<path class="ground" stroke="none" d="M-80 0H80V80H-80Z"/><path class="accent" d="M-80 0H80"/>' +
  '<path d="M-7 -12.5H7M-7 12.5H7M-4 -25H4M-4 25H4" opacity=".5"/></g></g>' +
  '<circle r="26" opacity=".5"/>' +
  '<path d="M0 -26V-30M13 -22.5 15 -26M-13 -22.5-15 -26M22.5 -13 26 -15M-22.5 -13-26 -15" opacity=".5"/>' +
  '<path class="pointer accent" d="M0 -26 -3 -21H3Z"/>' +
  '<path d="M-14 0H-6L0 5 6 0H14" stroke-width="1.2"/></svg>';
const PITCH_SCALE = 2.5; // dial pixels per degree

const TRACE_H = 26;
const TRACE_SAMPLES = 244;

/** Elapsed time as hh:mm:ss, with a day count in front once it passes a day. */
const clock = (seconds: number): string => {
  const s = Math.floor(seconds);
  const two = (n: number): string => String(n).padStart(2, '0');
  const days = Math.floor(s / 86400);
  return `${days > 0 ? `${days}d ` : ''}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};

/**
 * Three craft share the design. Two fly circular orbits, a close one (arc) and
 * a wider, more inclined one (limb); the third is on a stretched orbit that
 * swings between the two. The tabs choose whose picture is on screen. Each keeps its
 * own clock and its own light record, and only records while it is the one
 * being watched.
 */
const CRAFT: Record<ShotMode, string> = { arc: 'SLV-1 · Arc orbit', limb: 'SLV-2 · Limb orbit', tour: 'SLV-3 · Transfer orbit' };

interface Feed {
  samples: Float32Array;
  head: number;
  peak: number;
  /** How fast this craft's clock has run since deployment, against one far away. */
  rate: number;
}
const newFeed = (rate: number): Feed => ({ samples: new Float32Array(TRACE_SAMPLES).fill(NaN), head: 0, peak: 0, rate });
// The two circular orbits never change; the transfer orbit spends its time evenly between them.
const ARC_RATE = clockRate(stationRange(0, 'arc'));
const LIMB_RATE = clockRate(stationRange(0, 'limb'));

interface Cell {
  value: HTMLSpanElement;
  unit: HTMLElement;
}

/**
 * The observer's card, along the bottom left. The picture is what this craft
 * sees, so every figure here is read off the camera: which orbit it is on,
 * how far out, how high over the disk, and what lens it has on.
 */
export class Probe {
  private readonly cells: Record<string, Cell> = {};
  private readonly dot: SVGCircleElement;
  private readonly cone: SVGPathElement;
  private readonly orbit: SVGCircleElement;
  private readonly horizon: SVGGElement;
  private readonly pointer: SVGPathElement;
  private readonly readouts: Record<string, HTMLSpanElement> = {};
  private readonly trace = document.createElement('canvas');
  private readonly traceCtx = this.trace.getContext('2d')!;
  private readonly feeds: Record<ShotMode, Feed> = { arc: newFeed(ARC_RATE), limb: newFeed(LIMB_RATE), tour: newFeed((ARC_RATE + LIMB_RATE) / 2) };
  private shown: ShotMode | null = null;
  private settleUntil = 0;
  private readonly unit: HTMLElement;
  private readonly accent = getComputedStyle(document.documentElement).getPropertyValue('--hud-accent').trim() || '#edb07a';
  /** Seconds since the page opened. */
  private farTime = 0;
  /** The right-hand column; the audio scopes are placed at its foot. */
  readonly audioSlot = document.createElement('div');
  private readonly mark = document.createElement('div');
  private markRange: HTMLElement;
  private markText = '';
  private clock = 1e9;

  constructor(readonly host: HTMLElement) {
    const head = document.createElement('div');
    head.className = 'head';
    head.innerHTML = '<span class="name">Kestrel</span><button type="button" class="notes label">Design notes</button><span class="label unit"></span>';
    this.unit = head.querySelector('.unit') as HTMLElement;
    const dossier = createDossier();
    head.querySelector('.notes')!.addEventListener('click', () => dossier.open());

    const figures = document.createElement('div');
    figures.className = 'figures';
    const craft = document.createElement('figure');
    craft.innerHTML = `${CRAFT_SVG}<figcaption class="label">Craft</figcaption>`;
    const plan = document.createElement('figure');
    const hx = mapX(0);
    const hy = mapY(0);
    plan.innerHTML =
      `<svg xmlns="${NS}" viewBox="0 0 ${MAP_W} ${MAP_H}" fill="none" stroke="currentColor" stroke-width="0.8">` +
      [2.8, 6, 10, 15].map((r, i) => `<circle cx="${hx}" cy="${hy}" r="${r * K}" opacity="${i % 3 === 0 ? 0.5 : 0.22}"/>`).join('') +
      `<circle class="orbit accent" cx="${hx}" cy="${hy}" r="0" stroke-dasharray="5 4" opacity=".7"/><path class="cone"/><circle class="accent" cx="${hx}" cy="${hy}" r="${K}" fill="#050506" stroke-width="1.2"/>` +
      '<circle class="dot" r="1.9"/></svg><figcaption class="label">Orbit plan</figcaption>';
    this.cone = plan.querySelector('.cone') as SVGPathElement;
    this.orbit = plan.querySelector('.orbit') as SVGCircleElement;
    this.dot = plan.querySelector('.dot') as SVGCircleElement;
    figures.append(craft, plan);

    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const [key, label] of [
      ['station', 'Orbit'], ['range', 'Range'], ['elev', 'Elevation'],
      ['speed', 'Speed'], ['period', 'Period'], ['phase', 'Phase'],
      ['lens', 'Lens'], ['rate', 'Clock rate'], ['lag', 'Behind'],
    ] as const) {
      const cell = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'label';
      name.textContent = label;
      const line = document.createElement('div');
      line.className = 'value';
      const value = document.createElement('span');
      const unit = document.createElement('small');
      line.append(value, unit);
      cell.append(name, line);
      grid.append(cell);
      this.cells[key] = { value, unit };
    }
    // Attitude dial with its two angles, and the pair of clocks.
    const instruments = document.createElement('div');
    instruments.className = 'instruments';
    const row = (key: string, label: string): string => `<div class="label">${label}</div><div class="value"><span data-k="${key}"></span></div>`;
    instruments.innerHTML =
      `<figure>${ATTITUDE_SVG}</figure>` +
      `<div>${row('roll', 'Roll')}${row('pitch', 'Pitch')}</div>` +
      `<div>${row('far', 'Since deploy')}${row('craft', 'Craft clock')}</div>`;
    for (const el of instruments.querySelectorAll<HTMLSpanElement>('[data-k]')) this.readouts[el.dataset.k!] = el;
    this.horizon = instruments.querySelector('.horizon') as SVGGElement;
    this.pointer = instruments.querySelector('.pointer') as SVGPathElement;

    // Light curve: how bright the picture is, which is also what the sheet's cells collect.
    const light = document.createElement('div');
    light.className = 'light';
    light.innerHTML = '<div class="label legend"><span>PHOT · disk light · 30 s</span><span class="right">power <b data-k="power"></b></span></div>';
    this.readouts.power = light.querySelector('[data-k]') as HTMLSpanElement;
    Object.assign(this.trace.style, { width: '100%', height: `${TRACE_H}px` });
    light.append(this.trace);

    const left = document.createElement('div');
    left.append(figures, instruments);
    this.audioSlot.append(grid, light);
    const columns = document.createElement('div');
    columns.className = 'columns';
    columns.append(left, this.audioSlot);
    host.append(head, columns);

    // A marker that follows the other craft when it is in the picture.
    this.mark.id = 'mark';
    this.mark.hidden = true;
    this.mark.innerHTML =
      `<svg xmlns="${NS}" viewBox="-14 -14 28 28" fill="none" stroke="currentColor" stroke-width="1"><path d="M-12 -6V-12H-6M6 -12H12V-6M12 6V12H6M-6 12H-12V6"/></svg>` +
      '<span class="label">SLV-1 <b></b></span>';
    this.markRange = this.mark.querySelector('b') as HTMLElement;
    document.body.append(this.mark);
  }

  setVisible(visible: boolean): void {
    this.host.hidden = !visible;
  }

  /** Moves the marker onto the other craft, or hides it when the craft is out of the picture. */
  track(companion: { x: number; y: number; range: number } | null): void {
    this.mark.hidden = companion === null;
    if (!companion) return;
    const px = (companion.x * 0.5 + 0.5) * window.innerWidth;
    const py = (0.5 - companion.y * 0.5) * window.innerHeight;
    this.mark.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    const text = `${companion.range.toFixed(1)} rs`;
    if (text !== this.markText) this.markRange.textContent = this.markText = text;
  }

  /** Call once per rendered frame while the card is shown. */
  update(elapsedMs: number, cam: CameraState, aspect: number, simTime: number, mode: ShotMode, light: number | null, orbitPhase: number): void {
    const [x, y, z] = cam.pos;
    const range = Math.hypot(x, y, z);
    this.farTime += elapsedMs / 1000;
    const feed = this.feeds[mode];
    // A clock in orbit runs slow against one far away, more so the closer in it
    // is. Both clocks count from deployment, so the gap is the same for everyone
    // who opens the page and keeps growing between visits.
    const mission = missionSeconds();
    const craft = mission * feed.rate;
    if (mode !== this.shown) {
      this.shown = mode;
      this.unit.textContent = CRAFT[mode];
      // This craft was not watched for a while: leave a break in its record.
      if (!Number.isNaN(feed.samples[(feed.head + TRACE_SAMPLES - 1) % TRACE_SAMPLES])) {
        feed.samples[feed.head] = NaN;
        feed.head = (feed.head + 1) % TRACE_SAMPLES;
      }
      this.clock = 1e9;
      // The brightness reading lags a few frames and the picture takes a moment
      // to settle, so the first readings after a switch still belong to the other craft.
      this.settleUntil = this.farTime + 1;
    }

    this.clock += elapsedMs;
    if (this.clock < 120) return;
    this.clock = 0;

    const deg = 180 / Math.PI;
    const set = (key: string, value: string, unit = ''): void => {
      this.cells[key].value.textContent = value;
      this.cells[key].unit.textContent = unit;
    };
    const phase = tourPhase(simTime, mode);
    set('station', phase.to ? `→ ${phase.to}` : phase.from, phase.to ? `${Math.round(phase.progress * 100)}%` : 'circular');
    set('range', range.toFixed(2), 'rs');
    set('elev', (Math.asin(y / range) * deg).toFixed(1), '°');
    // 35 mm equivalent: a 24 mm tall frame behind the same vertical field.
    const halfField = Math.atan(cam.tanFov * aspect);
    set('lens', (12 / cam.tanFov).toFixed(0), `mm · ${(halfField * 2 * deg).toFixed(0)}°`);
    set('rate', `×${feed.rate.toFixed(3)}`);
    set('lag', clock(mission - craft));
    // Speed and period belong to the orbit; only the range follows the camera's drift.
    const reckoned = mode === 'tour' ? range : CRAFT_RADIUS[mode];
    set('speed', orbitSpeed(reckoned).toFixed(3), 'c');
    set('period', ((orbitPeriod(CRAFT_RADIUS[mode]) * RS_SECONDS) / 3600).toFixed(1), 'h');
    set('phase', ((((orbitPhase * deg) % 360) + 360) % 360).toFixed(3), '°');

    // Attitude: world up lands at (mat[1], mat[4]) in the frame, and the view's pitch is its forward y.
    const roll = Math.atan2(cam.mat[1], cam.mat[4]) * deg;
    const pitch = Math.asin(Math.max(-1, Math.min(1, cam.mat[7]))) * deg;
    this.horizon.setAttribute('transform', `rotate(${roll.toFixed(2)}) translate(0 ${(pitch * PITCH_SCALE).toFixed(2)})`);
    this.pointer.setAttribute('transform', `rotate(${roll.toFixed(2)})`);
    this.readouts.roll.textContent = `${roll.toFixed(1)}°`;
    this.readouts.pitch.textContent = `${pitch.toFixed(1)}°`;
    this.readouts.craft.textContent = clock(craft);
    this.readouts.far.textContent = clock(mission);

    if (light !== null && this.farTime >= this.settleUntil) {
      // Power is the light now against the brightest the craft has seen lately.
      feed.peak = Math.max(feed.peak * 0.9995, light);
      this.readouts.power.textContent = `${Math.round((light / feed.peak) * 100)}%`;
      feed.samples[feed.head] = light;
      feed.head = (feed.head + 1) % TRACE_SAMPLES;
      this.drawTrace(feed);
    }

    // Plan view: the craft and the wedge of sky inside the frame.
    const px = mapX(x);
    const py = mapY(z);
    this.dot.setAttribute('cx', px.toFixed(1));
    this.dot.setAttribute('cy', py.toFixed(1));
    const heading = Math.atan2(cam.mat[8], cam.mat[6]); // forward, in map axes
    // The orbit, seen from above: its dashes run the way the craft is going.
    const orbitR = Math.hypot(x, z) * K;
    this.orbit.setAttribute('r', orbitR.toFixed(1));
    this.orbit.setAttribute('stroke-dashoffset', (-orbitPhase * orbitR).toFixed(1));
    const edge = (a: number): string => `${(px + Math.cos(heading + a) * 150).toFixed(1)} ${(py + Math.sin(heading + a) * 150).toFixed(1)}`;
    this.cone.setAttribute('d', `M${edge(-halfField)}L${px.toFixed(1)} ${py.toFixed(1)}L${edge(halfField)}`);
  }

  /** One craft's light curve, oldest sample on the left, scaled to the range it currently spans. */
  private drawTrace(feed: Feed): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.trace.clientWidth * ratio);
    const h = Math.round(TRACE_H * ratio);
    if (w === 0) return;
    if (this.trace.width !== w || this.trace.height !== h) {
      this.trace.width = w;
      this.trace.height = h;
    }
    const ctx = this.traceCtx;
    ctx.clearRect(0, 0, w, h);
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of feed.samples) {
      if (Number.isNaN(v)) continue;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    if (hi < lo) return;
    // Never zoom in so far that noise looks like weather.
    const span = Math.max(hi - lo, hi * 0.06);
    const mid = (hi + lo) / 2;
    ctx.lineWidth = ratio;
    ctx.strokeStyle = this.accent;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < TRACE_SAMPLES; i++) {
      const v = feed.samples[(feed.head + i) % TRACE_SAMPLES];
      if (Number.isNaN(v)) {
        started = false; // a break: the craft was off screen
        continue;
      }
      const px = (i / (TRACE_SAMPLES - 1)) * w;
      const py = h / 2 - ((v - mid) / span) * (h - 4 * ratio);
      if (started) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      started = true;
    }
    ctx.stroke();
  }
}
