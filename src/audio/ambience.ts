import session from './jupiter.session.json';
import processorCode from './loopromeda-processor.js?raw';

/**
 * Background ambience, synthesised live by Loopromeda's audio engine running
 * in an AudioWorklet. Nothing is streamed or sampled: the worklet is handed a
 * Loopromeda project (audio/jupiter.loopromeda.json, pre-digested into port
 * messages by `npm run audio`) and plays it.
 *
 * Browsers only let audio start after a user gesture, so until one happens
 * this waits for the first pointer or key press.
 */
export class Ambience {
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private stereo: { left: AnalyserNode; right: AnalyserNode; sampleRate: number } | null = null;
  private readonly scope = new Float32Array(2048);
  private starting: Promise<void> | null = null;
  private volume = 0.6;
  private enabled = false;
  private held = false;

  /** Turns the ambience on or off; safe to call repeatedly. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) void this.ensureStarted();
    this.apply();
  }

  /** 0..1. */
  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    this.apply();
  }

  /** Silences the ambience while the wallpaper is paused or hidden. */
  setHeld(held: boolean): void {
    this.held = held;
    this.apply();
  }

  /** Left and right analysers once audio is running, for the scopes. */
  taps(): { left: AnalyserNode; right: AnalyserNode; sampleRate: number } | null {
    return this.context?.state === 'running' ? this.stereo : null;
  }

  /** For the stats overlay: the context's state and the output level in dBFS. */
  status(): string {
    if (!this.enabled) return 'off';
    if (!this.context || !this.analyser) return 'starting';
    if (this.context.state !== 'running') return `${this.context.state} (click to start)`;
    this.analyser.getFloatTimeDomainData(this.scope);
    let sum = 0;
    for (const v of this.scope) sum += v * v;
    return `${(10 * Math.log10(sum / this.scope.length + 1e-12)).toFixed(0)} dBFS`;
  }

  private apply(): void {
    const { context, gain } = this;
    if (!context || !gain) return;
    const audible = this.enabled && !this.held;
    // The reference recording sits near -32 dBFS; the gain brings the default
    // volume up to a comfortable background level. Ramped, so no clicks.
    gain.gain.setTargetAtTime(audible ? this.volume * 3 : 0, context.currentTime, audible ? 1.2 : 0.25);
    if (audible && context.state === 'suspended') void context.resume().catch(() => undefined);
    // Stop the audio thread entirely once the fade-out has finished.
    if (!audible) window.setTimeout(() => { if (!(this.enabled && !this.held)) void context.suspend(); }, 1500);
  }

  private ensureStarted(): Promise<void> {
    this.starting ??= this.start().catch((e) => {
      console.warn('ambience unavailable:', e);
    });
    return this.starting;
  }

  private async start(): Promise<void> {
    if (!('audioWorklet' in AudioContext.prototype)) throw new Error('AudioWorklet is not supported here');
    const context = new AudioContext({ latencyHint: 'playback' });
    // The processor is inlined in the page, so the build stays a single
    // self-contained file. A Blob URL works on http(s); a page opened from
    // file:// has an opaque origin that may not load its own Blobs as a
    // worklet module, so a data: URL is the fallback.
    const url = URL.createObjectURL(new Blob([processorCode], { type: 'text/javascript' }));
    try {
      await context.audioWorklet.addModule(url);
    } catch {
      const bytes = new TextEncoder().encode(processorCode);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      await context.audioWorklet.addModule(`data:text/javascript;base64,${btoa(binary)}`);
    } finally {
      URL.revokeObjectURL(url);
    }
    const node = new AudioWorkletNode(context, 'loopromeda-synth', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    for (const message of session as unknown[]) node.port.postMessage(message);

    const gain = context.createGain();
    gain.gain.value = 0;
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    node.connect(gain).connect(context.destination);
    gain.connect(analyser);
    this.context = context;
    this.gain = gain;
    this.analyser = analyser;

    // Separate left and right taps for the spectrogram and the phase scope.
    const splitter = context.createChannelSplitter(2);
    const left = context.createAnalyser();
    const right = context.createAnalyser();
    for (const a of [left, right]) {
      a.fftSize = 8192;
      a.smoothingTimeConstant = 0.5;
    }
    gain.connect(splitter);
    splitter.connect(left, 0);
    splitter.connect(right, 1);
    this.stereo = { left, right, sampleRate: context.sampleRate };

    if (context.state !== 'running') {
      const wake = () => {
        if (this.enabled && !this.held) void context.resume().catch(() => undefined);
        if (context.state === 'running') {
          window.removeEventListener('pointerdown', wake);
          window.removeEventListener('keydown', wake);
        }
      };
      window.addEventListener('pointerdown', wake);
      window.addEventListener('keydown', wake);
    }
    this.apply();
  }
}
