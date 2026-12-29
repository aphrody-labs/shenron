// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  DEFAULT_APPEARANCE,
  DEFAULT_TRANSFORMATION,
  WEAPON_ORDER,
  sanitizeAppearance,
  sanitizeCustomAi,
  sanitizeLoadout,
  sanitizeTransformation,
} from "./catalog";
import {
  DEFAULT_ADMIN_LIVE_CONFIG,
  computeV10ActionMutations,
  createDefaultV10State,
  sanitizeAdminLiveConfig,
  sanitizeV10State,
} from "./systems-v10";
export { computeV10ActionMutations };
import type {
  AdminLiveConfig,
  ClanInfo,
  ClanMemberInfo,
  CustomAiFighterDef,
  DailyBracketState,
  GameMode,
  MapId,
  MarketListing,
  MatchAuditEntry,
  MatchReplayInputFrame,
  MatchReplayRecord,
  OutfitPreset,
  PlayerV10State,
  PrivateRoomRules,
  PrivateRoomSnapshot,
  UnlockableWeaponId,
  WorldRaidSnapshot,
} from "./types";

let v10SchemaEnsured = false;

function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === "object" && "rows" in result && Array.isArray((result as { rows: unknown[] }).rows)) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

function parseJson<T>(raw: unknown, fb: T): T {
  if (raw === null || raw === undefined) return fb;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fb;
    }
  }
  if (typeof raw === "object") return raw as T;
  return fb;
}

export async function ensureV10Schema(): Promise<void> {
  if (v10SchemaEnsured) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_v10_profiles (
      user_id TEXT PRIMARY KEY,
      state JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_live_config (
      id TEXT PRIMARY KEY,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_clans (
      id TEXT PRIMARY KEY,
      tag TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      emblem_color TEXT NOT NULL DEFAULT '#f59e0b',
      level INTEGER NOT NULL DEFAULT 1,
      xp INTEGER NOT NULL DEFAULT 0,
      bank_zeni INTEGER NOT NULL DEFAULT 0,
      war_score INTEGER NOT NULL DEFAULT 0,
      members JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_market (
      id TEXT PRIMARY KEY,
      seller_user_id TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      item_id TEXT NOT NULL,
      price_zeni INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_replays (
      id TEXT PRIMARY KEY,
      author_name TEXT NOT NULL,
      opponent_name TEXT NOT NULL,
      mode TEXT NOT NULL,
      map_id TEXT NOT NULL,
      winner TEXT NOT NULL,
      max_combo INTEGER NOT NULL DEFAULT 0,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      frames JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_private_rooms (
      code TEXT PRIMARY KEY,
      host_name TEXT NOT NULL,
      map_id TEXT NOT NULL,
      mode TEXT NOT NULL,
      rules JSONB NOT NULL DEFAULT '{}'::jsonb,
      players JSONB NOT NULL DEFAULT '[]'::jsonb,
      chat_messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.ryoki_arena_match_audit (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      mode TEXT NOT NULL,
      result TEXT NOT NULL,
      zeni_delta INTEGER NOT NULL DEFAULT 0,
      max_combo INTEGER NOT NULL DEFAULT 0,
      suspicious BOOLEAN NOT NULL DEFAULT FALSE,
      reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  v10SchemaEnsured = true;
}

export async function getPlayerV10State(userId: string): Promise<PlayerV10State> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT state, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_v10_profiles
    WHERE user_id = ${userId}
    LIMIT 1
  `);
  const row = rowsOf<{ state: unknown }>(res)[0];
  if (!row) return createDefaultV10State();
  return sanitizeV10State(parseJson(row.state, {}));
}

export async function savePlayerV10State(
  userId: string,
  state: PlayerV10State,
): Promise<PlayerV10State> {
  await ensureV10Schema();
  const clean = sanitizeV10State(state);
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_v10_profiles (user_id, state, updated_at)
    VALUES (${userId}, ${JSON.stringify(clean)}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (user_id) DO UPDATE SET
      state = EXCLUDED.state,
      updated_at = CURRENT_TIMESTAMP
  `);
  return clean;
}

export async function getAdminLiveConfig(): Promise<AdminLiveConfig> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT payload, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_live_config
    WHERE id = 'global'
    LIMIT 1
  `);
  const row = rowsOf<{ payload: unknown }>(res)[0];
  if (!row) return { ...DEFAULT_ADMIN_LIVE_CONFIG };
  return sanitizeAdminLiveConfig(parseJson(row.payload, {}));
}

export async function saveAdminLiveConfig(input: unknown): Promise<AdminLiveConfig> {
  await ensureV10Schema();
  const clean = sanitizeAdminLiveConfig(input);
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_live_config (id, payload, updated_at)
    VALUES ('global', ${JSON.stringify(clean)}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO UPDATE SET
      payload = EXCLUDED.payload,
      updated_at = CURRENT_TIMESTAMP
  `);
  return clean;
}

export async function recordMatchAudit(entry: Omit<MatchAuditEntry, "id" | "createdAt">): Promise<void> {
  await ensureV10Schema();
  const id = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_match_audit (
      id, user_id, username, mode, result, zeni_delta, max_combo, suspicious, reason
    ) VALUES (
      ${id}, ${entry.userId}, ${entry.username}, ${entry.mode}, ${entry.result},
      ${entry.zeniDelta}, ${entry.maxCombo}, ${entry.suspicious}, ${entry.reason ?? null}
    )
  `);
}

export async function listMatchAudit(limit = 40): Promise<MatchAuditEntry[]> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT id, user_id, username, mode, result, zeni_delta, max_combo, suspicious, reason, created_at,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_match_audit
    ORDER BY created_at DESC
    LIMIT ${Math.max(5, Math.min(100, limit))}
  `);
  return rowsOf<{
    id: string;
    user_id: string;
    username: string;
    mode: string;
    result: string;
    zeni_delta: number;
    max_combo: number;
    suspicious: boolean;
    reason: string | null;
    created_at: string;
  }>(res).map((r) => ({
    id: r.id,
    userId: r.user_id,
    username: r.username,
    mode: r.mode,
    result: r.result,
    zeniDelta: Number(r.zeni_delta) || 0,
    maxCombo: Number(r.max_combo) || 0,
    suspicious: Boolean(r.suspicious),
    reason: r.reason ?? undefined,
    createdAt: String(r.created_at),
  }));
}

export async function adminFreezeOrResetPlayer(
  username: string,
  mode: "freeze" | "unfreeze" | "reset_zeni",
): Promise<{ ok: boolean; error?: string }> {
  await ensureV10Schema();
  const cleanName = username.trim();
  if (!cleanName) return { ok: false, error: "invalid_username" };
  const res = await db.execute(sql`
    SELECT user_id, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_profiles
    WHERE LOWER(username) = LOWER(${cleanName})
    LIMIT 1
  `);
  const row = rowsOf<{ user_id: string }>(res)[0];
  if (!row) return { ok: false, error: "player_not_found" };

  if (mode === "reset_zeni") {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET ryoki = 100, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${row.user_id}
    `);
    return { ok: true };
  }
  const st = await getPlayerV10State(row.user_id);
  st.frozen = mode === "freeze";
  await savePlayerV10State(row.user_id, st);
  return { ok: true };
}

export async function cloneRealPlayerAsBoss(
  username: string,
): Promise<{ ok: true; ai: CustomAiFighterDef } | { ok: false; error: string }> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT username, level, appearance, transformation, loadout, equipped_weapon,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_profiles
    WHERE LOWER(username) = LOWER(${username.trim()})
    LIMIT 1
  `);
  const row = rowsOf<{
    username: string;
    level: number;
    appearance: unknown;
    transformation: unknown;
    loadout: unknown;
    equipped_weapon: string;
  }>(res)[0];
  if (!row) return { ok: false, error: "player_not_found" };

  const slug = row.username.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 18) || "champ";
  const ai = sanitizeCustomAi({
    id: `boss_clone_${slug}_${Date.now().toString().slice(-3)}`,
    name: row.username,
    title: `Clone Légendaire Niv.${Math.max(1, Number(row.level) || 1)}`,
    role: "boss",
    aiLevel: 9,
    personality: "counter",
    hp: 380 + Math.min(800, (Number(row.level) || 1) * 12),
    force: 4.5,
    speed: 5,
    ki: 60,
    weapon: row.equipped_weapon || "none",
    appearance: parseJson(row.appearance, DEFAULT_APPEARANCE),
    transformation: parseJson(row.transformation, DEFAULT_TRANSFORMATION),
    loadout: sanitizeLoadout(parseJson(row.loadout, {})),
    introDialogue: `Tu oses défier le double de ${row.username} ?`,
    transformDialogue: "Puissance maximale libérée !",
    rewardZeni: 450,
    rewardPassXp: 250,
    active: true,
  });
  if (!ai) return { ok: false, error: "invalid_clone" };
  return { ok: true, ai };
}

/** Public Fighter Profile lookup (#76) */
export async function getPublicFighterProfile(username: string): Promise<{
  username: string;
  clanTag: string;
  level: number;
  evolutionRank: number;
  equippedTitle: string;
  equippedWeapon: string;
  pvpWins: number;
  pvpLosses: number;
  brKills: number;
  brBestStreak: number;
  bossWins: number;
  tournamentWins: number;
  bestCombo: number;
  totalParries: number;
  appearance: ReturnType<typeof sanitizeAppearance>;
  transformation: ReturnType<typeof sanitizeTransformation>;
  v10: PlayerV10State;
} | null> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT user_id, username, clan_tag, level, evolution_rank, equipped_title, equipped_weapon,
           pvp_wins, pvp_losses, br_kills, br_best_streak, boss_wins, tournament_wins,
           best_combo, total_parries, appearance, transformation,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_profiles
    WHERE LOWER(username) = LOWER(${username.trim()})
    LIMIT 1
  `);
  const row = rowsOf<Record<string, unknown>>(res)[0];
  if (!row) return null;
  const allIds = COSMETIC_CATALOG.map((c) => c.id);
  const v10 = await getPlayerV10State(String(row.user_id));
  return {
    username: String(row.username),
    clanTag: String(row.clan_tag ?? ""),
    level: Math.max(1, Number(row.level) || 1),
    evolutionRank: Math.max(0, Number(row.evolution_rank) || 0),
    equippedTitle: String(row.equipped_title ?? ""),
    equippedWeapon: String(row.equipped_weapon ?? "none"),
    pvpWins: Math.max(0, Number(row.pvp_wins) || 0),
    pvpLosses: Math.max(0, Number(row.pvp_losses) || 0),
    brKills: Math.max(0, Number(row.br_kills) || 0),
    brBestStreak: Math.max(0, Number(row.br_best_streak) || 0),
    bossWins: Math.max(0, Number(row.boss_wins) || 0),
    tournamentWins: Math.max(0, Number(row.tournament_wins) || 0),
    bestCombo: Math.max(0, Number(row.best_combo) || 0),
    totalParries: Math.max(0, Number(row.total_parries) || 0),
    appearance: sanitizeAppearance(parseJson(row.appearance, {}), allIds, String(row.username), allIds),
    transformation: sanitizeTransformation(parseJson(row.transformation, {}), allIds, allIds),
    v10,
  };
}

// ---------------------------------------------------------------------------
// Clans & Weekly Clan Wars (#72, #73)
// ---------------------------------------------------------------------------

export async function listClans(): Promise<ClanInfo[]> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT id, tag, name, emblem_color, level, xp, bank_zeni, war_score, members,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_clans
    ORDER BY war_score DESC, level DESC
    LIMIT 30
  `);
  return rowsOf<{
    id: string;
    tag: string;
    name: string;
    emblem_color: string;
    level: number;
    xp: number;
    bank_zeni: number;
    war_score: number;
    members: unknown;
  }>(res).map((r) => ({
    id: r.id,
    tag: r.tag,
    name: r.name,
    emblemColor: r.emblem_color,
    level: Number(r.level) || 1,
    xp: Number(r.xp) || 0,
    bankZeni: Number(r.bank_zeni) || 0,
    warScore: Number(r.war_score) || 0,
    members: parseJson<ClanMemberInfo[]>(r.members, []),
  }));
}

export async function createOrJoinClan(
  userId: string,
  username: string,
  action: "create" | "join" | "donate" | "war",
  params: { tag?: string; name?: string; emblemColor?: string; clanId?: string; amount?: number },
): Promise<{ ok: boolean; error?: string; clans?: ClanInfo[] }> {
  await ensureV10Schema();
  if (action === "create") {
    const tag = (params.tag ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const name = (params.name ?? "").trim().slice(0, 28);
    const emblemColor =
      typeof params.emblemColor === "string" && /^#[0-9a-fA-F]{6}$/.test(params.emblemColor)
        ? params.emblemColor
        : "#f59e0b";
    if (tag.length < 2 || name.length < 3) return { ok: false, error: "invalid_clan_fields" };
    const id = `clan_${tag.toLowerCase()}`;
    const members: ClanMemberInfo[] = [
      { userId, username, role: "leader", contributedZeni: 0, warPoints: 10 },
    ];
    try {
      await db.execute(sql`
        INSERT INTO public.ryoki_arena_clans (id, tag, name, emblem_color, level, xp, bank_zeni, war_score, members)
        VALUES (${id}, ${tag}, ${name}, ${emblemColor}, 1, 100, 0, 10, ${JSON.stringify(members)}::jsonb)
      `);
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles SET clan_tag = ${tag} WHERE user_id = ${userId}
      `);
    } catch {
      return { ok: false, error: "clan_tag_taken" };
    }
    return { ok: true, clans: await listClans() };
  }

  const clanId = (params.clanId ?? "").trim();
  const res = await db.execute(sql`
    SELECT id, tag, level, xp, bank_zeni, war_score, members, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_clans WHERE id = ${clanId} LIMIT 1
  `);
  const clan = rowsOf<{
    id: string;
    tag: string;
    level: number;
    xp: number;
    bank_zeni: number;
    war_score: number;
    members: unknown;
  }>(res)[0];
  if (!clan) return { ok: false, error: "clan_not_found" };

  const members = parseJson<ClanMemberInfo[]>(clan.members, []);
  const idx = members.findIndex((m) => m.userId === userId);

  if (action === "join") {
    if (idx < 0 && members.length < 30) {
      members.push({ userId, username, role: "member", contributedZeni: 0, warPoints: 0 });
    }
    await db.execute(sql`
      UPDATE public.ryoki_arena_clans SET members = ${JSON.stringify(members)}::jsonb WHERE id = ${clan.id}
    `);
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles SET clan_tag = ${clan.tag} WHERE user_id = ${userId}
    `);
    return { ok: true, clans: await listClans() };
  }

  if (action === "donate") {
    const amt = Math.max(50, Math.min(50000, Math.floor(Number(params.amount) || 100)));
    if (idx >= 0) members[idx]!.contributedZeni += amt;
    const nextXp = (Number(clan.xp) || 0) + Math.floor(amt / 5);
    const nextLevel = Math.max(1, 1 + Math.floor(nextXp / 500));
    await db.execute(sql`
      UPDATE public.ryoki_arena_clans
      SET bank_zeni = bank_zeni + ${amt}, xp = ${nextXp}, level = ${nextLevel},
          members = ${JSON.stringify(members)}::jsonb
      WHERE id = ${clan.id}
    `);
    return { ok: true, clans: await listClans() };
  }

  // war contribution
  const pts = Math.max(10, Math.min(500, Math.floor(Number(params.amount) || 25)));
  if (idx >= 0) members[idx]!.warPoints += pts;
  await db.execute(sql`
    UPDATE public.ryoki_arena_clans
    SET war_score = war_score + ${pts}, xp = xp + ${pts * 2},
        members = ${JSON.stringify(members)}::jsonb
    WHERE id = ${clan.id}
  `);
  return { ok: true, clans: await listClans() };
}

// ---------------------------------------------------------------------------
// Player Trading Market (#64)
// ---------------------------------------------------------------------------

export async function listMarketListings(): Promise<MarketListing[]> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT id, seller_user_id, seller_name, item_id, price_zeni, created_at,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_market
    ORDER BY created_at DESC
    LIMIT 40
  `);
  return rowsOf<{
    id: string;
    seller_user_id: string;
    seller_name: string;
    item_id: string;
    price_zeni: number;
    created_at: string;
  }>(res)
    .map((r) => {
      const item = COSMETIC_BY_ID.get(r.item_id);
      if (!item) return null;
      return {
        id: r.id,
        sellerUserId: r.seller_user_id,
        sellerName: r.seller_name,
        itemId: r.item_id,
        itemName: item.name,
        rarity: item.rarity,
        priceZeni: Number(r.price_zeni) || 250,
        taxPct: 10,
        createdAt: String(r.created_at),
      };
    })
    .filter((x): x is MarketListing => x !== null);
}

export async function createMarketListing(
  userId: string,
  username: string,
  itemId: string,
  priceZeni: number,
): Promise<{ ok: boolean; error?: string; listings?: MarketListing[] }> {
  await ensureV10Schema();
  const item = COSMETIC_BY_ID.get(itemId);
  if (!item || item.rarity === "base") return { ok: false, error: "invalid_item" };
  const price = Math.max(100, Math.min(100000, Math.floor(priceZeni)));
  const id = `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_market (id, seller_user_id, seller_name, item_id, price_zeni)
    VALUES (${id}, ${userId}, ${username}, ${itemId}, ${price})
  `);
  return { ok: true, listings: await listMarketListings() };
}

export async function deleteMarketListing(
  listingId: string,
  ownerUserId?: string,
): Promise<MarketListing | null> {
  await ensureV10Schema();
  const res = ownerUserId
    ? await db.execute(sql`
        DELETE FROM public.ryoki_arena_market
        WHERE id = ${listingId} AND seller_user_id = ${ownerUserId}
        RETURNING id, seller_user_id, seller_name, item_id, price_zeni, created_at
      `)
    : await db.execute(sql`
        DELETE FROM public.ryoki_arena_market
        WHERE id = ${listingId}
        RETURNING id, seller_user_id, seller_name, item_id, price_zeni, created_at
      `);
  const r = rowsOf<{
    id: string;
    seller_user_id: string;
    seller_name: string;
    item_id: string;
    price_zeni: number;
    created_at: string;
  }>(res)[0];
  if (!r) return null;
  const item = COSMETIC_BY_ID.get(r.item_id);
  return {
    id: r.id,
    sellerUserId: r.seller_user_id,
    sellerName: r.seller_name,
    itemId: r.item_id,
    itemName: item?.name ?? r.item_id,
    rarity: item?.rarity ?? "commun",
    priceZeni: Number(r.price_zeni) || 250,
    taxPct: 10,
    createdAt: String(r.created_at),
  };
}

// ---------------------------------------------------------------------------
// Replays (#58)
// ---------------------------------------------------------------------------

export async function saveMatchReplay(input: {
  authorName: string;
  opponentName: string;
  mode: GameMode;
  mapId: MapId;
  winner: "player" | "opponent";
  maxCombo: number;
  durationSec: number;
  frames: MatchReplayInputFrame[];
}): Promise<MatchReplayRecord> {
  await ensureV10Schema();
  const id = `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const compactFrames = Array.isArray(input.frames) ? input.frames.slice(0, 240) : [];
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_replays (
      id, author_name, opponent_name, mode, map_id, winner, max_combo, duration_sec, frames
    ) VALUES (
      ${id}, ${input.authorName.slice(0, 24)}, ${input.opponentName.slice(0, 24)},
      ${input.mode}, ${input.mapId}, ${input.winner},
      ${Math.max(0, Math.floor(input.maxCombo))},
      ${Math.max(1, Math.floor(input.durationSec))},
      ${JSON.stringify(compactFrames)}::jsonb
    )
  `);
  return {
    id,
    authorName: input.authorName.slice(0, 24),
    opponentName: input.opponentName.slice(0, 24),
    mode: input.mode,
    mapId: input.mapId,
    winner: input.winner,
    maxCombo: Math.max(0, Math.floor(input.maxCombo)),
    durationSec: Math.max(1, Math.floor(input.durationSec)),
    createdAt: new Date().toISOString(),
    frames: compactFrames,
  };
}

export async function listMatchReplays(limit = 20): Promise<MatchReplayRecord[]> {
  await ensureV10Schema();
  const res = await db.execute(sql`
    SELECT id, author_name, opponent_name, mode, map_id, winner, max_combo, duration_sec, frames, created_at,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_replays
    ORDER BY created_at DESC
    LIMIT ${Math.max(1, Math.min(40, limit))}
  `);
  return rowsOf<{
    id: string;
    author_name: string;
    opponent_name: string;
    mode: GameMode;
    map_id: MapId;
    winner: "player" | "opponent";
    max_combo: number;
    duration_sec: number;
    frames: unknown;
    created_at: string;
  }>(res).map((r) => ({
    id: r.id,
    authorName: r.author_name,
    opponentName: r.opponent_name,
    mode: r.mode,
    mapId: r.map_id,
    winner: r.winner === "opponent" ? "opponent" : "player",
    maxCombo: Number(r.max_combo) || 0,
    durationSec: Number(r.duration_sec) || 0,
    createdAt: String(r.created_at),
    frames: parseJson<MatchReplayInputFrame[]>(r.frames, []),
  }));
}

// ---------------------------------------------------------------------------
// Private Custom Rooms & Quick Chat (#50, #78)
// ---------------------------------------------------------------------------

export async function createPrivateRoom(
  hostName: string,
  mapId: MapId,
  mode: GameMode,
  rules: Partial<PrivateRoomRules>,
): Promise<PrivateRoomSnapshot> {
  await ensureV10Schema();
  const code = Math.random().toString(36).slice(2, 8).toUpperCase();
  const cleanRules: PrivateRoomRules = {
    hpMultiplier: Math.max(0.5, Math.min(5, Number(rules.hpMultiplier) || 1)),
    infiniteKi: Boolean(rules.infiniteKi),
    gravityScale: Math.max(0.4, Math.min(2, Number(rules.gravityScale) || 1)),
    balancedStats: Boolean(rules.balancedStats),
  };
  const players = [hostName];
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_private_rooms (code, host_name, map_id, mode, rules, players, chat_messages)
    VALUES (${code}, ${hostName}, ${mapId}, ${mode}, ${JSON.stringify(cleanRules)}::jsonb, ${JSON.stringify(players)}::jsonb, '[]'::jsonb)
  `);
  return {
    code,
    hostName,
    mapId,
    mode,
    rules: cleanRules,
    players,
    chatMessages: [],
    createdAt: new Date().toISOString(),
  };
}

export async function joinOrChatPrivateRoom(
  code: string,
  username: string,
  phraseId?: string,
): Promise<PrivateRoomSnapshot | null> {
  await ensureV10Schema();
  const cleanCode = code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT code, host_name, map_id, mode, rules, players, chat_messages, created_at,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_private_rooms WHERE code = ${cleanCode} LIMIT 1
  `);
  const r = rowsOf<{
    code: string;
    host_name: string;
    map_id: MapId;
    mode: GameMode;
    rules: unknown;
    players: unknown;
    chat_messages: unknown;
    created_at: string;
  }>(res)[0];
  if (!r) return null;
  const players = parseJson<string[]>(r.players, []);
  if (!players.includes(username) && players.length < 12) players.push(username);
  const chats = parseJson<Array<{ sender: string; phraseId: string; at: string }>>(
    r.chat_messages,
    [],
  );
  if (phraseId) {
    chats.push({ sender: username, phraseId, at: new Date().toISOString() });
    if (chats.length > 25) chats.splice(0, chats.length - 25);
  }
  await db.execute(sql`
    UPDATE public.ryoki_arena_private_rooms
    SET players = ${JSON.stringify(players)}::jsonb,
        chat_messages = ${JSON.stringify(chats)}::jsonb
    WHERE code = ${cleanCode}
  `);
  return {
    code: r.code,
    hostName: r.host_name,
    mapId: r.map_id,
    mode: r.mode,
    rules: parseJson<PrivateRoomRules>(r.rules, {
      hpMultiplier: 1,
      infiniteKi: false,
      gravityScale: 1,
      balancedStats: false,
    }),
    players,
    chatMessages: chats,
    createdAt: String(r.created_at),
  };
}

// ---------------------------------------------------------------------------
// Shared Hourly World Raid & Daily 8-Player Bracket (#46, #74)
// ---------------------------------------------------------------------------

export async function getOrHitWorldRaid(damage = 0): Promise<WorldRaidSnapshot> {
  await ensureV10Schema();
  const now = new Date();
  const hourKey = `raid_${now.getUTCFullYear()}-${now.getUTCMonth() + 1}-${now.getUTCDate()}-${now.getUTCHours()}`;
  const bosses = [
    { name: "Omega Brolax", title: "Colosse Intergalactique", maxHp: 25000 },
    { name: "Empereur Black Crystal", title: "Souverain du Néant", maxHp: 30000 },
    { name: "Méga-Inazuma", title: "Tempête Cosmique", maxHp: 22000 },
  ];
  const pick = bosses[now.getUTCHours() % bosses.length]!;
  const endsAt = new Date(now);
  endsAt.setUTCMinutes(59, 59, 999);

  const res = await db.execute(sql`
    SELECT payload, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_live_config
    WHERE id = ${hourKey}
    LIMIT 1
  `);
  const existing = rowsOf<{ payload: unknown }>(res)[0];
  let state: WorldRaidSnapshot = existing
    ? parseJson<WorldRaidSnapshot>(existing.payload, {
        bossName: pick.name,
        bossTitle: pick.title,
        currentHp: pick.maxHp,
        maxHp: pick.maxHp,
        participants: 1,
        endsAtIso: endsAt.toISOString(),
      })
    : {
        bossName: pick.name,
        bossTitle: pick.title,
        currentHp: pick.maxHp,
        maxHp: pick.maxHp,
        participants: 1,
        endsAtIso: endsAt.toISOString(),
      };

  if (damage > 0) {
    state = {
      ...state,
      currentHp: Math.max(0, state.currentHp - Math.min(3500, Math.floor(damage))),
      participants: state.participants + 1,
    };
    await db.execute(sql`
      INSERT INTO public.ryoki_arena_live_config (id, payload, updated_at)
      VALUES (${hourKey}, ${JSON.stringify(state)}::jsonb, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = CURRENT_TIMESTAMP
    `);
  }
  return state;
}

export function buildDailyBracket(username: string, joined: boolean, roundsWon = 0): DailyBracketState {
  const dateKey = new Date().toISOString().slice(0, 10);
  const rivals = ["Neff", "Bushido", "Inazuma", "Kaleia", "Brolax", "Dark Neff", "Ray"];
  const p1 = joined ? username : "Invité #1";
  const r1w1 = roundsWon >= 1 ? p1 : null;
  const r2w1 = roundsWon >= 2 ? p1 : null;
  const champ = roundsWon >= 3 ? p1 : null;
  return {
    dateKey,
    joined,
    champion: champ,
    matches: [
      { matchId: "qf1", round: 1, p1, p2: rivals[0]!, winner: r1w1 },
      { matchId: "qf2", round: 1, p1: rivals[1]!, p2: rivals[2]!, winner: rivals[1]! },
      { matchId: "qf3", round: 1, p1: rivals[3]!, p2: rivals[4]!, winner: rivals[4]! },
      { matchId: "qf4", round: 1, p1: rivals[5]!, p2: rivals[6]!, winner: rivals[5]! },
      { matchId: "sf1", round: 2, p1: r1w1 ?? "?", p2: rivals[1]!, winner: r2w1 },
      { matchId: "sf2", round: 2, p1: rivals[4]!, p2: rivals[5]!, winner: rivals[4]! },
      { matchId: "fin", round: 3, p1: r2w1 ?? "?", p2: rivals[4]!, winner: champ },
    ],
  };
}
