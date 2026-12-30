// SPDX-License-Identifier: Apache-2.0
import { BGM_URLS, SFX_URLS, type BgmKey, type SfxKey } from "./asset-manifest";
import { VOICE_TONE_OPTIONS } from "./systems-v10";
import type { VoiceTone } from "./types";

class DragonPixelAudioManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loading = new Map<SfxKey, Promise<AudioBuffer | null>>();
  private bgmEl: HTMLAudioElement | null = null;
  private currentBgm: BgmKey | null = null;
  private chargeLoopNode: AudioBufferSourceNode | null = null;
  private muted = false;
  private bgmMuted = false;
  private sfxVolume = 0.55;
  private bgmVolume = 0.24;
  private voiceVolume = 0.65;
  private voiceTone: VoiceTone = "normal";
  private lastPlayedAt = new Map<SfxKey, number>();
  private activeSfxCount = 0;
  private duckTimeoutId: number | null = null;
  private fadeTimerId: number | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("dragon_pixel_audio_v1");
        if (raw) {
          const parsed = JSON.parse(raw) as { muted?: boolean; bgmMuted?: boolean };
          if (typeof parsed.muted === "boolean") this.muted = parsed.muted;
          if (typeof parsed.bgmMuted === "boolean") this.bgmMuted = parsed.bgmMuted;
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  private persistFlags(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        "dragon_pixel_audio_v1",
        JSON.stringify({ muted: this.muted, bgmMuted: this.bgmMuted }),
      );
    } catch {
      // ignore storage errors
    }
  }

  private duckBgm(durationMs = 850): void {
    if (!this.bgmEl || this.muted || this.bgmMuted) return;
    this.bgmEl.volume = Math.max(0.02, this.bgmVolume * 0.42);
    if (this.duckTimeoutId !== null) window.clearTimeout(this.duckTimeoutId);
    this.duckTimeoutId = window.setTimeout(() => {
      if (this.bgmEl) this.bgmEl.volume = this.bgmVolume;
      this.duckTimeoutId = null;
    }, durationMs);
  }

  public setMixer(opts: {
    musicVolume?: number;
    sfxVolume?: number;
    voiceVolume?: number;
    voiceTone?: VoiceTone;
  }): void {
    if (typeof opts.musicVolume === "number") {
      this.bgmVolume = Math.max(0, Math.min(1, opts.musicVolume));
      if (this.bgmEl) this.bgmEl.volume = this.bgmVolume;
    }
    if (typeof opts.sfxVolume === "number") {
      this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    }
    if (typeof opts.voiceVolume === "number") {
      this.voiceVolume = Math.max(0, Math.min(1, opts.voiceVolume));
    }
    if (opts.voiceTone) {
      this.voiceTone = opts.voiceTone;
    }
  }

  public playVoiceSfx(key: SfxKey, opts?: { volume?: number; tone?: VoiceTone }): void {
    const tone = opts?.tone ?? this.voiceTone;
    const basePitch = VOICE_TONE_OPTIONS.find((v) => v.id === tone)?.pitch ?? 1.0;
    this.playSfx(key, {
      volume: (opts?.volume ?? 0.9) * (this.voiceVolume / Math.max(0.05, this.sfxVolume)),
      pitchBase: basePitch,
      pitchJitter: 0.04,
      minGapMs: 70,
    });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    if (this.bgmEl && !this.muted && !this.bgmMuted && this.bgmEl.paused && this.currentBgm) {
      void this.bgmEl.play().catch(() => undefined);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.setChargeLoop(false);
    if (this.bgmEl) {
      this.bgmEl.muted = this.muted || this.bgmMuted;
    }
    this.persistFlags();
    return this.muted;
  }

  public toggleBgmMute(): boolean {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmEl) {
      this.bgmEl.muted = this.muted || this.bgmMuted;
      if (!this.muted && !this.bgmMuted && this.bgmEl.paused && this.currentBgm) {
        void this.bgmEl.play().catch(() => undefined);
      }
    }
    this.persistFlags();
    return this.bgmMuted;
  }

  private async loadBuffer(key: SfxKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;
    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = fetch(SFX_URLS[key])
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) this.buffers.set(key, buf);
        this.loading.delete(key);
        return buf;
      })
      .catch(() => {
        this.loading.delete(key);
        return null;
      });

    this.loading.set(key, promise);
    return promise;
  }

  public preloadCombatSfx(): void {
    const keys: SfxKey[] = [
      "ready",
      "fight",
      "ko",
      "hit_light",
      "hit_medium",
      "hit_heavy",
      "hit_sword",
      "swoosh",
      "block",
      "block_strong",
      "dash",
      "fly",
      "teleport",
      "charge_start",
      "charge_loop",
      "kiblast",
      "beam",
      "explosion",
      "explosion_mega",
      "transform",
      "ui_select",
      "buy",
      "level_up",
      "wave_clear",
      "wave_start",
      "beam_charge",
    ];
    for (const k of keys) void this.loadBuffer(k);
  }

  public setChargeLoop(active: boolean): void {
    if (!active || this.muted) {
      if (this.chargeLoopNode) {
        try {
          this.chargeLoopNode.stop();
        } catch {
          // ignore
        }
        this.chargeLoopNode = null;
      }
      return;
    }
    if (this.chargeLoopNode) return;
    const ctx = this.ensureContext();
    const buf = this.buffers.get("charge_loop");
    if (!ctx || !buf) {
      void this.loadBuffer("charge_loop");
      return;
    }
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = this.sfxVolume * 0.42;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      this.chargeLoopNode = src;
    } catch {
      // ignore
    }
  }

  public playSfx(
    key: SfxKey,
    opts?: { volume?: number; pitchBase?: number; pitchJitter?: number; minGapMs?: number },
  ): void {
    if (this.muted || typeof window === "undefined") return;
    const now = performance.now();
    const gap = opts?.minGapMs ?? 45;
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < gap) return;
    this.lastPlayedAt.set(key, now);

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (key === "ko" || key === "wave_clear" || key === "transform" || key === "level_up") {
      this.duckBgm(key === "ko" ? 1100 : 850);
    }

    const playBuf = (buf: AudioBuffer | null) => {
      if (!buf || this.muted || this.activeSfxCount >= 10) return;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const base = opts?.pitchBase ?? 1;
        const jitter = opts?.pitchJitter ?? 0;
        if (base !== 1 || jitter > 0) {
          src.playbackRate.value = Math.max(
            0.5,
            Math.min(2.0, base + (Math.random() * 2 - 1) * jitter),
          );
        }
        const gain = ctx.createGain();
        gain.gain.value = Math.max(0, Math.min(1, (opts?.volume ?? 1) * this.sfxVolume));
        src.connect(gain);
        gain.connect(ctx.destination);
        this.activeSfxCount += 1;
        src.onended = () => {
          this.activeSfxCount = Math.max(0, this.activeSfxCount - 1);
        };
        src.start(0);
      } catch {
        // ignore
      }
    };

    const existing = this.buffers.get(key);
    if (existing) playBuf(existing);
    else void this.loadBuffer(key).then(playBuf);
  }

  public playBgm(key: BgmKey): void {
    if (typeof window === "undefined") return;
    if (this.currentBgm === key && this.bgmEl) {
      this.bgmEl.muted = this.muted || this.bgmMuted;
      if (!this.muted && !this.bgmMuted && this.bgmEl.paused) {
        void this.bgmEl.play().catch(() => undefined);
      }
      return;
    }
    this.stopBgm();
    this.currentBgm = key;
    const el = new Audio(BGM_URLS[key]);
    el.loop = true;
    el.volume = 0.02;
    el.muted = this.muted || this.bgmMuted;
    this.bgmEl = el;
    if (!this.muted && !this.bgmMuted) {
      void el.play().catch(() => undefined);
    }
    if (this.fadeTimerId !== null) window.clearInterval(this.fadeTimerId);
    const targetVol = this.bgmVolume;
    let step = 0;
    this.fadeTimerId = window.setInterval(() => {
      step += 1;
      if (!this.bgmEl || this.bgmEl !== el || step >= 8) {
        if (this.bgmEl === el) el.volume = this.bgmVolume;
        if (this.fadeTimerId !== null) {
          window.clearInterval(this.fadeTimerId);
          this.fadeTimerId = null;
        }
        return;
      }
      el.volume = Math.min(this.bgmVolume, Math.max(0.02, (targetVol * step) / 8));
    }, 40);
  }

  public setClutchTempo(urgent: boolean): void {
    if (!this.bgmEl) return;
    const targetRate = urgent ? 1.07 : 1.0;
    if (Math.abs(this.bgmEl.playbackRate - targetRate) < 0.01) return;
    try {
      this.bgmEl.playbackRate = targetRate;
    } catch {
      // ignore unsupported playbackRate on certain browsers
    }
  }

  public stopBgm(): void {
    this.setChargeLoop(false);
    if (this.fadeTimerId !== null) {
      window.clearInterval(this.fadeTimerId);
      this.fadeTimerId = null;
    }
    if (this.duckTimeoutId !== null) {
      window.clearTimeout(this.duckTimeoutId);
      this.duckTimeoutId = null;
    }
    if (this.bgmEl) {
      try {
        this.bgmEl.pause();
        this.bgmEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.bgmEl = null;
    }
    this.currentBgm = null;
  }
}

export const dragonPixelAudio = new DragonPixelAudioManager();
