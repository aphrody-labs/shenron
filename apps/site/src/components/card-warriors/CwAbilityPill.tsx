// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { AbilityType } from "@/lib/card-warriors/types";

type AbilityKey =
  | "guard"
  | "swift"
  | "piercing"
  | "regen"
  | "negate"
  | "rush"
  | "overpower"
  | "surge";

interface AbilityVisual {
  key: AbilityKey;
  bg: string;
  border: string;
  text: string;
  icon: ReactNode;
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Distinct colour + glyph for each of the 8 special abilities (shared by every card view). */
export const ABILITY_VISUALS: Record<AbilityType, AbilityVisual> = {
  Guard: {
    key: "guard",
    bg: "rgba(2, 132, 199, 0.32)",
    border: "rgba(56, 189, 248, 0.95)",
    text: "#bae6fd",
    icon: (
      <path
        fill="currentColor"
        d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z"
      />
    ),
  },
  Swift: {
    key: "swift",
    bg: "rgba(202, 138, 4, 0.32)",
    border: "rgba(250, 204, 21, 0.95)",
    text: "#fef08a",
    icon: <path fill="currentColor" d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />,
  },
  "Piercing Strike": {
    key: "piercing",
    bg: "rgba(190, 18, 60, 0.32)",
    border: "rgba(251, 113, 133, 0.95)",
    text: "#fecdd3",
    icon: (
      <path
        fill="currentColor"
        d="M12 1l3.5 9.5L12 23l-3.5-12.5L12 1zm0 6.2l-1.3 3.6 1.3 4.6 1.3-4.6L12 7.2z"
      />
    ),
  },
  "Natural Recovery": {
    key: "regen",
    bg: "rgba(5, 150, 105, 0.32)",
    border: "rgba(74, 222, 128, 0.95)",
    text: "#bbf7d0",
    icon: (
      <path
        fill="currentColor"
        d="M12 21s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 8.1a4.3 4.3 0 0 1 7.5 2.5C19.5 16.4 12 21 12 21zm-1-11v2H9v2h2v2h2v-2h2v-2h-2v-2h-2z"
      />
    ),
  },
  "Negate Damage": {
    key: "negate",
    bg: "rgba(8, 145, 178, 0.32)",
    border: "rgba(103, 232, 249, 0.95)",
    text: "#cffafe",
    icon: (
      <>
        <circle cx="12" cy="12" r="8" {...STROKE} />
        <path d="M7 17L17 7" {...STROKE} />
      </>
    ),
  },
  Rush: {
    key: "rush",
    bg: "rgba(234, 88, 12, 0.32)",
    border: "rgba(251, 146, 60, 0.95)",
    text: "#fed7aa",
    icon: <path d="M5 5l7 7-7 7M12 5l7 7-7 7" {...STROKE} />,
  },
  Overpower: {
    key: "overpower",
    bg: "rgba(162, 28, 175, 0.32)",
    border: "rgba(232, 121, 249, 0.95)",
    text: "#f5d0fe",
    icon: (
      <path
        fill="currentColor"
        d="M12 2l2.4 6.3L21 9l-5.1 4.4L17.5 21 12 17.4 6.5 21l1.6-7.6L3 9l6.6-.7L12 2z"
      />
    ),
  },
  Surge: {
    key: "surge",
    bg: "rgba(101, 163, 13, 0.32)",
    border: "rgba(190, 242, 100, 0.95)",
    text: "#ecfccb",
    icon: (
      <path
        fill="currentColor"
        d="M12 2c.9 3.6 5 5.6 5 10.3a5 5 0 0 1-10 0c0-2 1-3.3 2-4.3 0 2 .9 3 2 3 0-3.5-1.6-5.5 1-9z"
      />
    ),
  },
};

interface CwAbilityPillProps {
  ability: AbilityType;
  size?: "xs" | "sm" | "md";
  showLabel?: boolean;
}

const SIZES: Record<NonNullable<CwAbilityPillProps["size"]>, { pill: string; icon: number }> = {
  xs: { pill: "px-1 py-0.5 text-[9px] gap-0.5", icon: 10 },
  sm: { pill: "px-1.5 py-0.5 text-[10px] gap-1", icon: 12 },
  md: { pill: "px-2 py-1 text-[11px] gap-1.5", icon: 15 },
};

/** Coloured pill with a dedicated icon for a special ability (Guard, Swift, Piercing...). */
export function CwAbilityPill({ ability, size = "sm", showLabel = true }: CwAbilityPillProps) {
  const t = useTranslations("cardWarriors");
  const visual = ABILITY_VISUALS[ability];
  if (!visual) return null;
  const dims = SIZES[size];
  const label = t(`guideAbilities.${visual.key}.title`);

  return (
    <span
      title={`${label} — ${t(`guideAbilities.${visual.key}.desc`)}`}
      className={`inline-flex shrink-0 items-center rounded-full font-black leading-none ${dims.pill}`}
      style={{
        backgroundColor: visual.bg,
        border: `1.5px solid ${visual.border}`,
        color: visual.text,
      }}
    >
      <svg
        width={dims.icon}
        height={dims.icon}
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="shrink-0"
      >
        {visual.icon}
      </svg>
      {showLabel ? (
        <span className="whitespace-nowrap">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );
}
