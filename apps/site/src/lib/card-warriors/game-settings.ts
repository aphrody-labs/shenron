// SPDX-License-Identifier: Apache-2.0
import type { CardRarity, PackDropRates, PackId } from "./types";

/** Every sound slot the admin can replace with an uploaded audio file. */
export const AUDIO_SLOTS = [
  "click",
  "card",
  "turnStartMine",
  "turnStartOpp",
  "attack",
  "directAttack",
  "ko",
  "healBuff",
  "spSummon",
  "bankRelease",
  "packTear",
  "legendaryPull",
  "victory",
  "defeat",
  "draw",
  "shieldBlock",
  "pierce",
  "freezeLock",
  "bounce",
  "signatureR5",
  "arenaBgm",
] as const;

export type AudioSlot = (typeof AUDIO_SLOTS)[number];

export const MUSIC_SLOTS: readonly AudioSlot[] = ["arenaBgm"];

export interface AudioSlotMeta {
  /** Cache-busting version (upload timestamp in ms). */
  version: number;
  mime: string;
  sizeBytes: number;
}

export interface PackOverride {
  /** Price multiplier applied on top of the dynamic price (percent, 10..1000). */
  pricePercent?: number;
  standardRates?: PackDropRates;
  guaranteedLastRates?: PackDropRates | null;
}

export interface CwGameSettings {
  battle: {
    /** Seconds allowed per PvP turn before the turn is auto-skipped (anti-AFK). */
    turnSeconds: number;
    /** Consecutive AFK turns after which the AFK player forfeits. */
    afkStrikesToForfeit: number;
    /** Seconds without heartbeat before a player is considered disconnected. */
    disconnectSeconds: number;
    openingHandSize: number;
    maxHandSize: number;
    maxEnergy: number;
    maxBank: number;
  };
  economy: {
    recycleYield: Record<CardRarity, number>;
    craftCost: Record<CardRarity, number>;
    pvpWinZeni: number;
    pvpRagequitCooldownMinutes: number;
    starterPacks: number;
    soloRewardPercent: number;
    soloDailyRewardedMatches: number;
    dailyMissionRewardPercent: number;
    packPricePercent: number;
  };
  packs: Partial<Record<PackId, PackOverride>>;
  audio: {
    masterVolume: number;
    sfxVolume: number;
    musicVolume: number;
    /** Server timestamp (ms) bumped whenever global audio settings or assets are saved. */
    revision?: number;
    /** Optional per-slot volume multiplier (0..1, defaults to 1 when omitted). */
    slotVolumes: Partial<Record<AudioSlot, number>>;
    slots: Partial<Record<AudioSlot, AudioSlotMeta>>;
  };
}

export const DEFAULT_GAME_SETTINGS: CwGameSettings = {
  battle: {
    turnSeconds: 60,
    afkStrikesToForfeit: 2,
    disconnectSeconds: 35,
    openingHandSize: 4,
    maxHandSize: 8,
    maxEnergy: 10,
    maxBank: 10,
  },
  economy: {
    recycleYield: { 1: 5, 2: 20, 3: 90, 4: 350, 5: 1_200 },
    craftCost: { 1: 120, 2: 480, 3: 2_400, 4: 9_500, 5: 32_000 },
    pvpWinZeni: 4_500,
    pvpRagequitCooldownMinutes: 5,
    starterPacks: 1,
    soloRewardPercent: 100,
    soloDailyRewardedMatches: 60,
    dailyMissionRewardPercent: 100,
    packPricePercent: 100,
  },
  packs: {},
  audio: {
    masterVolume: 1,
    sfxVolume: 1,
    musicVolume: 0.6,
    revision: 0,
    slotVolumes: {},
    slots: {},
  },
};

function num(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function int(raw: unknown, min: number, max: number, fallback: number): number {
  return Math.trunc(num(raw, min, max, fallback));
}

function rarityRecord(
  raw: unknown,
  min: number,
  max: number,
  fallback: Record<CardRarity, number>,
): Record<CardRarity, number> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    1: int(src["1"], min, max, fallback[1]),
    2: int(src["2"], min, max, fallback[2]),
    3: int(src["3"], min, max, fallback[3]),
    4: int(src["4"], min, max, fallback[4]),
    5: int(src["5"], min, max, fallback[5]),
  };
}

function sanitizeRates(raw: unknown): PackDropRates | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const rates: PackDropRates = {
    normal: num(r.normal, 0, 100, 0),
    rare: num(r.rare, 0, 100, 0),
    superRare: num(r.superRare, 0, 100, 0),
    legendary: num(r.legendary, 0, 100, 0),
  };
  const total = rates.normal + rates.rare + rates.superRare + rates.legendary;
  if (total <= 0) return undefined;
  // Normalise to exactly 100 so every roll stays valid
  const k = 100 / total;
  return {
    normal: Number((rates.normal * k).toFixed(2)),
    rare: Number((rates.rare * k).toFixed(2)),
    superRare: Number((rates.superRare * k).toFixed(2)),
    legendary: Number((rates.legendary * k).toFixed(2)),
  };
}

const PACK_IDS: readonly PackId[] = [
  "standard",
  "rare",
  "premium",
  "set_c1",
  "set_c2",
  "set_c3",
  "sp_legends",
  "saiyan_blood",
  "villains_chaos",
  "god_pack",
  "event_tactics",
  "namek_fury",
  "fusion_potara",
  "android_cell",
];

/** Merges arbitrary stored JSON onto the defaults, clamping every value to a safe range. */
export function sanitizeGameSettings(raw: unknown): CwGameSettings {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const b = (src.battle && typeof src.battle === "object" ? src.battle : {}) as Record<
    string,
    unknown
  >;
  const e = (src.economy && typeof src.economy === "object" ? src.economy : {}) as Record<
    string,
    unknown
  >;
  const a = (src.audio && typeof src.audio === "object" ? src.audio : {}) as Record<
    string,
    unknown
  >;
  const d = DEFAULT_GAME_SETTINGS;

  const packs: Partial<Record<PackId, PackOverride>> = {};
  const rawPacks = (src.packs && typeof src.packs === "object" ? src.packs : {}) as Record<
    string,
    unknown
  >;
  for (const id of PACK_IDS) {
    const p = rawPacks[id];
    if (!p || typeof p !== "object") continue;
    const po = p as Record<string, unknown>;
    const override: PackOverride = {};
    if (po.pricePercent !== undefined) override.pricePercent = int(po.pricePercent, 10, 1000, 100);
    const std = sanitizeRates(po.standardRates);
    if (std) override.standardRates = std;
    if (po.guaranteedLastRates === null) override.guaranteedLastRates = null;
    else {
      const gl = sanitizeRates(po.guaranteedLastRates);
      if (gl) override.guaranteedLastRates = gl;
    }
    if (Object.keys(override).length > 0) packs[id] = override;
  }

  const slots: Partial<Record<AudioSlot, AudioSlotMeta>> = {};
  const rawSlots = (a.slots && typeof a.slots === "object" ? a.slots : {}) as Record<
    string,
    unknown
  >;
  for (const slot of AUDIO_SLOTS) {
    const m = rawSlots[slot];
    if (!m || typeof m !== "object") continue;
    const mm = m as Record<string, unknown>;
    const mime = typeof mm.mime === "string" ? mm.mime : "";
    if (!/^audio\/(mpeg|mp3|ogg|wav|x-wav|webm|aac|mp4|x-m4a|flac|x-flac)$/.test(mime)) continue;
    slots[slot] = {
      version: int(mm.version, 0, Number.MAX_SAFE_INTEGER, 0),
      mime,
      sizeBytes: int(mm.sizeBytes, 0, 10_000_000, 0),
    };
  }

  const slotVolumes: Partial<Record<AudioSlot, number>> = {};
  const rawSlotVols = (
    a.slotVolumes && typeof a.slotVolumes === "object" ? a.slotVolumes : {}
  ) as Record<string, unknown>;
  for (const slot of AUDIO_SLOTS) {
    if (rawSlotVols[slot] === undefined) continue;
    const v = num(rawSlotVols[slot], 0, 1, 1);
    if (Math.abs(v - 1) > 0.001) slotVolumes[slot] = Number(v.toFixed(2));
  }

  return {
    battle: {
      turnSeconds: int(b.turnSeconds, 20, 180, d.battle.turnSeconds),
      afkStrikesToForfeit: int(b.afkStrikesToForfeit, 1, 5, d.battle.afkStrikesToForfeit),
      disconnectSeconds: int(b.disconnectSeconds, 15, 180, d.battle.disconnectSeconds),
      openingHandSize: int(b.openingHandSize, 3, 6, d.battle.openingHandSize),
      maxHandSize: int(b.maxHandSize, 5, 12, d.battle.maxHandSize),
      maxEnergy: int(b.maxEnergy, 6, 15, d.battle.maxEnergy),
      maxBank: int(b.maxBank, 5, 20, d.battle.maxBank),
    },
    economy: {
      recycleYield: rarityRecord(e.recycleYield, 0, 1_000_000, d.economy.recycleYield),
      craftCost: rarityRecord(e.craftCost, 1, 10_000_000, d.economy.craftCost),
      pvpWinZeni: int(e.pvpWinZeni, 0, 1_000_000, d.economy.pvpWinZeni),
      pvpRagequitCooldownMinutes: int(
        e.pvpRagequitCooldownMinutes,
        0,
        1440,
        d.economy.pvpRagequitCooldownMinutes,
      ),
      starterPacks: int(e.starterPacks, 0, 10, d.economy.starterPacks),
      soloRewardPercent: int(e.soloRewardPercent, 0, 1000, d.economy.soloRewardPercent),
      soloDailyRewardedMatches: int(
        e.soloDailyRewardedMatches,
        1,
        500,
        d.economy.soloDailyRewardedMatches,
      ),
      dailyMissionRewardPercent: int(
        e.dailyMissionRewardPercent,
        0,
        1000,
        d.economy.dailyMissionRewardPercent,
      ),
      packPricePercent: int(e.packPricePercent, 10, 1000, d.economy.packPricePercent),
    },
    packs,
    audio: {
      masterVolume: num(a.masterVolume, 0, 1, d.audio.masterVolume),
      sfxVolume: num(a.sfxVolume, 0, 1, d.audio.sfxVolume),
      musicVolume: num(a.musicVolume, 0, 1, d.audio.musicVolume),
      revision: int(a.revision, 0, Number.MAX_SAFE_INTEGER, 0),
      slotVolumes,
      slots,
    },
  };
}

export function audioSlotUrl(slot: AudioSlot, meta: AudioSlotMeta): string {
  return `/api/card-warriors/audio/${slot}?v=${meta.version}`;
}
