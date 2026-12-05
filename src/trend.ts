const H = 34;
const SAMPLES = 260;
const FPS_TOP = 70; // frames per second at the top of the graph

/**
 * Frame-rate and GPU-time history: two hairline traces over the last few
 * seconds on a transparent ground, with a dashed guide where 60 fps and
 * 16.7 ms coincide.
 */
export class Trend {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly fps = new Float32Array(SAMPLES);
  private readonly gpu = new Float32Array(SAMPLES).fill(-1);
  private head = 0;
  private width = 0;
  private scale = 0;

  constructor(parent: HTMLElement) {
    const legend = document.createElement('div');
    legend.className = 'label legend';
    legend.innerHTML = '<span><i class="fg"></i>fps</span><span><i class="accent"></i>gpu</span><span class="right">60 fps · 16.7 ms</span>';
    Object.assign(this.canvas.style, { width: '100%', height: `${H}px` });
    parent.append(legend, this.canvas);
  }

  /** Records one frame and redraws. `gpuMs` is null where timer queries are unavailable. */
  push(fps: number, gpuMs: number | null): void {
    this.fps[this.head] = fps;
    this.gpu[this.head] = gpuMs ?? -1;
    this.head = (this.head + 1) % SAMPLES;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssWidth = this.canvas.clientWidth;
    if (cssWidth === 0) return;
    if (dpr !== this.scale || cssWidth !== this.width) {
      this.scale = dpr;
      this.width = cssWidth;
      this.canvas.width = Math.round(cssWidth * dpr);
      this.canvas.height = Math.round(H * dpr);
    }
    const { ctx } = this;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const style = getComputedStyle(this.canvas);
    ctx.clearRect(0, 0, w, h);

    const guide = Math.round(h - (60 / FPS_TOP) * (h - 2)) - 0.5;
    ctx.strokeStyle = style.getPropertyValue('--hud-line');
    ctx.lineWidth = 1;
    ctx.setLineDash([2 * dpr, 4 * dpr]);
    ctx.beginPath();
    ctx.moveTo(0, guide);
    ctx.lineTo(w, guide);
    ctx.stroke();
    ctx.setLineDash([]);

    const trace = (data: Float32Array, top: number, colour: string, alpha: number) => {
      ctx.strokeStyle = colour;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = dpr;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < SAMPLES; i++) {
        const v = data[(this.head + i) % SAMPLES];
        if (v < 0 || (v === 0 && !pen)) { pen = false; continue; }
        const x = (i / (SAMPLES - 1)) * w;
        const y = h - Math.min(1, v / top) * (h - 2) - 1;
        if (pen) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        pen = true;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    // GPU time is scaled so 16.7 ms lands on the 60 fps guide.
    trace(this.gpu, (16.7 * FPS_TOP) / 60, style.getPropertyValue('--hud-accent'), 0.9);
    trace(this.fps, FPS_TOP, style.getPropertyValue('--hud-fg'), 0.75);
  }
}
