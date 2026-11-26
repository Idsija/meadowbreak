const MUTE_KEY = 'meadowbreak_muted_v1';

class MeadowSfx {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // ignore
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.13,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // ignore
    }
  }

  public cardPick(): void {
    this.tone(420, 560, 0.07, 'triangle', 0.09);
  }

  public sowSeed(): void {
    this.tone(240, 440, 0.11, 'sine', 0.13);
    this.tone(440, 620, 0.09, 'triangle', 0.09, 0.06);
  }

  public harvest(heirloom = false): void {
    if (heirloom) {
      this.tone(523, 659, 0.12, 'triangle', 0.14);
      this.tone(659, 784, 0.12, 'triangle', 0.14, 0.07);
      this.tone(784, 1046, 0.18, 'sine', 0.15, 0.14);
    } else {
      this.tone(480, 680, 0.11, 'triangle', 0.12);
      this.tone(680, 820, 0.12, 'sine', 0.11, 0.05);
    }
  }

  public actionBonk(): void {
    this.tone(210, 95, 0.14, 'sawtooth', 0.11);
    this.tone(320, 180, 0.09, 'triangle', 0.10, 0.03);
  }

  public tapeGraft(): void {
    this.tone(360, 520, 0.08, 'sine', 0.11);
    this.tone(540, 760, 0.12, 'triangle', 0.12, 0.07);
  }

  public dawnBell(): void {
    this.tone(587, 587, 0.18, 'sine', 0.12);
    this.tone(880, 880, 0.24, 'triangle', 0.10, 0.09);
  }

  public victoryFanfare(): void {
    this.tone(523, 523, 0.14, 'triangle', 0.13, 0);
    this.tone(659, 659, 0.14, 'triangle', 0.13, 0.1);
    this.tone(784, 784, 0.18, 'triangle', 0.14, 0.2);
    this.tone(1046, 1046, 0.30, 'sine', 0.16, 0.32);
  }
}

export const sfx = new MeadowSfx();
