// SPDX-License-Identifier: Apache-2.0

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { dragonCrystalProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";
import { CHARACTER_MAP } from "@/app/games/dragon-pixel/arena/sprite-loader";
import {
  calcSoloReward,
  MAX_LOCAL_MERGE_ZENIS,
  STARTER_CHARACTER_IDS,
} from "@/app/games/dragon-pixel/arena/economy";

const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("merge_local"),
    localZenis: z.number().int().min(0).max(1_000_000),
    localUnlocked: z.array(z.string()).max(32),
  }),
  z.object({
    action: z.literal("claim_solo_win"),
    opponentId: z.string().min(1),
    difficulty: z.enum(["easy", "normal", "hard"]),
    wave: z.number().int().min(1).max(100).optional(),
  }),
  z.object({
    action: z.literal("buy_character"),
    characterId: z.string().min(1),
  }),
  z.object({
    action: z.literal("equip_character"),
    characterId: z.string().min(1),
  }),
]);

async function getOrCreateProfile(discordId: string, username: string, avatar: string | null) {
  const existing = await db
    .select()
    .from(dragonCrystalProfiles)
    .where(eq(dragonCrystalProfiles.discordId, discordId))
    .limit(1);

  if (existing[0]) return existing[0];

  const inserted = await db
    .insert(dragonCrystalProfiles)
    .values({
      discordId,
      username,
      avatar,
      zenis: 0,
      unlockedIds: [...STARTER_CHARACTER_IDS],
      equippedId: STARTER_CHARACTER_IDS[0],
    })
    .returning();

  return inserted[0]!;
}

export async function GET() {
  const session = await getCurrentUser();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const profile = await getOrCreateProfile(
    session.user.discordId,
    session.user.username,
    session.user.avatar,
  );

  return NextResponse.json({
    discordId: profile.discordId,
    username: profile.username,
    avatar: profile.avatar,
    zenis: profile.zenis,
    unlockedIds: profile.unlockedIds,
    equippedId: profile.equippedId,
    pvpWins: profile.pvpWins,
    pvpLosses: profile.pvpLosses,
    soloWins: profile.soloWins,
    localMerged: profile.localMerged,
  });
}

export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const profile = await getOrCreateProfile(
    session.user.discordId,
    session.user.username,
    session.user.avatar,
  );

  const data = parsed.data;

  if (data.action === "merge_local") {
    if (profile.localMerged) {
      return NextResponse.json({ profile, merged: false });
    }
    const validUnlocked = data.localUnlocked.filter((id) => id in CHARACTER_MAP);
    const mergedSet = new Set([...STARTER_CHARACTER_IDS, ...profile.unlockedIds, ...validUnlocked]);
    const cappedZenis = Math.min(MAX_LOCAL_MERGE_ZENIS, Math.max(0, data.localZenis));
    const [updated] = await db
      .update(dragonCrystalProfiles)
      .set({
        zenis: profile.zenis + cappedZenis,
        unlockedIds: [...mergedSet],
        localMerged: true,
        updatedAt: new Date(),
      })
      .where(eq(dragonCrystalProfiles.id, profile.id))
      .returning();

    return NextResponse.json({ profile: updated, merged: true });
  }

  if (data.action === "claim_solo_win") {
    if (!(data.opponentId in CHARACTER_MAP)) {
      return NextResponse.json({ error: "unknown_opponent" }, { status: 400 });
    }
    const reward = calcSoloReward(data.opponentId, data.difficulty, data.wave ?? 1);
    const [updated] = await db
      .update(dragonCrystalProfiles)
      .set({
        zenis: profile.zenis + reward,
        soloWins: profile.soloWins + 1,
        updatedAt: new Date(),
      })
      .where(eq(dragonCrystalProfiles.id, profile.id))
      .returning();

    return NextResponse.json({ profile: updated, reward });
  }

  if (data.action === "buy_character") {
    const char = CHARACTER_MAP[data.characterId];
    if (!char) {
      return NextResponse.json({ error: "unknown_character" }, { status: 400 });
    }
    if (profile.unlockedIds.includes(char.id)) {
      return NextResponse.json({ error: "already_unlocked" }, { status: 409 });
    }
    if (profile.zenis < char.price) {
      return NextResponse.json({ error: "insufficient_zenis" }, { status: 400 });
    }
    const [updated] = await db
      .update(dragonCrystalProfiles)
      .set({
        zenis: profile.zenis - char.price,
        unlockedIds: [...profile.unlockedIds, char.id],
        equippedId: char.id,
        updatedAt: new Date(),
      })
      .where(eq(dragonCrystalProfiles.id, profile.id))
      .returning();

    return NextResponse.json({ profile: updated });
  }

  // equip_character
  if (!profile.unlockedIds.includes(data.characterId)) {
    return NextResponse.json({ error: "not_unlocked" }, { status: 403 });
  }
  const [updated] = await db
    .update(dragonCrystalProfiles)
    .set({
      equippedId: data.characterId,
      updatedAt: new Date(),
    })
    .where(eq(dragonCrystalProfiles.id, profile.id))
    .returning();

  return NextResponse.json({ profile: updated });
}
