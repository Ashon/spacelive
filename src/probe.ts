import { tourPhase, type CameraState, type ShotMode } from './scene/camera';

const NS = 'http://www.w3.org/2000/svg';

/**
 * The craft in isometric view, seen from ahead: the hull lies on the line of
 * sight and passes through the centre of one upright hexagonal origami sheet
 * (shield, power and antenna in one). The lens is sunk inside the nose, ahead of the
 * sheet; the tail mast runs out behind on the same axis, and thin stays tie
 * the sheet's corners to the nose ring and the tail. Nothing is painted
 * opaque: lines that pass behind the sheet or the hull are masked out, so
 * the panel's glass shows through the drawing. Generated from the
 * design sheet's geometry.
 */
const CRAFT_SVG =
  `<svg xmlns="${NS}" viewBox="0 0 116 64" fill="none" stroke="currentColor" stroke-width="0.8" stroke-linejoin="round" stroke-linecap="round">` +
  '<defs><mask id="behind-sheet"><path fill="#fff" d="M0 0H116V64H0Z"/><path fill="#000" d="M71.6 42.9L61.3 16.3L40.7 4.4L30.4 19.1L40.7 45.7L61.3 57.6Z"/></mask><mask id="behind-nose"><path fill="#fff" d="M0 0H116V64H0Z"/><path fill="#000" d="M37.6 33.5L39.9 30.3L48.7 25.2L53.3 27.8L55.5 33.6L53.3 36.8L44.4 41.9L39.9 39.3Z"/></mask></defs><g mask="url(#behind-sheet)"><path d="M71.6 42.9L67.5 21.5M61.3 16.3L67.5 21.5M40.7 4.4L67.5 21.5M30.4 19.1L67.5 21.5M40.7 45.7L67.5 21.5M61.3 57.6L67.5 21.5" opacity=".5" stroke-width="0.5"/><path d="M58.7 26.6L71.6 19.1"/></g><circle cx="72.2" cy="18.8" r="1.5"/><g mask="url(#behind-nose)"><path class="sheet" d="M71.6 42.9L61.3 16.3L40.7 4.4L30.4 19.1L40.7 45.7L61.3 57.6Z"/><path d="M55.5 33.6L61.3 16.3M53.3 27.8L40.7 4.4M48.7 25.2L30.4 19.1M46.5 28.4L40.7 45.7M48.7 34.2L61.3 57.6M53.3 36.8L71.6 42.9" opacity=".4"/></g><path class="hull" stroke="none" d="M37.6 33.5L39.9 30.3L48.7 25.2L53.3 27.8L55.5 33.6L53.3 36.8L44.4 41.9L39.9 39.3Z"/><path d="M46.7 38.7L44.4 32.9L39.9 30.3L37.6 33.5L39.9 39.3L44.4 41.9ZM44.4 41.9L53.3 36.8M46.7 38.7L55.5 33.6M44.4 32.9L53.3 27.8M39.9 30.3L48.7 25.2" opacity=".7"/><path d="M71.6 42.9L47.4 38.3M61.3 16.3L45.2 32.4M40.7 4.4L40.6 29.8M30.4 19.1L38.4 33.1M40.7 45.7L40.6 38.9M61.3 57.6L45.2 41.5" opacity=".55" stroke-width="0.5"/><path class="accent" d="M45.3 37.9L45.2 37L45 36.2L44.6 35.3L44.1 34.4L43.5 33.7L42.9 33L42.2 32.5L41.5 32.2L40.8 32.1L40.2 32.2L39.7 32.5L39.4 32.9L39.2 33.6L39.1 34.3L39.2 35.2L39.4 36L39.7 36.9L40.2 37.8L40.8 38.5L41.5 39.2L42.2 39.7L42.9 40L43.5 40.1L44.1 40L44.6 39.7L45 39.3L45.2 38.6Z" stroke-width="1.1"/>' +
  '</svg>';

// Plan view: +z (toward the craft) runs right, +x runs up.
const MAP_W = 116;
const MAP_H = 64;
const K = MAP_W / 19; // pixels per Schwarzschild radius
const mapX = (z: number): number => (z + 5) * K;
const mapY = (x: number): number => (9.2 - x) * K;

interface Cell {
  value: HTMLSpanElement;
  unit: HTMLElement;
}

/**
 * The observer's card, under the title bar. The picture is what this craft
 * sees, so every figure here is read off the camera: where it holds station,
 * how far out, how high over the disk, and what lens it has on.
 */
export class Probe {
  private readonly cells: Record<string, Cell> = {};
  private readonly dot: SVGCircleElement;
  private readonly cone: SVGPathElement;
  private clock = 1e9;

  constructor(private readonly host: HTMLElement) {
    const head = document.createElement('div');
    head.className = 'head';
    head.innerHTML = '<span class="name">Kestrel</span><span class="label">SLV-1 · Disk observer</span>';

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
      `<path class="cone"/><circle class="accent" cx="${hx}" cy="${hy}" r="${K}" fill="#050506" stroke-width="1.2"/>` +
      '<circle class="dot" r="1.9"/></svg><figcaption class="label">Station plan</figcaption>';
    this.cone = plan.querySelector('.cone') as SVGPathElement;
    this.dot = plan.querySelector('.dot') as SVGCircleElement;
    figures.append(craft, plan);

    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const [key, label] of [
      ['station', 'Station'], ['range', 'Range'], ['elev', 'Elevation'],
      ['focal', 'Focal length'], ['field', 'Field'], ['roll', 'Roll'],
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
    host.append(head, figures, grid);
  }

  setVisible(visible: boolean): void {
    this.host.hidden = !visible;
  }

  /** Call once per rendered frame while the card is shown. */
  update(elapsedMs: number, cam: CameraState, aspect: number, simTime: number, mode: ShotMode): void {
    this.clock += elapsedMs;
    if (this.clock < 120) return;
    this.clock = 0;

    const [x, y, z] = cam.pos;
    const range = Math.hypot(x, y, z);
    const deg = 180 / Math.PI;
    const set = (key: string, value: string, unit = ''): void => {
      this.cells[key].value.textContent = value;
      this.cells[key].unit.textContent = unit;
    };
    const phase = tourPhase(simTime, mode);
    set('station', phase.to ? `→ ${phase.to}` : phase.from, phase.to ? `${Math.round(phase.progress * 100)}%` : 'hold');
    set('range', range.toFixed(2), 'rs');
    set('elev', (Math.asin(y / range) * deg).toFixed(1), '°');
    // 35 mm equivalent: a 24 mm tall frame behind the same vertical field.
    set('focal', (12 / cam.tanFov).toFixed(0), 'mm');
    const halfField = Math.atan(cam.tanFov * aspect);
    set('field', (halfField * 2 * deg).toFixed(0), '°');
    set('roll', (Math.atan2(cam.mat[1], cam.mat[4]) * deg).toFixed(1), '°');

    // Plan view: the craft and the wedge of sky inside the frame.
    const px = mapX(z);
    const py = mapY(x);
    this.dot.setAttribute('cx', px.toFixed(1));
    this.dot.setAttribute('cy', py.toFixed(1));
    const heading = Math.atan2(-cam.mat[6], cam.mat[8]); // forward, in map axes
    const edge = (a: number): string => `${(px + Math.cos(heading + a) * 150).toFixed(1)} ${(py + Math.sin(heading + a) * 150).toFixed(1)}`;
    this.cone.setAttribute('d', `M${edge(-halfField)}L${px.toFixed(1)} ${py.toFixed(1)}L${edge(halfField)}`);
  }
}
