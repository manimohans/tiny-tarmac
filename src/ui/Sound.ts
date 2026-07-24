class SoundEngine {
  muted = false;
  private ctx: AudioContext | null = null;
  private ambient: { gain: GainNode; oscs: OscillatorNode[] } | null = null;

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
    if (this.muted) this.stopAmbient();
    return this.muted;
  }

  /** Very quiet tower-room hum under the game; starts after the first user gesture. */
  startAmbient(): void {
    const ctx = this.ensure();
    if (!ctx || this.ambient) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.013, ctx.currentTime + 2.5);
    gain.connect(ctx.destination);
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = 52;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 78.5;
    const o2gain = ctx.createGain();
    o2gain.gain.value = 0.4;
    o1.connect(gain);
    o2.connect(o2gain).connect(gain);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.005;
    lfo.connect(lfoGain).connect(gain.gain);
    o1.start();
    o2.start();
    lfo.start();
    this.ambient = { gain, oscs: [o1, o2, lfo] };
  }

  stopAmbient(): void {
    if (!this.ambient || !this.ctx) return;
    const a = this.ambient;
    this.ambient = null;
    a.gain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.4);
    setTimeout(() => a.oscs.forEach((o) => o.stop()), 600);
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
