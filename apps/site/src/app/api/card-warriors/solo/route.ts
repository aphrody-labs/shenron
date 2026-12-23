// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { AI_CAMPAIGN_LEVELS } from "@/lib/card-warriors/campaign";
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
  try {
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
      opponentName?: string;
      deckName?: string;
      turns?: number;
      events?: unknown[];
    };

    if (body.action === "start") {
      const trainingTier =
        typeof body.trainingTier === "string" && VALID_TIERS.has(body.trainingTier)
          ? body.trainingTier
          : undefined;
      // Campaign has 100 levels — never clamp below AI_CAMPAIGN_LEVELS.length.
      const level = trainingTier
        ? undefined
        : Math.max(1, Math.min(AI_CAMPAIGN_LEVELS.length, Math.trunc(Number(body.level) || 1)));
      const token = await signSoloToken(
        { uid: actor.userId, level, tier: trainingTier },
        soloSigningSecret(),
      );
      return NextResponse.json(
        { ok: true, token, level: level ?? null },
        { status: 200, headers: { "cache-control": "no-store" } },
      );
    }

    // Default / "finish": require a valid signed solo match token to stop forged wins
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const verified = await verifySoloToken(token, soloSigningSecret(), { uid: actor.userId });
    if (!verified.ok) {
      return NextResponse.json({ ok: false, error: verified.error }, { status: 400 });
    }

    const won = Boolean(body.won);
    const isTutorial = verified.payload.tier === undefined && verified.payload.level === 1;
    // Anti-farming speed guard still skips currency/XP payouts on ultra-fast wins,
    // while legitimately saving campaign level clearance so progression is never lost.
    const dur = isTutorial ? { ok: true as const } : checkSoloMinDuration(verified.payload, won);

    const claimed = await claimSoloMatchNonce(actor.userId, verified.payload.nonce);
    if (!claimed) {
      return NextResponse.json({ ok: false, error: "solo_token_already_used" }, { status: 409 });
    }

    const safeLevel = verified.payload.tier
      ? undefined
      : Math.max(
          1,
          Math.min(AI_CAMPAIGN_LEVELS.length, Math.trunc(Number(verified.payload.level) || 1)),
        );

    const res = await recordSoloMatchResult({
      actor,
      level: safeLevel,
      trainingTier: verified.payload.tier,
      won,
      skipRewards: !isTutorial && !dur.ok,
      opponentName: typeof body.opponentName === "string" ? body.opponentName : undefined,
      deckName: typeof body.deckName === "string" ? body.deckName : undefined,
      turns: typeof body.turns === "number" ? body.turns : undefined,
      events: Array.isArray(body.events) ? (body.events as never[]) : undefined,
    });
    if (won && dur.ok) {
      await incrementDailyMissionProgress(actor.userId, "battles_won", 1).catch(() => {});
    }
    return NextResponse.json(res, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "solo_persist_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
