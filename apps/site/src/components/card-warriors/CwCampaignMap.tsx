// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { CAMPAIGN_ZONES } from "@/lib/card-warriors/campaign";
import { cardThumbUrl } from "@/lib/card-warriors/catalog";
import type { AiCampaignLevel } from "@/lib/card-warriors/types";

interface CwCampaignMapProps {
  levels: readonly AiCampaignLevel[];
  clearedLevel: number;
  authenticated: boolean;
  onStartLevel: (level: number) => void;
}

const STEP_X = 76;
const PAD_X = 58;
const TRACK_HEIGHT = 248;
const ZIGZAG_Y = [54, 122, 190, 122] as const;

function nodeX(index: number): number {
  return PAD_X + index * STEP_X;
}

function nodeY(index: number): number {
  return ZIGZAG_Y[index % ZIGZAG_Y.length]!;
}

export function CwCampaignMap({
  levels,
  clearedLevel,
  authenticated,
  onStartLevel,
}: CwCampaignMapProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const currentTargetLevel = Math.min(levels.length, Math.max(1, clearedLevel + 1));
  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(currentTargetLevel);

  const selectedLevel = useMemo(
    () => levels.find((l) => l.level === selectedLevelNum) ?? levels[0]!,
    [levels, selectedLevelNum],
  );

  const totalWidth = useMemo(
    () => Math.max(820, PAD_X * 2 + Math.max(0, levels.length - 1) * STEP_X),
    [levels.length],
  );

  const fullPathD = useMemo(() => {
    if (levels.length === 0) return "";
    return levels.map((_, i) => `${i === 0 ? "M" : "L"} ${nodeX(i)} ${nodeY(i)}`).join(" ");
  }, [levels]);

  const clearedPathD = useMemo(() => {
    const endIdx = Math.min(levels.length - 1, Math.max(0, clearedLevel));
    if (endIdx <= 0) return "";
    return levels
      .slice(0, endIdx + 1)
      .map((_, i) => `${i === 0 ? "M" : "L"} ${nodeX(i)} ${nodeY(i)}`)
      .join(" ");
  }, [levels, clearedLevel]);

  const scrollToLevel = useCallback((lvlNum: number, instant = false) => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.max(0, lvlNum - 1);
    const x = nodeX(idx);
    const targetLeft = Math.max(0, x - el.clientWidth / 2);
    el.scrollTo({ left: targetLeft, behavior: instant ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    setSelectedLevelNum(currentTargetLevel);
    scrollToLevel(currentTargetLevel, true);
  }, [currentTargetLevel, scrollToLevel]);

  const isSelectedUnlocked = !authenticated || selectedLevel.level <= clearedLevel + 1;
  const isSelectedCleared = selectedLevel.level <= clearedLevel;

  return (
    <div className="cw-panel-accent space-y-3 p-3 sm:p-4">
      {/* Header + Progress Pill + Quick Jump */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="cw-comic-title text-xl text-amber-300 sm:text-2xl">
            {t("campaignTitle")}
          </h2>
          <p className="text-xs text-slate-300">{t("campaignSubtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="cw-badge-lime px-3 py-1 text-xs">
            {t("campaignProgress", { cleared: clearedLevel, total: levels.length })}
          </span>
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setSelectedLevelNum(currentTargetLevel);
              scrollToLevel(currentTargetLevel);
            }}
            className="cw-btn-gold px-3 py-1 text-[11px]"
          >
            {t("btnGoCurrentLevel")}
          </button>
        </div>
      </div>

      {/* Zone Quick-Jump Pills (8 Iconic Dragon Ball Biomes) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CAMPAIGN_ZONES.map((zone) => {
          const active =
            selectedLevel.level >= zone.fromLevel && selectedLevel.level <= zone.toLevel;
          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => {
                cwAudio.playClick();
                const focusLvl =
                  currentTargetLevel >= zone.fromLevel && currentTargetLevel <= zone.toLevel
                    ? currentTargetLevel
                    : zone.fromLevel;
                setSelectedLevelNum(focusLvl);
                scrollToLevel(focusLvl);
              }}
              style={{ borderColor: active ? zone.accentColor : undefined }}
              className={`cw-hmap-zone-pill shrink-0 ${active ? "cw-hmap-zone-pill-active" : ""}`}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: zone.accentColor }}
              />
              <span>{t(`biomes.${zone.id}`)}</span>
              <span className="text-[10px] opacity-75">
                {t("mapZoneRange", { from: zone.fromLevel, to: zone.toLevel })}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Horizontal Scrolling Zig-Zag Map (~248px tall) */}
      <div ref={scrollRef} className="cw-hmap-viewport">
        <div
          className="cw-hmap-canvas"
          style={{ width: `${totalWidth}px`, height: `${TRACK_HEIGHT}px` }}
        >
          {/* 8 Chained Painted Scenic Biome Backdrop Bands */}
          {CAMPAIGN_ZONES.map((zone, zIdx) => {
            const startIdx = zone.fromLevel - 1;
            const endIdx = zone.toLevel - 1;
            const left = zIdx === 0 ? 0 : nodeX(startIdx) - STEP_X / 2;
            const right =
              zIdx === CAMPAIGN_ZONES.length - 1 ? totalWidth : nodeX(endIdx) + STEP_X / 2;
            return (
              <div
                key={`zone-bg-${zone.id}`}
                className={`cw-hmap-zone-band cw-map-zone-${zone.id}`}
                style={{ left: `${left}px`, width: `${Math.max(0, right - left)}px` }}
              >
                <div className="cw-hmap-zone-scenery" aria-hidden="true" />
                <div className="cw-hmap-zone-label">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: zone.accentColor }}
                  />
                  <span>{t(`biomes.${zone.id}`)}</span>
                </div>
              </div>
            );
          })}

          {/* Connected SVG Zig-Zag Route */}
          <svg
            width={totalWidth}
            height={TRACK_HEIGHT}
            viewBox={`0 0 ${totalWidth} ${TRACK_HEIGHT}`}
            className="pointer-events-none absolute inset-0 z-10"
            aria-hidden="true"
          >
            <path d={fullPathD} className="cw-hmap-path-base" />
            {clearedPathD && <path d={clearedPathD} className="cw-hmap-path-cleared" />}
          </svg>

          {/* 100 Dragon Ball Orb Level Nodes */}
          {levels.map((lvl, idx) => {
            const unlocked = !authenticated || lvl.level <= clearedLevel + 1;
            const cleared = lvl.level <= clearedLevel;
            const isCurrent = unlocked && !cleared;
            const isSelected = selectedLevel.level === lvl.level;
            const isBossFinale = CAMPAIGN_ZONES.some((z) => z.toLevel === lvl.level);
            return (
              <button
                key={lvl.level}
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setSelectedLevelNum(lvl.level);
                }}
                onDoubleClick={() => {
                  if (unlocked) onStartLevel(lvl.level);
                }}
                style={{ left: `${nodeX(idx)}px`, top: `${nodeY(idx)}px` }}
                aria-label={t("mapLevelTitle", {
                  level: lvl.level,
                  boss: t(`campaign.${lvl.key}.title`),
                })}
                className={`cw-hmap-node ${
                  cleared
                    ? "cw-hmap-node-cleared"
                    : isCurrent
                      ? "cw-hmap-node-current"
                      : "cw-hmap-node-locked"
                } ${isBossFinale ? "cw-hmap-node-boss" : ""} ${
                  isSelected ? "cw-hmap-node-selected" : ""
                }`}
              >
                <span className="tabular-nums">{`${lvl.level}`}</span>
                {isBossFinale && (
                  <img src={cardThumbUrl(lvl.bossCardId)} alt="" className="cw-hmap-boss-pin" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Stage Launch Dock (always visible, zero scrolling!) */}
      <div className="cw-panel-card flex flex-wrap items-center justify-between gap-3 p-3 sm:p-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src={cardThumbUrl(selectedLevel.bossCardId)}
            alt=""
            className="h-16 w-12 shrink-0 rounded-lg border-2 border-amber-400/80 object-cover shadow-lg"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={
                  selectedLevel.isTutorial
                    ? "cw-badge-lime px-2 py-0.5 text-[10px] uppercase"
                    : "cw-badge-gold px-2 py-0.5 text-[10px] uppercase"
                }
              >
                {selectedLevel.isTutorial
                  ? t("campaignTutorialBadge")
                  : t("campaignLevelBadge", { level: selectedLevel.level })}
              </span>
              <span className="rounded bg-slate-950/85 px-2 py-0.5 text-[10px] font-black text-sky-300">
                {t("mapThemeBadge", { theme: t(`biomes.${selectedLevel.biome}`) })}
              </span>
              {isSelectedCleared && (
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                  {t("campaignClearedBadge")}
                </span>
              )}
            </div>
            <h3 className="cw-comic-title truncate text-base text-white sm:text-lg">
              {t("mapLevelTitle", {
                level: selectedLevel.level,
                boss: t(`campaign.${selectedLevel.key}.title`),
              })}
            </h3>
            <div className="text-[11px] font-bold text-amber-300">
              {t("mapRewardsLine", {
                zeni: selectedLevel.rewardZeni.toLocaleString(locale),
                hp: selectedLevel.startingHp.toLocaleString(locale),
                xp: selectedLevel.rewardXp,
              })}
            </div>
            <p className="line-clamp-1 text-[11px] text-slate-300">
              {t(`campaign.${selectedLevel.key}.desc`)}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!isSelectedUnlocked}
          onClick={() => onStartLevel(selectedLevel.level)}
          className={`shrink-0 px-5 py-2.5 text-xs ${
            selectedLevel.isTutorial ? "cw-btn-lime" : "cw-btn-gold"
          } ${isSelectedUnlocked && !isSelectedCleared && selectedLevel.isTutorial ? "cw-coach-glow" : ""}`}
        >
          {!isSelectedUnlocked
            ? t("campaignLockedBtn")
            : selectedLevel.isTutorial
              ? t("btnStartTutorial")
              : t("btnStartSoloDuel")}
        </button>
      </div>
    </div>
  );
}
