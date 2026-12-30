// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { Eye, Gamepad2, Keyboard, RotateCcw, Sliders, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  BINDABLE_ACTION_LIST,
  KEYBOARD_CONTROL_PRESETS,
  formatGamepadButtonIndex,
  formatKeyCodeLabel,
  sharedGamepadManager,
} from "@/lib/ryoki-arena/gamepad-manager";
import { COLORBLIND_MODES, DEFAULT_PLAYER_PREFERENCES } from "@/lib/ryoki-arena/systems-v10";
import type {
  BindableAction,
  ColorblindMode,
  ControlBindings,
  GamepadSnapshot,
  PlayerPreferences,
} from "@/lib/ryoki-arena/types";

interface ControlsModalProps {
  bindings: ControlBindings;
  gamepad: GamepadSnapshot;
  preferences?: PlayerPreferences;
  onPreferencesChange?: (prefs: PlayerPreferences) => void;
  onChange: (next: ControlBindings) => void;
  onReset: () => void;
  onClose: () => void;
}

type ListeningTarget = { device: "keyboard" | "gamepad"; action: BindableAction } | null;

export function ControlsModal({
  bindings,
  gamepad,
  preferences = DEFAULT_PLAYER_PREFERENCES,
  onPreferencesChange,
  onChange,
  onReset,
  onClose,
}: ControlsModalProps) {
  const t = useTranslations("ryokiArena");
  const [listening, setListening] = useState<ListeningTarget>(null);
  const [prefs, setPrefs] = useState<PlayerPreferences>(preferences);
  const [deadzone, setDeadzone] = useState<number>(() => sharedGamepadManager.getDeadzone());

  function patchPrefs(patch: Partial<PlayerPreferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    dragonPixelAudio.setMixer({
      musicVolume: next.musicVolume,
      sfxVolume: next.sfxVolume,
      voiceVolume: next.voiceVolume,
    });
    sharedGamepadManager.setHapticsEnabled(next.hapticsEnabled);
    onPreferencesChange?.(next);
  }

  useEffect(() => {
    if (!listening) return;

    if (listening.device === "keyboard") {
      const onKeyDown = (e: KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === "Escape") {
          setListening(null);
          return;
        }
        dragonPixelAudio.playSfx("ui_select", { volume: 0.5 });
        onChange({
          ...bindings,
          keyboard: { ...bindings.keyboard, [listening.action]: e.code },
        });
        setListening(null);
      };
      window.addEventListener("keydown", onKeyDown, true);
      return () => window.removeEventListener("keydown", onKeyDown, true);
    }

    let raf = 0;
    const startedAt = performance.now();
    const poll = () => {
      if (performance.now() - startedAt > 180) {
        const idx = sharedGamepadManager.detectAnyButtonPress();
        if (idx !== null) {
          dragonPixelAudio.playSfx("ui_select", { volume: 0.5 });
          onChange({
            ...bindings,
            gamepad: { ...bindings.gamepad, [listening.action]: idx },
          });
          setListening(null);
          return;
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [listening, bindings, onChange]);

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase">
            <Gamepad2 className="h-5 w-5 text-emerald-400" />
            {t("controlsRemapTitle")}
          </h2>
          <p className="text-xs text-slate-300">{t("controlsRemapDesc")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="rounded-lg border border-slate-600 bg-slate-900 p-1.5 text-slate-200 hover:border-amber-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!gamepad.connected && (
        <div className="mb-3 rounded-lg border border-sky-400/50 bg-sky-950/50 px-3 py-2 text-xs font-bold text-sky-200">
          {t("controlsNoPad")}
        </div>
      )}

      {/* One-Click Keyboard Presets (AZERTY / Arrows / Classic) */}
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        {KEYBOARD_CONTROL_PRESETS.map((preset) => {
          const isActive =
            bindings.keyboard.light === preset.keyboard.light &&
            bindings.keyboard.special === preset.keyboard.special &&
            bindings.keyboard.vanish === preset.keyboard.vanish;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                onChange({ ...bindings, keyboard: { ...preset.keyboard } });
              }}
              className={`ra-card-interactive p-2.5 text-left ${
                isActive ? "ra-tex-slot-active ring-2 ring-amber-300" : "ra-tex-slot"
              }`}
            >
              <div className="text-xs font-black text-amber-300">{preset.label}</div>
              <div className="mt-0.5 text-[10px] leading-snug text-slate-200">{preset.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-amber-400/40 text-[11px] uppercase text-amber-300">
              <th className="py-2 pr-3">{t("controlsActionCol")}</th>
              <th className="py-2 pr-3">
                <span className="inline-flex items-center gap-1">
                  <Keyboard className="h-3.5 w-3.5" /> {t("controlsKbCol")}
                </span>
              </th>
              <th className="py-2">
                <span className="inline-flex items-center gap-1">
                  <Gamepad2 className="h-3.5 w-3.5" /> {t("controlsPadCol")}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {BINDABLE_ACTION_LIST.map((item) => {
              const kbListening =
                listening?.device === "keyboard" && listening.action === item.id;
              const padListening =
                listening?.device === "gamepad" && listening.action === item.id;

              return (
                <tr key={item.id} className="border-b border-slate-800/80">
                  <td className="py-2 pr-3 font-bold text-white">{item.label}</td>
                  <td className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => setListening({ device: "keyboard", action: item.id })}
                      className={`min-w-28 rounded-lg border-2 px-3 py-1 text-center text-[11px] font-black transition ${
                        kbListening
                          ? "animate-pulse border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-600 bg-slate-900 text-amber-200 hover:border-amber-400"
                      }`}
                    >
                      {kbListening
                        ? t("controlsPressKey")
                        : formatKeyCodeLabel(bindings.keyboard[item.id])}
                    </button>
                  </td>
                  <td className="py-2">
                    <button
                      type="button"
                      disabled={!gamepad.connected}
                      onClick={() => setListening({ device: "gamepad", action: item.id })}
                      className={`min-w-28 rounded-lg border-2 px-3 py-1 text-center text-[11px] font-black transition disabled:opacity-40 ${
                        padListening
                          ? "animate-pulse border-emerald-300 bg-emerald-400 text-slate-950"
                          : "border-slate-600 bg-slate-900 text-emerald-300 hover:border-emerald-400"
                      }`}
                    >
                      {padListening
                        ? t("controlsPressPad")
                        : formatGamepadButtonIndex(bindings.gamepad[item.id], gamepad.family)}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* V10 Audio Mixer (3 channels + Hub BGM), Colorblind & Feel Preferences (#91, #93, #96, #97, #98) */}
      <div className="mt-5 grid gap-4 border-t border-slate-800 pt-4 text-xs md:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-300">
            <Volume2 className="h-4 w-4" />
            {t("v10AudioMixerTitle")}
          </div>
          <label className="block">
            <span className="font-bold text-sky-300">
              {t("v10MusicVol", { pct: Math.round(prefs.musicVolume * 100) })}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.musicVolume}
              onChange={(e) => patchPrefs({ musicVolume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="font-bold text-sky-300">
              {t("v10SfxVol", { pct: Math.round(prefs.sfxVolume * 100) })}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.sfxVolume}
              onChange={(e) => patchPrefs({ sfxVolume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="font-bold text-sky-300">
              {t("v10VoiceVol", { pct: Math.round(prefs.voiceVolume * 100) })}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.voiceVolume}
              onChange={(e) => patchPrefs({ voiceVolume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="font-bold text-purple-300">{t("v10FavHubBgm")}</span>
            <select
              value={prefs.favoriteHubBgm}
              onChange={(e) => {
                const bgm = e.target.value as PlayerPreferences["favoriteHubBgm"];
                patchPrefs({ favoriteHubBgm: bgm });
                dragonPixelAudio.playBgm(bgm);
              }}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-bold text-white"
            >
              <option value="hub">{t("v10BgmHub")}</option>
              <option value="battle_1">{t("adminDpBgm1")}</option>
              <option value="battle_2">{t("adminDpBgm2")}</option>
              <option value="battle_3">{t("adminDpBgm3")}</option>
            </select>
          </label>
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-emerald-300">
            <Eye className="h-4 w-4" />
            {t("v10AccessibilityFeelTitle")}
          </div>
          <label className="block">
            <span className="font-bold text-sky-300">{t("v10ColorblindLabel")}</span>
            <select
              value={prefs.colorblindMode}
              onChange={(e) => patchPrefs({ colorblindMode: e.target.value as ColorblindMode })}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-bold text-white"
            >
              {COLORBLIND_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {(
              [
                ["hapticsEnabled", t("v10OptHaptics")],
                ["hitstopEnabled", t("v10OptHitstop")],
                ["screenShakeEnabled", t("v10OptShake")],
                ["impactFlashEnabled", t("v10OptFlash")],
                ["showDojoHitboxes", t("v10OptDojoHitboxes")],
                ["showDojoFrameData", t("v10OptDojoFrames")],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(prefs[field])}
                  onChange={(e) => patchPrefs({ [field]: e.target.checked })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <label className="block pt-1">
            <span className="font-bold text-emerald-300">
              {t("controlsDeadzoneLabel", { pct: Math.round(deadzone * 100) })}
            </span>
            <input
              type="range"
              min={0.12}
              max={0.38}
              step={0.02}
              value={deadzone}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDeadzone(v);
                sharedGamepadManager.setDeadzone(v);
              }}
              className="mt-1 w-full accent-emerald-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 pt-1">
            <span className="flex items-center gap-1 font-bold text-amber-300">
              <Sliders className="h-3.5 w-3.5" /> {t("v10TouchControlsLabel")}
            </span>
            <select
              value={prefs.touchControlsMode}
              onChange={(e) =>
                patchPrefs({
                  touchControlsMode: e.target.value as PlayerPreferences["touchControlsMode"],
                })
              }
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-bold text-white"
            >
              <option value="auto">{t("v10TouchAuto")}</option>
              <option value="on">{t("v10TouchOn")}</option>
              <option value="off">{t("v10TouchOff")}</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
            setListening(null);
            onReset();
          }}
          className="ra-btn-pill ra-btn-silver flex items-center gap-1.5 px-4 py-1.5 text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t("controlsResetBtn")}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="ra-btn-pill ra-btn-green px-6 py-1.5 text-xs"
        >
          {t("close")}
        </button>
      </div>
    </div>
  );
}
