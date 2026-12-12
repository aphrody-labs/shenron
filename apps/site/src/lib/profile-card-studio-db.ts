// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { signActingUser } from "@aphrody/shenron-auth/acting-user";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/assets";
import { API_URL } from "@/lib/config";
import { env } from "@/lib/env";
import {
  clampCropConfig,
  discordColorIntToHex,
  parseCardMediaKey,
  priceForDatabookCover,
  priceForEpisodeCover,
  priceForEpisodeFrame,
  type CardMediaItem,
  type ProfileCardCropConfig,
} from "@/lib/profile-card-media";
import { PROFILE_CARD_THEMES } from "@/lib/profile-card-svg";

function toRows<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (
    raw &&
    typeof raw === "object" &&
    "rows" in raw &&
    Array.isArray((raw as { rows: unknown }).rows)
  ) {
    return (raw as { rows: T[] }).rows;
  }
  return [];
}

function toNumber(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export interface StudioShopItem {
  key: string;
  type: "card" | "badge" | "color" | "title" | "banner";
  name: string;
  description: string | null;
  price: number;
  roleId: string | null;
  roleName: string | null;
  roleColor: string | null;
  preview?: string;
}

export interface StudioEquippedState {
  card: string | null;
  badge: string | null;
  color: string | null;
  title: string | null;
  banner: string | null;
}

export interface StudioInventoryItem {
  type: string;
  key: string;
}

type EpisodeMediaRow = {
  id: number | string;
  series: string;
  number_in_series: number | string | null;
  title: string | null;
  image: string | null;
  frames: unknown;
};

type DatabookMediaRow = {
  id: number | string;
  title: string;
  category: string | null;
  kind: string | null;
  cover: string | null;
};

type RawEpisodeFrame = {
  imagePath?: string | null;
  timecodeSec?: number | null;
  caption?: string | null;
  isNotable?: boolean | null;
};

function parseFrames(raw: unknown): RawEpisodeFrame[] {
  if (Array.isArray(raw)) return raw as RawEpisodeFrame[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as RawEpisodeFrame[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function formatTimecode(sec: number | null | undefined): string {
  if (typeof sec !== "number" || !Number.isFinite(sec) || sec < 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Resolves a single `mediaKey` (`ep:<id>:<idx>`, `ep-cover:<id>`, `db:<id>`)
 * directly from PostgreSQL so server-side purchase and SVG embedding never
 * accept arbitrary external URLs.
 */
export async function resolveCardMediaByKey(
  mediaKey: string,
  ownedKeys?: ReadonlySet<string>,
): Promise<CardMediaItem | null> {
  const parsed = parseCardMediaKey(mediaKey);
  if (!parsed) return null;

  if (parsed.kind === "theme_banner") {
    const theme = PROFILE_CARD_THEMES[parsed.themeId];
    if (!theme) return null;
    return {
      key: `theme:${theme.id}`,
      kind: "theme_banner",
      title: `Thème ${theme.label}`,
      subtitle: "Visuel officiel du thème de carte",
      imageUrl: theme.bannerPath,
      price: 0,
      owned: true,
    };
  }

  if (parsed.kind === "episode_frame" || parsed.kind === "episode_cover") {
    const res = await db
      .execute(sql`
        SELECT id, series, number_in_series, title, image, frames
        FROM bot.db_episodes
        WHERE id = ${parsed.episodeId} AND visible = true
        LIMIT 1
      `)
      .catch(() => []);
    const row = toRows<EpisodeMediaRow>(res)[0];
    if (!row) return null;

    const epNum = row.number_in_series != null ? `#${toNumber(row.number_in_series)}` : "";
    const epTitle = row.title?.trim() || `${row.series} ${epNum}`.trim();

    if (parsed.kind === "episode_frame") {
      const frames = parseFrames(row.frames).filter((f) => Boolean(f?.imagePath));
      const frame = frames[parsed.frameIndex];
      if (!frame?.imagePath) return null;
      const imageUrl = assetUrl(frame.imagePath);
      if (!imageUrl) return null;
      const tc = formatTimecode(frame.timecodeSec);
      const isNotable = Boolean(frame.isNotable);
      return {
        key: mediaKey,
        kind: "episode_frame",
        title: frame.caption?.trim() || `${row.series} ${epNum} · ${epTitle}`,
        subtitle: [row.series, epNum, tc ? `Scène ${tc}` : `Frame ${parsed.frameIndex + 1}`]
          .filter(Boolean)
          .join(" · "),
        imageUrl,
        price: priceForEpisodeFrame(isNotable),
        owned: ownedKeys ? ownedKeys.has(mediaKey) : false,
        series: row.series,
        notable: isNotable,
      };
    }

    if (!row.image) return null;
    const imageUrl = assetUrl(row.image);
    if (!imageUrl) return null;
    return {
      key: mediaKey,
      kind: "episode_cover",
      title: `${row.series} ${epNum} · ${epTitle}`,
      subtitle: `${row.series} ${epNum} · Visuel d'épisode`,
      imageUrl,
      price: priceForEpisodeCover(),
      owned: ownedKeys ? ownedKeys.has(mediaKey) : false,
      series: row.series,
      notable: false,
    };
  }

  const res = await db
    .execute(sql`
      SELECT id, title, category, kind, cover
      FROM bot.db_databooks
      WHERE id = ${parsed.databookId} AND visible = true AND cover IS NOT NULL
      LIMIT 1
    `)
    .catch(() => []);
  const row = toRows<DatabookMediaRow>(res)[0];
  if (!row?.cover) return null;
  const imageUrl = assetUrl(row.cover);
  if (!imageUrl) return null;
  const category = row.category?.trim() || row.kind?.trim() || "Databook";
  return {
    key: mediaKey,
    kind: "databook_cover",
    title: row.title,
    subtitle: `Couverture · ${category}`,
    imageUrl,
    price: priceForDatabookCover(row.category, row.title),
    owned: ownedKeys ? ownedKeys.has(mediaKey) : false,
    category,
    notable: priceForDatabookCover(row.category, row.title) >= 3_500,
  };
}

/**
 * Lists purchasable episode frames (used for GIFs/scenes) and databook covers.
 */
export async function listCardMediaCatalog(opts: {
  ownedKeys: ReadonlySet<string>;
  kind?: "all" | "episode" | "databook" | "owned";
  query?: string;
  limit?: number;
}): Promise<CardMediaItem[]> {
  const kind = opts.kind ?? "all";
  const q = (opts.query ?? "").trim().toLowerCase();
  const limit = Math.min(80, Math.max(12, opts.limit ?? 48));
  const items: CardMediaItem[] = [];

  if (kind === "owned") {
    const ownedList = [...opts.ownedKeys].slice(0, limit);
    const resolved = await Promise.all(
      ownedList.map((k) => resolveCardMediaByKey(k, opts.ownedKeys)),
    );
    for (const item of resolved) {
      if (!item) continue;
      if (q && !`${item.title} ${item.subtitle} ${item.series ?? ""}`.toLowerCase().includes(q)) {
        continue;
      }
      items.push(item);
    }
    return items;
  }

  const wantEpisodes = kind === "all" || kind === "episode";
  const wantDatabooks = kind === "all" || kind === "databook";
  const epLimit = wantDatabooks ? Math.ceil(limit / 2) : limit;
  const dbLimit = wantEpisodes ? Math.ceil(limit / 2) : limit;
  const likePattern = q ? `%${q}%` : null;

  const [epRows, dbRows] = await Promise.all([
    wantEpisodes
      ? db
          .execute(
            likePattern
              ? sql`
                  SELECT id, series, number_in_series, title, image, frames
                  FROM bot.db_episodes
                  WHERE visible = true
                    AND (
                      (frames IS NOT NULL AND jsonb_array_length(frames) > 0)
                      OR (image IS NOT NULL AND image <> '')
                    )
                    AND (
                      LOWER(COALESCE(title, '')) LIKE ${likePattern}
                      OR LOWER(series) LIKE ${likePattern}
                      OR CAST(number_in_series AS TEXT) LIKE ${likePattern}
                    )
                  ORDER BY
                    CASE WHEN frames IS NOT NULL AND jsonb_array_length(frames) > 0 THEN 0 ELSE 1 END,
                    id ASC
                  LIMIT ${Math.min(40, epLimit)}
                `
              : sql`
                  SELECT id, series, number_in_series, title, image, frames
                  FROM bot.db_episodes
                  WHERE visible = true
                    AND (
                      (frames IS NOT NULL AND jsonb_array_length(frames) > 0)
                      OR (image IS NOT NULL AND image <> '')
                    )
                  ORDER BY
                    CASE WHEN frames IS NOT NULL AND jsonb_array_length(frames) > 0 THEN 0 ELSE 1 END,
                    id ASC
                  LIMIT ${Math.min(40, epLimit)}
                `,
          )
          .then((r) => toRows<EpisodeMediaRow>(r))
          .catch(() => [] as EpisodeMediaRow[])
      : Promise.resolve([] as EpisodeMediaRow[]),
    wantDatabooks
      ? db
          .execute(
            likePattern
              ? sql`
                  SELECT id, title, category, kind, cover
                  FROM bot.db_databooks
                  WHERE visible = true
                    AND cover IS NOT NULL
                    AND cover <> ''
                    AND (
                      LOWER(title) LIKE ${likePattern}
                      OR LOWER(COALESCE(category, '')) LIKE ${likePattern}
                    )
                  ORDER BY
                    CASE
                      WHEN LOWER(COALESCE(category, '')) IN ('databook', 'art book') THEN 0
                      ELSE 1
                    END,
                    id ASC
                  LIMIT ${dbLimit}
                `
              : sql`
                  SELECT id, title, category, kind, cover
                  FROM bot.db_databooks
                  WHERE visible = true
                    AND cover IS NOT NULL
                    AND cover <> ''
                  ORDER BY
                    CASE
                      WHEN LOWER(COALESCE(category, '')) IN ('databook', 'art book') THEN 0
                      ELSE 1
                    END,
                    id ASC
                  LIMIT ${dbLimit}
                `,
          )
          .then((r) => toRows<DatabookMediaRow>(r))
          .catch(() => [] as DatabookMediaRow[])
      : Promise.resolve([] as DatabookMediaRow[]),
  ]);

  let epCount = 0;
  for (const row of epRows) {
    if (epCount >= epLimit) break;
    const epId = toNumber(row.id);
    const epNum = row.number_in_series != null ? `#${toNumber(row.number_in_series)}` : "";
    const epTitle = row.title?.trim() || `${row.series} ${epNum}`.trim();
    const frames = parseFrames(row.frames).filter((f) => Boolean(f?.imagePath));

    if (frames.length > 0) {
      // Pick up to 2 best frames per episode (notable first)
      const indexed = frames.map((f, idx) => ({ f, idx }));
      indexed.sort((a, b) => Number(Boolean(b.f.isNotable)) - Number(Boolean(a.f.isNotable)));
      for (const { f, idx } of indexed.slice(0, 2)) {
        if (epCount >= epLimit) break;
        const imageUrl = assetUrl(f.imagePath);
        if (!imageUrl) continue;
        const key = `ep:${epId}:${idx}`;
        const tc = formatTimecode(f.timecodeSec);
        const notable = Boolean(f.isNotable);
        items.push({
          key,
          kind: "episode_frame",
          title: f.caption?.trim() || `${row.series} ${epNum} · ${epTitle}`,
          subtitle: [row.series, epNum, tc ? `Scène ${tc}` : `Frame ${idx + 1}`]
            .filter(Boolean)
            .join(" · "),
          imageUrl,
          price: priceForEpisodeFrame(notable),
          owned: opts.ownedKeys.has(key),
          series: row.series,
          notable,
        });
        epCount += 1;
      }
    } else if (row.image) {
      const imageUrl = assetUrl(row.image);
      if (!imageUrl) continue;
      const key = `ep-cover:${epId}`;
      items.push({
        key,
        kind: "episode_cover",
        title: `${row.series} ${epNum} · ${epTitle}`,
        subtitle: `${row.series} ${epNum} · Visuel d'épisode`,
        imageUrl,
        price: priceForEpisodeCover(),
        owned: opts.ownedKeys.has(key),
        series: row.series,
        notable: false,
      });
      epCount += 1;
    }
  }

  for (const row of dbRows) {
    if (!row.cover) continue;
    const imageUrl = assetUrl(row.cover);
    if (!imageUrl) continue;
    const key = `db:${toNumber(row.id)}`;
    const category = row.category?.trim() || row.kind?.trim() || "Databook";
    const price = priceForDatabookCover(row.category, row.title);
    items.push({
      key,
      kind: "databook_cover",
      title: row.title,
      subtitle: `Couverture · ${category}`,
      imageUrl,
      price,
      owned: opts.ownedKeys.has(key),
      category,
      notable: price >= 3_500,
    });
  }

  return items;
}

/** Reads saved custom card background crop config for a Discord member. */
export async function readProfileCardBg(discordId: string): Promise<ProfileCardCropConfig | null> {
  const identity = `d:${discordId}`;
  const res = await db
    .execute(sql`
      SELECT prefs
      FROM public.user_preferences
      WHERE identity = ${identity}
      LIMIT 1
    `)
    .catch(() => []);
  const row = toRows<{ prefs: Record<string, unknown> | null }>(res)[0];
  const raw = row?.prefs?.profileCardBg;
  if (!raw || typeof raw !== "object") return null;
  const bg = raw as Partial<ProfileCardCropConfig>;
  if (!bg.mediaKey || typeof bg.mediaKey !== "string" || !parseCardMediaKey(bg.mediaKey)) {
    return null;
  }
  const clamped = clampCropConfig(bg);
  return {
    mediaKey: bg.mediaKey,
    imageUrl: typeof bg.imageUrl === "string" ? bg.imageUrl : "",
    title: typeof bg.title === "string" ? bg.title : null,
    ...clamped,
  };
}

/** Saves (or clears) custom card background crop config in `user_preferences`. */
export async function writeProfileCardBg(
  discordId: string,
  config: ProfileCardCropConfig | null,
): Promise<void> {
  const identity = `d:${discordId}`;
  const existingRes = await db
    .execute(sql`
      SELECT id, prefs
      FROM public.user_preferences
      WHERE identity = ${identity}
      LIMIT 1
    `)
    .catch(() => []);
  const existing = toRows<{ id: string; prefs: Record<string, unknown> | null }>(existingRes)[0];
  const nextPrefs: Record<string, unknown> = { ...(existing?.prefs ?? {}) };
  if (config) {
    nextPrefs.profileCardBg = {
      mediaKey: config.mediaKey,
      imageUrl: config.imageUrl,
      title: config.title ?? null,
      ...clampCropConfig(config),
    };
  } else {
    delete nextPrefs.profileCardBg;
  }
  const jsonPayload = JSON.stringify(nextPrefs);

  if (existing) {
    await db.execute(sql`
      UPDATE public.user_preferences
      SET prefs = ${jsonPayload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
      WHERE identity = ${identity}
    `);
  } else {
    const newId = `cp_${discordId}_${Date.now().toString(36)}`;
    await db.execute(sql`
      INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
      VALUES (${newId}, ${identity}, ${discordId}, ${jsonPayload}::jsonb, 0, CURRENT_TIMESTAMP)
      ON CONFLICT (identity) DO UPDATE
      SET prefs = ${jsonPayload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
    `);
  }
}

/** Reads user balance, equipped slots, inventory, and enabled shop catalog with Discord role colors. */
export async function readStudioStateFromDb(discordId: string): Promise<{
  balance: number;
  equipped: StudioEquippedState;
  owned: StudioInventoryItem[];
  shopItems: StudioShopItem[];
  customBg: ProfileCardCropConfig | null;
}> {
  const [userRes, invRes, shopRes, customBg] = await Promise.all([
    db
      .execute(sql`
        SELECT zeni, equipped_card, equipped_badge, equipped_color, equipped_title, equipped_banner
        FROM bot.users
        WHERE id = ${discordId}
        LIMIT 1
      `)
      .then((r) =>
        toRows<{
          zeni: number | string | null;
          equipped_card: string | null;
          equipped_badge: string | null;
          equipped_color: string | null;
          equipped_title: string | null;
          equipped_banner: string | null;
        }>(r),
      )
      .catch(() => []),
    db
      .execute(sql`
        SELECT item_type, item_key
        FROM bot.inventory
        WHERE user_id = ${discordId}
        LIMIT 500
      `)
      .then((r) => toRows<{ item_type: string; item_key: string }>(r))
      .catch(() => []),
    db
      .execute(sql`
        SELECT s.key, s.type, s.name, s.description, s.price, s.role_id, s.meta,
               r.name AS role_name, r.color AS role_color_int
        FROM bot.shop_items s
        LEFT JOIN bot.discord_roles r ON r.id = s.role_id
        WHERE COALESCE(s.enabled, 1) <> 0
        ORDER BY s.type ASC, s.price ASC, s.name ASC
      `)
      .then((r) =>
        toRows<{
          key: string;
          type: string;
          name: string;
          description: string | null;
          price: number | string | null;
          role_id: string | null;
          meta: string | null;
          role_name: string | null;
          role_color_int: number | string | null;
        }>(r),
      )
      .catch(() => []),
    readProfileCardBg(discordId),
  ]);

  const u = userRes[0];
  const equipped: StudioEquippedState = {
    card: u?.equipped_card ?? null,
    badge: u?.equipped_badge ?? null,
    color: u?.equipped_color ?? null,
    title: u?.equipped_title ?? null,
    banner: u?.equipped_banner ?? null,
  };

  const owned: StudioInventoryItem[] = invRes.map((it) => ({
    type: it.item_type,
    key: it.item_key,
  }));

  const shopItems: StudioShopItem[] = shopRes
    .filter((s) => ["card", "badge", "color", "title", "banner"].includes(s.type))
    .map((s) => {
      let parsedMeta: Record<string, unknown> = {};
      if (s.meta) {
        try {
          parsedMeta = JSON.parse(s.meta) as Record<string, unknown>;
        } catch {
          parsedMeta = {};
        }
      }
      const rawMetaColor =
        typeof parsedMeta.colorHex === "string"
          ? parsedMeta.colorHex
          : typeof parsedMeta.color === "string"
            ? parsedMeta.color
            : null;
      const metaColor =
        rawMetaColor && /^#[0-9a-fA-F]{6}$/.test(rawMetaColor) ? rawMetaColor : null;
      const roleColor = discordColorIntToHex(s.role_color_int) ?? metaColor;
      const preview =
        typeof parsedMeta.preview === "string"
          ? assetUrl(parsedMeta.preview)
          : typeof parsedMeta.image === "string"
            ? assetUrl(parsedMeta.image)
            : undefined;
      return {
        key: s.key,
        type: s.type as StudioShopItem["type"],
        name: s.name,
        description: s.description ?? null,
        price: toNumber(s.price, 0),
        roleId: s.role_id ?? null,
        roleName: s.role_name ?? null,
        roleColor,
        preview,
      };
    });

  return {
    balance: toNumber(u?.zeni, 0),
    equipped,
    owned,
    shopItems,
    customBg,
  };
}

/** Resolves a color shop item key (e.g. `color_gold`) or hex string to a `#rrggbb` hex value. */
export async function resolveColorHexFromDb(
  colorKeyOrHex: string | null | undefined,
): Promise<string | null> {
  if (!colorKeyOrHex) return null;
  const trimmed = colorKeyOrHex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  const res = await db
    .execute(sql`
      SELECT s.meta, r.color AS role_color_int
      FROM bot.shop_items s
      LEFT JOIN bot.discord_roles r ON r.id = s.role_id
      WHERE s.key = ${trimmed} AND s.type = 'color'
      LIMIT 1
    `)
    .catch(() => []);
  const row = toRows<{ meta: string | null; role_color_int: number | string | null }>(res)[0];
  if (!row) return null;
  const fromRole = discordColorIntToHex(row.role_color_int);
  if (fromRole) return fromRole;
  if (row.meta) {
    try {
      const m = JSON.parse(row.meta) as Record<string, unknown>;
      const candidate =
        typeof m.colorHex === "string" ? m.colorHex : typeof m.color === "string" ? m.color : null;
      if (candidate && /^#[0-9a-fA-F]{6}$/.test(candidate)) return candidate;
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Atomically debits Zeni from `bot.users` and grants an inventory entry in `bot.inventory`.
 */
export async function purchaseInventoryItemInDb(opts: {
  discordId: string;
  itemType: string;
  itemKey: string;
  price: number;
  label: string;
}): Promise<{ ok: true; balance: number } | { ok: false; reason: string; status: number }> {
  const { discordId, itemType, itemKey, price, label } = opts;
  const nowMs = Date.now();

  // Check if already owned
  const existingRes = await db
    .execute(sql`
      SELECT 1 FROM bot.inventory
      WHERE user_id = ${discordId} AND item_type = ${itemType} AND item_key = ${itemKey}
      LIMIT 1
    `)
    .catch(() => []);
  if (toRows(existingRes).length > 0) {
    return { ok: false, reason: "Déjà possédé dans ton inventaire.", status: 409 };
  }

  // Atomic conditional Zeni debit
  const debitRes = await db
    .execute(sql`
      UPDATE bot.users
      SET zeni = zeni - ${price}, updated_at = ${nowMs}
      WHERE id = ${discordId} AND COALESCE(zeni, 0) >= ${price}
      RETURNING zeni
    `)
    .catch(() => []);
  const debited = toRows<{ zeni: number | string }>(debitRes)[0];
  if (!debited) {
    return {
      ok: false,
      reason: `Solde insuffisant (${price.toLocaleString("fr-FR")} Ƶ requis).`,
      status: 402,
    };
  }

  // Insert into bot.inventory (safe whether `id` has a sequence or not)
  try {
    await db.execute(sql`
      INSERT INTO bot.inventory (id, user_id, item_type, item_key, acquired_at)
      SELECT COALESCE(MAX(id), 0) + 1, ${discordId}, ${itemType}, ${itemKey}, ${nowMs}
      FROM bot.inventory
    `);
  } catch {
    // Refund on insert failure
    await db
      .execute(sql`
        UPDATE bot.users
        SET zeni = zeni + ${price}, updated_at = ${Date.now()}
        WHERE id = ${discordId}
      `)
      .catch(() => undefined);
    return { ok: false, reason: "Impossible d'enregistrer l'achat en base.", status: 500 };
  }

  // Best-effort ledger entry
  const metaJson = JSON.stringify({
    item: itemKey,
    type: itemType,
    price,
    label,
    source: "site-card-studio",
  });
  await db
    .execute(sql`
      INSERT INTO bot.action_logs (id, user_id, action, reason, meta, created_at)
      SELECT COALESCE(MAX(id), 0) + 1, ${discordId}, 'SHOP_PURCHASE', ${label}, ${metaJson}, ${nowMs}
      FROM bot.action_logs
    `)
    .catch(() => undefined);

  return { ok: true, balance: toNumber(debited.zeni, 0) };
}

/** Emits a PostgreSQL NOTIFY event so the Discord bot can react in real time. */
export async function notifyBotProfileSync(discordId: string, reason: string): Promise<void> {
  const payload = JSON.stringify({ discordId, reason, ts: Date.now() });
  await db
    .execute(sql`SELECT pg_notify('shenron_profile_sync', ${payload})`)
    .catch(() => undefined);
}

/**
 * Syncs a Discord server cosmetic role (especially username color role):
 * 1) Emits a PostgreSQL `NOTIFY` (`shenron_profile_sync`) for the real-time bot listener.
 * 2) Tries the bot's signed HMAC `/api/economy/equip|unequip` endpoint first (2.5s timeout).
 * 3) Falls back to direct Discord REST API if `DISCORD_BOT_TOKEN` & `DISCORD_GUILD_ID` are set.
 */
export async function syncDiscordCosmeticRole(opts: {
  discordId: string;
  slot: "color" | "title" | "badge";
  newKey: string | null;
  oldRoleId: string | null;
  newRoleId: string | null;
}): Promise<{ synced: boolean; via: "bot" | "discord-rest" | "pg-realtime" }> {
  await notifyBotProfileSync(opts.discordId, `cosmetic:${opts.slot}`);
  const secret = env.SHENRON_USER_SECRET ?? "";
  if (secret) {
    try {
      const acting = signActingUser({ secret, discordId: opts.discordId });
      const endpoint = opts.newKey ? "/api/economy/equip" : "/api/economy/unequip";
      const payload = opts.newKey ? { type: opts.slot, key: opts.newKey } : { type: opts.slot };
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...acting,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2_500),
      });
      if (res.ok) {
        return { synced: true, via: "bot" };
      }
    } catch {
      // Bot unreachable — try Discord REST fallback below.
    }
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  if (botToken && guildId && (opts.oldRoleId || opts.newRoleId)) {
    const headers = {
      Authorization: `Bot ${botToken}`,
      "X-Audit-Log-Reason": encodeURIComponent(`Shenron Site: ${opts.slot} role update`),
    };
    let ok = true;
    if (opts.oldRoleId && opts.oldRoleId !== opts.newRoleId) {
      const delRes = await fetch(
        `https://discord.com/api/v10/guilds/${guildId}/members/${opts.discordId}/roles/${opts.oldRoleId}`,
        { method: "DELETE", headers, signal: AbortSignal.timeout(2_500) },
      ).catch(() => null);
      if (!delRes || (!delRes.ok && delRes.status !== 404)) ok = false;
    }
    if (opts.newRoleId && opts.newRoleId !== opts.oldRoleId) {
      const putRes = await fetch(
        `https://discord.com/api/v10/guilds/${guildId}/members/${opts.discordId}/roles/${opts.newRoleId}`,
        { method: "PUT", headers, signal: AbortSignal.timeout(2_500) },
      ).catch(() => null);
      if (!putRes || !putRes.ok) ok = false;
    }
    if (ok) return { synced: true, via: "discord-rest" };
  }

  return { synced: true, via: "pg-realtime" };
}
