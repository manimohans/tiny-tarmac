class SoundEngine {
  muted = false;
  private ctx: AudioContext | null = null;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, glideTo = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (glideTo > 0) osc.frequency.exponentialRampToValueAtTime(glideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0004, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  select(): void {
    this.blip(540, 0.06, 'triangle', 0.045);
  }

  confirm(): void {
    this.blip(620, 0.07, 'triangle', 0.055);
    this.blip(830, 0.09, 'triangle', 0.05, 990);
  }

  landed(): void {
    this.blip(520, 0.12, 'sine', 0.06, 390);
  }

  departed(): void {
    this.blip(390, 0.14, 'sine', 0.055, 620);
  }

  warn(): void {
    this.blip(300, 0.16, 'square', 0.03);
  }

  lowFuel(): void {
    this.blip(240, 0.18, 'square', 0.035);
    this.blip(200, 0.22, 'square', 0.03);
  }

  cancel(): void {
    this.blip(420, 0.2, 'sawtooth', 0.03, 180);
  }

  crash(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 1.6;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.12;
    src.connect(gain).connect(ctx.destination);
    src.start();
    this.blip(90, 0.5, 'sine', 0.12, 42);
  }
}

export const sound = new SoundEngine();
