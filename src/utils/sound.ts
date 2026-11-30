class StudioSound {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(freq: number, durationSec: number, type: OscillatorType = 'sine', gainVal = 0.08, delaySec = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore Web Audio failures on restricted browsers
    }
  }

  public playTick(urgent = false): void {
    this.tone(urgent ? 880 : 620, 0.06, 'triangle', urgent ? 0.07 : 0.04);
  }

  public playSubmit(): void {
    this.tone(523.25, 0.1, 'sine', 0.07, 0);
    this.tone(659.25, 0.14, 'sine', 0.07, 0.07);
  }

  public playReveal(): void {
    this.tone(440, 0.12, 'triangle', 0.07, 0);
    this.tone(554.37, 0.12, 'triangle', 0.07, 0.09);
    this.tone(659.25, 0.22, 'triangle', 0.08, 0.18);
  }

  public playPodium(): void {
    this.tone(523.25, 0.14, 'triangle', 0.08, 0);
    this.tone(659.25, 0.14, 'triangle', 0.08, 0.12);
    this.tone(783.99, 0.16, 'triangle', 0.08, 0.24);
    this.tone(1046.5, 0.35, 'triangle', 0.09, 0.38);
  }
}

export const studioSound = new StudioSound();
