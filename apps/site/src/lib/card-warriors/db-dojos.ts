// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { creditMemberZeni, ensureCardWarriorsSchema, num, rowsOf, type CwActor } from "./db-core";
import { currentDojoWeekKey, DOJO_BY_ID, DOJO_DEFS, isDojoId, type DojoId } from "./dojos";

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
  chestClaimed: boolean;
  leaderDojoId: DojoId | null;
  rankings: DojoRankingRow[];
}

export async function getDojoStatus(userId?: string | null): Promise<DojoStatusView> {
  await ensureDojoTable();
  const weekKey = currentDojoWeekKey();
  const rowsRes = await db.execute(sql`
    SELECT dm.dojo_id,
           COUNT(*)::int AS member_count,
           COALESCE(SUM(COALESCE(p.pvp_wins, 0) * 15 + COALESCE(p.wins, 0) * 5), 0)::int AS pts,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_dojo_members dm
    LEFT JOIN public.card_warriors_profiles p ON p.user_id = dm.user_id
    GROUP BY dm.dojo_id
  `);
  const byId = new Map<DojoId, { members: number; points: number }>();
  for (const r of rowsOf<{ dojo_id: string; member_count: number; pts: number }>(rowsRes)) {
    if (isDojoId(r.dojo_id)) {
      byId.set(r.dojo_id, { members: num(r.member_count, 0), points: num(r.pts, 0) });
    }
  }
  const rankings: DojoRankingRow[] = DOJO_DEFS.map((d) => ({
    id: d.id,
    members: byId.get(d.id)?.members ?? 0,
    points: byId.get(d.id)?.points ?? 0,
  })).toSorted((a, b) => b.points - a.points || b.members - a.members);

  let myDojoId: DojoId | null = null;
  let chestClaimed = false;
  if (userId) {
    const meRes = await db.execute(sql`
      SELECT dojo_id, clock_timestamp() AS _fresh
      FROM public.card_warriors_dojo_members
      WHERE user_id = ${userId}
      LIMIT 1
    `);
    const meRow = rowsOf<{ dojo_id: string }>(meRes)[0];
    if (meRow && isDojoId(meRow.dojo_id)) myDojoId = meRow.dojo_id;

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
  return { weekKey, myDojoId, chestClaimed, leaderDojoId, rankings };
}

export async function joinDojo(
  actor: CwActor,
  dojoId: string,
): Promise<{ ok: true; status: DojoStatusView } | { ok: false; error: string }> {
  if (!isDojoId(dojoId)) return { ok: false, error: "invalid_dojo" };
  await ensureDojoTable();
  await db.execute(sql`
    INSERT INTO public.card_warriors_dojo_members (user_id, dojo_id, joined_at)
    VALUES (${actor.userId}, ${dojoId}, CURRENT_TIMESTAMP)
    ON CONFLICT (user_id) DO UPDATE
      SET dojo_id = EXCLUDED.dojo_id, joined_at = CURRENT_TIMESTAMP
  `);
  const status = await getDojoStatus(actor.userId);
  return { ok: true, status };
}

export async function claimWeeklyDojoChest(
  actor: CwActor,
): Promise<{ ok: true; zeni: number; shards: number } | { ok: false; error: string }> {
  await ensureDojoTable();
  const status = await getDojoStatus(actor.userId);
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
  await creditMemberZeni(actor.userId, actor.discordId, zeniReward, `cw_dojo_chest_${weekKey}`);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = COALESCE(ki_shards, 0) + ${shardsReward}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  return { ok: true, zeni: zeniReward, shards: shardsReward };
}
