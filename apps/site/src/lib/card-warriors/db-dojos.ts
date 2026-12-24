// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { creditMemberZeni, ensureCardWarriorsSchema, num, rowsOf, type CwActor } from "./db-core";
import { currentDojoWeekKey, DOJO_BY_ID, DOJO_DEFS, normalizeDojoId, type DojoId } from "./dojos";

let dojoReady: Promise<void> | null = null;

async function ensureDojoTable(): Promise<void> {
  if (!dojoReady) {
    dojoReady = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.card_warriors_dojo_members (
          user_id TEXT PRIMARY KEY,
          dojo_id TEXT NOT NULL,
          joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
    })().catch((err) => {
      dojoReady = null;
      throw err;
    });
  }
  await dojoReady;
}

export interface DojoRankingRow {
  id: DojoId;
  members: number;
  points: number;
}

export interface DojoStatusView {
  weekKey: string;
  myDojoId: DojoId | null;
  memberRaceDojoId: DojoId | null;
  raceSynced: boolean;
  chestClaimed: boolean;
  leaderDojoId: DojoId | null;
  rankings: DojoRankingRow[];
}

async function readMemberRaceDojo(discordId: string | null | undefined): Promise<DojoId | null> {
  if (!discordId) return null;
  try {
    const res = await db.execute(sql`
      SELECT race, clock_timestamp() AS _fresh
      FROM bot.users
      WHERE id = ${discordId}
      LIMIT 1
    `);
    const raw = rowsOf<{ race: string | null }>(res)[0]?.race ?? null;
    return normalizeDojoId(raw);
  } catch {
    return null;
  }
}

export async function getDojoStatus(
  userId?: string | null,
  discordId?: string | null,
): Promise<DojoStatusView> {
  await ensureDojoTable();
  const weekKey = currentDojoWeekKey();

  // Combine Discord chosen race roles (authoritative) with manual fallbacks (including legacy ids).
  const byId = new Map<DojoId, { members: number; points: number }>();
  for (const d of DOJO_DEFS) byId.set(d.id, { members: 0, points: 0 });

  let mergedRows: { dojo_raw: string | null; pts: number }[] = [];
  try {
    const res = await db.execute(sql`
      SELECT COALESCE(NULLIF(TRIM(bu.race), ''), dm.dojo_id) AS dojo_raw,
             (COALESCE(p.pvp_wins, 0) * 15 + COALESCE(p.wins, 0) * 5)::int AS pts,
             clock_timestamp() AS _fresh
      FROM public.card_warriors_profiles p
      LEFT JOIN bot.users bu ON bu.id = p.discord_id
      LEFT JOIN public.card_warriors_dojo_members dm ON dm.user_id = p.user_id
      WHERE COALESCE(NULLIF(TRIM(bu.race), ''), dm.dojo_id) IS NOT NULL
    `);
    mergedRows = rowsOf<{ dojo_raw: string | null; pts: number }>(res);
  } catch {
    const fallbackRes = await db.execute(sql`
      SELECT dm.dojo_id AS dojo_raw,
             (COALESCE(p.pvp_wins, 0) * 15 + COALESCE(p.wins, 0) * 5)::int AS pts,
             clock_timestamp() AS _fresh
      FROM public.card_warriors_dojo_members dm
      LEFT JOIN public.card_warriors_profiles p ON p.user_id = dm.user_id
    `);
    mergedRows = rowsOf<{ dojo_raw: string | null; pts: number }>(fallbackRes);
  }

  for (const r of mergedRows) {
    const dojoId = normalizeDojoId(r.dojo_raw);
    if (!dojoId) continue;
    const cur = byId.get(dojoId)!;
    cur.members += 1;
    cur.points += Math.max(0, num(r.pts, 0));
  }

  const rankings: DojoRankingRow[] = DOJO_DEFS.map((d) => ({
    id: d.id,
    members: byId.get(d.id)?.members ?? 0,
    points: byId.get(d.id)?.points ?? 0,
  })).toSorted((a, b) => b.points - a.points || b.members - a.members);

  let myDojoId: DojoId | null = null;
  let memberRaceDojoId: DojoId | null = null;
  let chestClaimed = false;

  if (userId) {
    let resolvedDiscordId = discordId ?? null;
    if (!resolvedDiscordId && userId.startsWith("d:")) {
      resolvedDiscordId = userId.slice(2);
    }
    memberRaceDojoId = await readMemberRaceDojo(resolvedDiscordId);
    if (memberRaceDojoId) {
      myDojoId = memberRaceDojoId;
    } else {
      const meRes = await db.execute(sql`
        SELECT dojo_id, clock_timestamp() AS _fresh
        FROM public.card_warriors_dojo_members
        WHERE user_id = ${userId}
        LIMIT 1
      `);
      const meRow = rowsOf<{ dojo_id: string }>(meRes)[0];
      myDojoId = normalizeDojoId(meRow?.dojo_id ?? null);
    }

    const claimKey = `dojo-chest:${weekKey}`;
    const cRes = await db.execute(sql`
      SELECT code_id, clock_timestamp() AS _fresh
      FROM public.card_warriors_promo_redemptions
      WHERE code_id = ${claimKey} AND user_id = ${userId}
      LIMIT 1
    `);
    chestClaimed = rowsOf<{ code_id: string }>(cRes).length > 0;
  }

  const leaderDojoId = rankings[0] && rankings[0].points > 0 ? rankings[0].id : null;
  return {
    weekKey,
    myDojoId,
    memberRaceDojoId,
    raceSynced: memberRaceDojoId !== null,
    chestClaimed,
    leaderDojoId,
    rankings,
  };
}

export async function joinDojo(
  actor: CwActor,
  dojoId: string,
): Promise<{ ok: true; status: DojoStatusView } | { ok: false; error: string }> {
  const normalized = normalizeDojoId(dojoId);
  if (!normalized) return { ok: false, error: "invalid_dojo" };
  await ensureDojoTable();

  const raceDojo = await readMemberRaceDojo(actor.discordId);
  if (raceDojo && raceDojo !== normalized) {
    return { ok: false, error: "locked_to_race_role" };
  }

  await db.execute(sql`
    INSERT INTO public.card_warriors_dojo_members (user_id, dojo_id, joined_at)
    VALUES (${actor.userId}, ${raceDojo ?? normalized}, CURRENT_TIMESTAMP)
    ON CONFLICT (user_id) DO UPDATE
      SET dojo_id = EXCLUDED.dojo_id, joined_at = CURRENT_TIMESTAMP
  `);
  const status = await getDojoStatus(actor.userId, actor.discordId);
  return { ok: true, status };
}

export async function claimWeeklyDojoChest(
  actor: CwActor,
): Promise<
  { ok: true; zeni: number; shards: number; tickets?: number } | { ok: false; error: string }
> {
  await ensureDojoTable();
  const status = await getDojoStatus(actor.userId, actor.discordId);
  if (!status.myDojoId) return { ok: false, error: "no_dojo_joined" };
  if (status.chestClaimed) return { ok: false, error: "already_claimed" };
  const weekKey = status.weekKey;
  const claimKey = `dojo-chest:${weekKey}`;
  const lockRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id)
    VALUES (${claimKey}, ${actor.userId})
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf<{ code_id: string }>(lockRes).length === 0) {
    return { ok: false, error: "already_claimed" };
  }
  const def = DOJO_BY_ID.get(status.myDojoId)!;
  const isWinnerBonus = status.leaderDojoId === status.myDojoId;
  const zeniReward = isWinnerBonus ? def.chestZeni * 2 : def.chestZeni;
  const shardsReward = isWinnerBonus ? def.chestShards * 2 : def.chestShards;
  const ticketsReward = isWinnerBonus ? 1 : 0;
  await creditMemberZeni(actor.userId, actor.discordId, zeniReward, `cw_dojo_chest_${weekKey}`);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = COALESCE(ki_shards, 0) + ${shardsReward},
        booster_tickets = COALESCE(booster_tickets, 0) + ${ticketsReward},
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  return { ok: true, zeni: zeniReward, shards: shardsReward, tickets: ticketsReward };
}
