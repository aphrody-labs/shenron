// SPDX-License-Identifier: Apache-2.0

import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { dragonCrystalProfiles } from "@/db/schema";
import { env } from "@/lib/env";
import { PVP_PARTICIPATION_REWARD, PVP_WIN_REWARD } from "@/app/games/dragon-pixel/arena/economy";

const ResultSchema = z.object({
  winnerDiscordId: z.string().min(1),
  loserDiscordId: z.string().min(1),
  completed: z.boolean().default(true),
});

function verifyBearer(authHeader: string | null, secret: string): boolean {
  if (!authHeader?.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authHeader.slice(7).trim());
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}

export async function POST(request: Request) {
  const secret = env.ARENA_WS_SECRET ?? env.BETTER_AUTH_SECRET;
  if (!verifyBearer(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ResultSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const { winnerDiscordId, loserDiscordId, completed } = parsed.data;

  await db
    .update(dragonCrystalProfiles)
    .set({
      zenis: sql`${dragonCrystalProfiles.zenis} + ${PVP_WIN_REWARD}`,
      pvpWins: sql`${dragonCrystalProfiles.pvpWins} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(dragonCrystalProfiles.discordId, winnerDiscordId));

  await db
    .update(dragonCrystalProfiles)
    .set({
      zenis: completed
        ? sql`${dragonCrystalProfiles.zenis} + ${PVP_PARTICIPATION_REWARD}`
        : dragonCrystalProfiles.zenis,
      pvpLosses: sql`${dragonCrystalProfiles.pvpLosses} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(dragonCrystalProfiles.discordId, loserDiscordId));

  return NextResponse.json({
    ok: true,
    winnerReward: PVP_WIN_REWARD,
    loserReward: completed ? PVP_PARTICIPATION_REWARD : 0,
  });
}
