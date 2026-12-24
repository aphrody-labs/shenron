// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  ensureMemberProfile,
  getDynamicPackQuotes,
  getGlobalCardCirculationMap,
  getMemberDecks,
  getMemberInventory,
  getPvpLeaderboard,
  listActiveMarketListings,
  listKnownMembers,
  listMemberTrades,
} from "@/lib/card-warriors/db-core";
import {
  getCurrentTenkaichiTournament,
  getMemberDailyMissions,
  listCardOverrides,
  settleExpiredAuctions,
  syncCustomCardsIntoCatalog,
} from "@/lib/card-warriors/db-extras";
import { getGameSettings } from "@/lib/card-warriors/db-settings";
import { applyGameSettingsRuntime } from "@/lib/card-warriors/game-settings-runtime";
import { buildDailyMissionsState } from "@/lib/card-warriors/economy-extras";
import { computeZeniMarketIndex, getCurrentSeasonInfo } from "@/lib/card-warriors/packs";
import { listOpenPvpRooms } from "@/lib/card-warriors/db-pvp";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);

    await settleExpiredAuctions().catch(() => {});
    const customCards = await syncCustomCardsIntoCatalog().catch(() => []);
    const cardOverrides = await listCardOverrides().catch(() => []);
    const settings = await getGameSettings(true);
    applyGameSettingsRuntime(settings);
    const season = getCurrentSeasonInfo();
    const quotes = await getDynamicPackQuotes();
    const zeniIndex = computeZeniMarketIndex(quotes);
    const circulation = await getGlobalCardCirculationMap();
    const market = await listActiveMarketListings();
    const openRooms = await listOpenPvpRooms();
    const leaderboard = await getPvpLeaderboard(50);
    const tournament = await getCurrentTenkaichiTournament();

    const publicSettings = { ...settings, discordWebhookUrl: "" };
    if (!actor) {
      const members = await listKnownMembers();
      return NextResponse.json(
        {
          ok: true,
          authenticated: false,
          isAdmin: false,
          profile: null,
          inventory: { cards: [], packs: {} },
          decks: [],
          customCards,
          cardOverrides,
          settings: publicSettings,
          season,
          quotes,
          zeniIndex,
          circulation,
          market,
          trades: [],
          members,
          openRooms,
          leaderboard,
          missions: buildDailyMissionsState(null),
          tournament,
        },
        { headers: { "cache-control": "no-store" } },
      );
    }

    const isAdmin = session?.user?.roleAdmin === true;
    const rawProfile = await ensureMemberProfile(actor);
    const profile = isAdmin ? { ...rawProfile, pvpCooldownUntil: null } : rawProfile;
    const inventory = await getMemberInventory(actor.userId);
    const decks = await getMemberDecks(actor.userId);
    const trades = await listMemberTrades(actor.userId);
    const members = await listKnownMembers(actor.userId);
    const missions = await getMemberDailyMissions(actor.userId);

    return NextResponse.json(
      {
        ok: true,
        authenticated: true,
        isAdmin,
        profile,
        inventory,
        decks,
        customCards,
        cardOverrides,
        settings: isAdmin ? settings : publicSettings,
        season,
        quotes,
        zeniIndex,
        circulation,
        market,
        trades,
        members,
        openRooms,
        leaderboard,
        missions,
        tournament,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "state_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
