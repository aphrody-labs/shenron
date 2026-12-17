// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  CANON_CARD_QUOTES,
  clampCropConfig,
  enforcePaidShopPrice,
  sanitizeCardStyle,
  type ProfileCardCropConfig,
  type ProfileCardPreset,
  type ProfileCardStyleConfig,
} from "@/lib/profile-card-media";
import { isShopItemAvailableToday } from "@/lib/shop-daily-rotation";
import {
  ensureBotUserRow,
  ensureCuratedShopItemInDb,
  listCardMediaCatalog,
  notifyBotProfileSync,
  purchaseInventoryItemInDb,
  readStudioStateFromDb,
  resolveCardMediaByKey,
  syncDiscordCosmeticRole,
  writeProfileCardPrefs,
  type StudioEquippedState,
} from "@/lib/profile-card-studio-db";

export const dynamic = "force-dynamic";

function ownsSlot(
  owned: ReadonlyArray<{ type: string; key: string }>,
  type: string,
  key: string,
): boolean {
  if (type === "card" && (key === "default" || key === "card_default")) return true;
  if (type === "quote") {
    const bare = key.replace(/^quote_/, "");
    return owned.some(
      (it) =>
        it.type === "quote" && (it.key === key || it.key === bare || it.key === `quote_${bare}`),
    );
  }
  const bare = key.replace(/^card_/, "");
  return owned.some(
    (it) => it.type === type && (it.key === key || it.key === bare || it.key === `card_${bare}`),
  );
}

const VALID_SLOTS = new Set<keyof StudioEquippedState | "quote">([
  "card",
  "badge",
  "title",
  "color",
  "banner",
  "quote",
]);

export async function GET(req: NextRequest) {
  const me = await getSessionUser();
  if (!me?.discordId) {
    return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const rawKind = sp.get("kind") ?? "all";
  const kind: "all" | "episode" | "databook" | "manga" | "owned" =
    rawKind === "episode" || rawKind === "databook" || rawKind === "manga" || rawKind === "owned"
      ? rawKind
      : "all";
  const series = (sp.get("series") ?? "").trim().slice(0, 24);
  const query = (sp.get("q") ?? "").trim().slice(0, 80);
  const limit = Math.min(120, Math.max(12, Number(sp.get("limit") ?? 48) || 48));
  const offset = Math.max(0, Number(sp.get("offset") ?? 0) || 0);

  const state = await readStudioStateFromDb(me.discordId);
  const ownedMediaKeys = new Set(
    state.owned.filter((it) => it.type === "card_media").map((it) => it.key),
  );
  const mediaCatalog = await listCardMediaCatalog({
    ownedKeys: ownedMediaKeys,
    kind,
    series,
    query,
    limit,
    offset,
  });

  return NextResponse.json(
    {
      balance: state.balance,
      equipped: state.equipped,
      owned: state.owned,
      shopItems: state.shopItems,
      customBg: state.customBg,
      style: state.style,
      presets: state.presets,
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
    await notifyBotProfileSync(me.discordId, "buy_media");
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
    if (!isShopItemAvailableToday(shopItem.key, state.shopItems)) {
      return NextResponse.json(
        {
          error:
            "Cet article n'est pas en vente aujourd'hui — reviens à la prochaine rotation quotidienne !",
        },
        { status: 403 },
      );
    }
    const paidPrice = enforcePaidShopPrice(shopItem.price, shopItem.type);
    await ensureCuratedShopItemInDb({ ...shopItem, price: paidPrice });
    const result = await purchaseInventoryItemInDb({
      discordId: me.discordId,
      itemType: shopItem.type,
      itemKey: shopItem.key,
      price: paidPrice,
      label: shopItem.name,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.reason }, { status: result.status });
    }
    await notifyBotProfileSync(me.discordId, `buy:${shopItem.type}`);
    return NextResponse.json({
      ok: true,
      balance: result.balance,
      itemKey: shopItem.key,
      itemType: shopItem.type,
    });
  }

  if (action === "equip_color" || action === "equip_slot" || action === "unequip_slot") {
    const slot: keyof StudioEquippedState | "quote" =
      action === "equip_color"
        ? "color"
        : typeof body.type === "string" &&
            VALID_SLOTS.has(body.type as keyof StudioEquippedState | "quote")
          ? (body.type as keyof StudioEquippedState | "quote")
          : "color";
    const newVal =
      action === "unequip_slot"
        ? null
        : action === "equip_color"
          ? typeof body.colorKey === "string" && body.colorKey.trim()
            ? body.colorKey.trim()
            : null
          : typeof body.key === "string" && body.key.trim()
            ? body.key.trim()
            : null;

    const state = await readStudioStateFromDb(me.discordId);
    if (newVal && !ownsSlot(state.owned, slot, newVal)) {
      return NextResponse.json(
        { error: "Tu dois d'abord acheter cet article dans la boutique." },
        { status: 403 },
      );
    }

    if (slot === "quote") {
      const normalizedQuoteId = newVal
        ? (CANON_CARD_QUOTES.find((q) => q.key === newVal || q.id === newVal)?.id ?? null)
        : null;
      if (newVal && !normalizedQuoteId) {
        return NextResponse.json({ error: "Citation inconnue." }, { status: 404 });
      }
      const nextStyle = sanitizeCardStyle({ ...state.style, quoteId: normalizedQuoteId });
      await writeProfileCardPrefs(me.discordId, { style: nextStyle });
      await notifyBotProfileSync(me.discordId, "equip:quote");
      return NextResponse.json({
        ok: true,
        slot: "quote",
        value: normalizedQuoteId ? `quote_${normalizedQuoteId}` : null,
        style: nextStyle,
      });
    }

    await ensureBotUserRow(me.discordId, me.user?.username ?? null);

    const oldVal = state.equipped[slot];
    if (slot === "card") {
      await db.execute(
        sql`UPDATE bot.users SET equipped_card = ${newVal}, equipped_banner = ${newVal ? null : state.equipped.banner}, updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint) WHERE id = ${me.discordId}`,
      );
      if (newVal) await writeProfileCardPrefs(me.discordId, { customBg: null });
    } else if (slot === "badge") {
      await db.execute(
        sql`UPDATE bot.users SET equipped_badge = ${newVal}, updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint) WHERE id = ${me.discordId}`,
      );
    } else if (slot === "title") {
      await db.execute(
        sql`UPDATE bot.users SET equipped_title = ${newVal}, updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint) WHERE id = ${me.discordId}`,
      );
    } else if (slot === "color") {
      await db.execute(
        sql`UPDATE bot.users SET equipped_color = ${newVal}, updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint) WHERE id = ${me.discordId}`,
      );
    } else if (slot === "banner") {
      await db.execute(
        sql`UPDATE bot.users SET equipped_banner = ${newVal}, equipped_card = ${newVal ? null : state.equipped.card}, updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint) WHERE id = ${me.discordId}`,
      );
      if (newVal) await writeProfileCardPrefs(me.discordId, { customBg: null });
    }

    let discordRoleSynced = true;
    let syncVia: "bot" | "discord-rest" | "pg-realtime" = "pg-realtime";
    if (slot === "color" || slot === "title" || slot === "badge") {
      const oldRoleId = oldVal
        ? (state.shopItems.find((it) => it.type === slot && it.key === oldVal)?.roleId ?? null)
        : null;
      const newRoleId = newVal
        ? (state.shopItems.find((it) => it.type === slot && it.key === newVal)?.roleId ?? null)
        : null;
      const sync = await syncDiscordCosmeticRole({
        discordId: me.discordId,
        slot,
        newKey: newVal,
        oldRoleId,
        newRoleId,
      });
      discordRoleSynced = sync.synced;
      syncVia = sync.via;
    } else {
      await notifyBotProfileSync(me.discordId, `equip:${slot}`);
    }

    return NextResponse.json({
      ok: true,
      slot,
      value: newVal,
      color: slot === "color" ? newVal : state.equipped.color,
      discordRoleSynced,
      syncVia,
    });
  }

  if (action === "save_preset") {
    const slotNum = Number(body.slot);
    if (slotNum !== 1 && slotNum !== 2 && slotNum !== 3) {
      return NextResponse.json({ error: "Emplacement de préset invalide (1-3)." }, { status: 400 });
    }
    const state = await readStudioStateFromDb(me.discordId);
    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, 28)
        : `Préset ${slotNum}`;
    const rawEq = (
      body.equipped && typeof body.equipped === "object" ? body.equipped : state.equipped
    ) as Partial<StudioEquippedState>;
    const style = sanitizeCardStyle(
      body.style && typeof body.style === "object"
        ? (body.style as Partial<ProfileCardStyleConfig>)
        : state.style,
    );
    const customBg =
      body.customBg && typeof body.customBg === "object"
        ? (body.customBg as ProfileCardCropConfig)
        : null;

    const preset: ProfileCardPreset = {
      slot: slotNum,
      name,
      updatedAt: Date.now(),
      equipped: {
        card: rawEq.card ?? null,
        badge: rawEq.badge ?? null,
        color: rawEq.color ?? null,
        title: rawEq.title ?? null,
        banner: rawEq.banner ?? null,
      },
      customBg,
      style,
    };

    const nextPresets = [...state.presets.filter((p) => p.slot !== slotNum), preset].toSorted(
      (a, b) => a.slot - b.slot,
    );

    await writeProfileCardPrefs(me.discordId, { presets: nextPresets });
    return NextResponse.json({ ok: true, presets: nextPresets });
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
        const isBannerBg = mediaKey.startsWith("banner:");
        const themeId = isThemeBg ? mediaKey.slice("theme:".length) : "";
        const bannerKey = isBannerBg ? mediaKey.slice("banner:".length) : "";
        const allowedThemeBg = isThemeBg && ownsSlot(state.owned, "card", themeId);
        const allowedBannerBg = isBannerBg && ownsSlot(state.owned, "banner", bannerKey);
        if (!allowedThemeBg && !allowedBannerBg && !ownsSlot(state.owned, "card_media", mediaKey)) {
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

    // Règle d'unicité du fond de carte : un seul fond actif par carte (thème OU bannière OU épisode/databook/manga).
    if (nextBg) {
      if (nextBg.mediaKey.startsWith("theme:")) {
        const tid = nextBg.mediaKey.slice("theme:".length);
        nextEq.card = tid === "default" ? null : tid;
        nextEq.banner = null;
      } else if (nextBg.mediaKey.startsWith("banner:")) {
        nextEq.banner = nextBg.mediaKey.slice("banner:".length);
        nextEq.card = null;
      } else {
        nextEq.card = null;
        nextEq.banner = null;
      }
    } else if (nextEq.banner) {
      nextEq.card = null;
    }

    const nextStyle =
      body.style && typeof body.style === "object"
        ? sanitizeCardStyle(body.style as Partial<ProfileCardStyleConfig>)
        : undefined;

    // Paid quotes enforcement: a newly chosen quote must be owned in inventory
    // (grandfathers an already-saved quote if the member did not change it).
    if (
      nextStyle?.quoteId &&
      nextStyle.quoteId !== state.style.quoteId &&
      !ownsSlot(state.owned, "quote", nextStyle.quoteId)
    ) {
      return NextResponse.json(
        { error: "Tu dois d'abord acheter cette citation dans la boutique." },
        { status: 403 },
      );
    }

    try {
      await ensureBotUserRow(me.discordId, me.user?.username ?? null);

      const updateRes = await db.execute(sql`
        UPDATE bot.users
        SET equipped_card = ${nextEq.card},
            equipped_badge = ${nextEq.badge},
            equipped_title = ${nextEq.title},
            equipped_color = ${nextEq.color},
            equipped_banner = ${nextEq.banner},
            updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
        WHERE id = ${me.discordId}
        RETURNING id
      `);
      const updatedRows = Array.isArray(updateRes)
        ? updateRes
        : updateRes && typeof updateRes === "object" && "rows" in updateRes
          ? ((updateRes as { rows: unknown[] }).rows ?? [])
          : [];
      if (updatedRows.length === 0) {
        return NextResponse.json(
          { error: "Impossible d'enregistrer ta carte (profil introuvable en base)." },
          { status: 500 },
        );
      }

      if ("customBg" in body || nextStyle) {
        await writeProfileCardPrefs(me.discordId, {
          ...("customBg" in body ? { customBg: nextBg } : {}),
          ...(nextStyle ? { style: nextStyle } : {}),
        });
      }
    } catch (err) {
      console.error("[api/profile-card/studio] save_card DB error:", err);
      return NextResponse.json(
        { error: "Erreur lors de l'enregistrement en base de données. Réessaie." },
        { status: 500 },
      );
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
      style: nextStyle ?? state.style,
      savedAt: Date.now(),
      discordRoleSynced,
      syncVia,
    });
  }

  if (action === "save_arc_theme") {
    const rawArc = typeof body.arcTheme === "string" ? body.arcTheme.trim() : "default";
    const allowedArc =
      rawArc === "default" ||
      rawArc === "namek" ||
      rawArc === "cell" ||
      rawArc === "beerus" ||
      rawArc === "top" ||
      rawArc === "planche"
        ? rawArc
        : "default";
    const state = await readStudioStateFromDb(me.discordId);
    const nextStyle = sanitizeCardStyle({
      ...state.style,
      arcTheme: allowedArc,
    });
    await writeProfileCardPrefs(me.discordId, { style: nextStyle });
    await notifyBotProfileSync(me.discordId, "save_arc_theme");
    return NextResponse.json({ ok: true, arcTheme: allowedArc, style: nextStyle });
  }

  return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
}
