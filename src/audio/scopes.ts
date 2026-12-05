import type { Ambience } from './ambience';

const GAP = 8;
const INNER_RADIUS = 2;
const MIN_HZ = 20;
const MAX_HZ = 3000;
const FLOOR_DB = -92;
const CEIL_DB = -22;

/**
 * The audio section of the instrument panel. It shows a scrolling spectrogram (log frequency, one hue from the theme's
 * accent, as Loopromeda draws its own) and a stereo phase scope (mid up,
 * side across) with a correlation bar.
 */
export class Scopes {
  private readonly panel: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private column: ImageData;
  /** The spectrogram scrolls in its own buffer, so scrolling never touches the phase scope. */
  private readonly history = document.createElement('canvas');
  private readonly historyCtx = this.history.getContext('2d')!;
  private readonly palette: Uint8ClampedArray;
  private readonly accent: string;
  private readonly dbL = new Float32Array(4096);
  private readonly dbR = new Float32Array(4096);
  private readonly waveL = new Float32Array(1024);
  private readonly waveR = new Float32Array(1024);
  private specW = 176;
  private scope = 62;
  private readonly labels: HTMLSpanElement[] = [];
  private scale = 1;
  private peak = 0.02;
  private correlation = 0;
  private clock = 0;

  constructor(accent: readonly [number, number, number], parent: HTMLElement) {
    this.panel = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'label';
    Object.assign(head.style, { display: 'flex', marginBottom: '6px' });
    const label = (text: string, width: number) => {
      const el = document.createElement('span');
      el.textContent = text;
      el.style.width = `${width}px`;
      this.labels.push(el);
      return el;
    };
    head.append(label('Spectrum', this.specW + GAP), label('Phase', this.scope));
    this.canvas = document.createElement('canvas');
    // The canvas holds two charts side by side; each is clipped to its own
    // rounded rectangle in draw().
    Object.assign(this.canvas.style, { width: '100%', height: `${this.scope}px` });
    this.panel.append(head, this.canvas);
    parent.appendChild(this.panel);
    this.ctx = this.canvas.getContext('2d')!;
    this.accent = `rgb(${accent.map((c) => Math.round(Math.min(1, c * 1.1) * 255)).join(',')})`;

    // Level to colour: nothing, through the accent, to near white.
    this.palette = new Uint8ClampedArray(256 * 4);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      const toAccent = Math.min(1, t / 0.6);
      const toWhite = Math.max(0, (t - 0.6) / 0.4);
      for (let c = 0; c < 3; c++) {
        const a = accent[c] * 255;
        this.palette[i * 4 + c] = a + (244 - a) * toWhite;
      }
      // Quiet levels fade into the glass instead of sitting on a black box.
      this.palette[i * 4 + 3] = 255 * Math.min(1, Math.pow(toAccent, 1.4) * 0.85 + toWhite * 0.15);
    }
    this.column = this.ctx.createImageData(1, 1);
    this.resize();
  }

  /** Fits the two charts to the panel's width: the spectrogram takes what the scope leaves. */
  private resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const total = this.canvas.clientWidth;
    if (total === 0) return;
    const specW = total - GAP - this.scope;
    if (dpr === this.scale && specW === this.specW && this.column.height > 1) return;
    this.scale = dpr;
    this.specW = specW;
    this.labels[0].style.width = `${specW + GAP}px`;
    this.canvas.width = Math.round(total * dpr);
    this.canvas.height = Math.round(this.scope * dpr);
    this.column = this.ctx.createImageData(1, this.canvas.height);
    this.history.width = Math.round(specW * dpr);
    this.history.height = this.canvas.height;
  }

  /** Call once per rendered frame. */
  draw(ambience: Ambience, dtMs: number): void {
    const taps = ambience.taps();
    if (!taps) return;
    this.resize();
    const { ctx } = this;
    const s = this.scale;
    const w = Math.round(this.specW * s);
    const h = this.canvas.height;
    const x0 = Math.round((this.specW + GAP) * s);
    const size = Math.round(this.scope * s);

    // Clip everything to the two charts' rounded rectangles (inner radius of the card).
    const radius = INNER_RADIUS * s;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, radius);
    ctx.roundRect(x0, 0, size, h, radius);
    ctx.clip();

    // ---- spectrogram: scroll left about 30 px per second, paint one new column
    this.clock += dtMs;
    const step = 1000 / (30 * s);
    if (this.clock >= step) {
      this.clock = Math.min(this.clock - step, step);
      taps.left.getFloatFrequencyData(this.dbL);
      taps.right.getFloatFrequencyData(this.dbR);
      const hist = this.historyCtx;
      hist.globalCompositeOperation = 'copy';
      hist.drawImage(this.history, -1, 0);
      hist.globalCompositeOperation = 'source-over';
      const hzPerBin = taps.sampleRate / taps.left.fftSize;
      const px = this.column.data;
      for (let y = 0; y < h; y++) {
        // Each pixel row covers a band of bins; take the loudest so thin tones stay visible.
        const f0 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, 1 - (y + 1) / h);
        const f1 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, 1 - y / h);
        const b0 = Math.max(1, Math.floor(f0 / hzPerBin));
        const b1 = Math.min(this.dbL.length - 1, Math.max(b0, Math.ceil(f1 / hzPerBin)));
        let db = -200;
        for (let b = b0; b <= b1; b++) db = Math.max(db, this.dbL[b], this.dbR[b]);
        const i = Math.round(Math.min(1, Math.max(0, (db - FLOOR_DB) / (CEIL_DB - FLOOR_DB))) * 255) * 4;
        px[y * 4] = this.palette[i];
        px[y * 4 + 1] = this.palette[i + 1];
        px[y * 4 + 2] = this.palette[i + 2];
        px[y * 4 + 3] = this.palette[i + 3];
      }
      hist.putImageData(this.column, w - 1, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(this.history, 0, 0);
    }

    // ---- phase scope: mid vertical, side horizontal, trails fading
    // Fade the previous traces towards clear, so the scope has no box of its own.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(x0, 0, size, h);
    ctx.globalCompositeOperation = 'source-over';
    taps.left.getFloatTimeDomainData(this.waveL);
    taps.right.getFloatTimeDomainData(this.waveR);
    let peak = 1e-4, lr = 0, ll = 0, rr = 0;
    for (let i = 0; i < this.waveL.length; i++) {
      const l = this.waveL[i], r = this.waveR[i];
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      lr += l * r; ll += l * l; rr += r * r;
    }
    // Follow the level slowly so the figure keeps its size without pumping.
    this.peak += (peak - this.peak) * (peak > this.peak ? 0.3 : 0.02);
    this.correlation += (lr / Math.sqrt(ll * rr + 1e-20) - this.correlation) * 0.08;
    const cx = x0 + size / 2;
    const cy = (h - 8 * s) / 2;
    const gain = (size * 0.33) / this.peak;
    // Reticle: a ring at full scale and a crosshair, in hairlines.
    const ring = size * 0.33 * 1.32;
    ctx.strokeStyle = 'rgba(236, 231, 222, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.moveTo(cx, cy - ring); ctx.lineTo(cx, cy + ring);
    ctx.moveTo(cx - ring, cy); ctx.lineTo(cx + ring, cy);
    ctx.stroke();
    ctx.fillStyle = this.accent;
    ctx.globalAlpha = 0.55;
    const dot = Math.max(1, s * 0.75);
    for (let i = 0; i < this.waveL.length; i += 2) {
      const l = this.waveL[i], r = this.waveR[i];
      ctx.fillRect(cx + (l - r) * 0.7071 * gain, cy - (l + r) * 0.7071 * gain, dot, dot);
    }
    ctx.globalAlpha = 1;

    // correlation: -1 at the left (out of phase), +1 at the right (mono)
    const barY = h - 5 * s;
    ctx.clearRect(x0, barY - 2 * s, size, 7 * s);
    ctx.fillStyle = 'rgba(236, 231, 222, 0.16)';
    ctx.fillRect(x0 + 4 * s, barY, size - 8 * s, Math.max(1, s * 0.5));
    ctx.fillStyle = this.accent;
    ctx.fillRect(cx + this.correlation * (size / 2 - 6 * s) - 0.75 * s, barY - 2 * s, 1.5 * s, 5 * s);
    ctx.restore();
  }

  dispose(): void {
    this.panel.remove();
  }
}
