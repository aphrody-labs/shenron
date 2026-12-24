// SPDX-License-Identifier: Apache-2.0
import { setGlobalCardOverlayLayout } from "./card-layout";
import { applyForgeTables, setDailyMissionRewardPercent } from "./economy-extras";
import { setEngineRules } from "./engine";
import { applyPackSettings, setSeasonPackIdsOverride } from "./packs";
import { setWeeklyRuleOverride } from "./weekly-rules";
import type { CwGameSettings } from "./game-settings";

/** Applies the live admin settings to the in-memory rules (engine, economy tables, boosters, card layout, Live Ops overrides). */
export function applyGameSettingsRuntime(settings: CwGameSettings): void {
  setEngineRules({
    openingHandSize: settings.battle.openingHandSize,
    maxHandSize: settings.battle.maxHandSize,
    maxEnergy: settings.battle.maxEnergy,
    maxBank: settings.battle.maxBank,
  });
  applyForgeTables(settings.economy.recycleYield, settings.economy.craftCost);
  setDailyMissionRewardPercent(settings.economy.dailyMissionRewardPercent);
  applyPackSettings(settings.economy.packPricePercent, settings.packs);
  setSeasonPackIdsOverride(settings.seasonPackIdsOverride ?? null);
  setWeeklyRuleOverride(settings.weeklyRuleOverride ?? null);
  setGlobalCardOverlayLayout(settings.cardLayout);
}
