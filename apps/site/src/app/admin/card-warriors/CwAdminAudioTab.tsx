// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  AUDIO_SLOTS,
  MUSIC_SLOTS,
  type AudioSlot,
  type CwGameSettings,
} from "@/lib/card-warriors/game-settings";

interface CwAdminAudioTabProps {
  settings: CwGameSettings;
  onSettingsChange: (next: CwGameSettings) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
}

export function CwAdminAudioTab({ settings, onSettingsChange, onFeedback }: CwAdminAudioTabProps) {
  const t = useTranslations("cardWarriors");
  const [masterVolume, setMasterVolume] = useState(settings.audio.masterVolume);
  const [sfxVolume, setSfxVolume] = useState(settings.audio.sfxVolume);
  const [musicVolume, setMusicVolume] = useState(settings.audio.musicVolume);
  const [slotVolumes, setSlotVolumes] = useState<Partial<Record<AudioSlot, number>>>(
    settings.audio.slotVolumes ?? {},
  );
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [savingVol, setSavingVol] = useState(false);
  const [activeSlotPicker, setActiveSlotPicker] = useState<AudioSlot | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number>(settings.audio.revision ?? 0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Count unsaved volume edits compared to the persisted global server settings
  const dirtyCount = (() => {
    let n = 0;
    if (Math.abs(masterVolume - settings.audio.masterVolume) > 0.001) n++;
    if (Math.abs(sfxVolume - settings.audio.sfxVolume) > 0.001) n++;
    if (Math.abs(musicVolume - settings.audio.musicVolume) > 0.001) n++;
    for (const slot of AUDIO_SLOTS) {
      const cur = slotVolumes[slot] ?? 1;
      const saved = settings.audio.slotVolumes?.[slot] ?? 1;
      if (Math.abs(cur - saved) > 0.001) n++;
    }
    return n;
  })();

  // Keep sliders synchronized only when the saved revision changes (never wipe unsaved edits)
  useEffect(() => {
    const rev = settings.audio.revision ?? 0;
    if (rev !== lastSavedAt) {
      setMasterVolume(settings.audio.masterVolume);
      setSfxVolume(settings.audio.sfxVolume);
      setMusicVolume(settings.audio.musicVolume);
      setSlotVolumes(settings.audio.slotVolumes ?? {});
      setLastSavedAt(rev);
    }
  }, [lastSavedAt, settings.audio]);

  const handleSaveVolumes = async () => {
    setSavingVol(true);
    onFeedback(null);
    try {
      const normalizedSlots: Partial<Record<AudioSlot, number>> = {};
      for (const slot of AUDIO_SLOTS) {
        const val = slotVolumes[slot] ?? 1;
        if (Math.abs(val - 1) > 0.001) normalizedSlots[slot] = Number(val.toFixed(2));
      }
      const nextSettings: CwGameSettings = {
        ...settings,
        audio: {
          ...settings.audio,
          masterVolume,
          sfxVolume,
          musicVolume,
          slotVolumes: normalizedSlots,
        },
      };
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: nextSettings }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        settings?: CwGameSettings;
        error?: string;
        detail?: string;
      };
      if (!data.ok || !data.settings) {
        onFeedback({
          msg: data.detail
            ? `${t("adminAudio.errSave")} (${data.detail})`
            : t("adminAudio.errSave"),
          isError: true,
        });
        return;
      }
      setLastSavedAt(data.settings.audio.revision ?? Date.now());
      setMasterVolume(data.settings.audio.masterVolume);
      setSfxVolume(data.settings.audio.sfxVolume);
      setMusicVolume(data.settings.audio.musicVolume);
      setSlotVolumes(data.settings.audio.slotVolumes ?? {});
      cwAudio.configureFromSettings(data.settings.audio, true);
      onSettingsChange(data.settings);
      onFeedback({
        msg: t("adminAudio.volumesSavedGlobalDetail", {
          master: Math.round(data.settings.audio.masterVolume * 100),
          sfx: Math.round(data.settings.audio.sfxVolume * 100),
          music: Math.round(data.settings.audio.musicVolume * 100),
        }),
      });
    } catch {
      onFeedback({ msg: t("adminAudio.errSave"), isError: true });
    } finally {
      setSavingVol(false);
    }
  };

  const handleUpload = async (slot: AudioSlot, file: File | null | undefined) => {
    if (!file) return;
    setBusySlot(slot);
    onFeedback(null);
    try {
      const form = new FormData();
      form.append("slot", slot);
      form.append("file", file);
      const res = await fetch("/api/admin/card-warriors/audio", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        ok: boolean;
        settings?: CwGameSettings;
        error?: string;
        detail?: string;
      };
      if (!data.ok || !data.settings) {
        const base =
          data.error === "audio_too_large"
            ? t("adminAudio.errTooLarge")
            : t("adminAudio.errUpload");
        onFeedback({
          msg: data.detail ? `${base} (${data.detail})` : base,
          isError: true,
        });
        return;
      }
      cwAudio.configureFromSettings(data.settings.audio, true);
      onSettingsChange(data.settings);
      onFeedback({ msg: t("adminAudio.uploadedToast", { slot: t(`adminAudio.slots.${slot}`) }) });
    } catch {
      onFeedback({ msg: t("adminAudio.errUpload"), isError: true });
    } finally {
      setBusySlot(null);
      setActiveSlotPicker(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleReset = async (slot: AudioSlot) => {
    setBusySlot(slot);
    onFeedback(null);
    try {
      const res = await fetch(`/api/admin/card-warriors/audio?slot=${encodeURIComponent(slot)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok: boolean; settings?: CwGameSettings };
      if (!data.ok || !data.settings) {
        onFeedback({ msg: t("adminAudio.errReset"), isError: true });
        return;
      }
      cwAudio.configureFromSettings(data.settings.audio, true);
      onSettingsChange(data.settings);
      onFeedback({ msg: t("adminAudio.resetToast", { slot: t(`adminAudio.slots.${slot}`) }) });
    } finally {
      setBusySlot(null);
    }
  };

  const handlePreview = (slot: AudioSlot) => {
    cwAudio.configureFromSettings(
      {
        ...settings.audio,
        masterVolume,
        sfxVolume,
        musicVolume,
        slotVolumes,
      },
      true,
    );
    cwAudio.previewSlot(slot);
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/ogg,audio/wav,audio/webm,audio/aac,audio/mp4,audio/flac,.mp3,.ogg,.wav,.m4a,.webm,.aac,.flac"
        onChange={(e) => {
          if (activeSlotPicker) void handleUpload(activeSlotPicker, e.target.files?.[0]);
        }}
        className="hidden"
      />

      {/* Global Volumes */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-foreground">{t("adminAudio.title")}</h2>
            <p className="text-xs text-muted-foreground">{t("adminAudio.subtitle")}</p>
          </div>
          <button
            type="button"
            disabled={savingVol}
            onClick={() => void handleSaveVolumes()}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
          >
            {savingVol ? t("loading") : t("adminAudio.btnSaveGlobal")}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(
            [
              ["masterVolume", masterVolume, setMasterVolume],
              ["sfxVolume", sfxVolume, setSfxVolume],
              ["musicVolume", musicVolume, setMusicVolume],
            ] as const
          ).map(([key, val, setter]) => (
            <label key={key} className="space-y-1.5 text-xs font-bold text-foreground">
              <div className="flex items-center justify-between">
                <span>{t(`adminAudio.${key}`)}</span>
                <span className="font-mono text-primary">{`${Math.round(val * 100)}%`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={val}
                onChange={(e) => setter(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Audio Slots List with Per-Sound Volume Slider */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {AUDIO_SLOTS.map((slot) => {
          const meta = settings.audio.slots[slot];
          const isMusic = MUSIC_SLOTS.includes(slot);
          const kb = meta ? Math.max(1, Math.round(meta.sizeBytes / 1024)) : 0;
          const slotVol = slotVolumes[slot] ?? 1;
          return (
            <div
              key={slot}
              className={`space-y-2.5 rounded-xl border p-3.5 ${
                isMusic ? "border-amber-500/60 bg-amber-500/10" : "border-border bg-card"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-black text-foreground">
                      {t(`adminAudio.slots.${slot}`)}
                    </span>
                    {isMusic && (
                      <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-600 dark:text-amber-300">
                        {t("adminAudio.musicBadge")}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-muted-foreground">
                    {meta ? t("adminAudio.statusCustom", { kb }) : t("adminAudio.statusSynth")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePreview(slot)}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-bold text-foreground hover:bg-muted"
                  >
                    {t("adminAudio.btnListen")}
                  </button>
                  <button
                    type="button"
                    disabled={busySlot !== null}
                    onClick={() => {
                      setActiveSlotPicker(slot);
                      fileRef.current?.click();
                    }}
                    className="rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-black text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {busySlot === slot ? t("loading") : t("adminAudio.btnUpload")}
                  </button>
                  {meta && (
                    <button
                      type="button"
                      disabled={busySlot !== null}
                      onClick={() => void handleReset(slot)}
                      className="rounded-lg border border-destructive/40 px-2.5 py-1.5 text-[11px] font-bold text-destructive hover:bg-destructive/10"
                    >
                      {t("adminAudio.btnReset")}
                    </button>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 text-[11px] font-bold text-muted-foreground">
                <span className="shrink-0">{t("adminAudio.slotVolumeLabel")}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={slotVol}
                  onChange={(e) =>
                    setSlotVolumes((prev) => ({ ...prev, [slot]: Number(e.target.value) }))
                  }
                  className="flex-1 accent-primary"
                />
                <span className="w-10 text-right font-mono text-foreground">
                  {`${Math.round(slotVol * 100)}%`}
                </span>
              </label>
            </div>
          );
        })}
      </section>

      {/* Sticky Global Save Bar so per-sound edits are never lost */}
      <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-500/60 bg-card/95 px-4 py-3 shadow-2xl backdrop-blur">
        <div className="text-xs font-bold text-foreground">
          {dirtyCount > 0
            ? t("adminAudio.unsavedChangesCount", { count: dirtyCount })
            : t("adminAudio.allVolumesSynced")}
        </div>
        <button
          type="button"
          disabled={savingVol}
          onClick={() => void handleSaveVolumes()}
          className="rounded-xl bg-primary px-5 py-2.5 text-xs font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
        >
          {savingVol ? t("loading") : t("adminAudio.btnSaveGlobal")}
        </button>
      </div>
    </div>
  );
}
