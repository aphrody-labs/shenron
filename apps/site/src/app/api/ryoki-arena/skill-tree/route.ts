// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, applySkillTreeAction } from "@/lib/ryoki-arena/db-core";
import type {
  PassiveSkillId,
  SkillSlotId,
  UnlockableWeaponId,
  WeaponId,
} from "@/lib/ryoki-arena/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      action?: "unlock_tree" | "upgrade" | "equip_weapon" | "upgrade_passive" | "evolve_character";
      slot?: SkillSlotId;
      weaponId?: WeaponId;
      passiveId?: PassiveSkillId;
    };

    let result;
    if (body.action === "unlock_tree") {
      result = await applySkillTreeAction(actor, { action: "unlock_tree" });
    } else if (body.action === "evolve_character") {
      result = await applySkillTreeAction(actor, { action: "evolve_character" });
    } else if (body.action === "upgrade_passive" && body.passiveId) {
      result = await applySkillTreeAction(actor, {
        action: "upgrade_passive",
        passiveId: body.passiveId,
      });
    } else if (body.action === "equip_weapon" && body.weaponId) {
      result = await applySkillTreeAction(actor, {
        action: "equip_weapon",
        weaponId: body.weaponId,
      });
    } else if (body.action === "upgrade" && body.slot) {
      result = await applySkillTreeAction(actor, {
        action: "upgrade",
        slot: body.slot,
        weaponId:
          body.weaponId && body.weaponId !== "none"
            ? (body.weaponId as UnlockableWeaponId)
            : undefined,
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
      { ok: true, profile: result.profile },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/skill-tree] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
