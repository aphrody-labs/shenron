// SPDX-License-Identifier: Apache-2.0
import { BGM_URLS, SFX_URLS, type BgmKey, type SfxKey } from "./asset-manifest";

/**
 * Pure real-asset audio manager for Dragon Pixel.
 * Plays only real .ogg/.wav files curated from the desktop dragonpixel archives — zero synthesis.
 */
class DragonPixelAudioManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loading = new Map<SfxKey, Promise<AudioBuffer | null>>();
  private bgmEl: HTMLAudioElement | null = null;
  private currentBgm: BgmKey | null = null;
  private muted = false;
  private bgmMuted = false;
  private sfxVolume = 0.55;
  private bgmVolume = 0.24;
  private lastPlayedAt = new Map<SfxKey, number>();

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
    if (this.bgmEl) {
      this.bgmEl.muted = this.muted || this.bgmMuted;
    }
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
      .then((res) => {
        if (!res.ok) return null;
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (!arr) return null;
        return ctx.decodeAudioData(arr);
      })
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
      "kiblast",
      "beam",
      "explosion",
      "transform",
      "ui_select",
      "buy",
      "level_up",
    ];
    for (const k of keys) {
      void this.loadBuffer(k);
    }
  }

  public playSfx(
    key: SfxKey,
    opts?: { volume?: number; pitchJitter?: number; minGapMs?: number },
  ): void {
    if (this.muted || typeof window === "undefined") return;
    const now = performance.now();
    const gap = opts?.minGapMs ?? 45;
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < gap) return;
    this.lastPlayedAt.set(key, now);

    const ctx = this.ensureContext();
    if (!ctx) return;

    const playBuf = (buf: AudioBuffer | null) => {
      if (!buf || this.muted) return;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const jitter = opts?.pitchJitter ?? 0;
        if (jitter > 0) {
          src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
        }
        const gain = ctx.createGain();
        gain.gain.value = (opts?.volume ?? 1) * this.sfxVolume;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore audio scheduling errors when tab is backgrounded
      }
    };

    const existing = this.buffers.get(key);
    if (existing) {
      playBuf(existing);
    } else {
      void this.loadBuffer(key).then(playBuf);
    }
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
    el.volume = this.bgmVolume;
    el.muted = this.muted || this.bgmMuted;
    this.bgmEl = el;
    if (!this.muted && !this.bgmMuted) {
      void el.play().catch(() => undefined);
    }
  }

  public stopBgm(): void {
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
