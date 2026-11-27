// SPDX-License-Identifier: Apache-2.0

import type { ArenaId } from "@aphrody/shenron-engine/pixel-engine";

export type SfxKind =
  | "punch"
  | "blast"
  | "beam"
  | "transform"
  | "vanish"
  | "clash"
  | "ko"
  | "victory";

const ARENA_SCALES: Record<ArenaId, number[]> = {
  budokai: [220, 261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63],
  paozu: [196, 246.94, 293.66, 329.63, 392.0, 493.88, 392.0, 293.66],
  wasteland: [146.83, 174.61, 196.0, 220.0, 261.63, 220.0, 196.0, 174.61],
  namek: [164.81, 196.0, 246.94, 293.66, 329.63, 293.66, 246.94, 196.0],
  cell_games: [174.61, 207.65, 261.63, 311.13, 349.23, 311.13, 261.63, 207.65],
  kaiohshin: [220.0, 246.94, 329.63, 392.0, 440.0, 493.88, 440.0, 329.63],
};

/**
 * Lightweight Web Audio API synthesizer for retro arcade fighting SFX and chiptune BGM.
 * Fails silently when AudioContext is unavailable (SSR, headless tests, or blocked autoplay).
 */
export class ArenaAudio {
  private ctx: AudioContext | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  public muted = false;
  public bgmMuted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startBgm(arena: ArenaId): void {
    this.stopBgm();
    if (this.muted || this.bgmMuted || typeof window === "undefined") return;
    const scale = ARENA_SCALES[arena] ?? ARENA_SCALES.budokai;
    this.bgmStep = 0;

    this.bgmTimer = setInterval(() => {
      if (this.muted || this.bgmMuted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const idx = this.bgmStep % scale.length;
      const freq = scale[idx] ?? 220;
      const bassFreq = (scale[idx % 4] ?? 220) / 2;

      // Lead chiptune pulse
      const lead = ctx.createOscillator();
      const leadGain = ctx.createGain();
      lead.type = "square";
      lead.frequency.setValueAtTime(freq, now);
      leadGain.gain.setValueAtTime(0.032, now);
      leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      lead.connect(leadGain);
      leadGain.connect(ctx.destination);
      lead.start(now);
      lead.stop(now + 0.145);

      // Driving bass every 2 steps
      if (this.bgmStep % 2 === 0) {
        const bass = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bass.type = "triangle";
        bass.frequency.setValueAtTime(bassFreq, now);
        bassGain.gain.setValueAtTime(0.06, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        bass.connect(bassGain);
        bassGain.connect(ctx.destination);
        bass.start(now);
        bass.stop(now + 0.25);
      }

      this.bgmStep += 1;
    }, 165);
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  play(kind: SfxKind): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    switch (kind) {
      case "punch": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.095);
        break;
      }
      case "blast": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.145);
        break;
      }
      case "beam": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.36);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.39);
        break;
      }
      case "transform": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.32);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.36);
        break;
      }
      case "vanish": {
        osc.type = "square";
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }
      case "clash": {
        osc.type = "square";
        osc.frequency.setValueAtTime(330, now);
        osc.frequency.setValueAtTime(440, now + 0.05);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.125);
        break;
      }
      case "ko": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.4);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.start(now);
        osc.stop(now + 0.43);
        break;
      }
      case "victory": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(392, now);
        osc.frequency.setValueAtTime(523.25, now + 0.11);
        osc.frequency.setValueAtTime(659.25, now + 0.22);
        osc.frequency.setValueAtTime(783.99, now + 0.33);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.56);
        break;
      }
    }
  }
}
