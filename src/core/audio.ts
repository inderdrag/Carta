/* ==========================================================================
   Carta v3.0 Layered Acoustic Foley & Salon Ambient Audio Engine
   - Multi-layered linen card slide & crisp baize thud with subtle pitch jitter
   - Resonant Paulson clay chip stack clinks & pot sweep cascades
   - Machined brass vault tumbler click
   - Optional procedural club ambient beds: Quiet Jazz / Hearth Fireplace / Rain
   ========================================================================== */

export type AmbientMode = 'off' | 'jazz' | 'fireplace' | 'rain';

class FoleyAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private longNoiseBuffer: AudioBuffer | null = null;
  public enabled = true;

  // Ambient synthesizer nodes
  private ambientMode: AmbientMode = 'off';
  private ambientVolume = 0.28;
  private ambientMasterGain: GainNode | null = null;
  private ambientStoppers: Array<() => void> = [];

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.045 * white) / 1.045;
        lastOut = data[i];
      }
      this.noiseBuffer = buffer;
    }
    if (!this.longNoiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 3.0);
      const buffer = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.015) * 0.45;
        }
      }
      this.longNoiseBuffer = buffer;
    }
    return this.ctx;
  }

  /** Soft linen card sliding across woven English wool baize */
  cardSlide() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450 * jitter, now);
    filter.frequency.exponentialRampToValueAtTime(2550 * jitter, now + 0.075);
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.095);
  }

  /** Multi-layered crisp card placement snap + soft wool table thud */
  cardSnap() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // Layer 1: Crisp air-cushion card edge slap
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1950 * jitter, now);
    hp.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    src.connect(hp).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.048);

    // Layer 2: Soft cushioned baize felt thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.048);
    oscGain.gain.setValueAtTime(0.14, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Realistic casino riffle shuffle cascade */
  shuffle() {
    for (let i = 0; i < 8; i++) {
      setTimeout(() => this.cardSlide(), i * 32);
    }
    setTimeout(() => this.cardSnap(), 290);
  }

  /** Live dealer cadence: one crisp slide per card dealt around the table */
  dealCadence(count = 4, stepMs = 90) {
    const n = Math.min(10, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      setTimeout(() => this.cardSlide(), i * stepMs);
    }
  }

  /** Authentic ceramic/clay casino chip clink */
  chipClink(pitchShift = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = (0.96 + Math.random() * 0.08) * pitchShift;

    // Resonant ceramic partials
    const freqs = [2640, 4120, 5680, 7210];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * jitter, now);
      gain.gain.setValueAtTime(0.055 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.065);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.072);
    });

    // Crisp transient click
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.setValueAtTime(3400, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.02);
    }
  }

  /** Multi-chip stack toss / pot sweep cascade */
  chipStackClink(count = 3) {
    const n = Math.min(6, Math.max(2, count));
    for (let i = 0; i < n; i++) {
      setTimeout(() => this.chipClink(0.95 + i * 0.03), i * 48);
    }
  }

  /** Heavy machined brass vault dial click */
  vaultLock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.055].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 680 : 440, now + offset);
      osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.045);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
  }

  /** Subtle haptic-like UI tick */
  tap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.022);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  }

  /** Warm club win chord */
  winChime() {
    window.dispatchEvent(new Event('carta:reward'));
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.065;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /* ========================================================================
     Salon Ambient Audio Synthesizer (Jazz Lounge / Fireplace / Rain)
     ======================================================================== */

  private stopAmbientNodes() {
    for (const stop of this.ambientStoppers) {
      try { stop(); } catch { /* ignore */ }
    }
    this.ambientStoppers = [];
    if (this.ambientMasterGain) {
      try { this.ambientMasterGain.disconnect(); } catch { /* ignore */ }
      this.ambientMasterGain = null;
    }
  }

  setAmbient(mode: AmbientMode, volume?: number) {
    if (typeof volume === 'number') {
      this.ambientVolume = Math.max(0, Math.min(1, volume));
    }
    const modeChanged = mode !== this.ambientMode;
    this.ambientMode = mode;

    if (!this.enabled || mode === 'off') {
      this.stopAmbientNodes();
      return;
    }

    if (!modeChanged && this.ambientMasterGain && this.ctx) {
      this.ambientMasterGain.gain.setTargetAtTime(this.ambientVolume * 0.32, this.ctx.currentTime, 0.08);
      return;
    }

    this.stopAmbientNodes();
    const ctx = this.ensureContext();
    if (!ctx || !this.longNoiseBuffer) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(this.ambientVolume * 0.32, ctx.currentTime + 0.5);
    master.connect(ctx.destination);
    this.ambientMasterGain = master;

    if (mode === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.longNoiseBuffer;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 1150;
      lp.Q.value = 0.55;

      src.connect(lp).connect(master);
      src.start();
      this.ambientStoppers.push(() => {
        src.stop();
        src.disconnect();
      });
    } else if (mode === 'fireplace') {
      // Warm low hearth bed
      const src = ctx.createBufferSource();
      src.buffer = this.longNoiseBuffer;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.9;
      src.connect(lp).connect(bedGain).connect(master);
      src.start();

      // Gentle random wood crackles
      const crackleTimer = window.setInterval(() => {
        if (!this.ctx || !this.noiseBuffer || !this.ambientMasterGain) return;
        if (Math.random() > 0.55) return;
        const now = this.ctx.currentTime;
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 2200 + Math.random() * 2400;
        hp.Q.value = 3.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.18 + Math.random() * 0.25, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
        n.connect(hp).connect(g).connect(this.ambientMasterGain);
        n.start(now);
        n.stop(now + 0.022);
      }, 280);

      this.ambientStoppers.push(() => {
        window.clearInterval(crackleTimer);
        src.stop();
        src.disconnect();
      });
    } else if (mode === 'jazz') {
      // Warm muted Rhodes club chords (Dm9 -> G13 -> Cmaj9 -> A7b9)
      const chords = [
        [146.83, 174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 349.23, 329.63],
        [130.81, 164.81, 196.0, 246.94, 293.66],
        [110.0, 164.81, 196.0, 233.08, 277.18],
      ];
      let step = 0;

      const playChord = () => {
        if (!this.ctx || !this.ambientMasterGain) return;
        const now = this.ctx.currentTime;
        const notes = chords[step % chords.length];
        step++;
        notes.forEach((freq, i) => {
          if (!this.ctx || !this.ambientMasterGain) return;
          const osc = this.ctx.createOscillator();
          const lp = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = i === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          lp.type = 'lowpass';
          lp.frequency.value = 540;
          g.gain.setValueAtTime(0.0008, now);
          g.gain.linearRampToValueAtTime(i === 0 ? 0.14 : 0.065, now + 0.45);
          g.gain.exponentialRampToValueAtTime(0.001, now + 4.3);
          osc.connect(lp).connect(g).connect(this.ambientMasterGain);
          osc.start(now);
          osc.stop(now + 4.4);
        });
      };

      playChord();
      const chordTimer = window.setInterval(playChord, 4400);
      this.ambientStoppers.push(() => window.clearInterval(chordTimer));
    }
  }

  syncEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAmbientNodes();
    } else if (this.ambientMode !== 'off') {
      const m = this.ambientMode;
      this.ambientMode = 'off';
      this.setAmbient(m, this.ambientVolume);
    }
  }
}

export const foley = new FoleyAudioEngine();
