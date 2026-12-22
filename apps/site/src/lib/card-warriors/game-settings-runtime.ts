// SPDX-License-Identifier: Apache-2.0
import { applyForgeTables, setDailyMissionRewardPercent } from "./economy-extras";
import { setEngineRules } from "./engine";
import { applyPackSettings } from "./packs";
import type { CwGameSettings } from "./game-settings";

/** Applies the live admin settings to the in-memory rules (engine, economy tables, boosters). */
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
}
