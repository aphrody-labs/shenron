// SPDX-License-Identifier: Apache-2.0
export type DojoId = "turtle" | "crane" | "saiyan" | "frieza";

export interface DojoDef {
  id: DojoId;
  color: string;
  accentBg: string;
  chestZeni: number;
  chestShards: number;
}

export const DOJO_DEFS: readonly DojoDef[] = [
  {
    id: "turtle",
    color: "#fb923c",
    accentBg: "rgba(249, 115, 22, 0.22)",
    chestZeni: 25_000,
    chestShards: 120,
  },
  {
    id: "crane",
    color: "#4ade80",
    accentBg: "rgba(34, 197, 94, 0.22)",
    chestZeni: 25_000,
    chestShards: 120,
  },
  {
    id: "saiyan",
    color: "#fde047",
    accentBg: "rgba(250, 204, 21, 0.22)",
    chestZeni: 25_000,
    chestShards: 120,
  },
  {
    id: "frieza",
    color: "#c084fc",
    accentBg: "rgba(168, 85, 247, 0.22)",
    chestZeni: 25_000,
    chestShards: 120,
  },
];

export const DOJO_BY_ID = new Map<string, DojoDef>(DOJO_DEFS.map((d) => [d.id, d]));

export function isDojoId(raw: string): raw is DojoId {
  return DOJO_BY_ID.has(raw);
}

export function currentDojoWeekKey(now = new Date()): string {
  const utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
