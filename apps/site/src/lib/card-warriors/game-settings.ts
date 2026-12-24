// SPDX-License-Identifier: Apache-2.0
import type { CardRarity, PackDropRates, PackId } from "./types";
import {
  DEFAULT_CARD_OVERLAY_LAYOUT,
  type CardOverlayLayout,
  type CardTypeOverlayConfig,
} from "./card-layout";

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

export interface AiLevelOverride {
  name?: string;
  difficulty?: "tutorial" | "easy" | "normal" | "hard" | "hardcore" | "majin_buu" | "goku_eogt";
  hp?: number;
  startingEnergy?: number;
  rewardZeni?: number;
  mainCards?: number[];
  spCards?: number[];
  imageUrl?: string;
}

export interface AchievementOverride {
  title?: string;
  desc?: string;
  iconUrl?: string;
}

export interface FlashEventConfig {
  enabled: boolean;
  label?: string;
  zeniMultiplier: number;
  passXpMultiplier: number;
  packDiscountPercent: number;
  endsAt?: string | null;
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
  /** Global card overlay positioning for dynamic ATK/HP stat pills and Energy cost orbs. */
  cardLayout: CardOverlayLayout;
  /** Admin overrides for AI campaign levels (1..100): difficulty, HP, deck, cropped photo. */
  aiOverrides: Record<string, AiLevelOverride>;
  /** Admin overrides for achievement badges: custom labels and cropped icon art. */
  achievementOverrides: Record<string, AchievementOverride>;
  /** Live Flash Event banner & multipliers configured from Admin Studio. */
  flashEvent: FlashEventConfig;
  /** Optional Discord webhook URL for automated game announcements. */
  discordWebhookUrl?: string;
  /** Optional admin override forcing a specific weekly special rule ID. */
  weeklyRuleOverride?: string | null;
  /** Optional admin override restricting up to 6 boosters available in the season shop. */
  seasonPackIdsOverride?: string[] | null;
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
  cardLayout: DEFAULT_CARD_OVERLAY_LAYOUT,
  aiOverrides: {},
  achievementOverrides: {},
  flashEvent: {
    enabled: false,
    label: "",
    zeniMultiplier: 1,
    passXpMultiplier: 1,
    packDiscountPercent: 0,
    endsAt: null,
  },
  discordWebhookUrl: "",
  weeklyRuleOverride: null,
  seasonPackIdsOverride: null,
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

  const sanitizeTypeOverlay = (
    rawCfg: unknown,
    fb: CardTypeOverlayConfig,
  ): CardTypeOverlayConfig => {
    const obj = (rawCfg && typeof rawCfg === "object" ? rawCfg : {}) as Record<string, unknown>;
    const st = (obj.stats && typeof obj.stats === "object" ? obj.stats : {}) as Record<
      string,
      unknown
    >;
    const en = (obj.energy && typeof obj.energy === "object" ? obj.energy : {}) as Record<
      string,
      unknown
    >;
    return {
      stats: {
        rightPct: Number(num(st.rightPct, 0, 80, fb.stats.rightPct).toFixed(1)),
        bottomPct: Number(num(st.bottomPct, 0, 85, fb.stats.bottomPct).toFixed(1)),
        scale: Number(num(st.scale, 0.5, 1.8, fb.stats.scale).toFixed(2)),
        visible: typeof st.visible === "boolean" ? st.visible : fb.stats.visible,
      },
      energy: {
        leftPct: Number(num(en.leftPct, 0, 80, fb.energy.leftPct).toFixed(1)),
        topPct: Number(num(en.topPct, 0, 80, fb.energy.topPct).toFixed(1)),
        scale: Number(num(en.scale, 0.5, 1.8, fb.energy.scale).toFixed(2)),
        visible: typeof en.visible === "boolean" ? en.visible : fb.energy.visible,
      },
    };
  };

  const rawLayout = (
    src.cardLayout && typeof src.cardLayout === "object" ? src.cardLayout : {}
  ) as Record<string, unknown>;
  const defLayout = sanitizeTypeOverlay(rawLayout.default, d.cardLayout.default);
  const byType: NonNullable<CardOverlayLayout["byType"]> = {};
  const rawByType = (
    rawLayout.byType && typeof rawLayout.byType === "object" ? rawLayout.byType : {}
  ) as Record<string, unknown>;
  for (const cType of ["Character", "Special", "Event"] as const) {
    if (rawByType[cType] && typeof rawByType[cType] === "object") {
      byType[cType] = sanitizeTypeOverlay(rawByType[cType], defLayout);
    }
  }

  const validDiffs = new Set([
    "tutorial",
    "easy",
    "normal",
    "hard",
    "hardcore",
    "majin_buu",
    "goku_eogt",
  ]);
  const aiOverrides: Record<string, AiLevelOverride> = {};
  const rawAi = (
    src.aiOverrides && typeof src.aiOverrides === "object" ? src.aiOverrides : {}
  ) as Record<string, unknown>;
  for (const [k, v] of Object.entries(rawAi)) {
    if (!/^\d{1,3}$/.test(k) || !v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    const clean: AiLevelOverride = {};
    if (typeof o.name === "string" && o.name.trim()) clean.name = o.name.trim().slice(0, 60);
    if (typeof o.difficulty === "string" && validDiffs.has(o.difficulty)) {
      clean.difficulty = o.difficulty as AiLevelOverride["difficulty"];
    }
    if (o.hp !== undefined) clean.hp = int(o.hp, 1000, 150_000, 20_000);
    if (o.startingEnergy !== undefined) clean.startingEnergy = int(o.startingEnergy, 0, 10, 0);
    if (o.rewardZeni !== undefined) clean.rewardZeni = int(o.rewardZeni, 0, 500_000, 2000);
    if (Array.isArray(o.mainCards)) {
      const ids = o.mainCards
        .map((x) => Math.trunc(Number(x)))
        .filter((n) => Number.isFinite(n) && n > 0)
        .slice(0, 25);
      if (ids.length === 25) clean.mainCards = ids;
    }
    if (Array.isArray(o.spCards)) {
      const ids = o.spCards
        .map((x) => Math.trunc(Number(x)))
        .filter((n) => Number.isFinite(n) && n > 0)
        .slice(0, 5);
      if (ids.length > 0) clean.spCards = ids;
    }
    if (typeof o.imageUrl === "string" && o.imageUrl.trim()) {
      clean.imageUrl = o.imageUrl.trim().slice(0, 300);
    }
    if (Object.keys(clean).length > 0) aiOverrides[k] = clean;
  }

  const achievementOverrides: Record<string, AchievementOverride> = {};
  const rawAch = (
    src.achievementOverrides && typeof src.achievementOverrides === "object"
      ? src.achievementOverrides
      : {}
  ) as Record<string, unknown>;
  for (const [k, v] of Object.entries(rawAch)) {
    if (!/^[a-z0-9_-]{1,64}$/.test(k) || !v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    const clean: AchievementOverride = {};
    if (typeof o.title === "string" && o.title.trim()) clean.title = o.title.trim().slice(0, 80);
    if (typeof o.desc === "string" && o.desc.trim()) clean.desc = o.desc.trim().slice(0, 220);
    if (typeof o.iconUrl === "string" && o.iconUrl.trim()) {
      clean.iconUrl = o.iconUrl.trim().slice(0, 300);
    }
    if (Object.keys(clean).length > 0) achievementOverrides[k] = clean;
  }

  const rawFlash = (
    src.flashEvent && typeof src.flashEvent === "object" ? src.flashEvent : {}
  ) as Record<string, unknown>;
  const flashEvent: FlashEventConfig = {
    enabled: Boolean(rawFlash.enabled),
    label: typeof rawFlash.label === "string" ? rawFlash.label.trim().slice(0, 90) : "",
    zeniMultiplier: Number(num(rawFlash.zeniMultiplier, 0.5, 5, 1).toFixed(2)),
    passXpMultiplier: Number(num(rawFlash.passXpMultiplier, 0.5, 5, 1).toFixed(2)),
    packDiscountPercent: int(rawFlash.packDiscountPercent, 0, 50, 0),
    endsAt:
      typeof rawFlash.endsAt === "string" && rawFlash.endsAt.trim()
        ? rawFlash.endsAt.trim().slice(0, 40)
        : null,
  };

  const discordWebhookUrl =
    typeof src.discordWebhookUrl === "string" &&
    /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(src.discordWebhookUrl.trim())
      ? src.discordWebhookUrl.trim().slice(0, 300)
      : "";

  const weeklyRuleOverride =
    typeof src.weeklyRuleOverride === "string" &&
    ["no_legendaries", "cost_cap_4", "double_energy", "all_saiyans", "events_discount"].includes(
      src.weeklyRuleOverride.trim(),
    )
      ? src.weeklyRuleOverride.trim()
      : null;

  const seasonPackIdsOverride = Array.isArray(src.seasonPackIdsOverride)
    ? [
        ...new Set(
          src.seasonPackIdsOverride
            .filter((x): x is string => typeof x === "string")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ].slice(0, 6)
    : null;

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
    cardLayout: {
      default: defLayout,
      byType,
    },
    aiOverrides,
    achievementOverrides,
    flashEvent,
    discordWebhookUrl,
    weeklyRuleOverride,
    seasonPackIdsOverride:
      seasonPackIdsOverride && seasonPackIdsOverride.length > 0 ? seasonPackIdsOverride : null,
  };
}

export function audioSlotUrl(slot: AudioSlot, meta: AudioSlotMeta): string {
  return `/api/card-warriors/audio/${slot}?v=${meta.version}`;
}

/** Returns the active Flash Event multipliers when enabled and not yet expired. */
export function getActiveFlashEvent(
  settings: Pick<CwGameSettings, "flashEvent"> | null | undefined,
  nowMs = Date.now(),
): FlashEventConfig | null {
  const fe = settings?.flashEvent;
  if (!fe || !fe.enabled) return null;
  if (fe.endsAt) {
    const endMs = Date.parse(fe.endsAt);
    if (Number.isFinite(endMs) && endMs <= nowMs) return null;
  }
  return fe;
}
