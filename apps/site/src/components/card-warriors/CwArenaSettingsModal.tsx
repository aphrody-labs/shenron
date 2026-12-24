// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { AUDIO_SLOTS, type AudioSlot } from "@/lib/card-warriors/game-settings";

interface CwArenaSettingsModalProps {
  open: boolean;
  onClose: () => void;
  isAdmin?: boolean;
  muted: boolean;
  onToggleMute: () => void;
  bgmOn: boolean;
  onToggleBgm: () => void;
  firstSeenEnabled: boolean;
  onToggleFirstSeen: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  wideBoard: boolean;
  onToggleWideBoard: () => void;
}

export function CwArenaSettingsModal({
  open,
  onClose,
  isAdmin = false,
  muted,
  onToggleMute,
  bgmOn,
  onToggleBgm,
  firstSeenEnabled,
  onToggleFirstSeen,
  focusMode,
  onToggleFocusMode,
  wideBoard,
  onToggleWideBoard,
}: CwArenaSettingsModalProps) {
  const t = useTranslations("cardWarriors");
  const [masterVol, setMasterVol] = useState(1);
  const [sfxVol, setSfxVol] = useState(1);
  const [musicVol, setMusicVol] = useState(0.6);
  const [slotVols, setSlotVols] = useState<Partial<Record<AudioSlot, number>>>({});
  const [showPerSound, setShowPerSound] = useState(false);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [globalStatus, setGlobalStatus] = useState<{ msg: string; isError?: boolean } | null>(null);
  const [colorblind, setColorblind] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("cw-colorblind-v1") === "1";
  });
  const [lowFx, setLowFx] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("cw-lowfx-v1") === "1";
  });

  const toggleColorblind = () => {
    setColorblind((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cw-colorblind-v1", next ? "1" : "0");
        document.documentElement.dataset.cwColorblind = next ? "1" : "0";
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleLowFx = () => {
    setLowFx((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cw-lowfx-v1", next ? "1" : "0");
        document.documentElement.dataset.cwLowfx = next ? "1" : "0";
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const eff = cwAudio.getEffectiveState();
    setMasterVol(eff.masterVolume);
    setSfxVol(eff.sfxVolume);
    setMusicVol(eff.musicVolume);
    setSlotVols(eff.slotVolumes);
    setGlobalStatus(null);
  }, [open]);

  if (!open) return null;

  const handleSaveGlobal = async () => {
    if (!isAdmin) return;
    setSavingGlobal(true);
    setGlobalStatus(null);
    try {
      const normalizedSlots: Partial<Record<AudioSlot, number>> = {};
      for (const slot of AUDIO_SLOTS) {
        const v = slotVols[slot] ?? 1;
        if (Math.abs(v - 1) > 0.001) normalizedSlots[slot] = Number(v.toFixed(2));
      }
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          settings: {
            audio: {
              masterVolume: masterVol,
              sfxVolume: sfxVol,
              musicVolume: musicVol,
              slotVolumes: normalizedSlots,
            },
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: { audio: Parameters<typeof cwAudio.configureFromSettings>[0] };
        detail?: string;
      };
      if (!res.ok || !data.ok || !data.settings) {
        setGlobalStatus({
          msg: data.detail
            ? `${t("adminAudio.errSave")} (${data.detail})`
            : t("adminAudio.errSave"),
          isError: true,
        });
        return;
      }
      cwAudio.configureFromSettings(data.settings.audio, true);
      setGlobalStatus({ msg: t("adminAudio.volumesSavedToast") });
    } catch {
      setGlobalStatus({ msg: t("adminAudio.errSave"), isError: true });
    } finally {
      setSavingGlobal(false);
    }
  };

  const setGlobal = (kind: "masterVolume" | "sfxVolume" | "musicVolume", val: number) => {
    if (kind === "masterVolume") setMasterVol(val);
    else if (kind === "sfxVolume") setSfxVol(val);
    else setMusicVol(val);
    cwAudio.updatePlayerPrefs({ [kind]: val });
  };

  const setSlot = (slot: AudioSlot, val: number) => {
    setSlotVols((prev) => ({ ...prev, [slot]: val }));
    cwAudio.updatePlayerPrefs({ slotVolumes: { [slot]: val } });
  };

  const handleReset = () => {
    cwAudio.resetPlayerPrefs();
    const eff = cwAudio.getEffectiveState();
    setMasterVol(eff.masterVolume);
    setSfxVol(eff.sfxVolume);
    setMusicVol(eff.musicVolume);
    setSlotVols(eff.slotVolumes);
    if (muted) onToggleMute();
    cwAudio.playClick();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent cw-modal-pop flex max-h-[86dvh] w-full max-w-lg flex-col gap-3.5 overflow-y-auto p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
          <div className="flex items-center gap-2">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-amber-300"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <h3 className="cw-comic-title text-lg text-amber-300">{t("arenaSettings.title")}</h3>
          </div>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1 text-xs">
            {t("close")}
          </button>
        </div>

        {/* Quick Audio Presets (Silent / Balanced / Loud Music) */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ["silent", 0, 0, 0],
              ["balanced", 0.75, 0.85, 0.45],
              ["musicLoud", 1, 0.65, 1],
            ] as const
          ).map(([presetKey, m, s, mu]) => (
            <button
              key={presetKey}
              type="button"
              onClick={() => {
                setMasterVol(m);
                setSfxVol(s);
                setMusicVol(mu);
                cwAudio.updatePlayerPrefs({
                  masterVolume: m,
                  sfxVolume: s,
                  musicVolume: mu,
                  muted: m === 0,
                });
                if (m > 0 && muted) onToggleMute();
                if (m === 0 && !muted) onToggleMute();
              }}
              className="cw-btn-ghost px-2 py-1.5 text-[10px]"
            >
              {t(`arenaSettings.presets.${presetKey}`)}
            </button>
          ))}
        </div>

        {/* Global Audio Volumes */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/75 p-3">
          <div className="text-[11px] font-black uppercase text-amber-200">
            {t("arenaSettings.audioSection")}
          </div>
          {(
            [
              ["masterVolume", masterVol],
              ["sfxVolume", sfxVol],
              ["musicVolume", musicVol],
            ] as const
          ).map(([key, val]) => (
            <label key={key} className="block space-y-1 text-xs font-bold text-slate-200">
              <div className="flex items-center justify-between">
                <span>{t(`adminAudio.${key}`)}</span>
                <span className="font-mono text-amber-300">{`${Math.round(val * 100)}%`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={val}
                onChange={(e) => setGlobal(key, Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>
          ))}
        </div>

        {/* Quick Gameplay & Display Toggles */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className={`px-3 py-2 text-[11px] ${muted ? "cw-btn-rose" : "cw-btn-lime"}`}
          >
            {muted ? t("hudSoundOff") : t("hudSoundOn")}
          </button>
          <button
            type="button"
            onClick={onToggleBgm}
            className={`px-3 py-2 text-[11px] ${bgmOn ? "cw-btn-sky" : "cw-btn-ghost"}`}
          >
            {bgmOn ? t("hudBgmOn") : t("hudBgmOff")}
          </button>
          <button
            type="button"
            onClick={onToggleFirstSeen}
            className={`px-3 py-2 text-[11px] ${firstSeenEnabled ? "cw-btn-lime" : "cw-btn-ghost"}`}
          >
            {firstSeenEnabled ? t("firstSeenToggleOn") : t("firstSeenToggleOff")}
          </button>
          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`px-3 py-2 text-[11px] ${focusMode ? "cw-btn-gold" : "cw-btn-ghost"}`}
          >
            {focusMode ? t("hudExitFocusMode") : t("hudFocusMode")}
          </button>
          <button
            type="button"
            onClick={onToggleWideBoard}
            className={`col-span-2 hidden px-3 py-2 text-[11px] xl:inline-flex ${
              wideBoard ? "cw-btn-lime" : "cw-btn-ghost"
            }`}
          >
            {wideBoard ? t("hudShowSidebar") : t("hudWideBoard")}
          </button>
          <button
            type="button"
            onClick={toggleColorblind}
            className={`px-3 py-2 text-[11px] ${colorblind ? "cw-btn-sky" : "cw-btn-ghost"}`}
          >
            {colorblind ? t("arenaSettings.colorblindOn") : t("arenaSettings.colorblindOff")}
          </button>
          <button
            type="button"
            onClick={toggleLowFx}
            className={`px-3 py-2 text-[11px] ${lowFx ? "cw-btn-gold" : "cw-btn-ghost"}`}
          >
            {lowFx ? t("arenaSettings.lowFxOn") : t("arenaSettings.lowFxOff")}
          </button>
        </div>

        {/* Collapsible Per-Sound Volume Mixer */}
        <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/70 p-3">
          <button
            type="button"
            onClick={() => setShowPerSound((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-black uppercase text-sky-300"
          >
            <span>{t("arenaSettings.perSoundToggle")}</span>
            <span>{showPerSound ? "−" : "+"}</span>
          </button>

          {showPerSound && (
            <div className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
              {AUDIO_SLOTS.map((slot) => {
                const v = slotVols[slot] ?? 1;
                return (
                  <div
                    key={slot}
                    className="flex items-center gap-2 rounded-lg border border-white/5 bg-slate-900/75 px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-200">
                        <span className="truncate">{t(`adminAudio.slots.${slot}`)}</span>
                        <span className="shrink-0 font-mono text-amber-300">
                          {`${Math.round(v * 100)}%`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={v}
                        onChange={(e) => setSlot(slot, Number(e.target.value))}
                        className="w-full accent-sky-400"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => cwAudio.previewSlot(slot)}
                      className="cw-btn-ghost shrink-0 px-2 py-1 text-[10px]"
                    >
                      {t("adminAudio.btnListen")}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1">
          {isAdmin && (
            <button
              type="button"
              disabled={savingGlobal}
              onClick={() => void handleSaveGlobal()}
              className="cw-btn-gold w-full py-2 text-xs"
            >
              {savingGlobal ? t("loading") : t("adminAudio.btnSaveGlobal")}
            </button>
          )}
          {globalStatus && (
            <p
              className={`rounded-lg px-2.5 py-1.5 text-center text-[11px] font-bold ${
                globalStatus.isError
                  ? "bg-rose-950/60 text-rose-200"
                  : "bg-emerald-950/60 text-emerald-200"
              }`}
            >
              {globalStatus.msg}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="cw-btn-ghost px-3 py-1.5 text-[11px]"
            >
              {t("arenaSettings.resetBtn")}
            </button>
            <span className="text-[10px] font-semibold text-slate-400">
              {t("arenaSettings.autoSaveHint")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
