// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { symbolIconUrl, symbolMeta } from "@/lib/card-warriors/catalog";
import type { SymbolRequirementPill } from "@/lib/card-warriors/translate-fr";

interface CwSymbolPillProps {
  pill: SymbolRequirementPill;
  size?: "sm" | "md";
  showLabel?: boolean;
}

const PILL_STYLES: Record<
  SymbolRequirementPill["color"],
  { bg: string; border: string; text: string; dot: string }
> = {
  Blue: {
    bg: "rgba(37, 99, 235, 0.28)",
    border: "rgba(96, 165, 250, 0.85)",
    text: "#bfdbfe",
    dot: "#3b82f6",
  },
  Purple: {
    bg: "rgba(126, 34, 206, 0.3)",
    border: "rgba(192, 132, 252, 0.85)",
    text: "#e9d5ff",
    dot: "#a855f7",
  },
  Green: {
    bg: "rgba(21, 128, 61, 0.3)",
    border: "rgba(74, 222, 128, 0.85)",
    text: "#bbf7d0",
    dot: "#22c55e",
  },
  Yellow: {
    bg: "rgba(202, 138, 4, 0.3)",
    border: "rgba(250, 204, 21, 0.9)",
    text: "#fef08a",
    dot: "#facc15",
  },
};

export function CwSymbolPill({ pill, size = "sm", showLabel = true }: CwSymbolPillProps) {
  const t = useTranslations("cardWarriors");
  const st = PILL_STYLES[pill.color];
  const iconSrc = symbolIconUrl(pill.color);
  const meta = symbolMeta(pill.color);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-black leading-none ${
        size === "md" ? "px-2 py-0.5 text-[11px]" : "px-1.5 py-0.5 text-[10px]"
      }`}
      style={{
        backgroundColor: st.bg,
        border: `1.5px solid ${st.border}`,
        color: st.text,
      }}
    >
      {iconSrc ? (
        <img
          src={iconSrc}
          alt=""
          className={
            size === "md"
              ? "h-4 w-4 rounded-full object-contain"
              : "h-3.5 w-3.5 rounded-full object-contain"
          }
        />
      ) : (
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: st.dot }}
          aria-hidden="true"
        />
      )}
      {showLabel && <span>{t(`symbol.${pill.color}`)}</span>}
      <span className="cw-cb-glyph" aria-hidden="true">
        {pill.color === "Blue"
          ? "●"
          : pill.color === "Purple"
            ? "◆"
            : pill.color === "Green"
              ? "▲"
              : "■"}
      </span>
      {!showLabel && !iconSrc && <span>{meta.kanji}</span>}
    </span>
  );
}
