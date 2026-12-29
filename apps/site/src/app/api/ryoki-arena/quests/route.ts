// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, claimDailyQuest } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { questId?: string };
    const result = await claimDailyQuest(actor, String(body.questId ?? ""));
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status, headers: { "cache-control": "no-store" } },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        rewardZeni: result.rewardZeni,
        rewardPassXp: result.rewardPassXp,
        rewardSummary: result.rewardSummary,
        profile: result.profile,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/quests] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
