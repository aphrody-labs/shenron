// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { incrementDailyMissionProgress } from "@/lib/card-warriors/db-extras";
import { claimSoloMatchNonce, recordSoloMatchResult } from "@/lib/card-warriors/db-pvp";
import {
  checkSoloMinDuration,
  signSoloToken,
  verifySoloToken,
} from "@/lib/card-warriors/pvp-guard";

export const dynamic = "force-dynamic";

const VALID_TIERS = new Set(["easy", "medium", "hard", "hardcore", "majin_buu", "goku_eogt"]);

function soloSigningSecret(): string {
  const fromEnv =
    process.env.BETTER_AUTH_SECRET?.trim() || process.env.SHENRON_API_TOKEN?.trim() || "";
  return fromEnv.length >= 16 ? fromEnv : "shenron-card-warriors-solo-fallback-secret-v1";
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "start" | "finish";
    level?: number;
    trainingTier?: string;
    token?: string;
    won?: boolean;
  };

  if (body.action === "start") {
    const trainingTier =
      typeof body.trainingTier === "string" && VALID_TIERS.has(body.trainingTier)
        ? body.trainingTier
        : undefined;
    const level = trainingTier
      ? undefined
      : Math.max(1, Math.min(8, Math.trunc(Number(body.level) || 1)));
    const token = await signSoloToken(
      { uid: actor.userId, level, tier: trainingTier },
      soloSigningSecret(),
    );
    return NextResponse.json(
      { ok: true, token },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  }

  // Default / "finish": require a valid signed solo match token to stop reward farming
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const verified = await verifySoloToken(token, soloSigningSecret(), { uid: actor.userId });
  if (!verified.ok) {
    return NextResponse.json({ ok: false, error: verified.error }, { status: 400 });
  }

  const won = Boolean(body.won);
  // Allow faster clears for level 1 guided tutorial; enforce 40s min on all other wins
  const isTutorial = verified.payload.tier === undefined && verified.payload.level === 1;
  if (!isTutorial) {
    const dur = checkSoloMinDuration(verified.payload, won);
    if (!dur.ok) {
      return NextResponse.json({ ok: false, error: dur.error }, { status: 400 });
    }
  }

  const claimed = await claimSoloMatchNonce(actor.userId, verified.payload.nonce);
  if (!claimed) {
    return NextResponse.json({ ok: false, error: "solo_token_already_used" }, { status: 409 });
  }

  const res = await recordSoloMatchResult({
    actor,
    level: verified.payload.tier ? undefined : (verified.payload.level ?? 1),
    trainingTier: verified.payload.tier,
    won,
  });
  if (won) {
    await incrementDailyMissionProgress(actor.userId, "battles_won", 1).catch(() => {});
  }
  return NextResponse.json(res, { status: 200, headers: { "cache-control": "no-store" } });
}
