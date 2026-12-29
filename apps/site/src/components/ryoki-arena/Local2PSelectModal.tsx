// SPDX-License-Identifier: Apache-2.0
"use client";

import { ArrowRight, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { RIVAL_PORTRAITS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { ASSIST_ALLIES } from "@/lib/ryoki-arena/catalog";
import type { AssistId } from "@/lib/ryoki-arena/types";

interface Local2PSelectModalProps {
  selectedP2: AssistId | "mirror";
  onSelect: (id: AssistId | "mirror") => void;
  onContinue: () => void;
  onBack: () => void;
}

export function Local2PSelectModal({
  selectedP2,
  onSelect,
  onContinue,
  onBack,
}: Local2PSelectModalProps) {
  const t = useTranslations("ryokiArena");

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase sm:text-2xl">
            <Users className="h-6 w-6 text-sky-400" />
            {t("p2SelectTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">{t("p2SelectSub")}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
            onBack();
          }}
          className="ra-btn-pill ra-btn-silver px-4 py-1.5 text-xs"
        >
          {t("back")}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
            onSelect("mirror");
          }}
          className={`flex flex-col items-center rounded-xl border-2 p-3 text-center transition ${
            selectedP2 === "mirror"
              ? "border-amber-300 bg-sky-950/60"
              : "border-slate-700 bg-slate-950/85 hover:border-sky-400"
          }`}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-sky-400 bg-slate-900">
            <Users className="h-8 w-8 text-sky-300" />
          </div>
          <div className="mt-2 text-sm font-black text-white">{t("p2MirrorName")}</div>
          <div className="mt-1 text-[10px] text-slate-300">{t("p2MirrorDesc")}</div>
        </button>

        {ASSIST_ALLIES.map((ally) => {
          const active = selectedP2 === ally.id;
          return (
            <button
              key={ally.id}
              type="button"
              onClick={() => {
                dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                onSelect(ally.id);
              }}
              className={`flex flex-col items-center rounded-xl border-2 p-3 text-center transition ${
                active
                  ? "border-amber-300 bg-sky-950/60"
                  : "border-slate-700 bg-slate-950/85 hover:border-sky-400"
              }`}
            >
              <img
                src={RIVAL_PORTRAITS[ally.portraitKey].face}
                alt={ally.name}
                className="ra-pixel-canvas h-16 w-16 rounded-xl border-2 object-cover"
                style={{ borderColor: ally.auraColor }}
              />
              <div className="mt-2 text-sm font-black text-white">{ally.name}</div>
              <div className="text-[10px] font-bold" style={{ color: ally.auraColor }}>
                {ally.attackName}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.55 });
            onContinue();
          }}
          className="ra-btn-pill ra-btn-green flex items-center gap-2 px-6 py-2.5 text-xs"
        >
          {t("p2ContinueBtn")} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
