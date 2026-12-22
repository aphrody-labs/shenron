// SPDX-License-Identifier: Apache-2.0

/** Lightweight zero-dependency Web Audio synthesizer for Dragon Ball Card Warriors SFX. */
class CardWarriorsAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType = "triangle",
    gainPeak = 0.14,
    delaySec = 0,
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playCard(): void {
    this.tone(240, 520, 0.12, "triangle", 0.12);
  }

  playSpSummon(): void {
    this.tone(330, 880, 0.22, "sawtooth", 0.14, 0);
    this.tone(440, 1320, 0.28, "triangle", 0.14, 0.1);
  }

  playAttack(): void {
    this.tone(480, 95, 0.18, "sawtooth", 0.16, 0);
    this.tone(160, 55, 0.22, "square", 0.12, 0.06);
  }

  playBankRelease(): void {
    this.tone(260, 780, 0.26, "sine", 0.15, 0);
    this.tone(520, 1040, 0.24, "triangle", 0.12, 0.08);
  }

  playPackTear(): void {
    this.tone(180, 720, 0.25, "sawtooth", 0.13, 0);
    this.tone(540, 1080, 0.3, "triangle", 0.12, 0.12);
  }

  playLegendaryPull(): void {
    this.tone(523.25, 523.25, 0.18, "triangle", 0.14, 0);
    this.tone(659.25, 659.25, 0.18, "triangle", 0.14, 0.12);
    this.tone(783.99, 783.99, 0.2, "triangle", 0.15, 0.24);
    this.tone(1046.5, 1046.5, 0.45, "sawtooth", 0.16, 0.36);
  }

  playVictory(): void {
    this.tone(392, 392, 0.15, "triangle", 0.14, 0);
    this.tone(523.25, 523.25, 0.15, "triangle", 0.14, 0.14);
    this.tone(659.25, 659.25, 0.15, "triangle", 0.14, 0.28);
    this.tone(783.99, 1046.5, 0.42, "triangle", 0.16, 0.42);
  }

  playDefeat(): void {
    this.tone(330, 260, 0.24, "sawtooth", 0.11, 0);
    this.tone(240, 140, 0.38, "sawtooth", 0.11, 0.22);
  }
}

export const cwAudio = new CardWarriorsAudio();
