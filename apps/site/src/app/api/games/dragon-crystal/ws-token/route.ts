// SPDX-License-Identifier: Apache-2.0

import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { dragonCrystalProfiles } from "@/db/schema";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const session = await getCurrentUser();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({
      equippedId: dragonCrystalProfiles.equippedId,
      pvpWins: dragonCrystalProfiles.pvpWins,
    })
    .from(dragonCrystalProfiles)
    .where(eq(dragonCrystalProfiles.discordId, session.user.discordId))
    .limit(1);

  const payload = {
    discordId: session.user.discordId,
    username: session.user.username,
    avatar: session.user.avatar,
    equippedId: rows[0]?.equippedId ?? "goku_base",
    pvpWins: rows[0]?.pvpWins ?? 0,
    exp: Date.now() + 10 * 60_000,
  };

  const secret = env.ARENA_WS_SECRET ?? env.BETTER_AUTH_SECRET;
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(encoded).digest("base64url");

  return NextResponse.json({
    token: `${encoded}.${sig}`,
    user: payload,
  });
}
