// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  creditMemberZeni,
  resolveDiscordIdForUser,
} from "@/lib/card-warriors/db-core";
import {
  getCurrentTenkaichiTournament,
  joinTenkaichiTournament,
} from "@/lib/card-warriors/db-extras";
import { sendCardWarriorsDiscordAnnouncement } from "@/lib/card-warriors/discord-webhook";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const tournament = await getCurrentTenkaichiTournament();
  return NextResponse.json({ ok: true, tournament }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    action?: "join" | "advance";
    matchIndex?: number;
    winnerId?: string;
  };

  if (body.action === "advance") {
    if (session?.user?.roleAdmin !== true) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }
    const cur = await getCurrentTenkaichiTournament();
    const mIdx = Math.trunc(Number(body.matchIndex ?? -1));
    const slot = cur.bracket[mIdx];
    const winner = cur.entrants.find((e) => e.userId === body.winnerId);
    if (!slot || !winner) {
      return NextResponse.json({ ok: false, error: "invalid_match_or_winner" }, { status: 400 });
    }
    const nextBracket = cur.bracket.map((b, i) =>
      i === mIdx ? { ...b, winnerId: winner.userId, status: "done" as const } : b,
    );
    const isFinal = mIdx === cur.bracket.length - 1;
    await db.execute(sql`
      UPDATE public.card_warriors_tournaments
      SET bracket = ${JSON.stringify(nextBracket)}::jsonb,
          status = ${isFinal ? "finished" : "running"},
          champion_id = ${isFinal ? winner.userId : cur.championId},
          champion_name = ${isFinal ? winner.username : cur.championName},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${cur.id}
    `);
    if (isFinal) {
      const discordId = await resolveDiscordIdForUser(winner.userId);
      await creditMemberZeni(winner.userId, discordId, cur.prizePoolZeni, `tenkaichi:${cur.id}`);
      void sendCardWarriorsDiscordAnnouncement({
        title: "Champion Tenkaichi couronné",
        description: `${winner.username} remporte le Tournoi Tenkaichi et la cagnotte de ${cur.prizePoolZeni} Zénis.`,
        color: 0xfacc15,
      });
    }
    return NextResponse.json({ ok: true, tournament: await getCurrentTenkaichiTournament() });
  }

  const res = await joinTenkaichiTournament(actor);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
