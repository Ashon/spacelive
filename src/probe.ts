import { tourPhase, type CameraState, type ShotMode } from './scene/camera';

const NS = 'http://www.w3.org/2000/svg';

/**
 * The craft in isometric view, seen from ahead, drawn from the design sheet's
 * geometry: the hull lies on the line of sight and passes through the centre
 * of one upright hexagonal origami sheet (shield, power and antenna in one).
 * The lens is sunk inside the nose behind rings of vanes; a ring behind the
 * mouth anchors the forward stays; two star trackers sit on the top face. The
 * tail mast runs out behind on the same axis to its stay collar and sensor
 * whiskers. Nothing is painted opaque: lines that pass behind the sheet or
 * the hull are masked out, so the panel's glass shows through.
 */
const CRAFT_SVG =
  `<svg xmlns="${NS}" viewBox="60 14 400 372" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">` +
  '<defs><mask id="behind-sheet"><path fill="#fff" d="M60 14H460V386H60Z"/><path fill="#000" d="M406.4 268.8L338.2 93L201.8 14.2L133.6 111.2L201.8 287L338.2 365.8Z"/></mask><mask id="behind-nose"><path fill="#fff" d="M60 14H460V386H60Z"/><path fill="#000" d="M181.5 206.4L196.5 185.1L255 151.3L285 168.7L300 207.3L285 228.7L226.5 262.4L196.5 245.1Z"/></mask><clipPath id="mouth"><path d="M237.4 238.6L224.4 205.4L198.6 190.5L185.7 208.9L198.6 242.1L224.4 257Z"/></clipPath></defs><g mask="url(#behind-sheet)"><path d="M406.4 268.8L379.1 127M338.2 93L379.1 127M201.8 14.2L379.1 127M133.6 111.2L379.1 127M201.8 287L379.1 127M338.2 365.8L379.1 127" opacity=".55" stroke-width="1.4"/><path d="M320.7 160.8L396.7 116.9"/><path d="M328.5 153.6L334.3 155.6M334.3 155.6L340.1 146.8M340.1 146.8L346 148.8M346 148.8L351.8 140.1M351.8 140.1L357.7 142.1M357.7 142.1L363.5 133.3" opacity=".55" stroke-width="1.4"/></g><circle cx="379.1" cy="127" r="3.5"/><path class="accent" d="M396.7 116.9L422 103.4M396.7 116.9L402.5 112.4"/><circle cx="404.4" cy="112.4" r="6" class="hull"/><g mask="url(#behind-nose)"><path class="sheet" d="M406.4 268.8L338.2 93L201.8 14.2L133.6 111.2L201.8 287L338.2 365.8Z"/><path d="M338.2 365.8L406.4 268.8L338.2 93L201.8 14.2L206.1 11.8L342.5 90.5L410.7 266.3L342.5 363.3Z"/><path d="M335.5 227.8L302.7 143.4L237.3 105.6L204.5 152.2L237.3 236.6L302.7 274.4ZM370.9 248.3L320.5 118.2L219.5 59.9L169.1 131.7L219.5 261.8L320.5 320.1Z" opacity=".35" stroke-width="1.4"/><path d="M300 207.3L338.2 93M285 168.7L201.8 14.2M255 151.3L133.6 111.2M240 172.7L201.8 287M255 211.3L338.2 365.8M285 228.7L406.4 268.8" opacity=".55" stroke-width="1.4"/><path d="M300 207.3L372.3 180.9M285 168.7L270 53.6M255 151.3L167.7 62.7M240 172.7L167.7 199.1M255 211.3L270 326.4M285 228.7L372.3 317.3" opacity=".4" stroke-width="1.4" stroke-dasharray="7 6"/><path d="M350.7 178.1L335.7 139.4L305.7 122.1L290.7 143.4L305.7 182.1L335.7 199.4ZM350.7 178.1L300 207.3M335.7 139.4L285 168.7M305.7 122.1L255 151.3M290.7 143.4L240 172.7M305.7 182.1L255 211.3M335.7 199.4L285 228.7" opacity=".4" stroke-width="1.4" stroke-dasharray="4 5"/><path class="hull" d="M306 210.8L288 164.4L252 143.5L234 169.2L252 215.6L288 236.5Z" stroke-width="1.4"/><circle cx="306" cy="210.8" r="2.6" stroke-width="1.4"/><circle cx="288" cy="164.4" r="2.6" stroke-width="1.4"/><circle cx="252" cy="143.5" r="2.6" stroke-width="1.4"/><circle cx="234" cy="169.2" r="2.6" stroke-width="1.4"/><circle cx="252" cy="215.6" r="2.6" stroke-width="1.4"/><circle cx="288" cy="236.5" r="2.6" stroke-width="1.4"/></g><path class="hull" stroke="none" d="M181.5 206.4L196.5 185.1L255 151.3L285 168.7L300 207.3L285 228.7L226.5 262.4L196.5 245.1Z"/><path d="M241.6 241.1L226.5 202.4L196.5 185.1L181.5 206.4L196.5 245.1L226.5 262.4ZM226.5 262.4L285 228.7M241.6 241.1L300 207.3M226.5 202.4L285 168.7M196.5 185.1L255 151.3"/><path d="M265.5 239.9L280.5 218.6L265.5 179.9L235.5 162.6M246 251.2L261 229.8L246 191.2L216 173.8" opacity=".55" stroke-width="1.4"/><path d="M228.7 173.5L234.9 177.1L241.2 173.5L239.2 167L233 163.4L226.7 167ZM226.7 167L233 170.6L239.2 167L233 163.4Z" stroke-width="1.4"/><path d="M240.4 180.2L246.6 183.8L252.9 180.2L250.9 173.7L244.7 170.1L238.4 173.7ZM238.4 173.7L244.7 177.3L250.9 173.7L244.7 170.1Z" stroke-width="1.4"/><path d="M234.3 260.8L250.2 238.2L234.3 197.2L202.5 178.8" stroke-width="3.2"/><path d="M406.4 268.8L250.2 238.2M338.2 93L234.3 197.2M201.8 14.2L202.5 178.8M133.6 111.2L186.6 201.4M201.8 287L202.5 242.4M338.2 365.8L234.3 260.8" opacity=".55" stroke-width="1.4"/><path class="mouth" d="M237.4 238.6L224.4 205.4L198.6 190.5L185.7 208.9L198.6 242.1L224.4 257Z" stroke-width="1.4"/><g clip-path="url(#mouth)"><path d="M241 234.4L240.2 226.8L237.8 218.7L233.9 210.8L229 203.6L223.2 197.4L217 192.9L210.8 190.3L205 189.7L200.1 191.2L196.2 194.8L193.9 200.1L193 206.8L193.9 214.4L196.2 222.5L200.1 230.4L205 237.6L210.8 243.8L217 248.3L223.2 250.9L229 251.5L233.9 250L237.8 246.4L240.2 241.1ZM245.1 230.5L244.3 223.3L242 215.7L238.4 208.2L233.8 201.4L228.3 195.6L222.5 191.3L216.6 188.9L211.2 188.3L206.5 189.8L202.9 193.1L200.6 198.1L199.9 204.4L200.6 211.6L202.9 219.2L206.5 226.7L211.2 233.5L216.6 239.3L222.5 243.5L228.3 246L233.8 246.6L238.4 245.1L242 241.8L244.3 236.8ZM249.2 226.6L248.4 219.8L246.3 212.7L242.9 205.6L238.5 199.2L233.4 193.8L227.9 189.8L222.4 187.4L217.3 186.9L212.9 188.3L209.5 191.4L207.4 196.1L206.7 202L207.4 208.8L209.5 215.9L212.9 223L217.3 229.4L222.4 234.8L227.9 238.8L233.4 241.2L238.5 241.7L242.9 240.3L246.3 237.2L248.4 232.5Z" opacity=".55" stroke-width="1.4"/><path class="accent" d="M252.5 222.6L251.8 216.4L249.9 209.9L246.8 203.4L242.7 197.5L238 192.6L233 188.9L227.9 186.7L223.2 186.3L219.2 187.5L216.1 190.4L214.2 194.7L213.5 200.1L214.2 206.3L216.1 212.9L219.2 219.3L223.2 225.2L227.9 230.2L233 233.9L238 236L242.7 236.5L246.8 235.2L249.9 232.4L251.8 228.1Z" stroke-width="3"/></g>' +
  '</svg>';

// Plan view, upright: the hole at the top, +z (toward the craft) running down, +x to the right.
const MAP_W = 82;
const MAP_H = 140;
const K = MAP_H / 19; // pixels per Schwarzschild radius
const mapX = (x: number): number => (x + 2.3) * K;
const mapY = (z: number): number => (z + 5) * K;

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
    const px = mapX(x);
    const py = mapY(z);
    this.dot.setAttribute('cx', px.toFixed(1));
    this.dot.setAttribute('cy', py.toFixed(1));
    const heading = Math.atan2(cam.mat[8], cam.mat[6]); // forward, in map axes
    const edge = (a: number): string => `${(px + Math.cos(heading + a) * 150).toFixed(1)} ${(py + Math.sin(heading + a) * 150).toFixed(1)}`;
    this.cone.setAttribute('d', `M${edge(-halfField)}L${px.toFixed(1)} ${py.toFixed(1)}L${edge(halfField)}`);
  }
}
