// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  claimSeenMilestoneReward,
  ensureMemberProfile,
  markMemberCardsSeen,
} from "@/lib/card-warriors/db-core";
import { syncCustomCardsIntoCatalog } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      action?: "mark" | "claim_milestone";
      milestoneCount?: number;
      cardIds?: unknown;
    };
    if (body.action === "claim_milestone") {
      const count = Math.trunc(Number(body.milestoneCount) || 0);
      const res = await claimSeenMilestoneReward(actor, count);
      return NextResponse.json(res, {
        status: res.ok ? 200 : 400,
        headers: { "cache-control": "no-store" },
      });
    }
    const rawIds = Array.isArray(body.cardIds) ? body.cardIds : [];
    const cardIds = rawIds
      .map((x) => Math.trunc(Number(x)))
      .filter((x) => Number.isFinite(x) && x > 0);
    if (cardIds.length === 0) {
      return NextResponse.json({ ok: true, seenCardIds: [] }, { status: 200 });
    }
    await ensureMemberProfile(actor);
    await syncCustomCardsIntoCatalog().catch(() => {});
    const seenCardIds = await markMemberCardsSeen(actor.userId, cardIds);
    return NextResponse.json(
      { ok: true, seenCardIds },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "seen_persist_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
