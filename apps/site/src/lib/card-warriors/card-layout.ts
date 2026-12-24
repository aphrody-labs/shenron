// SPDX-License-Identifier: Apache-2.0
import type { CardType } from "./types";

export interface StatOverlayPos {
  /** Distance from right edge of the card (%). */
  rightPct: number;
  /** Distance from bottom edge of the card (%). */
  bottomPct: number;
  /** Scale multiplier (0.6..1.6). */
  scale: number;
  visible: boolean;
}

export interface EnergyOverlayPos {
  /** Distance from left edge of the card (%). */
  leftPct: number;
  /** Distance from top edge of the card (%). */
  topPct: number;
  /** Scale multiplier (0.6..1.6). */
  scale: number;
  visible: boolean;
}

export interface CardTypeOverlayConfig {
  stats: StatOverlayPos;
  energy: EnergyOverlayPos;
}

export interface CardOverlayLayout {
  default: CardTypeOverlayConfig;
  byType?: Partial<Record<"Character" | "Special" | "Event", CardTypeOverlayConfig>>;
}

export const DEFAULT_CARD_OVERLAY_LAYOUT: CardOverlayLayout = {
  default: {
    stats: { rightPct: 4, bottomPct: 4, scale: 1, visible: true },
    energy: { leftPct: 4, topPct: 4, scale: 1, visible: true },
  },
  byType: {},
};

let activeLayout: CardOverlayLayout = DEFAULT_CARD_OVERLAY_LAYOUT;
const listeners = new Set<() => void>();

export function setGlobalCardOverlayLayout(next: CardOverlayLayout | null | undefined): void {
  activeLayout = next ?? DEFAULT_CARD_OVERLAY_LAYOUT;
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

export function getGlobalCardOverlayLayout(): CardOverlayLayout {
  return activeLayout;
}

export function resolveCardOverlayForType(
  cardType: CardType,
  override?: CardOverlayLayout | null,
): CardTypeOverlayConfig {
  const layout = override ?? activeLayout;
  if (cardType === "Character" || cardType === "Special" || cardType === "Event") {
    const typeCfg = layout.byType?.[cardType];
    if (typeCfg) return typeCfg;
  }
  return layout.default;
}

export function subscribeCardOverlayLayout(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
