// SPDX-License-Identifier: Apache-2.0
import { AUDIO_SLOTS, audioSlotUrl, type AudioSlot, type CwGameSettings } from "./game-settings";

export interface PlayerAudioPrefs {
  masterVolume?: number;
  sfxVolume?: number;
  musicVolume?: number;
  slotVolumes?: Partial<Record<AudioSlot, number>>;
  muted?: boolean;
  /** Admin audio revision active when the player customized local prefs. */
  baseRevision?: number;
}

const PREFS_STORAGE_KEY = "cw-audio-prefs-v1";

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.max(0, Math.min(1, v));
}

/**
 * Rich zero-dependency Web Audio synthesizer for Dragon Ball Card Warriors SFX,
 * enhanced with admin-uploaded custom audio slots (20 SFX + Arena BGM),
 * per-sound volume sliders, and persistent player-level audio overrides.
 */
class CardWarriorsAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmAudioEl: HTMLAudioElement | null = null;
  private bgmStep = 0;

  // Admin defaults loaded from server settings
  private adminMaster = 1;
  private adminSfx = 1;
  private adminMusic = 0.6;
  private adminRevision = 0;
  private adminSlotVolumes: Partial<Record<AudioSlot, number>> = {};

  // Player personal overrides persisted in localStorage
  private playerPrefs: PlayerAudioPrefs = {};
  private prefsLoaded = false;

  // Active slot being rendered so synth tones honor per-sound volumes too
  private activeSlot: AudioSlot | null = null;

  private customUrls: Partial<Record<AudioSlot, string>> = {};
  public muted = false;
  public bgmEnabled = false;

  private loadPlayerPrefsOnce(): void {
    if (this.prefsLoaded || typeof window === "undefined") return;
    this.prefsLoaded = true;
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PlayerAudioPrefs;
      if (parsed && typeof parsed === "object") {
        this.playerPrefs = {
          ...(typeof parsed.masterVolume === "number"
            ? { masterVolume: clamp01(parsed.masterVolume) }
            : {}),
          ...(typeof parsed.sfxVolume === "number" ? { sfxVolume: clamp01(parsed.sfxVolume) } : {}),
          ...(typeof parsed.musicVolume === "number"
            ? { musicVolume: clamp01(parsed.musicVolume) }
            : {}),
          ...(parsed.slotVolumes && typeof parsed.slotVolumes === "object"
            ? { slotVolumes: parsed.slotVolumes }
            : {}),
          ...(typeof parsed.muted === "boolean" ? { muted: parsed.muted } : {}),
          ...(typeof parsed.baseRevision === "number" && Number.isFinite(parsed.baseRevision)
            ? { baseRevision: parsed.baseRevision }
            : {}),
        };
        if (typeof parsed.muted === "boolean") this.muted = parsed.muted;
      }
    } catch {
      // ignore storage errors
    }
  }

  private persistPlayerPrefs(): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(this.playerPrefs));
    } catch {
      // ignore
    }
  }

  get masterVolume(): number {
    this.loadPlayerPrefsOnce();
    return this.playerPrefs.masterVolume ?? this.adminMaster;
  }

  get sfxVolume(): number {
    this.loadPlayerPrefsOnce();
    return this.playerPrefs.sfxVolume ?? this.adminSfx;
  }

  get musicVolume(): number {
    this.loadPlayerPrefsOnce();
    return this.playerPrefs.musicVolume ?? this.adminMusic;
  }

  getSlotVolume(slot: AudioSlot): number {
    this.loadPlayerPrefsOnce();
    const override = this.playerPrefs.slotVolumes?.[slot];
    if (typeof override === "number") return clamp01(override);
    const adminVal = this.adminSlotVolumes[slot];
    return typeof adminVal === "number" ? clamp01(adminVal) : 1;
  }

  getEffectiveState(): {
    masterVolume: number;
    sfxVolume: number;
    musicVolume: number;
    slotVolumes: Record<AudioSlot, number>;
    muted: boolean;
    bgmEnabled: boolean;
  } {
    const slotVolumes = {} as Record<AudioSlot, number>;
    for (const s of AUDIO_SLOTS) slotVolumes[s] = this.getSlotVolume(s);
    return {
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      musicVolume: this.musicVolume,
      slotVolumes,
      muted: this.muted,
      bgmEnabled: this.bgmEnabled,
    };
  }

  updatePlayerPrefs(patch: PlayerAudioPrefs): void {
    this.loadPlayerPrefsOnce();
    if (typeof patch.masterVolume === "number") {
      this.playerPrefs.masterVolume = clamp01(patch.masterVolume);
    }
    if (typeof patch.sfxVolume === "number") {
      this.playerPrefs.sfxVolume = clamp01(patch.sfxVolume);
    }
    if (typeof patch.musicVolume === "number") {
      this.playerPrefs.musicVolume = clamp01(patch.musicVolume);
    }
    if (patch.slotVolumes) {
      const merged: Partial<Record<AudioSlot, number>> = { ...this.playerPrefs.slotVolumes };
      for (const [k, v] of Object.entries(patch.slotVolumes)) {
        if (typeof v === "number") merged[k as AudioSlot] = clamp01(v);
      }
      this.playerPrefs.slotVolumes = merged;
    }
    if (typeof patch.muted === "boolean") {
      this.muted = patch.muted;
      this.playerPrefs.muted = patch.muted;
    }
    this.playerPrefs.baseRevision = this.adminRevision;
    this.persistPlayerPrefs();
    this.syncLiveBgmVolume();
  }

  resetPlayerPrefs(): void {
    this.playerPrefs = {};
    this.muted = false;
    this.prefsLoaded = true;
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(PREFS_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    this.syncLiveBgmVolume();
  }

  private syncLiveBgmVolume(): void {
    if (this.bgmAudioEl) {
      this.bgmAudioEl.volume = this.muted ? 0 : this.effectiveMusicGain;
    }
  }

  /** Syncs admin audio settings (volumes + per-slot volumes + custom uploaded slots). */
  configureFromSettings(
    audio: CwGameSettings["audio"] | null | undefined,
    ignorePlayerOverrides = false,
  ): void {
    if (!audio) return;
    this.adminMaster = clamp01(audio.masterVolume);
    this.adminSfx = clamp01(audio.sfxVolume);
    this.adminMusic = clamp01(audio.musicVolume);
    const nextRev =
      typeof audio.revision === "number" && Number.isFinite(audio.revision)
        ? Math.max(0, Math.trunc(audio.revision))
        : 0;
    this.adminRevision = nextRev;
    this.adminSlotVolumes = { ...audio.slotVolumes };
    if (ignorePlayerOverrides) {
      this.playerPrefs = { baseRevision: nextRev };
      this.prefsLoaded = true;
      this.persistPlayerPrefs();
    } else {
      this.loadPlayerPrefsOnce();
      // When an admin publishes a newer global audio revision, clear stale local overrides
      // so the newly saved global volumes immediately apply to every player.
      if (nextRev > 0 && nextRev > (this.playerPrefs.baseRevision ?? 0)) {
        this.playerPrefs = {
          ...(typeof this.playerPrefs.muted === "boolean" ? { muted: this.playerPrefs.muted } : {}),
          baseRevision: nextRev,
        };
        this.persistPlayerPrefs();
      }
    }
    const nextUrls: Partial<Record<AudioSlot, string>> = {};
    for (const slot of AUDIO_SLOTS) {
      const meta = audio.slots?.[slot];
      if (meta) nextUrls[slot] = audioSlotUrl(slot, meta);
    }
    const prevBgm = this.customUrls.arenaBgm;
    this.customUrls = nextUrls;
    if (this.bgmAudioEl) {
      this.syncLiveBgmVolume();
      if (this.bgmEnabled && prevBgm !== nextUrls.arenaBgm) {
        this.stopArenaBgm();
        this.toggleArenaBgm();
      }
    }
  }

  private get effectiveSfxGain(): number {
    const slotGain = this.activeSlot ? this.getSlotVolume(this.activeSlot) : 1;
    return clamp01(this.masterVolume * this.sfxVolume * slotGain);
  }

  private get effectiveMusicGain(): number {
    return clamp01(this.masterVolume * this.musicVolume * this.getSlotVolume("arenaBgm"));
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

  private withSlot(slot: AudioSlot, synthFn: () => void): void {
    this.activeSlot = slot;
    try {
      if (this.playCustomSfx(slot)) return;
      synthFn();
    } finally {
      this.activeSlot = null;
    }
  }

  private playCustomSfx(slot: AudioSlot): boolean {
    if (this.muted) return true;
    const url = this.customUrls[slot];
    if (!url || typeof window === "undefined" || typeof Audio === "undefined") return false;
    try {
      const el = new Audio(url);
      el.volume = clamp01(this.masterVolume * this.sfxVolume * this.getSlotVolume(slot));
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

  playClick(): void {
    this.withSlot("click", () => {
      this.tone(720, 960, 0.045, "triangle", 0.06, 0);
    });
  }

  playTimerTick(urgent = false): void {
    this.tone(urgent ? 1280 : 940, urgent ? 880 : 720, 0.045, "square", urgent ? 0.07 : 0.045, 0);
  }

  playCard(): void {
    this.withSlot("card", () => {
      this.noiseBurst(0.09, "bandpass", 1800, 520, 0.12, 0);
      this.tone(240, 620, 0.08, "triangle", 0.11, 0.02);
      this.tone(140, 75, 0.07, "sine", 0.13, 0.055);
    });
  }

  playTurnStart(isMyTurn = true): void {
    const slot: AudioSlot = isMyTurn ? "turnStartMine" : "turnStartOpp";
    this.withSlot(slot, () => {
      if (isMyTurn) {
        this.tone(880, 1180, 0.065, "square", 0.06, 0);
        this.tone(1180, 1560, 0.09, "square", 0.07, 0.075);
      } else {
        this.tone(620, 440, 0.08, "triangle", 0.06, 0);
      }
    });
  }

  playAttack(): void {
    this.withSlot("attack", () => {
      this.tone(760, 160, 0.19, "sawtooth", 0.13, 0);
      this.noiseBurst(0.2, "bandpass", 2400, 380, 0.17, 0);
      this.tone(150, 42, 0.22, "sine", 0.22, 0.08);
      this.noiseBurst(0.14, "lowpass", 900, 180, 0.19, 0.08);
    });
  }

  playDirectAttack(): void {
    this.withSlot("directAttack", () => {
      this.tone(360, 920, 0.12, "sawtooth", 0.11, 0);
      this.tone(920, 110, 0.28, "sawtooth", 0.16, 0.1);
      this.noiseBurst(0.32, "bandpass", 3200, 260, 0.2, 0.09);
      this.tone(125, 36, 0.3, "sine", 0.24, 0.14);
    });
  }

  playKo(): void {
    this.withSlot("ko", () => {
      this.noiseBurst(0.28, "highpass", 1400, 280, 0.18, 0);
      this.tone(220, 48, 0.26, "sawtooth", 0.16, 0.02);
      this.tone(980, 240, 0.16, "triangle", 0.09, 0.04);
    });
  }

  playHealBuff(): void {
    this.withSlot("healBuff", () => {
      this.tone(523.25, 659.25, 0.11, "sine", 0.1, 0);
      this.tone(659.25, 1046.5, 0.16, "triangle", 0.11, 0.08);
    });
  }

  playSpSummon(): void {
    this.withSlot("spSummon", () => {
      this.noiseBurst(0.38, "bandpass", 600, 3600, 0.16, 0);
      this.tone(220, 660, 0.24, "sawtooth", 0.13, 0);
      this.tone(330, 990, 0.28, "triangle", 0.14, 0.07);
      this.tone(440, 1320, 0.34, "sawtooth", 0.13, 0.14);
      this.tone(880, 1760, 0.26, "sine", 0.1, 0.22);
    });
  }

  playBankRelease(): void {
    this.withSlot("bankRelease", () => {
      this.tone(330, 660, 0.14, "sine", 0.12, 0);
      this.tone(493.88, 987.77, 0.16, "triangle", 0.13, 0.06);
      this.tone(659.25, 1318.5, 0.24, "sine", 0.14, 0.12);
      this.noiseBurst(0.18, "highpass", 2200, 4800, 0.09, 0.1);
    });
  }

  playSignatureR5(): void {
    this.withSlot("signatureR5", () => {
      this.noiseBurst(0.45, "bandpass", 500, 4200, 0.16, 0);
      this.tone(196, 392, 0.35, "sawtooth", 0.11, 0);
      this.tone(293.66, 587.33, 0.38, "triangle", 0.12, 0.06);
      this.tone(440, 880, 0.42, "sawtooth", 0.11, 0.12);
      this.tone(587.33, 1174.66, 0.45, "sine", 0.13, 0.18);
    });
  }

  playPackTear(): void {
    this.withSlot("packTear", () => {
      this.noiseBurst(0.14, "highpass", 2800, 7200, 0.17, 0);
      this.tone(180, 1100, 0.22, "sawtooth", 0.12, 0.02);
      this.tone(1100, 260, 0.18, "triangle", 0.11, 0.18);
    });
  }

  playLegendaryPull(): void {
    this.withSlot("legendaryPull", () => {
      this.tone(392, 523.25, 0.18, "sawtooth", 0.11, 0);
      this.tone(523.25, 659.25, 0.18, "triangle", 0.13, 0.09);
      this.tone(659.25, 783.99, 0.22, "triangle", 0.14, 0.18);
      this.tone(783.99, 1046.5, 0.42, "sine", 0.15, 0.27);
      this.noiseBurst(0.32, "highpass", 2600, 6400, 0.1, 0.26);
    });
  }

  playVictory(): void {
    this.withSlot("victory", () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, f * 1.02, 0.28, "triangle", 0.13, i * 0.09);
      });
    });
  }

  playDefeat(): void {
    this.withSlot("defeat", () => {
      [349.23, 311.13, 277.18, 220].forEach((f, i) => {
        this.tone(f, f * 0.96, 0.28, "sawtooth", 0.1, i * 0.11);
      });
    });
  }

  playDraw(): void {
    this.withSlot("draw", () => {
      this.noiseBurst(0.08, "highpass", 2200, 5400, 0.12, 0);
      this.tone(420, 880, 0.09, "triangle", 0.1, 0.02);
      this.tone(660, 1180, 0.1, "sine", 0.08, 0.07);
    });
  }

  playShieldBlock(): void {
    this.withSlot("shieldBlock", () => {
      this.tone(920, 640, 0.16, "sine", 0.15, 0);
      this.tone(1380, 1040, 0.19, "triangle", 0.11, 0.03);
      this.noiseBurst(0.09, "bandpass", 3600, 1800, 0.11, 0);
    });
  }

  playPierce(): void {
    this.withSlot("pierce", () => {
      this.tone(1400, 260, 0.14, "sawtooth", 0.14, 0);
      this.noiseBurst(0.16, "highpass", 2400, 600, 0.15, 0.01);
      this.tone(180, 55, 0.16, "sine", 0.18, 0.06);
    });
  }

  playFreezeLock(): void {
    this.withSlot("freezeLock", () => {
      this.tone(1560, 740, 0.2, "square", 0.06, 0);
      this.tone(2093, 1318, 0.22, "sine", 0.09, 0.04);
      this.noiseBurst(0.12, "highpass", 4200, 6800, 0.09, 0.02);
    });
  }

  playBounce(): void {
    this.withSlot("bounce", () => {
      this.tone(280, 820, 0.16, "triangle", 0.12, 0);
      this.tone(520, 1120, 0.14, "sine", 0.1, 0.07);
    });
  }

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

  toggleArenaBgm(): boolean {
    if (this.bgmEnabled) {
      this.stopArenaBgm();
      return false;
    }
    this.loadPlayerPrefsOnce();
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
    const stepMs = 227;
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
