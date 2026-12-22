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
  listActiveMarketListings,
  listKnownMembers,
  listMemberTrades,
} from "@/lib/card-warriors/db-core";
import { listOpenPvpRooms } from "@/lib/card-warriors/db-pvp";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);

    const quotes = await getDynamicPackQuotes();
    const circulation = await getGlobalCardCirculationMap();
    const market = await listActiveMarketListings();
    const openRooms = await listOpenPvpRooms();

    if (!actor) {
      const members = await listKnownMembers();
      return NextResponse.json(
        {
          ok: true,
          authenticated: false,
          profile: null,
          inventory: { cards: [], packs: {} },
          decks: [],
          quotes,
          circulation,
          market,
          trades: [],
          members,
          openRooms,
        },
        { headers: { "cache-control": "no-store" } },
      );
    }

    const profile = await ensureMemberProfile(actor);
    const inventory = await getMemberInventory(actor.userId);
    const decks = await getMemberDecks(actor.userId);
    const trades = await listMemberTrades(actor.userId);
    const members = await listKnownMembers(actor.userId);

    return NextResponse.json(
      {
        ok: true,
        authenticated: true,
        profile,
        inventory,
        decks,
        quotes,
        circulation,
        market,
        trades,
        members,
        openRooms,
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
