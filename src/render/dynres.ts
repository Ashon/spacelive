const LADDER = [0.5, 0.58, 0.67, 0.77, 0.88, 1.0];

/**
 * Dynamic resolution controller. Walks a fixed ladder of scales (so render
 * targets are only reallocated on a step) to keep frame cost inside a budget.
 *
 * With GPU timer queries the cost is known directly and the next step up can
 * be predicted. Without them, only missed frames are observable, so it steps
 * down on sustained overruns and probes upward with exponential back-off.
 */
export class DynRes {
  private idx = LADDER.length - 1;
  private ema = 0;
  private overMs = 0;
  private underMs = 0;
  private sinceChange = 0;
  private probeWait = 8000;
  private lastStepUp = false;

  constructor(private budgetMs: number) {}

  get scale(): number {
    return LADDER[this.idx];
  }

  setBudget(ms: number): void {
    this.budgetMs = ms;
  }

  /** Feed one frame; returns true when the scale changed. */
  update(dtMs: number, gpuMs: number | null): boolean {
    this.sinceChange += dtMs;
    const sample = gpuMs ?? dtMs;
    this.ema = this.ema === 0 ? sample : this.ema + (sample - this.ema) * 0.1;
    if (this.sinceChange < 400) return false; // let the average settle after a switch

    return gpuMs !== null ? this.updateTimed(dtMs) : this.updateBlind(dtMs);
  }

  private updateTimed(dtMs: number): boolean {
    const b = this.budgetMs;
    if (this.ema > b * 0.85 && this.idx > 0) {
      this.overMs += dtMs;
      if (this.overMs > 250) return this.step(-1);
    } else {
      this.overMs = 0;
    }
    if (this.idx < LADDER.length - 1) {
      const ratio = LADDER[this.idx + 1] / LADDER[this.idx];
      if (this.ema * ratio * ratio < b * 0.72) {
        this.underMs += dtMs;
        if (this.underMs > 1500) return this.step(1);
      } else {
        this.underMs = 0;
      }
    }
    return false;
  }

  private updateBlind(dtMs: number): boolean {
    const over = this.ema > this.budgetMs * 1.22;
    if (over && this.idx > 0) {
      this.overMs += dtMs;
      if (this.overMs > 600) {
        // A probe that failed quickly means this level is out of reach for now.
        if (this.lastStepUp && this.sinceChange < 5000) this.probeWait = Math.min(this.probeWait * 2, 120000);
        return this.step(-1);
      }
    } else {
      this.overMs = 0;
    }
    if (!over && this.idx < LADDER.length - 1) {
      this.underMs += dtMs;
      if (this.underMs > this.probeWait) return this.step(1);
    }
    return false;
  }

  private step(dir: number): boolean {
    this.idx += dir;
    this.lastStepUp = dir > 0;
    this.overMs = 0;
    this.underMs = 0;
    this.sinceChange = 0;
    this.ema = 0;
    return true;
  }
}
