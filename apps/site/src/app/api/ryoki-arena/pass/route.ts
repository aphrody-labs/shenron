// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, applyBattlePassAction } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      action?: "upgrade_premium" | "claim_tier";
      tier?: number;
      track?: "free" | "premium";
    };

    let result;
    if (body.action === "upgrade_premium") {
      result = await applyBattlePassAction(actor, { action: "upgrade_premium" });
    } else if (
      body.action === "claim_tier" &&
      typeof body.tier === "number" &&
      (body.track === "free" || body.track === "premium")
    ) {
      result = await applyBattlePassAction(actor, {
        action: "claim_tier",
        tier: Math.floor(body.tier),
        track: body.track,
      });
    } else {
      return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
    }

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status, headers: { "cache-control": "no-store" } },
      );
    }
    return NextResponse.json(
      { ok: true, rewardSummary: result.rewardSummary, profile: result.profile },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/pass] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
