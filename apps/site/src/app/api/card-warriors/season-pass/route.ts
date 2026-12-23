// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import {
  claimMonthlyLeagueChest,
  claimSeasonPassTier,
  getMemberSeasonPass,
  purchaseSeasonPass,
} from "@/lib/card-warriors/db-pass";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    const pass = await getMemberSeasonPass(actor);
    return NextResponse.json({ ok: true, pass }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "pass_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    const body = (await req.json().catch(() => ({}))) as {
      action?: "buy" | "gift" | "claim" | "claim_league";
      recipientUserId?: string;
      track?: "free" | "premium";
      tier?: number;
    };
    if (body.action === "buy" || body.action === "gift") {
      const res = await purchaseSeasonPass({
        buyer: actor,
        recipientUserId: body.action === "gift" ? body.recipientUserId : undefined,
      });
      return NextResponse.json(res, {
        status: res.ok ? 200 : 400,
        headers: { "cache-control": "no-store" },
      });
    }
    if (body.action === "claim") {
      const track = body.track === "premium" ? "premium" : "free";
      const tier = Math.trunc(Number(body.tier) || 0);
      const res = await claimSeasonPassTier({ actor, track, tier });
      return NextResponse.json(res, {
        status: res.ok ? 200 : 400,
        headers: { "cache-control": "no-store" },
      });
    }
    if (body.action === "claim_league") {
      const res = await claimMonthlyLeagueChest(actor);
      return NextResponse.json(res, {
        status: res.ok ? 200 : 400,
        headers: { "cache-control": "no-store" },
      });
    }
    return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "pass_action_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
