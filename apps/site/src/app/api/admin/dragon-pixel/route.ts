// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { mergeArenaMaps } from "@/lib/ryoki-arena/catalog";
import {
  deleteAdminAi,
  deleteAdminMap,
  deletePromoCodeAdmin,
  getAdminBaseCosmeticIds,
  listAdminAis,
  listAdminMaps,
  listPromoCodesAdmin,
  saveAdminAi,
  saveAdminBaseCosmeticIds,
  saveAdminMap,
  togglePromoCodeAdmin,
  upsertPromoCodeAdmin,
} from "@/lib/ryoki-arena/db-core";

import {
  adminFreezeOrResetPlayer,
  cloneRealPlayerAsBoss,
  getAdminLiveConfig,
  listMatchAudit,
  saveAdminLiveConfig,
} from "@/lib/ryoki-arena/db-v10";

export const dynamic = "force-dynamic";

async function checkAdmin() {
  const session = await getCurrentUser();
  return Boolean(session?.user?.roleAdmin);
}

export async function GET() {
  if (!(await checkAdmin())) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const [baseCosmeticIds, promoCodes, mapOverrides, customAis, liveConfig, matchAudit] =
    await Promise.all([
      getAdminBaseCosmeticIds(),
      listPromoCodesAdmin(),
      listAdminMaps(),
      listAdminAis(),
      getAdminLiveConfig(),
      listMatchAudit(40),
    ]);
  return NextResponse.json({
    ok: true,
    baseCosmeticIds,
    promoCodes,
    maps: mergeArenaMaps(mapOverrides),
    customAis,
    liveConfig,
    matchAudit,
  });
}

export async function POST(request: Request) {
  if (!(await checkAdmin())) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";

  if (action === "save_base_items") {
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((x): x is string => typeof x === "string")
      : [];
    const baseCosmeticIds = await saveAdminBaseCosmeticIds(ids);
    return NextResponse.json({ ok: true, baseCosmeticIds });
  }

  if (action === "create_code") {
    const res = await upsertPromoCodeAdmin({
      code: typeof body.code === "string" ? body.code : "",
      label: typeof body.label === "string" ? body.label : "",
      rewardZeni: Number(body.rewardZeni) || 0,
      rewardSkillPoints: Number(body.rewardSkillPoints) || 0,
      rewardPassXp: Number(body.rewardPassXp) || 0,
      rewardCosmetics: Array.isArray(body.rewardCosmetics)
        ? body.rewardCosmetics.filter((x): x is string => typeof x === "string")
        : [],
      maxUses:
        body.maxUses !== null && body.maxUses !== undefined && body.maxUses !== ""
          ? Number(body.maxUses)
          : null,
      expiresAt: typeof body.expiresAt === "string" ? body.expiresAt : null,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }
    const promoCodes = await listPromoCodesAdmin();
    return NextResponse.json({ ok: true, promo: res.promo, promoCodes });
  }

  if (action === "toggle_code") {
    const code = typeof body.code === "string" ? body.code : "";
    const active = Boolean(body.active);
    await togglePromoCodeAdmin(code, active);
    const promoCodes = await listPromoCodesAdmin();
    return NextResponse.json({ ok: true, promoCodes });
  }

  if (action === "delete_code") {
    const code = typeof body.code === "string" ? body.code : "";
    await deletePromoCodeAdmin(code);
    const promoCodes = await listPromoCodesAdmin();
    return NextResponse.json({ ok: true, promoCodes });
  }

  if (action === "save_map") {
    const res = await saveAdminMap(body.map);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json(res);
  }

  if (action === "delete_map") {
    const id = typeof body.id === "string" ? body.id : "";
    const maps = await deleteAdminMap(id);
    return NextResponse.json({ ok: true, maps });
  }

  if (action === "save_ai") {
    const res = await saveAdminAi(body.ai);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json(res);
  }

  if (action === "delete_ai") {
    const id = typeof body.id === "string" ? body.id : "";
    const customAis = await deleteAdminAi(id);
    return NextResponse.json({ ok: true, customAis });
  }

  if (action === "save_live_config") {
    const liveConfig = await saveAdminLiveConfig(body.liveConfig);
    return NextResponse.json({ ok: true, liveConfig });
  }

  if (action === "freeze_player") {
    const username = typeof body.username === "string" ? body.username : "";
    const mode =
      body.mode === "unfreeze" || body.mode === "reset_zeni" ? body.mode : "freeze";
    const res = await adminFreezeOrResetPlayer(username, mode);
    if (!res.ok) return NextResponse.json(res, { status: 400 });
    return NextResponse.json({ ok: true, matchAudit: await listMatchAudit(40) });
  }

  if (action === "clone_player_as_boss") {
    const username = typeof body.username === "string" ? body.username : "";
    const cloned = await cloneRealPlayerAsBoss(username);
    if (!cloned.ok) return NextResponse.json(cloned, { status: 404 });
    const saved = await saveAdminAi(cloned.ai);
    if (!saved.ok) return NextResponse.json(saved, { status: 400 });
    return NextResponse.json({ ok: true, ai: saved.ai, ais: saved.ais });
  }

  return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
}
