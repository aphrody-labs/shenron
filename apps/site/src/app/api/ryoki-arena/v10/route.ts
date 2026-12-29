// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { COSMETIC_BY_ID } from "@/lib/ryoki-arena/catalog";
import { actorFromSession, getOrCreateProfile } from "@/lib/ryoki-arena/db-core";
import {
  buildDailyBracket,
  computeV10ActionMutations,
  createMarketListing,
  createOrJoinClan,
  createPrivateRoom,
  deleteMarketListing,
  getOrHitWorldRaid,
  getPlayerV10State,
  joinOrChatPrivateRoom,
  listClans,
  listMarketListings,
  listMatchReplays,
  recordMatchAudit,
  saveMatchReplay,
  savePlayerV10State,
} from "@/lib/ryoki-arena/db-v10";
import type { GameMode, MapId, MatchReplayInputFrame, PrivateRoomRules } from "@/lib/ryoki-arena/types";

export const dynamic = "force-dynamic";

async function applyProfileRewards(
  userId: string,
  zeniDelta: number,
  passXpDelta: number,
  skillPointsDelta: number,
  grantCosmetics: string[],
  resetLevelForPrestige?: boolean,
) {
  if (grantCosmetics.length > 0) {
    const res = await db.execute(sql`
      SELECT owned_cosmetics, clock_timestamp() AS _fresh
      FROM public.ryoki_arena_profiles WHERE user_id = ${userId} LIMIT 1
    `);
    const rows = Array.isArray(res) ? res : ((res as { rows?: unknown[] }).rows ?? []);
    const rawOwned = (rows[0] as { owned_cosmetics?: unknown } | undefined)?.owned_cosmetics;
    const list: string[] = Array.isArray(rawOwned)
      ? rawOwned.map(String)
      : typeof rawOwned === "string"
        ? (JSON.parse(rawOwned) as string[])
        : [];
    const merged = Array.from(new Set([...list, ...grantCosmetics]));
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET owned_cosmetics = ${JSON.stringify(merged)}::jsonb, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
    `);
  }
  if (zeniDelta !== 0 || passXpDelta !== 0 || skillPointsDelta !== 0 || resetLevelForPrestige) {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET
        ryoki = GREATEST(0, ryoki + ${Math.round(zeniDelta)}),
        pass_xp = pass_xp + ${Math.max(0, Math.round(passXpDelta))},
        skill_points = skill_points + ${Math.max(0, Math.round(skillPointsDelta))},
        level = CASE WHEN ${Boolean(resetLevelForPrestige)} THEN 1 ELSE level END,
        xp = CASE WHEN ${Boolean(resetLevelForPrestige)} THEN 0 ELSE xp END,
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
    `);
  }
}

export async function GET(request: Request) {
  try {
    const session = await getCurrentUser();
    const actor = actorFromSession(session);
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") ?? "hub";

    if (scope === "social") {
      const [clans, market, replays, worldRaid] = await Promise.all([
        listClans(),
        listMarketListings(),
        listMatchReplays(18),
        getOrHitWorldRaid(0),
      ]);
      const bracket = buildDailyBracket(actor?.username ?? "Guerrier", Boolean(actor), 0);
      return NextResponse.json({ ok: true, clans, market, replays, worldRaid, bracket });
    }

    const [worldRaid, replays] = await Promise.all([
      getOrHitWorldRaid(0),
      listMatchReplays(10),
    ]);
    return NextResponse.json({ ok: true, worldRaid, replays });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "v10_get_error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";
    const profile = await getOrCreateProfile(actor);
    const v10 = profile.v10 ?? (await getPlayerV10State(actor.userId));

    if (v10.frozen && action !== "save_preferences") {
      return NextResponse.json({ ok: false, error: "account_frozen" }, { status: 403 });
    }

    // Clans (#72, #73)
    if (action === "clan_create" || action === "clan_join" || action === "clan_donate" || action === "clan_war") {
      const mode =
        action === "clan_create"
          ? "create"
          : action === "clan_join"
            ? "join"
            : action === "clan_donate"
              ? "donate"
              : "war";
      if (mode === "donate") {
        const amt = Math.max(50, Math.floor(Number(body.amount) || 100));
        if (profile.zeni < amt) return NextResponse.json({ ok: false, error: "insufficient_zeni" }, { status: 400 });
        await applyProfileRewards(actor.userId, -amt, 0, 0, []);
      }
      const res = await createOrJoinClan(actor.userId, actor.username, mode, {
        tag: typeof body.tag === "string" ? body.tag : undefined,
        name: typeof body.name === "string" ? body.name : undefined,
        emblemColor: typeof body.emblemColor === "string" ? body.emblemColor : undefined,
        clanId: typeof body.clanId === "string" ? body.clanId : undefined,
        amount: Number(body.amount) || undefined,
      });
      if (!res.ok) return NextResponse.json(res, { status: 400 });
      return NextResponse.json({ ok: true, clans: res.clans, profile: await getOrCreateProfile(actor) });
    }

    // Player Market (#64)
    if (action === "market_create") {
      const itemId = String(body.itemId || "");
      if (!profile.ownedCosmetics.includes(itemId)) {
        return NextResponse.json({ ok: false, error: "not_owned" }, { status: 400 });
      }
      const res = await createMarketListing(actor.userId, actor.username, itemId, Number(body.priceZeni) || 300);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    if (action === "market_buy") {
      const listing = await deleteMarketListing(String(body.listingId || ""));
      if (!listing) return NextResponse.json({ ok: false, error: "listing_gone" }, { status: 404 });
      if (profile.zeni < listing.priceZeni) {
        await createMarketListing(listing.sellerUserId, listing.sellerName, listing.itemId, listing.priceZeni);
        return NextResponse.json({ ok: false, error: "insufficient_zeni" }, { status: 400 });
      }
      const sellerNet = Math.floor(listing.priceZeni * 0.9);
      await applyProfileRewards(actor.userId, -listing.priceZeni, 0, 0, [listing.itemId]);
      await applyProfileRewards(listing.sellerUserId, sellerNet, 0, 0, []);
      return NextResponse.json({
        ok: true,
        listings: await listMarketListings(),
        profile: await getOrCreateProfile(actor),
      });
    }
    if (action === "market_cancel") {
      await deleteMarketListing(String(body.listingId || ""), actor.userId);
      return NextResponse.json({ ok: true, listings: await listMarketListings() });
    }

    // Gift Cosmetic (#68)
    if (action === "gift_cosmetic") {
      const targetUsername = String(body.targetUsername || "").trim();
      const item = COSMETIC_BY_ID.get(String(body.itemId || ""));
      if (!item || item.rarity === "base" || !targetUsername) {
        return NextResponse.json({ ok: false, error: "invalid_gift" }, { status: 400 });
      }
      if (profile.zeni < item.price) {
        return NextResponse.json({ ok: false, error: "insufficient_zeni" }, { status: 400 });
      }
      const tRes = await db.execute(sql`
        SELECT user_id, clock_timestamp() AS _fresh
        FROM public.ryoki_arena_profiles WHERE LOWER(username) = LOWER(${targetUsername}) LIMIT 1
      `);
      const tRows = Array.isArray(tRes) ? tRes : ((tRes as { rows?: unknown[] }).rows ?? []);
      const targetId = (tRows[0] as { user_id?: string } | undefined)?.user_id;
      if (!targetId) return NextResponse.json({ ok: false, error: "recipient_not_found" }, { status: 404 });
      await applyProfileRewards(actor.userId, -item.price, 0, 0, []);
      await applyProfileRewards(targetId, 0, 0, 0, [item.id]);
      return NextResponse.json({
        ok: true,
        message: `${item.name} offert à ${targetUsername} !`,
        profile: await getOrCreateProfile(actor),
      });
    }

    // Replays (#58)
    if (action === "save_replay") {
      const rec = await saveMatchReplay({
        authorName: actor.username,
        opponentName: String(body.opponentName || "Rival"),
        mode: (body.mode as GameMode) || "pvp",
        mapId: (body.mapId as MapId) || "dojo_celeste",
        winner: body.winner === "opponent" ? "opponent" : "player",
        maxCombo: Number(body.maxCombo) || 0,
        durationSec: Number(body.durationSec) || 10,
        frames: (body.frames as MatchReplayInputFrame[]) || [],
      });
      return NextResponse.json({ ok: true, replay: rec, replays: await listMatchReplays(18) });
    }

    // Private Custom Rooms & Quick Chat (#50, #78)
    if (action === "room_create") {
      const room = await createPrivateRoom(
        actor.username,
        (body.mapId as MapId) || "dojo_celeste",
        (body.mode as GameMode) || "pvp",
        (body.rules as Partial<PrivateRoomRules>) || {},
      );
      return NextResponse.json({ ok: true, room });
    }
    if (action === "room_join" || action === "room_chat") {
      const room = await joinOrChatPrivateRoom(
        String(body.code || ""),
        actor.username,
        action === "room_chat" ? String(body.phraseId || "gg") : undefined,
      );
      if (!room) return NextResponse.json({ ok: false, error: "room_not_found" }, { status: 404 });
      return NextResponse.json({ ok: true, room });
    }

    // Shared World Raid (#46)
    if (action === "world_raid_attack") {
      const dmg = Math.max(50, Math.min(3500, Math.floor(Number(body.damage) || 400)));
      const worldRaid = await getOrHitWorldRaid(dmg);
      await applyProfileRewards(actor.userId, 90, 60, 0, []);
      return NextResponse.json({
        ok: true,
        worldRaid,
        profile: await getOrCreateProfile(actor),
      });
    }

    // Daily 8-Player Bracket (#74)
    if (action === "daily_bracket") {
      const roundsWon = Math.max(0, Math.min(3, Math.floor(Number(body.roundsWon) || 0)));
      const bracket = buildDailyBracket(actor.username, true, roundsWon);
      if (roundsWon === 3) {
        await applyProfileRewards(actor.userId, 900, 300, 0, []);
      }
      return NextResponse.json({
        ok: true,
        bracket,
        profile: await getOrCreateProfile(actor),
      });
    }

    // Standard V10 profile mutations
    const mut = computeV10ActionMutations(v10, action, body, {
      userId: actor.userId,
      username: actor.username,
      level: profile.level,
      zeni: profile.zeni,
      ownedCosmetics: Array.from(new Set([...profile.ownedCosmetics, ...profile.baseCosmeticIds])),
      discordLinked: profile.zeniLinkedToBot,
      pvpWins: profile.pvpWins,
      clanTag: profile.clanTag,
      passTier: profile.battlePass.tier,
      passMaxTier: profile.battlePass.maxTier,
    });
    if (!mut.ok || !mut.nextV10) {
      return NextResponse.json({ ok: false, error: mut.error ?? "v10_error" }, { status: 400 });
    }

    await savePlayerV10State(actor.userId, mut.nextV10);
    const liveZeniMul = profile.liveConfig?.zeniMultiplier ?? 1;
    const prestigeMul = 1 + (mut.nextV10.prestigeLevel || 0) * 0.1;
    const finalZeniDelta =
      (mut.zeniDelta ?? 0) > 0
        ? Math.round((mut.zeniDelta ?? 0) * liveZeniMul * prestigeMul)
        : (mut.zeniDelta ?? 0);

    await applyProfileRewards(
      actor.userId,
      finalZeniDelta,
      mut.passXpDelta ?? 0,
      mut.skillPointsDelta ?? 0,
      mut.grantCosmetics ?? [],
      mut.resetLevelForPrestige,
    );

    if (action === "record_mode_run") {
      const suspicious = finalZeniDelta > 5000 || (Number(body.maxCombo) || 0) > 150;
      await recordMatchAudit({
        userId: actor.userId,
        username: actor.username,
        mode: String(body.mode || "arcade"),
        result: body.won ? "win" : "loss",
        zeniDelta: finalZeniDelta,
        maxCombo: Number(body.maxCombo) || 0,
        suspicious,
        reason: suspicious ? "anomaly_threshold" : undefined,
      });
    }

    return NextResponse.json({
      ok: true,
      message: mut.message,
      profile: await getOrCreateProfile(actor),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "v10_post_error" },
      { status: 500 },
    );
  }
}
