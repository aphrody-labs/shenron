// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, buyCosmeticOrSkillPoint } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      kind?: "cosmetic" | "skill_point" | "daily_offer";
      itemId?: string;
      offerId?: string;
    };
    const result =
      body.kind === "skill_point"
        ? await buyCosmeticOrSkillPoint(actor, { kind: "skill_point" })
        : body.kind === "daily_offer"
          ? await buyCosmeticOrSkillPoint(actor, {
              kind: "daily_offer",
              offerId: String(body.offerId ?? ""),
            })
          : await buyCosmeticOrSkillPoint(actor, {
              kind: "cosmetic",
              itemId: String(body.itemId ?? ""),
            });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status, headers: { "cache-control": "no-store" } },
      );
    }
    return NextResponse.json(
      { ok: true, profile: result.profile },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/shop/buy] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
