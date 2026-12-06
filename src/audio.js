/**
 * Zero-dependency Web Audio API synthesizer for Path Defender.
 * Safely degrades to silent no-op if audio is unavailable or muted.
 */
export class SoundManager {
  constructor(initialMuted = false) {
    this.muted = Boolean(initialMuted);
    this.ctx = null;
    this.lastPlayed = Object.create(null);
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      try {
        this.ctx.resume().catch(() => {});
      } catch {
        // Ignore autoplay policy rejections before gesture
      }
    }
    return this.ctx;
  }

  unlock() {
    if (this.muted) return;
    this.ensureContext();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) {
      this.ensureContext();
      this.play("uiClick");
    }
    return this.muted;
  }

  canPlay(name, minGapMs = 0) {
    if (this.muted) return false;
    if (minGapMs <= 0) return true;
    const now = performance.now();
    const prev = this.lastPlayed[name] || 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed[name] = now;
    return true;
  }

  tone(freqStart, freqEnd, duration, type = "sine", volume = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch {
      // Never propagate audio errors to console
    }
  }

  play(name) {
    switch (name) {
      case "uiClick":
        if (!this.canPlay("uiClick", 40)) return;
        this.tone(520, 620, 0.055, "triangle", 0.055);
        break;
      case "placeWall":
        if (!this.canPlay("placeWall", 45)) return;
        this.tone(220, 130, 0.09, "triangle", 0.09);
        this.tone(330, 260, 0.05, "sine", 0.04, 0.02);
        break;
      case "placeTower":
        if (!this.canPlay("placeTower", 50)) return;
        this.tone(360, 520, 0.08, "triangle", 0.08);
        this.tone(540, 760, 0.1, "sine", 0.07, 0.055);
        break;
      case "invalid":
        if (!this.canPlay("invalid", 120)) return;
        this.tone(185, 135, 0.11, "sawtooth", 0.05);
        break;
      case "waveStart":
        if (!this.canPlay("waveStart", 180)) return;
        this.tone(294, 294, 0.11, "triangle", 0.08, 0);
        this.tone(392, 392, 0.12, "triangle", 0.085, 0.1);
        this.tone(523, 554, 0.18, "sine", 0.09, 0.2);
        break;
      case "shoot":
        if (!this.canPlay("shoot", 80)) return;
        this.tone(860, 340, 0.06, "triangle", 0.04);
        break;
      case "kill":
        if (!this.canPlay("kill", 65)) return;
        this.tone(560, 820, 0.075, "sine", 0.065);
        break;
      case "leak":
        if (!this.canPlay("leak", 120)) return;
        this.tone(190, 85, 0.22, "sawtooth", 0.09);
        this.tone(130, 70, 0.2, "triangle", 0.08, 0.05);
        break;
      case "waveClear":
        if (!this.canPlay("waveClear", 200)) return;
        this.tone(440, 440, 0.09, "triangle", 0.075, 0);
        this.tone(554, 554, 0.09, "triangle", 0.075, 0.08);
        this.tone(659, 700, 0.16, "sine", 0.085, 0.16);
        break;
      case "levelWin":
        if (!this.canPlay("levelWin", 250)) return;
        this.tone(523, 523, 0.1, "triangle", 0.08, 0);
        this.tone(659, 659, 0.1, "triangle", 0.08, 0.1);
        this.tone(784, 784, 0.11, "triangle", 0.085, 0.2);
        this.tone(1046, 1046, 0.26, "sine", 0.095, 0.31);
        break;
      case "gameOver":
        if (!this.canPlay("gameOver", 250)) return;
        this.tone(330, 300, 0.14, "sawtooth", 0.07, 0);
        this.tone(262, 230, 0.16, "sawtooth", 0.07, 0.14);
        this.tone(196, 140, 0.3, "triangle", 0.085, 0.3);
        break;
      default:
        break;
    }
  }
}
