// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { Gamepad2, Keyboard, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  BINDABLE_ACTION_LIST,
  formatGamepadButtonIndex,
  formatKeyCodeLabel,
  sharedGamepadManager,
} from "@/lib/ryoki-arena/gamepad-manager";
import type { BindableAction, ControlBindings, GamepadSnapshot } from "@/lib/ryoki-arena/types";

interface ControlsModalProps {
  bindings: ControlBindings;
  gamepad: GamepadSnapshot;
  onChange: (next: ControlBindings) => void;
  onReset: () => void;
  onClose: () => void;
}

type ListeningTarget = { device: "keyboard" | "gamepad"; action: BindableAction } | null;

export function ControlsModal({
  bindings,
  gamepad,
  onChange,
  onReset,
  onClose,
}: ControlsModalProps) {
  const t = useTranslations("ryokiArena");
  const [listening, setListening] = useState<ListeningTarget>(null);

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
