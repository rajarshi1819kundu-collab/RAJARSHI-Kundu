import type { GameSettings } from './types';

/**
 * Procedural Web Audio API sound effects and looping cyberpunk synthwave
 * music sequencer. Zero external audio files required.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private sfxVolume = 0.72;
  private musicVolume = 0.48;

  private musicTimer: number | null = null;
  private musicPlaying = false;
  private musicIntense = false;
  private stepIndex = 0;

  // D minor cyberpunk bassline (MIDI notes)
  private readonly bassPattern = [
    38, 38, 50, 38, 41, 38, 45, 38,
    34, 34, 46, 34, 36, 36, 48, 43,
  ];
  // Pulsing arpeggio lead (MIDI notes)
  private readonly arpPattern = [
    62, 65, 69, 74, 69, 65, 62, 69,
    58, 62, 65, 70, 60, 64, 67, 72,
  ];

  public applySettings(settings: Pick<GameSettings, 'muted' | 'sfxVolume' | 'musicVolume'>): void {
    this.muted = settings.muted;
    this.sfxVolume = settings.sfxVolume;
    this.musicVolume = settings.musicVolume;
    this.syncGains();
  }

  /** Lazily initializes or resumes AudioContext on a user gesture. */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();

        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        this.syncGains();
      } catch {
        this.ctx = null;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.42, now, 0.03);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 0.6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  public setBossIntensity(intense: boolean): void {
    this.musicIntense = intense;
  }

  public startMusic(): void {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    const stepMs = 122; // ~123 BPM 16th notes
    this.musicTimer = window.setInterval(() => {
      if (!this.musicPlaying || this.muted) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.playMusicStep(this.stepIndex);
      this.stepIndex = (this.stepIndex + 1) % 16;
    }, stepMs);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    // 1. Driving sawtooth synthwave bass
    const bassNote = this.bassPattern[step];
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassEnv = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(this.midiToFreq(bassNote), now);

    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(this.musicIntense ? 640 : 420, now);
    bassFilter.frequency.exponentialRampToValueAtTime(140, now + 0.11);

    bassEnv.gain.setValueAtTime(0.001, now);
    bassEnv.gain.linearRampToValueAtTime(0.26, now + 0.01);
    bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    bassOsc.connect(bassFilter);
    bassFilter.connect(bassEnv);
    bassEnv.connect(this.musicGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.12);

    // 2. Four-on-the-floor kick drum
    if (step % 4 === 0) {
      const kickOsc = this.ctx.createOscillator();
      const kickEnv = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(130, now);
      kickOsc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
      kickEnv.gain.setValueAtTime(0.45, now);
      kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      kickOsc.connect(kickEnv);
      kickEnv.connect(this.musicGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.12);
    }

    // 3. Snare / clap on 4 and 12
    if ((step === 4 || step === 12) && this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650, now);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.2, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      noise.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);
      noise.start(now);
      noise.stop(now + 0.09);
    }

    // 4. Crisp hi-hat on off-beats
    if (step % 2 === 1 && this.noiseBuffer) {
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7200, now);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(this.musicIntense ? 0.08 : 0.045, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      hat.connect(hp);
      hp.connect(env);
      env.connect(this.musicGain);
      hat.start(now);
      hat.stop(now + 0.04);
    }

    // 5. Cyber arpeggio synth (always pulsing softly, sharper during boss waves)
    if (this.musicIntense || step % 2 === 0) {
      const arpNote = this.arpPattern[step] + (this.musicIntense ? 12 : 0);
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = this.musicIntense ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(arpNote), now);
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(this.musicIntense ? 0.085 : 0.07, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(env);
      env.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  }

  public playShoot(heavy = false): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    const startFreq = (heavy ? 520 : 880) * jitter;
    const endFreq = (heavy ? 120 : 210) * jitter;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.075);

    env.gain.setValueAtTime(heavy ? 0.16 : 0.13, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playHit(isCrit = false): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = isCrit ? 'square' : 'sine';
    const base = isCrit ? 1180 : 620;
    osc.frequency.setValueAtTime(base * (0.94 + Math.random() * 0.12), now);
    osc.frequency.exponentialRampToValueAtTime(isCrit ? 480 : 240, now + 0.055);
    env.gain.setValueAtTime(isCrit ? 0.16 : 0.11, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExplosion(scale = 1): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dur = Math.min(0.45, 0.18 + scale * 0.09);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980 * Math.min(1.5, scale), now);
      filter.frequency.exponentialRampToValueAtTime(90, now + dur);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(Math.min(0.35, 0.2 * scale), now);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + dur + 0.02);
    }

    const sub = this.ctx.createOscillator();
    const subEnv = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + dur);
    subEnv.gain.setValueAtTime(Math.min(0.32, 0.18 * scale), now);
    subEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(subEnv);
    subEnv.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + dur + 0.02);
  }

  public playDash(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(600, now);
      bp.frequency.exponentialRampToValueAtTime(2800, now + 0.12);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.18, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(bp);
      bp.connect(env);
      env.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.15);
    }

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    env.gain.setValueAtTime(0.12, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPowerUp(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.16, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playBomb(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    this.playExplosion(2.2);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.52);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  public playBossAlert(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.24;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.linearRampToValueAtTime(510, t + 0.16);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.18, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.21);
    }
  }

  public playPlayerHurt(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.2);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playLevelUp(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.14, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playUiClick(soft = false): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(soft ? 660 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(soft ? 520 : 1240, now + 0.045);
    env.gain.setValueAtTime(soft ? 0.06 : 0.1, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playAchievement(): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.13, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
