// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  resolveCardOverlayForType,
  subscribeCardOverlayLayout,
  type CardOverlayLayout,
} from "@/lib/card-warriors/card-layout";
import {
  cardFullUrl,
  cardNumberInfo,
  cardThumbUrl,
  rarityMeta,
  symbolMeta,
} from "@/lib/card-warriors/catalog";
import type { CwCard, FieldUnit } from "@/lib/card-warriors/types";

interface CwCardVisualProps {
  card: CwCard;
  unit?: FieldUnit;
  size?: "xs" | "sm" | "md" | "lg";
  highRes?: boolean;
  selected?: boolean;
  playable?: boolean;
  guardTarget?: boolean;
  dimmed?: boolean;
  badgeText?: string | null;
  subBadgeText?: string | null;
  /** Optional layout override used by the Admin Studio live card-overlay editor. */
  layoutOverride?: CardOverlayLayout | null;
  /** Optional holographic foil variant styling. */
  foil?: boolean;
  /** Shows the collector number (e.g. BS 003/120). Defaults to on for md/lg cards outside the field. */
  showNumber?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
}

const SIZE_CLASSES: Record<NonNullable<CwCardVisualProps["size"]>, string> = {
  xs: "cw-card-xs w-[54px]",
  sm: "cw-card-sm w-[96px]",
  md: "cw-card-md w-[132px]",
  lg: "cw-card-lg w-[196px]",
};

function isFieldGuardPlaceholder(unit?: FieldUnit): boolean {
  return Boolean(unit && unit.abilities.includes("Guard"));
}

export function CwCardVisual({
  card,
  unit,
  size = "md",
  highRes = false,
  selected = false,
  playable = false,
  guardTarget = false,
  dimmed = false,
  badgeText,
  subBadgeText,
  layoutOverride,
  foil = false,
  showNumber,
  onClick,
  onMouseEnter,
}: CwCardVisualProps) {
  const t = useTranslations("cardWarriors");
  const [imgFailed, setImgFailed] = useState(false);
  const [, setLayoutTick] = useState(0);
  useEffect(() => {
    if (layoutOverride) return;
    return subscribeCardOverlayLayout(() => setLayoutTick((n) => n + 1));
  }, [layoutOverride]);
  const overlayCfg = resolveCardOverlayForType(card.type, layoutOverride);
  const statsStyle = {
    right: `${overlayCfg.stats.rightPct}%`,
    bottom: `${isFieldGuardPlaceholder(unit) ? Math.max(20, overlayCfg.stats.bottomPct) : overlayCfg.stats.bottomPct}%`,
    transform: `scale(${overlayCfg.stats.scale})`,
    transformOrigin: "bottom right",
  };
  const energyStyle = {
    left: `${overlayCfg.energy.leftPct}%`,
    top: `${overlayCfg.energy.topPct}%`,
    transform: `scale(${overlayCfg.energy.scale})`,
    transformOrigin: "top left",
  };
  const rarity = rarityMeta(card.rarity);
  const sym = symbolMeta(card.icon);
  const displayAtk = unit ? unit.attack : card.attack;
  const displayHp = unit ? unit.hp : card.hp;
  const abilities = unit ? unit.abilities : card.abilities;
  const isFieldGuard = Boolean(unit && abilities.includes("Guard"));
  const imgSrc = card.isCustom
    ? (card.imageUrl ?? "")
    : highRes
      ? cardFullUrl(card.id)
      : cardThumbUrl(card.id);
  const showCustomHudOverlay = imgFailed || Boolean(card.isCustom) || Boolean(card.isOverridden);
  const numberLabel =
    (showNumber ?? (!unit && (size === "md" || size === "lg"))) ? cardNumberInfo(card).label : null;

  const classes = [
    "cw-card",
    `cw-card-r${card.rarity}`,
    SIZE_CLASSES[size],
    isFieldGuard ? "cw-unit-guard-aura" : "",
    playable ? "cw-card-playable" : "",
    selected ? "cw-card-selected" : "",
    guardTarget ? "cw-card-guard-target" : "",
    foil ? "cw-card-foil" : "",
    dimmed ? "opacity-45 grayscale-[40%]" : "",
    onClick ? "cursor-pointer" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={classes}
    >
      {/* Artwork layer */}
      {!imgFailed && imgSrc ? (
        <img
          src={imgSrc}
          alt=""
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center p-2 text-center"
          style={{
            background: `linear-gradient(155deg, ${sym.bg} 0%, #0f172a 100%)`,
          }}
        >
          <span className="text-lg font-black" style={{ color: rarity.color }}>
            {sym.kanji}
          </span>
          <span className="mt-1 line-clamp-2 text-[10px] font-bold text-white">{card.name}</span>
        </div>
      )}

      {/* Official Card Warriors HUD overlay for custom admin-created cards or fallback artwork */}
      {showCustomHudOverlay && (
        <>
          {overlayCfg.energy.visible && (
            <span className="cw-cost-orb" style={energyStyle}>
              {card.cost}
            </span>
          )}
          <span
            className="absolute right-1 top-1 z-10 rounded px-1 py-0.5 text-[9px] font-black tracking-tight text-slate-950 shadow"
            style={{ backgroundColor: rarity.color }}
          >
            {rarity.code}
          </span>
          {card.isExclusive && (
            <span className="absolute left-1 top-7 z-10 rounded bg-gradient-to-r from-fuchsia-600 to-amber-400 px-1 py-0.5 text-[8px] font-black uppercase tracking-wider text-slate-950 shadow">
              {t("exclusiveCardBadge")}
            </span>
          )}
          {card.icon && (
            <span
              className="absolute bottom-1 left-1 z-10 flex h-5 w-5 items-center justify-center rounded border border-white/60 text-[11px] font-black text-white shadow"
              style={{ backgroundColor: sym.bg }}
            >
              {sym.kanji}
            </span>
          )}
          {overlayCfg.stats.visible && displayAtk !== null && displayHp !== null && (
            <div className="cw-stats-pill text-[10px]" style={statsStyle}>
              <span className="text-violet-300">{displayAtk}</span>
              <span className="text-rose-400">{displayHp}</span>
            </div>
          )}
        </>
      )}

      {/* Dynamic live ATK / HP badge when a unit on the field has modified stats */}
      {!imgFailed &&
        overlayCfg.stats.visible &&
        unit &&
        (unit.attack !== card.attack || unit.hp !== card.hp) &&
        displayAtk !== null &&
        displayHp !== null && (
          <div className="cw-stats-pill text-[10px]" style={statsStyle}>
            <span
              className={unit.attack > (card.attack ?? 0) ? "text-lime-300" : "text-violet-200"}
            >
              {displayAtk}
            </span>
            <span className={unit.hp < (card.hp ?? 0) ? "text-rose-400" : "text-emerald-300"}>
              {displayHp}
            </span>
          </div>
        )}

      {/* Collector number (every card is numbered inside its set) */}
      {numberLabel && <span className="cw-card-number">{numberLabel}</span>}

      {/* Top-center custom badge (quantity / NEW / SP) */}
      {badgeText && (
        <span className="absolute left-1/2 top-1 z-10 -translate-x-1/2 rounded bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 ring-1 ring-amber-400/70">
          {badgeText}
        </span>
      )}

      {/* All 8 Official Special Ability Badges on Field Units */}
      {unit && (abilities.length > 0 || unit.shieldActive || unit.cannotAttackTurns > 0) && (
        <div className="absolute inset-x-1 top-1 z-10 flex flex-wrap justify-end gap-0.5">
          {abilities.includes("Swift") && (
            <span className="rounded bg-amber-400 px-1 py-0.5 text-[8px] font-black text-slate-950 shadow">
              {t("kwShort.swift")}
            </span>
          )}
          {abilities.includes("Piercing Strike") && (
            <span className="rounded bg-rose-500 px-1 py-0.5 text-[8px] font-black text-white shadow">
              {t("kwShort.pierce")}
            </span>
          )}
          {abilities.includes("Natural Recovery") && (
            <span className="rounded bg-emerald-400 px-1 py-0.5 text-[8px] font-black text-slate-950 shadow">
              {t("kwShort.regen")}
            </span>
          )}
          {unit.shieldActive && (
            <span className="rounded bg-cyan-300 px-1 py-0.5 text-[8px] font-black text-slate-950 shadow">
              {t("kwShort.shield")}
            </span>
          )}
          {abilities.includes("Rush") && (
            <span className="rounded bg-orange-500 px-1 py-0.5 text-[8px] font-black text-slate-950 shadow">
              {t("kwShort.rush")}
            </span>
          )}
          {abilities.includes("Overpower") && (
            <span className="rounded bg-fuchsia-500 px-1 py-0.5 text-[8px] font-black text-white shadow">
              {t("kwShort.overpower")}
            </span>
          )}
          {abilities.includes("Surge") && (
            <span className="rounded bg-indigo-400 px-1 py-0.5 text-[8px] font-black text-slate-950 shadow">
              {t("kwShort.surge")}
            </span>
          )}
          {unit.cannotAttackTurns > 0 && (
            <span className="rounded bg-blue-900 px-1 py-0.5 text-[8px] font-black text-sky-200 ring-1 ring-sky-400">
              {t("kwShort.locked")}
            </span>
          )}
        </div>
      )}

      {/* Unmistakable GUARD Energy Shield Banner at bottom of Guard Units */}
      {isFieldGuard && (
        <div className="cw-guard-banner">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z" />
          </svg>
          <span>{t("kwShort.guard")}</span>
        </div>
      )}

      {/* Optional bottom sub-badge (e.g. circulation count) */}
      {subBadgeText && !isFieldGuard && (
        <span className="absolute bottom-7 left-1 z-10 rounded bg-slate-950/85 px-1 py-0.5 text-[9px] font-bold text-sky-300">
          {subBadgeText}
        </span>
      )}
    </div>
  );
}
