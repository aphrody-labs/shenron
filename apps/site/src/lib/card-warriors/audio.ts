// SPDX-License-Identifier: Apache-2.0
import { AUDIO_SLOTS, audioSlotUrl, type AudioSlot, type CwGameSettings } from "./game-settings";

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.max(0, Math.min(1, v));
}

/**
 * Rich zero-dependency Web Audio synthesizer for Dragon Ball Card Warriors SFX,
 * enhanced with admin-uploaded custom audio slots (19 SFX + Arena BGM) and live volume sliders.
 * Falls back cleanly to synthesized DBZ audio whenever a custom track is absent or blocked.
 */
class CardWarriorsAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmAudioEl: HTMLAudioElement | null = null;
  private bgmStep = 0;
  private masterVolume = 1;
  private sfxVolume = 1;
  private musicVolume = 0.6;
  private customUrls: Partial<Record<AudioSlot, string>> = {};
  public muted = false;
  public bgmEnabled = false;

  /** Syncs admin audio settings (volumes + custom uploaded slots) into the live audio engine. */
  configureFromSettings(audio: CwGameSettings["audio"] | null | undefined): void {
    if (!audio) return;
    this.masterVolume = clamp01(audio.masterVolume);
    this.sfxVolume = clamp01(audio.sfxVolume);
    this.musicVolume = clamp01(audio.musicVolume);
    const nextUrls: Partial<Record<AudioSlot, string>> = {};
    for (const slot of AUDIO_SLOTS) {
      const meta = audio.slots?.[slot];
      if (meta) nextUrls[slot] = audioSlotUrl(slot, meta);
    }
    const prevBgm = this.customUrls.arenaBgm;
    this.customUrls = nextUrls;
    if (this.bgmAudioEl) {
      this.bgmAudioEl.volume = this.muted ? 0 : clamp01(this.masterVolume * this.musicVolume);
      if (this.bgmEnabled && prevBgm !== nextUrls.arenaBgm) {
        this.stopArenaBgm();
        this.toggleArenaBgm();
      }
    }
  }

  private get effectiveSfxGain(): number {
    return clamp01(this.masterVolume * this.sfxVolume);
  }

  private get effectiveMusicGain(): number {
    return clamp01(this.masterVolume * this.musicVolume);
  }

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

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playCustomSfx(slot: AudioSlot): boolean {
    if (this.muted) return true;
    const url = this.customUrls[slot];
    if (!url || typeof window === "undefined" || typeof Audio === "undefined") return false;
    try {
      const el = new Audio(url);
      el.volume = this.effectiveSfxGain;
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType = "triangle",
    gainPeak = 0.14,
    delaySec = 0,
    channel: "sfx" | "music" = "sfx",
  ): void {
    try {
      const ctx = this.ensure();
      if (!ctx || typeof ctx.createOscillator !== "function") return;
      const scale = channel === "music" ? this.effectiveMusicGain : this.effectiveSfxGain;
      const peak = Math.max(0.001, gainPeak * scale);
      if (scale <= 0.001) return;
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency?.setValueAtTime?.(freq, now);
      osc.frequency?.exponentialRampToValueAtTime?.(Math.max(32, endFreq), now + durationSec);
      gain.gain?.setValueAtTime?.(0.001, now);
      gain.gain?.linearRampToValueAtTime?.(peak, now + 0.012);
      gain.gain?.exponentialRampToValueAtTime?.(0.001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.025);
    } catch {
      // Never crash UI when Web Audio is restricted, suspended, or partially stubbed
    }
  }

  private noiseBurst(
    durationSec: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    gainPeak = 0.16,
    delaySec = 0,
  ): void {
    try {
      const ctx = this.ensure();
      if (
        !ctx ||
        typeof ctx.createBufferSource !== "function" ||
        typeof ctx.createBiquadFilter !== "function"
      ) {
        return;
      }
      const scale = this.effectiveSfxGain;
      if (scale <= 0.001) return;
      const peak = Math.max(0.001, gainPeak * scale);
      const now = ctx.currentTime + delaySec;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency?.setValueAtTime?.(startFreq, now);
      filter.frequency?.exponentialRampToValueAtTime?.(Math.max(60, endFreq), now + durationSec);
      if (filter.Q) filter.Q.value = 2.2;
      const gain = ctx.createGain();
      gain.gain?.setValueAtTime?.(0.001, now);
      gain.gain?.linearRampToValueAtTime?.(peak, now + 0.015);
      gain.gain?.exponentialRampToValueAtTime?.(0.001, now + durationSec);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + durationSec + 0.03);
    } catch {
      // Never crash UI when Web Audio is restricted, suspended, or partially stubbed
    }
  }

  /** Crisp arcade UI tap for buttons & filters. */
  playClick(): void {
    if (this.playCustomSfx("click")) return;
    this.tone(720, 960, 0.045, "triangle", 0.06, 0);
  }

  /** Urgent short countdown tick for the last 10 seconds of a PvP turn. */
  playTimerTick(urgent = false): void {
    this.tone(urgent ? 1280 : 940, urgent ? 880 : 720, 0.045, "square", urgent ? 0.07 : 0.045, 0);
  }

  /** Card swoosh + crisp tabletop snap on play/deploy. */
  playCard(): void {
    if (this.playCustomSfx("card")) return;
    this.noiseBurst(0.09, "bandpass", 1800, 520, 0.12, 0);
    this.tone(240, 620, 0.08, "triangle", 0.11, 0.02);
    this.tone(140, 75, 0.07, "sine", 0.13, 0.055);
  }

  /** Dragon Ball Scouter double-beep on Turn Start. */
  playTurnStart(isMyTurn = true): void {
    if (this.playCustomSfx(isMyTurn ? "turnStartMine" : "turnStartOpp")) return;
    if (isMyTurn) {
      this.tone(880, 1180, 0.065, "square", 0.06, 0);
      this.tone(1180, 1560, 0.09, "square", 0.07, 0.075);
    } else {
      this.tone(620, 440, 0.08, "triangle", 0.06, 0);
    }
  }

  /** DBZ Ki Blast + Sub-bass physical clash impact. */
  playAttack(): void {
    if (this.playCustomSfx("attack")) return;
    this.tone(760, 160, 0.19, "sawtooth", 0.13, 0);
    this.noiseBurst(0.2, "bandpass", 2400, 380, 0.17, 0);
    this.tone(150, 42, 0.22, "sine", 0.22, 0.08);
    this.noiseBurst(0.14, "lowpass", 900, 180, 0.19, 0.08);
  }

  /** Heavy direct Kamehameha / Leader strike. */
  playDirectAttack(): void {
    if (this.playCustomSfx("directAttack")) return;
    this.tone(360, 920, 0.12, "sawtooth", 0.11, 0);
    this.tone(920, 110, 0.28, "sawtooth", 0.16, 0.1);
    this.noiseBurst(0.32, "bandpass", 3200, 260, 0.2, 0.09);
    this.tone(125, 36, 0.3, "sine", 0.24, 0.14);
  }

  /** KO Shatter explosion when a unit is destroyed. */
  playKo(): void {
    if (this.playCustomSfx("ko")) return;
    this.noiseBurst(0.28, "highpass", 1400, 280, 0.18, 0);
    this.tone(220, 48, 0.26, "sawtooth", 0.16, 0.02);
    this.tone(980, 240, 0.16, "triangle", 0.09, 0.04);
  }

  /** Healing / ATK+HP Buff ascending chime. */
  playHealBuff(): void {
    if (this.playCustomSfx("healBuff")) return;
    this.tone(523.25, 659.25, 0.11, "sine", 0.1, 0);
    this.tone(659.25, 1046.5, 0.16, "triangle", 0.11, 0.08);
  }

  /** Super Saiyan SP Summon power-up chord + shimmering aura. */
  playSpSummon(): void {
    if (this.playCustomSfx("spSummon")) return;
    this.noiseBurst(0.38, "bandpass", 600, 3600, 0.16, 0);
    this.tone(220, 660, 0.24, "sawtooth", 0.13, 0);
    this.tone(330, 990, 0.28, "triangle", 0.14, 0.07);
    this.tone(440, 1320, 0.34, "sawtooth", 0.13, 0.14);
    this.tone(880, 1760, 0.26, "sine", 0.1, 0.22);
  }

  /** Crystalline Energy Bank surge unlock. */
  playBankRelease(): void {
    if (this.playCustomSfx("bankRelease")) return;
    this.tone(330, 660, 0.14, "sine", 0.12, 0);
    this.tone(493.88, 987.77, 0.16, "triangle", 0.13, 0.06);
    this.tone(659.25, 1318.5, 0.24, "sine", 0.14, 0.12);
    this.noiseBurst(0.18, "highpass", 2200, 4800, 0.09, 0.1);
  }

  /** Epic rising harmonic fanfare for Suprêmatique (rarity 5) signature moments. */
  playSignatureR5(): void {
    if (this.playCustomSfx("signatureR5")) return;
    this.noiseBurst(0.45, "bandpass", 500, 4200, 0.16, 0);
    this.tone(196, 392, 0.35, "sawtooth", 0.11, 0);
    this.tone(293.66, 587.33, 0.38, "triangle", 0.12, 0.06);
    this.tone(440, 880, 0.42, "sawtooth", 0.11, 0.12);
    this.tone(587.33, 1174.66, 0.45, "sine", 0.13, 0.18);
  }

  /** Booster Foil Ki Slash & burst. */
  playPackTear(): void {
    if (this.playCustomSfx("packTear")) return;
    this.noiseBurst(0.28, "bandpass", 900, 4200, 0.18, 0);
    this.tone(180, 880, 0.24, "sawtooth", 0.13, 0);
    this.tone(540, 1480, 0.28, "triangle", 0.13, 0.12);
  }

  /** Golden Legendary pull fanfare. */
  playLegendaryPull(): void {
    if (this.playCustomSfx("legendaryPull")) return;
    this.tone(523.25, 523.25, 0.16, "triangle", 0.14, 0);
    this.tone(659.25, 659.25, 0.16, "triangle", 0.14, 0.11);
    this.tone(783.99, 783.99, 0.18, "triangle", 0.15, 0.22);
    this.tone(1046.5, 1046.5, 0.45, "sawtooth", 0.16, 0.33);
    this.tone(1567.98, 1567.98, 0.42, "sine", 0.1, 0.35);
  }

  playVictory(): void {
    if (this.playCustomSfx("victory")) return;
    this.tone(392, 392, 0.14, "triangle", 0.14, 0);
    this.tone(523.25, 523.25, 0.14, "triangle", 0.14, 0.13);
    this.tone(659.25, 659.25, 0.14, "triangle", 0.14, 0.26);
    this.tone(783.99, 1046.5, 0.46, "triangle", 0.17, 0.39);
    this.tone(523.25, 1046.5, 0.46, "sine", 0.11, 0.39);
  }

  playDefeat(): void {
    if (this.playCustomSfx("defeat")) return;
    this.tone(330, 260, 0.24, "sawtooth", 0.11, 0);
    this.tone(240, 140, 0.4, "sawtooth", 0.11, 0.22);
  }

  /** Card draw flick shimmer. */
  playDraw(): void {
    if (this.playCustomSfx("draw")) return;
    this.noiseBurst(0.08, "highpass", 2400, 4800, 0.09, 0);
    this.tone(580, 920, 0.08, "triangle", 0.08, 0.02);
  }

  /** Energy Barrier Negate Damage deflect chime. */
  playShieldBlock(): void {
    if (this.playCustomSfx("shieldBlock")) return;
    this.tone(1120, 1680, 0.14, "sine", 0.13, 0);
    this.tone(840, 420, 0.18, "triangle", 0.11, 0.05);
  }

  /** Piercing Strike razor laser overflow. */
  playPierce(): void {
    if (this.playCustomSfx("pierce")) return;
    this.tone(1480, 320, 0.22, "sawtooth", 0.13, 0);
    this.noiseBurst(0.16, "bandpass", 3600, 900, 0.13, 0.02);
  }

  /** Freeze / Unable-to-attack electric bind. */
  playFreezeLock(): void {
    if (this.playCustomSfx("freezeLock")) return;
    this.tone(920, 280, 0.18, "square", 0.09, 0);
    this.tone(640, 210, 0.22, "sawtooth", 0.08, 0.07);
  }

  /** Teleport bounce return effect. */
  playBounce(): void {
    if (this.playCustomSfx("bounce")) return;
    this.tone(320, 1240, 0.18, "sine", 0.11, 0);
    this.tone(1240, 420, 0.16, "triangle", 0.09, 0.08);
  }

  /** Plays a single slot preview for the Admin Audio Studio. */
  previewSlot(slot: AudioSlot): void {
    switch (slot) {
      case "click":
        return this.playClick();
      case "card":
        return this.playCard();
      case "turnStartMine":
        return this.playTurnStart(true);
      case "turnStartOpp":
        return this.playTurnStart(false);
      case "attack":
        return this.playAttack();
      case "directAttack":
        return this.playDirectAttack();
      case "ko":
        return this.playKo();
      case "healBuff":
        return this.playHealBuff();
      case "spSummon":
        return this.playSpSummon();
      case "bankRelease":
        return this.playBankRelease();
      case "packTear":
        return this.playPackTear();
      case "legendaryPull":
        return this.playLegendaryPull();
      case "victory":
        return this.playVictory();
      case "defeat":
        return this.playDefeat();
      case "draw":
        return this.playDraw();
      case "shieldBlock":
        return this.playShieldBlock();
      case "pierce":
        return this.playPierce();
      case "freezeLock":
        return this.playFreezeLock();
      case "bounce":
        return this.playBounce();
      case "signatureR5":
        return this.playSignatureR5();
      case "arenaBgm": {
        this.toggleArenaBgm();
        return;
      }
    }
  }

  /** Plays custom uploaded Arena BGM if configured, or the energetic 132 BPM synth loop. */
  toggleArenaBgm(): boolean {
    if (this.bgmEnabled) {
      this.stopArenaBgm();
      return false;
    }
    this.bgmEnabled = true;
    const customBgm = this.customUrls.arenaBgm;
    if (customBgm && typeof window !== "undefined" && typeof Audio !== "undefined") {
      try {
        const el = new Audio(customBgm);
        el.loop = true;
        el.volume = this.muted ? 0 : this.effectiveMusicGain;
        this.bgmAudioEl = el;
        const p = el.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {});
        }
        return true;
      } catch {
        // Fallback to synth loop below
      }
    }
    this.bgmStep = 0;
    const bassLine = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const leadLine = [440, 523.25, 659.25, 587.33, 440, 659.25, 783.99, 659.25];
    const stepMs = 227; // ~132 BPM eighth notes
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled) return;
      const idx = this.bgmStep % bassLine.length;
      const bass = bassLine[idx]!;
      const lead = leadLine[idx]!;
      this.tone(bass, bass * 0.98, 0.17, "sawtooth", 0.055, 0, "music");
      if (this.bgmStep % 2 === 0) {
        this.tone(lead, lead * 1.01, 0.14, "triangle", 0.045, 0, "music");
      }
      this.bgmStep++;
    }, stepMs);
    return true;
  }

  stopArenaBgm(): void {
    this.bgmEnabled = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmAudioEl) {
      try {
        this.bgmAudioEl.pause();
        this.bgmAudioEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.bgmAudioEl = null;
    }
  }
}

export const cwAudio = new CardWarriorsAudio();
