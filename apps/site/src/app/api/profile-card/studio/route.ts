// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { clampCropConfig, type ProfileCardCropConfig } from "@/lib/profile-card-media";
import {
  listCardMediaCatalog,
  notifyBotProfileSync,
  purchaseInventoryItemInDb,
  readStudioStateFromDb,
  resolveCardMediaByKey,
  syncDiscordCosmeticRole,
  writeProfileCardBg,
  type StudioEquippedState,
} from "@/lib/profile-card-studio-db";

export const dynamic = "force-dynamic";

function ownsSlot(
  owned: ReadonlyArray<{ type: string; key: string }>,
  type: string,
  key: string,
): boolean {
  if (type === "card" && (key === "default" || key === "card_default")) return true;
  const bare = key.replace(/^card_/, "");
  return owned.some(
    (it) => it.type === type && (it.key === key || it.key === bare || it.key === `card_${bare}`),
  );
}

export async function GET(req: NextRequest) {
  const me = await getSessionUser();
  if (!me?.discordId) {
    return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const rawKind = sp.get("kind") ?? "all";
  const kind: "all" | "episode" | "databook" | "owned" =
    rawKind === "episode" || rawKind === "databook" || rawKind === "owned" ? rawKind : "all";
  const query = (sp.get("q") ?? "").trim().slice(0, 80);
  const limit = Math.min(80, Math.max(12, Number(sp.get("limit") ?? 48) || 48));

  const state = await readStudioStateFromDb(me.discordId);
  const ownedMediaKeys = new Set(
    state.owned.filter((it) => it.type === "card_media").map((it) => it.key),
  );
  const mediaCatalog = await listCardMediaCatalog({
    ownedKeys: ownedMediaKeys,
    kind,
    query,
    limit,
  });

  return NextResponse.json(
    {
      balance: state.balance,
      equipped: state.equipped,
      owned: state.owned,
      shopItems: state.shopItems,
      customBg: state.customBg,
      mediaCatalog,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  const me = await getSessionUser();
  if (!me?.discordId) {
    return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";

  if (action === "buy_media") {
    const mediaKey = typeof body.mediaKey === "string" ? body.mediaKey.trim() : "";
    const item = await resolveCardMediaByKey(mediaKey);
    if (!item) {
      return NextResponse.json({ error: "Image introuvable dans le catalogue" }, { status: 404 });
    }
    const result = await purchaseInventoryItemInDb({
      discordId: me.discordId,
      itemType: "card_media",
      itemKey: item.key,
      price: item.price,
      label: item.title,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.reason }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      balance: result.balance,
      mediaKey: item.key,
      item: { ...item, owned: true },
    });
  }

  if (action === "buy_shop_item") {
    const itemKey = typeof body.itemKey === "string" ? body.itemKey.trim() : "";
    if (!itemKey) {
      return NextResponse.json({ error: "Clé d'article manquante" }, { status: 400 });
    }
    const state = await readStudioStateFromDb(me.discordId);
    const shopItem = state.shopItems.find((it) => it.key === itemKey);
    if (!shopItem) {
      return NextResponse.json({ error: "Article introuvable en boutique" }, { status: 404 });
    }
    const result = await purchaseInventoryItemInDb({
      discordId: me.discordId,
      itemType: shopItem.type,
      itemKey: shopItem.key,
      price: shopItem.price,
      label: shopItem.name,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.reason }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      balance: result.balance,
      itemKey: shopItem.key,
      itemType: shopItem.type,
    });
  }

  if (action === "equip_color") {
    const colorKey =
      typeof body.colorKey === "string" && body.colorKey.trim() ? body.colorKey.trim() : null;
    const state = await readStudioStateFromDb(me.discordId);
    if (colorKey && !ownsSlot(state.owned, "color", colorKey)) {
      return NextResponse.json(
        { error: "Tu dois d'abord acheter cette couleur dans la boutique." },
        { status: 403 },
      );
    }

    const oldColorKey = state.equipped.color;
    const oldRoleId = oldColorKey
      ? (state.shopItems.find((it) => it.type === "color" && it.key === oldColorKey)?.roleId ??
        null)
      : null;
    const newRoleId = colorKey
      ? (state.shopItems.find((it) => it.type === "color" && it.key === colorKey)?.roleId ?? null)
      : null;

    await db.execute(sql`
      UPDATE bot.users
      SET equipped_color = ${colorKey}, updated_at = ${Date.now()}
      WHERE id = ${me.discordId}
    `);

    const sync = await syncDiscordCosmeticRole({
      discordId: me.discordId,
      slot: "color",
      newKey: colorKey,
      oldRoleId,
      newRoleId,
    });

    return NextResponse.json({
      ok: true,
      color: colorKey,
      discordRoleSynced: sync.synced,
      syncVia: sync.via,
    });
  }

  if (action === "save_card") {
    const state = await readStudioStateFromDb(me.discordId);
    const rawEq = (
      body.equipped && typeof body.equipped === "object" ? body.equipped : {}
    ) as Partial<StudioEquippedState>;

    const nextEq: StudioEquippedState = {
      card: typeof rawEq.card === "string" && rawEq.card.trim() ? rawEq.card.trim() : null,
      badge: typeof rawEq.badge === "string" && rawEq.badge.trim() ? rawEq.badge.trim() : null,
      title: typeof rawEq.title === "string" && rawEq.title.trim() ? rawEq.title.trim() : null,
      color: typeof rawEq.color === "string" && rawEq.color.trim() ? rawEq.color.trim() : null,
      banner: typeof rawEq.banner === "string" && rawEq.banner.trim() ? rawEq.banner.trim() : null,
    };

    const slots: Array<keyof StudioEquippedState> = ["card", "badge", "title", "color", "banner"];
    for (const slot of slots) {
      const val = nextEq[slot];
      if (val && !ownsSlot(state.owned, slot, val)) {
        return NextResponse.json(
          { error: `Tu ne possèdes pas l'objet sélectionné pour ${slot} (${val}).` },
          { status: 403 },
        );
      }
    }

    let nextBg: ProfileCardCropConfig | null = null;
    if (body.customBg && typeof body.customBg === "object") {
      const rawBg = body.customBg as Partial<ProfileCardCropConfig>;
      const mediaKey = typeof rawBg.mediaKey === "string" ? rawBg.mediaKey.trim() : "";
      if (mediaKey) {
        const isThemeBg = mediaKey.startsWith("theme:");
        const themeId = isThemeBg ? mediaKey.slice("theme:".length) : "";
        const allowedThemeBg = isThemeBg && ownsSlot(state.owned, "card", themeId);
        if (!allowedThemeBg && !ownsSlot(state.owned, "card_media", mediaKey)) {
          return NextResponse.json(
            { error: "Tu dois d'abord acheter cette image avant de l'équiper." },
            { status: 403 },
          );
        }
        const resolved = await resolveCardMediaByKey(mediaKey);
        if (!resolved) {
          return NextResponse.json({ error: "Image introuvable en base." }, { status: 404 });
        }
        const clamped = clampCropConfig(rawBg);
        nextBg = {
          mediaKey: resolved.key,
          imageUrl: resolved.imageUrl,
          title: resolved.title,
          ...clamped,
        };
      }
    }

    await db.execute(sql`
      UPDATE bot.users
      SET equipped_card = ${nextEq.card},
          equipped_badge = ${nextEq.badge},
          equipped_title = ${nextEq.title},
          equipped_color = ${nextEq.color},
          equipped_banner = ${nextEq.banner},
          updated_at = ${Date.now()}
      WHERE id = ${me.discordId}
    `);

    if ("customBg" in body) {
      await writeProfileCardBg(me.discordId, nextBg);
    }

    await notifyBotProfileSync(me.discordId, "save_card");

    let discordRoleSynced = true;
    let syncVia: "bot" | "discord-rest" | "pg-realtime" = "pg-realtime";
    for (const slot of ["color", "title", "badge"] as const) {
      if (state.equipped[slot] !== nextEq[slot]) {
        const oldRoleId = state.equipped[slot]
          ? (state.shopItems.find((it) => it.type === slot && it.key === state.equipped[slot])
              ?.roleId ?? null)
          : null;
        const newRoleId = nextEq[slot]
          ? (state.shopItems.find((it) => it.type === slot && it.key === nextEq[slot])?.roleId ??
            null)
          : null;
        const sync = await syncDiscordCosmeticRole({
          discordId: me.discordId,
          slot,
          newKey: nextEq[slot],
          oldRoleId,
          newRoleId,
        });
        if (!sync.synced) discordRoleSynced = false;
        syncVia = sync.via;
      }
    }

    return NextResponse.json({
      ok: true,
      equipped: nextEq,
      customBg: "customBg" in body ? nextBg : state.customBg,
      discordRoleSynced,
      syncVia,
    });
  }

  return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
}
