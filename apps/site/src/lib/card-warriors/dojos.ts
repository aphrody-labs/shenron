// SPDX-License-Identifier: Apache-2.0
import { RACE_IDS, RACES, isRaceId, type RaceId } from "@aphrody/shenron-config/races";

export type DojoId = RaceId;

export interface DojoDef {
  id: DojoId;
  name: string;
  roleId: string;
  color: string;
  accentBg: string;
  borderColor: string;
  chestZeni: number;
  chestShards: number;
}

function hexToRgba(hex: number, alpha: number): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, "0")}`;
}

export const DOJO_DEFS: readonly DojoDef[] = RACE_IDS.map((id) => {
  const race = RACES[id];
  return {
    id,
    name: race.name,
    roleId: race.roleId,
    color: hexToCss(race.color),
    accentBg: hexToRgba(race.color, 0.2),
    borderColor: hexToRgba(race.color, 0.55),
    chestZeni: 25_000,
    chestShards: 120,
  };
});

export const DOJO_BY_ID = new Map<string, DojoDef>(DOJO_DEFS.map((d) => [d.id, d]));

export function isDojoId(raw: string | null | undefined): raw is DojoId {
  return isRaceId(raw);
}

/**
 * Normalizes any stored dojo key (including legacy turtle/crane/frieza) or raw Discord
 * race value into one of the 6 canonical DBFR race Dojos.
 */
export function normalizeDojoId(raw: string | null | undefined): DojoId | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (!cleaned) return null;
  if (isDojoId(cleaned)) return cleaned;
  // Legacy Dojo migrations
  if (cleaned === "turtle" || cleaned === "crane") return "humain";
  if (cleaned === "frieza" || cleaned === "freezer" || cleaned.includes("froid")) return "mutant";
  if (cleaned.includes("saiyan")) return "saiyan";
  if (cleaned.includes("namek")) return "namek";
  if (cleaned.includes("humain") || cleaned.includes("terrien") || cleaned.includes("human")) {
    return "humain";
  }
  if (cleaned.includes("cyborg") || cleaned.includes("android")) return "cyborg";
  if (cleaned.includes("majin") || cleaned.includes("buu") || cleaned.includes("boo")) {
    return "majin";
  }
  if (cleaned.includes("mutant") || cleaned.includes("frost")) return "mutant";
  return null;
}

export function currentDojoWeekKey(now = new Date()): string {
  const utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
