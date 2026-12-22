// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cardFullUrl, cardThumbUrl, rarityMeta, symbolMeta } from "@/lib/card-warriors/catalog";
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
  onClick?: () => void;
  onMouseEnter?: () => void;
}

const SIZE_CLASSES: Record<NonNullable<CwCardVisualProps["size"]>, string> = {
  xs: "cw-card-xs w-[54px]",
  sm: "cw-card-sm w-[96px]",
  md: "cw-card-md w-[132px]",
  lg: "cw-card-lg w-[196px]",
};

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
  onClick,
  onMouseEnter,
}: CwCardVisualProps) {
  const t = useTranslations("cardWarriors");
  const [imgFailed, setImgFailed] = useState(false);
  const rarity = rarityMeta(card.rarity);
  const sym = symbolMeta(card.icon);
  const displayAtk = unit ? unit.attack : card.attack;
  const displayHp = unit ? unit.hp : card.hp;
  const abilities = unit ? unit.abilities : card.abilities;
  const imgSrc = highRes ? cardFullUrl(card.id) : cardThumbUrl(card.id);

  const classes = [
    "cw-card",
    `cw-card-r${card.rarity}`,
    SIZE_CLASSES[size],
    playable ? "cw-card-playable" : "",
    selected ? "cw-card-selected" : "",
    guardTarget ? "cw-card-guard-target" : "",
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
      {!imgFailed ? (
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

      {/* Fallback overlays ONLY when official artwork fails to load (official artwork already renders cost, rarity, symbol & base ATK/HP) */}
      {imgFailed && (
        <>
          <span className="cw-cost-orb">{card.cost}</span>
          <span
            className="absolute right-1 top-1 z-10 rounded px-1 py-0.5 text-[9px] font-black tracking-tight text-slate-950 shadow"
            style={{ backgroundColor: rarity.color }}
          >
            {rarity.code}
          </span>
          {card.icon && (
            <span
              className="absolute bottom-1 left-1 z-10 flex h-5 w-5 items-center justify-center rounded border border-white/60 text-[11px] font-black text-white shadow"
              style={{ backgroundColor: sym.bg }}
            >
              {sym.kanji}
            </span>
          )}
          {displayAtk !== null && displayHp !== null && (
            <div className="cw-stats-pill text-[10px]">
              <span className="text-violet-300">{displayAtk}</span>
              <span className="text-rose-400">{displayHp}</span>
            </div>
          )}
        </>
      )}

      {/* Dynamic live ATK / HP badge ONLY when a unit on the field has modified stats (buffed or damaged) */}
      {!imgFailed &&
        unit &&
        (unit.attack !== card.attack || unit.hp !== card.hp) &&
        displayAtk !== null &&
        displayHp !== null && (
          <div className="cw-stats-pill text-[10px]">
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

      {/* Top-center custom badge (quantity / NEW / SP) */}
      {badgeText && (
        <span className="absolute left-1/2 top-1 z-10 -translate-x-1/2 rounded bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 ring-1 ring-amber-400/70">
          {badgeText}
        </span>
      )}

      {/* Active Keyword Indicators for Field Units */}
      {unit && abilities.length > 0 && (
        <div className="absolute inset-x-1 top-7 z-10 flex flex-wrap gap-0.5">
          {abilities.includes("Guard") && (
            <span className="rounded bg-sky-500/90 px-1 text-[8px] font-black text-slate-950">
              {t("kwShort.guard")}
            </span>
          )}
          {abilities.includes("Swift") && (
            <span className="rounded bg-amber-400/90 px-1 text-[8px] font-black text-slate-950">
              {t("kwShort.swift")}
            </span>
          )}
          {abilities.includes("Piercing Strike") && (
            <span className="rounded bg-rose-500/90 px-1 text-[8px] font-black text-white">
              {t("kwShort.pierce")}
            </span>
          )}
          {unit.shieldActive && (
            <span className="rounded bg-emerald-400/90 px-1 text-[8px] font-black text-slate-950">
              {t("kwShort.shield")}
            </span>
          )}
        </div>
      )}

      {/* Optional bottom sub-badge (e.g. circulation count) */}
      {subBadgeText && (
        <span className="absolute bottom-7 left-1 z-10 rounded bg-slate-950/85 px-1 py-0.5 text-[9px] font-bold text-sky-300">
          {subBadgeText}
        </span>
      )}
    </div>
  );
}
