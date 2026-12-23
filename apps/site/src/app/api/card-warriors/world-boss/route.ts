// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, ensureMemberProfile } from "@/lib/card-warriors/db-core";
import {
  claimWorldBossChest,
  dealWorldBossDamage,
  getWorldBossState,
} from "@/lib/card-warriors/db-pass";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    const boss = await getWorldBossState(actor?.userId ?? null);
    return NextResponse.json({ ok: true, boss }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "boss_load_failed",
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
    await ensureMemberProfile(actor);
    const body = (await req.json().catch(() => ({}))) as { action?: "strike" | "claim" };
    if (body.action === "claim") {
      const res = await claimWorldBossChest(actor);
      return NextResponse.json(res, {
        status: res.ok ? 200 : 400,
        headers: { "cache-control": "no-store" },
      });
    }
    const res = await dealWorldBossDamage({
      actor,
      damage: 12_000,
      dailyStrikeLimit: true,
    });
    return NextResponse.json(res, {
      status: res.ok ? 200 : 400,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "boss_action_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
