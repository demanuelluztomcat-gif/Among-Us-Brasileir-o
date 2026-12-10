class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.12,
    delay = 0,
    slideToFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStep() {
    this.tone(110 + Math.random() * 25, 0.045, 'triangle', 0.028, 0, 70);
  }

  public playClick() {
    this.tone(540, 0.06, 'sine', 0.08, 0, 680);
  }

  public playTaskComplete() {
    this.tone(523.25, 0.12, 'triangle', 0.12, 0);
    this.tone(659.25, 0.12, 'triangle', 0.12, 0.08);
    this.tone(783.99, 0.22, 'triangle', 0.14, 0.16);
  }

  public playKill() {
    this.tone(180, 0.22, 'sawtooth', 0.18, 0, 48);
    this.tone(92, 0.3, 'square', 0.15, 0.04, 38);
  }

  public playKillByKind(kind: 'ARMA' | 'FACA' | 'LINGUA' | 'AMASSAR' | 'VIBORA') {
    if (kind === 'ARMA') {
      this.tone(820, 0.09, 'sawtooth', 0.22, 0, 90);
      this.tone(140, 0.26, 'square', 0.18, 0.03, 35);
    } else if (kind === 'FACA') {
      this.tone(1200, 0.1, 'triangle', 0.16, 0, 320);
      this.tone(240, 0.18, 'sawtooth', 0.18, 0.12, 65);
    } else if (kind === 'LINGUA') {
      this.tone(260, 0.14, 'sine', 0.16, 0, 920);
      this.tone(150, 0.24, 'sawtooth', 0.18, 0.14, 48);
    } else if (kind === 'AMASSAR') {
      this.tone(110, 0.18, 'square', 0.2, 0, 42);
      this.tone(72, 0.28, 'sawtooth', 0.2, 0.16, 30);
    } else {
      // VIBORA
      this.tone(1850, 0.22, 'sawtooth', 0.08, 0, 980);
      this.tone(220, 0.28, 'triangle', 0.16, 0.08, 55);
    }
  }

  public playShieldBlock() {
    this.tone(440, 0.14, 'triangle', 0.14, 0, 880);
    this.tone(880, 0.18, 'sine', 0.12, 0.08, 660);
  }

  public playAbility() {
    this.tone(360, 0.15, 'sine', 0.1, 0, 720);
    this.tone(540, 0.16, 'triangle', 0.09, 0.08, 860);
  }

  public playNoiseAlert() {
    this.tone(880, 0.15, 'square', 0.08, 0, 660);
    this.tone(880, 0.15, 'square', 0.08, 0.2, 660);
    this.tone(1046, 0.25, 'square', 0.09, 0.4, 784);
  }

  public playVent() {
    this.tone(240, 0.16, 'sine', 0.1, 0, 520);
    this.tone(420, 0.12, 'triangle', 0.07, 0.06, 180);
  }

  public playWhistleMeeting() {
    this.tone(2650, 0.16, 'sine', 0.08, 0, 2820);
    this.tone(2750, 0.28, 'sine', 0.08, 0.2, 2500);
    this.tone(196, 0.45, 'sawtooth', 0.12, 0.12, 146);
  }

  public playSabotageAlarm() {
    this.tone(440, 0.18, 'sawtooth', 0.11, 0, 320);
    this.tone(440, 0.18, 'sawtooth', 0.11, 0.24, 320);
  }

  public playVote() {
    this.tone(620, 0.08, 'sine', 0.09, 0, 740);
  }

  public playEject() {
    this.tone(360, 0.5, 'sine', 0.12, 0, 110);
    this.tone(240, 0.45, 'triangle', 0.09, 0.25, 85);
  }

  public playVictory(crewWon: boolean) {
    if (crewWon) {
      this.tone(523.25, 0.18, 'triangle', 0.13, 0);
      this.tone(659.25, 0.18, 'triangle', 0.13, 0.12);
      this.tone(783.99, 0.18, 'triangle', 0.13, 0.24);
      this.tone(1046.5, 0.4, 'triangle', 0.16, 0.36);
    } else {
      this.tone(220, 0.22, 'sawtooth', 0.12, 0);
      this.tone(207.65, 0.22, 'sawtooth', 0.12, 0.18);
      this.tone(185, 0.45, 'sawtooth', 0.14, 0.36, 130);
    }
  }
}

export const soundEngine = new SoundEngine();
