// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  addPackToInventory,
  creditMemberZeni,
  ensureCardWarriorsSchema,
  num,
  parseJson,
  rowsOf,
} from "./db-core";
import { normalizeDojoId, type DojoId } from "./dojos";
import { CARD_BY_ID, CARD_LIST } from "./catalog";
import { getCurrentTenkaichiTournament, listCustomCards } from "./db-extras";
import { getWorldBossState } from "./db-pass";
import { getPackDefinition } from "./packs";
import type { PackId } from "./types";

let auditReady: Promise<void> | null = null;

async function ensureAuditSchema(): Promise<void> {
  if (!auditReady) {
    auditReady = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.card_warriors_admin_audit (
          id TEXT PRIMARY KEY,
          admin_id TEXT NOT NULL,
          admin_name TEXT NOT NULL,
          action TEXT NOT NULL,
          target TEXT NOT NULL DEFAULT '',
          summary TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
    })().catch((err) => {
      auditReady = null;
      throw err;
    });
  }
  await auditReady;
}

export interface AdminAuditEntry {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  target: string;
  summary: string;
  createdAt: string;
}

export async function logAdminAudit(params: {
  adminId: string;
  adminName: string;
  action: string;
  target?: string;
  summary?: string;
}): Promise<void> {
  try {
    await ensureAuditSchema();
    await db.execute(sql`
      INSERT INTO public.card_warriors_admin_audit (id, admin_id, admin_name, action, target, summary)
      VALUES (
        ${crypto.randomUUID()},
        ${params.adminId.slice(0, 120)},
        ${params.adminName.slice(0, 120)},
        ${params.action.slice(0, 80)},
        ${(params.target ?? "").slice(0, 160)},
        ${(params.summary ?? "").slice(0, 400)}
      )
    `);
  } catch {
    // Audit failures must not break admin operations
  }
}

export async function listAdminAuditLogs(limit = 50): Promise<AdminAuditEntry[]> {
  await ensureAuditSchema();
  const safe = Math.max(1, Math.min(200, Math.trunc(limit)));
  const res = await db.execute(sql`
    SELECT id, admin_id, admin_name, action, target, summary, created_at, clock_timestamp() AS _fresh
    FROM public.card_warriors_admin_audit
    ORDER BY created_at DESC
    LIMIT ${safe}
  `);
  return rowsOf<{
    id: string;
    admin_id: string;
    admin_name: string;
    action: string;
    target: string;
    summary: string;
    created_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    adminId: r.admin_id,
    adminName: r.admin_name,
    action: r.action,
    target: r.target,
    summary: r.summary,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export interface AdminPvpReportRow {
  id: string;
  reporterName: string;
  roomCode: string | null;
  status: string;
  message: string;
  createdAt: string;
}

export async function listPvpReports(limit = 40): Promise<AdminPvpReportRow[]> {
  try {
    const safe = Math.max(1, Math.min(100, Math.trunc(limit)));
    const res = await db.execute(sql`
      SELECT id, username, path, message, status, "createdAt", clock_timestamp() AS _fresh
      FROM public.site_reports
      WHERE path LIKE '/card-warriors?invite=%'
         OR "pageTitle" LIKE '%Card Warriors%'
      ORDER BY "createdAt" DESC
      LIMIT ${safe}
    `);
    return rowsOf<{
      id: string;
      username: string;
      path: string | null;
      message: string;
      status: string;
      createdAt: string | Date;
    }>(res).map((r) => {
      const m = (r.path ?? "").match(/invite=([A-Za-z0-9_-]+)/);
      return {
        id: r.id,
        reporterName: r.username,
        roomCode: m?.[1]?.toUpperCase() ?? null,
        status: r.status,
        message: r.message,
        createdAt: new Date(r.createdAt).toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function resolvePvpReport(
  reportId: string,
  status: "resolved" | "closed",
): Promise<boolean> {
  try {
    const res = await db.execute(sql`
      UPDATE public.site_reports
      SET status = ${status}
      WHERE id = ${reportId}
      RETURNING id
    `);
    return rowsOf<{ id: string }>(res).length > 0;
  } catch {
    return false;
  }
}

export interface AdminRoomRow {
  code: string;
  hostName: string;
  hostUserId: string;
  guestName: string | null;
  guestUserId: string | null;
  status: string;
  updatedAt: string;
}

export async function listActivePvpRoomsAdmin(limit = 30): Promise<AdminRoomRow[]> {
  await ensureCardWarriorsSchema();
  const safe = Math.max(1, Math.min(100, Math.trunc(limit)));
  const res = await db.execute(sql`
    SELECT code, host_id, host_name, guest_id, guest_name, status, updated_at, clock_timestamp() AS _fresh
    FROM public.card_warriors_rooms
    WHERE status IN ('waiting', 'playing', 'trophy_pending')
    ORDER BY updated_at DESC
    LIMIT ${safe}
  `);
  return rowsOf<{
    code: string;
    host_id: string;
    host_name: string;
    guest_id: string | null;
    guest_name: string | null;
    status: string;
    updated_at: string | Date;
  }>(res).map((r) => ({
    code: r.code,
    hostUserId: r.host_id,
    hostName: r.host_name,
    guestUserId: r.guest_id,
    guestName: r.guest_name,
    status: r.status,
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function getRoomChatTranscriptAdmin(
  roomCode: string,
): Promise<
  { id: string; senderName: string; body: string; isSystem: boolean; createdAt: string }[]
> {
  await ensureCardWarriorsSchema();
  const clean = roomCode.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT id, sender_name, body, is_system, created_at, clock_timestamp() AS _fresh
    FROM public.card_warriors_room_messages
    WHERE room_code = ${clean}
    ORDER BY created_at ASC
    LIMIT 120
  `);
  return rowsOf<{
    id: string;
    sender_name: string;
    body: string;
    is_system: boolean;
    created_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    senderName: r.sender_name,
    body: r.body,
    isSystem: Boolean(r.is_system),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function forceClosePvpRoomAdmin(roomCode: string): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const clean = roomCode.trim().toUpperCase();
  const res = await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET status = 'finished', updated_at = CURRENT_TIMESTAMP
    WHERE code = ${clean}
    RETURNING code
  `);
  return rowsOf<{ code: string }>(res).length > 0;
}

export async function clearPlayerPvpCooldown(userId: string): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET pvp_cooldown_until = NULL, ragequits = 0, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
    RETURNING user_id
  `);
  return rowsOf<{ user_id: string }>(res).length > 0;
}

export async function adjustPlayerRankAndRecord(params: {
  userId: string;
  rankPoints?: number;
  pvpWins?: number;
  pvpLosses?: number;
}): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const sets = [];
  if (typeof params.rankPoints === "number" && Number.isFinite(params.rankPoints)) {
    const safeRank = Math.max(0, Math.min(20_000, Math.trunc(params.rankPoints)));
    sets.push(sql`rank_points = ${safeRank}`);
  }
  if (typeof params.pvpWins === "number" && Number.isFinite(params.pvpWins)) {
    const safeW = Math.max(0, Math.min(50_000, Math.trunc(params.pvpWins)));
    sets.push(sql`pvp_wins = ${safeW}`);
  }
  if (typeof params.pvpLosses === "number" && Number.isFinite(params.pvpLosses)) {
    const safeL = Math.max(0, Math.min(50_000, Math.trunc(params.pvpLosses)));
    sets.push(sql`pvp_losses = ${safeL}`);
  }
  if (sets.length === 0) return false;
  const setClause = sql.join(sets, sql`, `);
  const res = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ${setClause}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${params.userId}
    RETURNING user_id
  `);
  return rowsOf<{ user_id: string }>(res).length > 0;
}

export async function resetPlayerDailyMissions(userId: string): Promise<number> {
  await ensureCardWarriorsSchema();
  const today = new Date().toISOString().slice(0, 10);
  const res = await db.execute(sql`
    DELETE FROM public.card_warriors_promo_redemptions
    WHERE user_id = ${userId}
      AND code_id LIKE ${`daily:${today}:%`}
    RETURNING code_id
  `);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET daily_missions = '{}'::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
  `);
  return rowsOf<{ code_id: string }>(res).length;
}

export interface AdminPlayerExtraInfo {
  raceDojoId: DojoId | null;
  pvpCooldownUntil: string | null;
  ragequits: number;
  rankPoints: number;
  pvpWins: number;
  pvpLosses: number;
  aiLevelCleared: number;
  decks: { id: string; name: string; mainCount: number; spCount: number; isActive: boolean }[];
  recentMatches: {
    id: string;
    mode: string;
    opponentName: string;
    result: string;
    deckName: string | null;
    createdAt: string;
  }[];
}

export async function getAdminPlayerExtra(userId: string): Promise<AdminPlayerExtraInfo | null> {
  await ensureCardWarriorsSchema();
  let pRow:
    | {
        race_raw: string | null;
        pvp_cooldown_until: string | Date | null;
        ragequits: number;
        rank_points: number;
        pvp_wins: number;
        pvp_losses: number;
        ai_level_cleared: number;
      }
    | undefined;
  try {
    const res = await db.execute(sql`
      SELECT COALESCE(NULLIF(TRIM(bu.race), ''), dm.dojo_id) AS race_raw,
             p.pvp_cooldown_until, p.ragequits, p.rank_points,
             COALESCE(p.pvp_wins, 0)::int AS pvp_wins,
             COALESCE(p.pvp_losses, 0)::int AS pvp_losses,
             COALESCE(p.ai_level_cleared, 0)::int AS ai_level_cleared,
             clock_timestamp() AS _fresh
      FROM public.card_warriors_profiles p
      LEFT JOIN bot.users bu ON bu.id = p.discord_id
      LEFT JOIN public.card_warriors_dojo_members dm ON dm.user_id = p.user_id
      WHERE p.user_id = ${userId}
      LIMIT 1
    `);
    pRow = rowsOf<NonNullable<typeof pRow>>(res)[0];
  } catch {
    return null;
  }
  if (!pRow) return null;

  const dRes = await db.execute(sql`
    SELECT id, name, main_cards, sp_cards, is_active
    FROM public.card_warriors_decks
    WHERE user_id = ${userId}
    ORDER BY is_active DESC, updated_at DESC
    LIMIT 10
  `);
  const decks = rowsOf<{
    id: string;
    name: string;
    main_cards: unknown;
    sp_cards: unknown;
    is_active: boolean;
  }>(dRes).map((d) => ({
    id: d.id,
    name: d.name,
    mainCount: parseJson<number[]>(d.main_cards, []).length,
    spCount: parseJson<number[]>(d.sp_cards, []).length,
    isActive: Boolean(d.is_active),
  }));

  const mRes = await db
    .execute(sql`
    SELECT id, mode, opponent_name, result, deck_name, created_at
    FROM public.card_warriors_match_history
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT 8
  `)
    .catch(() => []);
  const recentMatches = rowsOf<{
    id: string;
    mode: string;
    opponent_name: string;
    result: string;
    deck_name: string | null;
    created_at: string | Date;
  }>(mRes).map((m) => ({
    id: m.id,
    mode: m.mode,
    opponentName: m.opponent_name,
    result: m.result,
    deckName: m.deck_name,
    createdAt: new Date(m.created_at).toISOString(),
  }));

  return {
    raceDojoId: normalizeDojoId(pRow.race_raw),
    pvpCooldownUntil: pRow.pvp_cooldown_until
      ? new Date(pRow.pvp_cooldown_until).toISOString()
      : null,
    ragequits: num(pRow.ragequits, 0),
    rankPoints: num(pRow.rank_points, 1000),
    pvpWins: num(pRow.pvp_wins, 0),
    pvpLosses: num(pRow.pvp_losses, 0),
    aiLevelCleared: num(pRow.ai_level_cleared, 0),
    decks,
    recentMatches,
  };
}

export type BulkScope = "active7d" | "all" | DojoId;

async function resolveBulkRecipients(
  scope: BulkScope,
): Promise<{ userId: string; discordId: string | null }[]> {
  await ensureCardWarriorsSchema();
  if (scope === "active7d") {
    const res = await db.execute(sql`
      SELECT user_id, discord_id FROM public.card_warriors_profiles
      WHERE updated_at >= NOW() - INTERVAL '7 days'
    `);
    return rowsOf<{ user_id: string; discord_id: string | null }>(res).map((r) => ({
      userId: r.user_id,
      discordId: r.discord_id,
    }));
  }
  if (scope === "all") {
    const res = await db.execute(sql`
      SELECT user_id, discord_id FROM public.card_warriors_profiles
    `);
    return rowsOf<{ user_id: string; discord_id: string | null }>(res).map((r) => ({
      userId: r.user_id,
      discordId: r.discord_id,
    }));
  }
  const targetDojo = normalizeDojoId(scope);
  if (!targetDojo) return [];
  const res = await db.execute(sql`
    SELECT p.user_id, p.discord_id,
           COALESCE(NULLIF(TRIM(bu.race), ''), dm.dojo_id) AS race_raw
    FROM public.card_warriors_profiles p
    LEFT JOIN bot.users bu ON bu.id = p.discord_id
    LEFT JOIN public.card_warriors_dojo_members dm ON dm.user_id = p.user_id
  `);
  return rowsOf<{ user_id: string; discord_id: string | null; race_raw: string | null }>(res)
    .filter((r) => normalizeDojoId(r.race_raw) === targetDojo)
    .map((r) => ({ userId: r.user_id, discordId: r.discord_id }));
}

export async function previewBulkRecipients(scope: BulkScope): Promise<number> {
  return (await resolveBulkRecipients(scope)).length;
}

export async function adjustPlayerTickets(userId: string, delta: number): Promise<number | null> {
  await ensureCardWarriorsSchema();
  const safe = Math.max(-50, Math.min(50, Math.trunc(delta)));
  const res = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET booster_tickets = GREATEST(0, COALESCE(booster_tickets, 0) + ${safe}),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
    RETURNING booster_tickets
  `);
  const row = rowsOf<{ booster_tickets: number }>(res)[0];
  return row ? num(row.booster_tickets, 0) : null;
}

export interface CardIntegrityIssue {
  cardId: number;
  name: string;
  severity: "warn" | "error";
  code: string;
}

export async function runCardIntegrityDiagnostic(): Promise<{
  totalScanned: number;
  issues: CardIntegrityIssue[];
}> {
  const custom = await listCustomCards().catch(() => []);
  const all = [...CARD_LIST, ...custom];
  const issues: CardIntegrityIssue[] = [];
  for (const c of all) {
    if (c.rarity < 1 || c.rarity > 5) {
      issues.push({ cardId: c.id, name: c.name, severity: "error", code: "invalid_rarity" });
    }
    if (c.type === "Character" && ((c.attack ?? 0) <= 0 || (c.hp ?? 0) <= 0)) {
      issues.push({ cardId: c.id, name: c.name, severity: "error", code: "zero_stats" });
    }
    if (c.type === "Event" && c.effects.length === 0) {
      issues.push({ cardId: c.id, name: c.name, severity: "warn", code: "empty_event_effects" });
    }
    if (c.effects.some((e) => !e.description?.trim())) {
      issues.push({ cardId: c.id, name: c.name, severity: "warn", code: "blank_effect_desc" });
    }
    if (c.type === "Special" && c.effects.length === 0) {
      issues.push({ cardId: c.id, name: c.name, severity: "warn", code: "empty_sp_effects" });
    }
    if (c.isCustom && !c.imageUrl && !CARD_BY_ID.has(c.id)) {
      issues.push({ cardId: c.id, name: c.name, severity: "warn", code: "missing_custom_art" });
    }
  }
  return { totalScanned: all.length, issues: issues.slice(0, 80) };
}

export async function sendBulkCompensation(params: {
  scope: BulkScope;
  zeni?: number;
  shards?: number;
  tickets?: number;
  packId?: string;
  packQty?: number;
}): Promise<{ ok: true; recipients: number } | { ok: false; error: string }> {
  const zeni = Math.max(0, Math.min(250_000, Math.trunc(params.zeni ?? 0)));
  const shards = Math.max(0, Math.min(5_000, Math.trunc(params.shards ?? 0)));
  const tickets = Math.max(0, Math.min(10, Math.trunc(params.tickets ?? 0)));
  const packQty = Math.max(0, Math.min(10, Math.trunc(params.packQty ?? 0)));
  const packDef = params.packId && packQty > 0 ? getPackDefinition(params.packId as PackId) : null;
  if (zeni === 0 && shards === 0 && tickets === 0 && !packDef) {
    return { ok: false, error: "empty_compensation" };
  }
  const recipients = await resolveBulkRecipients(params.scope);
  for (const r of recipients) {
    if (zeni > 0) {
      await creditMemberZeni(r.userId, r.discordId, zeni, `admin-bulk:${params.scope}`);
    }
    if (shards > 0 || tickets > 0) {
      await db.execute(sql`
        UPDATE public.card_warriors_profiles
        SET ki_shards = COALESCE(ki_shards, 0) + ${shards},
            booster_tickets = COALESCE(booster_tickets, 0) + ${tickets},
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${r.userId}
      `);
    }
    if (packDef && packQty > 0) {
      await addPackToInventory(r.userId, packDef.id, packQty);
    }
  }
  return { ok: true, recipients: recipients.length };
}

export async function getLiveOpsSnapshot() {
  const [tournament, boss] = await Promise.all([
    getCurrentTenkaichiTournament(),
    getWorldBossState(null),
  ]);
  return { tournament, boss };
}

export async function resetWorldBossAdmin(fullHeal: boolean, maxHp?: number): Promise<boolean> {
  const boss = await getWorldBossState(null);
  const nextMax =
    typeof maxHp === "number" && Number.isFinite(maxHp)
      ? Math.max(10_000, Math.min(50_000_000, Math.trunc(maxHp)))
      : boss.maxHp;
  await db.execute(sql`
    UPDATE public.card_warriors_world_boss
    SET max_hp = ${nextMax},
        current_hp = ${fullHeal ? nextMax : sql`LEAST(current_hp, ${nextMax})`},
        defeated_at = ${fullHeal ? null : sql`defeated_at`},
        updated_at = CURRENT_TIMESTAMP
    WHERE week_key = ${boss.weekKey}
  `);
  return true;
}

export async function resetTournamentAdmin(): Promise<boolean> {
  const t = await getCurrentTenkaichiTournament();
  await db.execute(sql`
    UPDATE public.card_warriors_tournaments
    SET status = 'open',
        entrants = '[]'::jsonb,
        bracket = '[]'::jsonb,
        champion_id = NULL,
        champion_name = NULL,
        prize_pool_zeni = 30000,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${t.id}
  `);
  return true;
}
