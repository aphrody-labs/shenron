import type { GuildMember } from "discord.js";
import { RACE_IDS, RACES, isRaceId, type RaceId } from "@aphrody/shenron-config/races";
import type { BackendClient } from "~/lib/backend-client";
import { logger } from "~/lib/logger";

/**
 * Tier-role ("transformation") ladder PER RACE.
 *
 * Hydrated from the backend API (`BackendClient.xp.getRaceLevelRoles()`) into an
 * in-memory cache so hot-path checks stay synchronous.
 */
export const RACE_LEVEL_ROLES: Record<RaceId, Partial<Record<number, string>>> = {
  saiyan: {
    2: "1058910827438162013", // Ozaru
    5: "1058910859918852179", // Zenkaï
    8: "1058910891124457482", // Kaioken
    15: "1058910426164908075", // Super Saiyan
    20: "1058910477847109743", // Super Saiyan 2
    30: "1058910518720593920", // Super Saiyan 3
    32: "1058910743736614962", // Super Saiyan God
    35: "1058910776687087637", // Super Saiyan Blue
    38: "1074614931485380608", // Super Saiyan Blue Kaioken
    40: "1074616052350193674", // Ultra Instinct
    42: "944191790498586634", // Mastered Ultra Instinct
    45: "1074619485450932304", // Perfect Ultra Instinct
    48: "1158488237019504680", // Super Ozaru
    50: "1058910672068563024", // Super Saiyan 4
  },
  humain: {},
  namek: {},
  mutant: {},
  cyborg: {},
  majin: {},
};

export const DEFAULT_LEVEL_RACE: RaceId = "saiyan";

const ROLE_TO_RACE = new Map<string, RaceId>(RACE_IDS.map((id) => [RACES[id].roleId, id]));

type Ladder = Partial<Record<number, string>>;
type RaceLadders = Record<RaceId, Ladder>;

let cache: RaceLadders | null = null;
let backendRef: BackendClient | null = null;

function ladders(): RaceLadders {
  return cache ?? RACE_LEVEL_ROLES;
}

function emptyLadders(): RaceLadders {
  return { saiyan: {}, humain: {}, namek: {}, mutant: {}, cyborg: {}, majin: {} };
}

export interface ShadowedTier {
  level: number;
  roleId: string;
  keptLevel: number;
}

export function normalizeLadder(ladder: Ladder): { ladder: Ladder; shadowed: ShadowedTier[] } {
  const highest = new Map<string, number>();
  for (const [lvl, roleId] of Object.entries(ladder)) {
    if (!roleId) continue;
    const level = Number(lvl);
    if (level > (highest.get(roleId) ?? -Infinity)) highest.set(roleId, level);
  }
  const out: Ladder = {};
  const shadowed: ShadowedTier[] = [];
  for (const [lvl, roleId] of Object.entries(ladder)) {
    if (!roleId) continue;
    const level = Number(lvl);
    const keptLevel = highest.get(roleId)!;
    if (level === keptLevel) out[level] = roleId;
    else shadowed.push({ level, roleId, keptLevel });
  }
  return { ladder: out, shadowed: shadowed.toSorted((a, b) => a.level - b.level) };
}

export function findLadderConflict(
  ladder: Ladder,
  level: number,
  roleId: string,
): { level: number } | null {
  for (const [lvl, existing] of Object.entries(ladder)) {
    if (existing === roleId && Number(lvl) !== level) return { level: Number(lvl) };
  }
  return null;
}

export function raceLadder(race: RaceId): Ladder {
  return { ...ladders()[race] };
}

/** Applies a set of race level role rows directly into the in-memory ladder cache. */
export function applyRaceLevelRoleRows(
  rows: ReadonlyArray<{ race: string; level: number; roleId: string }>,
): number {
  const next = emptyLadders();
  for (const row of rows) {
    if (isRaceId(row.race)) next[row.race][row.level] = row.roleId;
  }
  for (const race of RACE_IDS) {
    const { ladder, shadowed } = normalizeLadder(next[race]);
    next[race] = ladder;
    if (shadowed.length > 0) {
      logger.error(
        { race, shadowed },
        "race_level_roles: same role at several levels, only the highest is kept",
      );
    }
  }
  cache = next;
  return rows.length;
}

/** Resets the in-memory ladder cache back to the default static ladders (tests). */
export function resetRaceLevelRolesCache(): void {
  cache = null;
}

/** Hydrates the tier-role cache from the backend API. */
export async function loadRaceLevelRoles(backend: BackendClient): Promise<void> {
  backendRef = backend;
  const rows = await backend.xp.getRaceLevelRoles();
  if (applyRaceLevelRoleRows(rows) === 0) {
    logger.warn("race_level_roles is empty from backend API");
  }
}

/** Reloads the tier-role cache from the backend API. */
export async function reloadRaceLevelRoles(): Promise<void> {
  if (!backendRef) return;
  const rows = await backendRef.xp.getRaceLevelRoles();
  applyRaceLevelRoleRows(rows);
}

export function hasRaceLadder(race: RaceId): boolean {
  return Object.values(ladders()[race]).some((r) => !!r);
}

export function allRaceLevelRoleIds(): string[] {
  const l = ladders();
  return RACE_IDS.flatMap((id) => Object.values(l[id]).filter((r): r is string => !!r));
}

export function raceLadderRoleIds(race: RaceId): string[] {
  return Object.values(ladders()[race]).filter((r): r is string => !!r);
}

export function raceLevelRoleIds(race: RaceId, uptoLevel: number): string[] {
  const out: string[] = [];
  for (const [lvl, roleId] of Object.entries(ladders()[race]).toSorted(
    (a, b) => Number(a[0]) - Number(b[0]),
  )) {
    if (roleId && Number(lvl) <= uptoLevel) out.push(roleId);
  }
  return out;
}

export function raceLevelRoleAt(race: RaceId, level: number): string | null {
  return ladders()[race][level] ?? null;
}

export function levelOfRoleId(roleId: string, race?: RaceId | null): number | null {
  const l = ladders();
  const search = (id: RaceId): number | null => {
    for (const [lvl, rid] of Object.entries(l[id])) {
      if (rid === roleId) return Number(lvl);
    }
    return null;
  };
  if (race) {
    const own = search(race);
    if (own !== null) return own;
  }
  let lowest: number | null = null;
  for (const id of RACE_IDS) {
    const found = search(id);
    if (found !== null && (lowest === null || found < lowest)) lowest = found;
  }
  return lowest;
}

export function tierEntitlement(
  level: number,
  race: RaceId | null | undefined,
): (roleId: string) => boolean {
  return (roleId) => {
    const required = levelOfRoleId(roleId, race);
    return required === null || level >= required;
  };
}

export function memberRaceId(member: GuildMember): RaceId | null {
  for (const [roleId, race] of ROLE_TO_RACE) {
    if (member.roles.cache.has(roleId)) return race;
  }
  return null;
}

export interface TierPlan {
  entitled: string[];
  add: string[];
  above: string[];
  foreign: string[];
}

export function planTierRoles(input: {
  race: RaceId | null;
  level: number;
  has: (roleId: string) => boolean;
}): TierPlan {
  const { race, level, has } = input;
  const entitled = race ? raceLevelRoleIds(race, level) : [];
  const own = new Set(race ? raceLadderRoleIds(race) : []);
  const entitledSet = new Set(entitled);
  return {
    entitled,
    add: entitled.filter((r) => !has(r)),
    above: [...own].filter((r) => !entitledSet.has(r) && has(r)),
    foreign: [...new Set(allRaceLevelRoleIds())].filter((r) => !own.has(r) && has(r)),
  };
}
