// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { signActingUser } from "@aphrody/shenron-auth/acting-user";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/assets";
import { API_URL } from "@/lib/config";
import { env } from "@/lib/env";
import { DEFAULT_LEVEL_THRESHOLDS } from "@aphrody/shenron-config/xp";
import {
  CURATED_SHOP_EXTRAS,
  DEFAULT_CARD_STYLE,
  clampCropConfig,
  computeNextFormMilestone,
  discordColorIntToHex,
  enforcePaidShopPrice,
  parseCardMediaKey,
  priceForDatabookCover,
  priceForEpisodeCover,
  priceForEpisodeFrame,
  priceForMangaCover,
  rarityForPrice,
  sanitizeCardStyle,
  type CardMediaItem,
  type CardRarity,
  type FormLadderEntry,
  type NextFormMilestone,
  type ProfileCardCropConfig,
  type ProfileCardPreset,
  type ProfileCardStyleConfig,
  type ShopItemType,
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
  type: ShopItemType;
  name: string;
  description: string | null;
  price: number;
  rarity: CardRarity;
  roleId: string | null;
  roleName: string | null;
  roleColor: string | null;
  preview?: string;
  meta?: Record<string, unknown>;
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

type MangaVolumeMediaRow = {
  id: number | string;
  series: string;
  volume_number: number | string | null;
  title: string | null;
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
 * Resolves a single `mediaKey` (`ep:<id>:<idx>`, `ep-cover:<id>`, `db:<id>`, `manga:<id>`, `theme:<id>`)
 * directly from PostgreSQL so server-side purchase and SVG embedding never accept arbitrary URLs.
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
      rarity: "rare",
      owned: true,
    };
  }

  if (parsed.kind === "shop_banner") {
    const shopItems = await readMergedShopCatalogFromDb();
    const ban = shopItems.find((it) => it.type === "banner" && it.key === parsed.bannerKey);
    if (!ban?.preview) return null;
    return {
      key: `banner:${ban.key}`,
      kind: "shop_banner",
      title: ban.name,
      subtitle: "Bannière boutique",
      imageUrl: ban.preview,
      price: ban.price,
      rarity: ban.rarity,
      owned: ownedKeys ? ownedKeys.has(ban.key) : true,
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
      const price = priceForEpisodeFrame(isNotable);
      return {
        key: mediaKey,
        kind: "episode_frame",
        title: frame.caption?.trim() || `${row.series} ${epNum} · ${epTitle}`,
        subtitle: [row.series, epNum, tc ? `Scène ${tc}` : `Frame ${parsed.frameIndex + 1}`]
          .filter(Boolean)
          .join(" · "),
        imageUrl,
        price,
        rarity: rarityForPrice(price),
        owned: ownedKeys ? ownedKeys.has(mediaKey) : false,
        series: row.series,
        notable: isNotable,
      };
    }

    if (!row.image) return null;
    const imageUrl = assetUrl(row.image);
    if (!imageUrl) return null;
    const price = priceForEpisodeCover();
    return {
      key: mediaKey,
      kind: "episode_cover",
      title: `${row.series} ${epNum} · ${epTitle}`,
      subtitle: `${row.series} ${epNum} · Visuel d'épisode`,
      imageUrl,
      price,
      rarity: rarityForPrice(price),
      owned: ownedKeys ? ownedKeys.has(mediaKey) : false,
      series: row.series,
      notable: false,
    };
  }

  if (parsed.kind === "manga_cover") {
    const res = await db
      .execute(sql`
        SELECT id, series, volume_number, title, cover
        FROM bot.db_manga_volumes
        WHERE id = ${parsed.volumeId} AND visible = true AND cover IS NOT NULL
        LIMIT 1
      `)
      .catch(() => []);
    const row = toRows<MangaVolumeMediaRow>(res)[0];
    if (!row?.cover) return null;
    const imageUrl = assetUrl(row.cover);
    if (!imageUrl) return null;
    const volNum = row.volume_number != null ? `Tome ${toNumber(row.volume_number)}` : "Tome";
    const price = priceForMangaCover();
    return {
      key: mediaKey,
      kind: "manga_cover",
      title: row.title?.trim() ? `${volNum} · ${row.title.trim()}` : `${row.series} · ${volNum}`,
      subtitle: `Couverture Manga · ${row.series}`,
      imageUrl,
      price,
      rarity: rarityForPrice(price),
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
  const price = priceForDatabookCover(row.category, row.title);
  return {
    key: mediaKey,
    kind: "databook_cover",
    title: row.title,
    subtitle: `Couverture · ${category}`,
    imageUrl,
    price,
    rarity: rarityForPrice(price),
    owned: ownedKeys ? ownedKeys.has(mediaKey) : false,
    category,
    notable: price >= 3_500,
  };
}

/**
 * Lists purchasable episode frames/stills, databook covers, and manga volume covers
 * with optional kind, series, search query, and offset pagination.
 */
export async function listCardMediaCatalog(opts: {
  ownedKeys: ReadonlySet<string>;
  kind?: "all" | "episode" | "databook" | "manga" | "owned";
  series?: string;
  query?: string;
  limit?: number;
  offset?: number;
}): Promise<CardMediaItem[]> {
  const kind = opts.kind ?? "all";
  const q = (opts.query ?? "").trim().toLowerCase();
  const series = (opts.series ?? "").trim().toUpperCase();
  const limit = Math.min(120, Math.max(12, opts.limit ?? 48));
  const offset = Math.max(0, opts.offset ?? 0);
  const items: CardMediaItem[] = [];

  if (kind === "owned") {
    const ownedList = [...opts.ownedKeys].slice(offset, offset + limit);
    const resolved = await Promise.all(
      ownedList.map((k) => resolveCardMediaByKey(k, opts.ownedKeys)),
    );
    for (const item of resolved) {
      if (!item) continue;
      if (series && (item.series ?? "").toUpperCase() !== series) continue;
      if (q && !`${item.title} ${item.subtitle} ${item.series ?? ""}`.toLowerCase().includes(q)) {
        continue;
      }
      items.push(item);
    }
    return items;
  }

  const wantEpisodes = kind === "all" || kind === "episode";
  const wantDatabooks = (kind === "all" || kind === "databook") && !series;
  const wantManga = kind === "all" || kind === "manga";

  const bucketCount = Number(wantEpisodes) + Number(wantDatabooks) + Number(wantManga);
  const perBucket = Math.max(12, Math.ceil(limit / Math.max(1, bucketCount)));
  const likePattern = q ? `%${q}%` : null;

  const epRows = wantEpisodes
    ? await db
        .execute(
          sql`
            SELECT id, series, number_in_series, title, image, frames
            FROM bot.db_episodes
            WHERE visible = true
              AND (
                (frames IS NOT NULL AND jsonb_array_length(frames) > 0)
                OR (image IS NOT NULL AND image <> '')
              )
              ${series ? sql`AND UPPER(series) = ${series}` : sql``}
              ${
                likePattern
                  ? sql`AND (
                      LOWER(COALESCE(title, '')) LIKE ${likePattern}
                      OR LOWER(series) LIKE ${likePattern}
                      OR CAST(number_in_series AS TEXT) LIKE ${likePattern}
                    )`
                  : sql``
              }
            ORDER BY
              CASE WHEN frames IS NOT NULL AND jsonb_array_length(frames) > 0 THEN 0 ELSE 1 END,
              id ASC
            LIMIT ${perBucket}
            OFFSET ${kind === "episode" ? offset : 0}
          `,
        )
        .then((r) => toRows<EpisodeMediaRow>(r))
        .catch(() => [] as EpisodeMediaRow[])
    : ([] as EpisodeMediaRow[]);
  const dbRows = wantDatabooks
    ? await db
        .execute(
          sql`
            SELECT id, title, category, kind, cover
            FROM bot.db_databooks
            WHERE visible = true
              AND cover IS NOT NULL
              AND cover <> ''
              ${
                likePattern
                  ? sql`AND (
                      LOWER(title) LIKE ${likePattern}
                      OR LOWER(COALESCE(category, '')) LIKE ${likePattern}
                    )`
                  : sql``
              }
            ORDER BY
              CASE
                WHEN LOWER(COALESCE(category, '')) IN ('databook', 'art book') THEN 0
                ELSE 1
              END,
              id ASC
            LIMIT ${perBucket}
            OFFSET ${kind === "databook" ? offset : 0}
          `,
        )
        .then((r) => toRows<DatabookMediaRow>(r))
        .catch(() => [] as DatabookMediaRow[])
    : ([] as DatabookMediaRow[]);
  const mangaRows = wantManga
    ? await db
        .execute(
          sql`
            SELECT id, series, volume_number, title, cover
            FROM bot.db_manga_volumes
            WHERE visible = true
              AND cover IS NOT NULL
              AND cover <> ''
              ${series ? sql`AND UPPER(series) LIKE ${`%${series}%`}` : sql``}
              ${
                likePattern
                  ? sql`AND (
                      LOWER(COALESCE(title, '')) LIKE ${likePattern}
                      OR LOWER(series) LIKE ${likePattern}
                      OR CAST(volume_number AS TEXT) LIKE ${likePattern}
                    )`
                  : sql``
              }
            ORDER BY volume_number ASC NULLS LAST, id ASC
            LIMIT ${perBucket}
            OFFSET ${kind === "manga" ? offset : 0}
          `,
        )
        .then((r) => toRows<MangaVolumeMediaRow>(r))
        .catch(() => [] as MangaVolumeMediaRow[])
    : ([] as MangaVolumeMediaRow[]);

  let epCount = 0;
  for (const row of epRows) {
    if (epCount >= perBucket) break;
    const epId = toNumber(row.id);
    const epNum = row.number_in_series != null ? `#${toNumber(row.number_in_series)}` : "";
    const epTitle = row.title?.trim() || `${row.series} ${epNum}`.trim();
    const frames = parseFrames(row.frames).filter((f) => Boolean(f?.imagePath));

    if (frames.length > 0) {
      const indexed = frames.map((f, idx) => ({ f, idx }));
      indexed.sort((a, b) => Number(Boolean(b.f.isNotable)) - Number(Boolean(a.f.isNotable)));
      for (const { f, idx } of indexed.slice(0, 2)) {
        if (epCount >= perBucket) break;
        const imageUrl = assetUrl(f.imagePath);
        if (!imageUrl) continue;
        const key = `ep:${epId}:${idx}`;
        const tc = formatTimecode(f.timecodeSec);
        const notable = Boolean(f.isNotable);
        const price = priceForEpisodeFrame(notable);
        items.push({
          key,
          kind: "episode_frame",
          title: f.caption?.trim() || `${row.series} ${epNum} · ${epTitle}`,
          subtitle: [row.series, epNum, tc ? `Scène ${tc}` : `Frame ${idx + 1}`]
            .filter(Boolean)
            .join(" · "),
          imageUrl,
          price,
          rarity: rarityForPrice(price),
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
      const price = priceForEpisodeCover();
      items.push({
        key,
        kind: "episode_cover",
        title: `${row.series} ${epNum} · ${epTitle}`,
        subtitle: `${row.series} ${epNum} · Visuel d'épisode`,
        imageUrl,
        price,
        rarity: rarityForPrice(price),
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
      rarity: rarityForPrice(price),
      owned: opts.ownedKeys.has(key),
      category,
      notable: price >= 3_500,
    });
  }

  for (const row of mangaRows) {
    if (!row.cover) continue;
    const imageUrl = assetUrl(row.cover);
    if (!imageUrl) continue;
    const key = `manga:${toNumber(row.id)}`;
    const volNum = row.volume_number != null ? `Tome ${toNumber(row.volume_number)}` : "Tome";
    const price = priceForMangaCover();
    items.push({
      key,
      kind: "manga_cover",
      title: row.title?.trim() ? `${volNum} · ${row.title.trim()}` : `${row.series} · ${volNum}`,
      subtitle: `Couverture Manga · ${row.series}`,
      imageUrl,
      price,
      rarity: rarityForPrice(price),
      owned: opts.ownedKeys.has(key),
      series: row.series,
      notable: false,
    });
  }

  return items;
}

/** Reads saved profile card prefs (customBg, style, presets) from `user_preferences`. */
export async function readProfileCardPrefs(discordId: string): Promise<{
  customBg: ProfileCardCropConfig | null;
  style: ProfileCardStyleConfig;
  presets: ProfileCardPreset[];
}> {
  const identity = `d:${discordId}`;
  const res = await db
    .execute(sql`
      SELECT prefs, clock_timestamp() AS _fresh
      FROM public.user_preferences
      WHERE identity = ${identity}
      LIMIT 1
    `)
    .catch(() => []);
  const row = toRows<{ prefs: Record<string, unknown> | null }>(res)[0];
  const prefs = row?.prefs ?? {};

  let customBg: ProfileCardCropConfig | null = null;
  const rawBg = prefs.profileCardBg;
  if (rawBg && typeof rawBg === "object") {
    const bg = rawBg as Partial<ProfileCardCropConfig>;
    if (bg.mediaKey && typeof bg.mediaKey === "string" && parseCardMediaKey(bg.mediaKey)) {
      customBg = {
        mediaKey: bg.mediaKey,
        imageUrl: typeof bg.imageUrl === "string" ? bg.imageUrl : "",
        title: typeof bg.title === "string" ? bg.title : null,
        ...clampCropConfig(bg),
      };
    }
  }

  const style = sanitizeCardStyle(
    prefs.profileCardStyle && typeof prefs.profileCardStyle === "object"
      ? (prefs.profileCardStyle as Partial<ProfileCardStyleConfig>)
      : DEFAULT_CARD_STYLE,
  );

  const presets: ProfileCardPreset[] = Array.isArray(prefs.profileCardPresets)
    ? (prefs.profileCardPresets as ProfileCardPreset[]).filter(
        (p) => p && (p.slot === 1 || p.slot === 2 || p.slot === 3),
      )
    : [];

  return { customBg, style, presets };
}

export async function readProfileCardBg(discordId: string): Promise<ProfileCardCropConfig | null> {
  return (await readProfileCardPrefs(discordId)).customBg;
}

/**
 * Atomically merges one or more profile card preference keys in `public.user_preferences`.
 * Uses PostgreSQL JSONB concatenation (`||`) and key removal (`-`) inside a single
 * UPSERT statement so concurrent saves or partial reads can never wipe unrelated keys.
 */
export async function writeProfileCardPrefs(
  discordId: string,
  patch: {
    customBg?: ProfileCardCropConfig | null;
    style?: ProfileCardStyleConfig;
    presets?: ProfileCardPreset[];
  },
): Promise<void> {
  const identity = `d:${discordId}`;
  const setFields: Record<string, unknown> = {};
  let removeCustomBg = false;

  if ("customBg" in patch) {
    if (patch.customBg) {
      setFields.profileCardBg = {
        mediaKey: patch.customBg.mediaKey,
        imageUrl: patch.customBg.imageUrl,
        title: patch.customBg.title ?? null,
        ...clampCropConfig(patch.customBg),
      };
    } else {
      removeCustomBg = true;
    }
  }
  if (patch.style) {
    setFields.profileCardStyle = sanitizeCardStyle(patch.style);
  }
  if (patch.presets) {
    setFields.profileCardPresets = patch.presets.slice(0, 3);
  }

  const patchJson = JSON.stringify(setFields);
  const newId = `cp_${discordId}_${Date.now().toString(36)}`;

  if (removeCustomBg) {
    await db.execute(sql`
      INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
      VALUES (${newId}, ${identity}, ${discordId}, ${patchJson}::jsonb, 0, CURRENT_TIMESTAMP)
      ON CONFLICT (identity) DO UPDATE
      SET prefs = (COALESCE(public.user_preferences.prefs, '{}'::jsonb) - 'profileCardBg') || ${patchJson}::jsonb,
          "updatedAt" = CURRENT_TIMESTAMP
    `);
  } else {
    await db.execute(sql`
      INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
      VALUES (${newId}, ${identity}, ${discordId}, ${patchJson}::jsonb, 0, CURRENT_TIMESTAMP)
      ON CONFLICT (identity) DO UPDATE
      SET prefs = COALESCE(public.user_preferences.prefs, '{}'::jsonb) || ${patchJson}::jsonb,
          "updatedAt" = CURRENT_TIMESTAMP
    `);
  }
}

/** Ensures a `bot.users` row exists for a signed-in Discord member before updating equipped slots. */
export async function ensureBotUserRow(
  discordId: string,
  _username?: string | null,
): Promise<void> {
  const nowMs = Date.now();
  await db.execute(sql`
    INSERT INTO bot.users (id, xp, zeni, message_count, total_voice_ms, daily_streak, zeni_frozen, created_at, updated_at)
    VALUES (${discordId}, 0, 0, 0, 0, 0, 0, ${nowMs}, ${nowMs})
    ON CONFLICT (id) DO NOTHING
  `);
}

/** Reads fresh equipped cosmetic slots straight from PostgreSQL (bypassing Hyperdrive SELECT cache). */
export async function readFreshEquippedFromDb(
  discordId: string,
): Promise<StudioEquippedState | null> {
  try {
    const res = await db.execute(sql`
      SELECT equipped_card, equipped_badge, equipped_color, equipped_title, equipped_banner,
             clock_timestamp() AS _fresh
      FROM bot.users
      WHERE id = ${discordId}
      LIMIT 1
    `);
    const row = toRows<{
      equipped_card: string | null;
      equipped_badge: string | null;
      equipped_color: string | null;
      equipped_title: string | null;
      equipped_banner: string | null;
    }>(res)[0];
    if (!row) return null;
    return {
      card: row.equipped_card ?? null,
      badge: row.equipped_badge ?? null,
      color: row.equipped_color ?? null,
      title: row.equipped_title ?? null,
      banner: row.equipped_banner ?? null,
    };
  } catch {
    return null;
  }
}

export async function writeProfileCardBg(
  discordId: string,
  config: ProfileCardCropConfig | null,
): Promise<void> {
  await writeProfileCardPrefs(discordId, { customBg: config });
}

/**
 * Reads the complete shop catalog from PostgreSQL (`bot.shop_items` LEFT JOIN `bot.discord_roles`)
 * and merges our curated canon Dragon Ball badges & titles so `/shop` and the Studio are always rich.
 */
export async function readMergedShopCatalogFromDb(): Promise<StudioShopItem[]> {
  const shopRes = await db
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
    .catch(() => []);

  const seenKeys = new Set<string>();
  const shopItems: StudioShopItem[] = [];

  for (const s of shopRes) {
    if (!["card", "badge", "color", "title", "banner", "quote"].includes(s.type)) continue;
    const itemType = s.type as ShopItemType;
    seenKeys.add(s.key);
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
        : typeof parsedMeta.roleColor === "string"
          ? parsedMeta.roleColor
          : typeof parsedMeta.color === "string"
            ? parsedMeta.color
            : null;
    const metaColor = rawMetaColor && /^#[0-9a-fA-F]{6}$/.test(rawMetaColor) ? rawMetaColor : null;
    const roleColor = discordColorIntToHex(s.role_color_int) ?? metaColor;
    const rawPreview =
      typeof parsedMeta.preview === "string"
        ? parsedMeta.preview
        : typeof parsedMeta.bannerPath === "string"
          ? parsedMeta.bannerPath
          : typeof parsedMeta.image === "string"
            ? parsedMeta.image
            : null;
    const preview = rawPreview
      ? rawPreview.startsWith("assets/banners/")
        ? `/${rawPreview.slice("assets/".length)}`
        : assetUrl(rawPreview)
      : undefined;
    const price = enforcePaidShopPrice(toNumber(s.price, 0), itemType);
    shopItems.push({
      key: s.key,
      type: itemType,
      name: s.name,
      description: s.description ?? null,
      price,
      rarity: rarityForPrice(price),
      roleId: s.role_id ?? null,
      roleName: s.role_name ?? null,
      roleColor,
      preview,
      meta: Object.keys(parsedMeta).length > 0 ? parsedMeta : undefined,
    });
  }

  for (const extra of CURATED_SHOP_EXTRAS) {
    if (seenKeys.has(extra.key)) continue;
    const price = enforcePaidShopPrice(extra.price, extra.type);
    shopItems.push({
      key: extra.key,
      type: extra.type,
      name: extra.name,
      description: extra.description,
      price,
      rarity: rarityForPrice(price),
      roleId: null,
      roleName: null,
      roleColor: null,
      meta: extra.meta,
    });
  }

  return shopItems;
}

/** Reads user balance, equipped slots, inventory, merged shop catalog, customBg, style, and presets. */
export async function readStudioStateFromDb(discordId: string): Promise<{
  balance: number;
  equipped: StudioEquippedState;
  owned: StudioInventoryItem[];
  shopItems: StudioShopItem[];
  customBg: ProfileCardCropConfig | null;
  style: ProfileCardStyleConfig;
  presets: ProfileCardPreset[];
}> {
  const userRes = await db
    .execute(sql`
      SELECT zeni, equipped_card, equipped_badge, equipped_color, equipped_title, equipped_banner,
             clock_timestamp() AS _fresh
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
    .catch(() => []);
  const invRes = await db
    .execute(sql`
      SELECT item_type, item_key, clock_timestamp() AS _fresh
      FROM bot.inventory
      WHERE user_id = ${discordId}
      LIMIT 500
    `)
    .then((r) => toRows<{ item_type: string; item_key: string }>(r))
    .catch(() => []);
  const shopItems = await readMergedShopCatalogFromDb();
  const cardPrefs = await readProfileCardPrefs(discordId);

  const u = userRes[0];
  return {
    balance: toNumber(u?.zeni, 0),
    equipped: {
      card: u?.equipped_card ?? null,
      badge: u?.equipped_badge ?? null,
      color: u?.equipped_color ?? null,
      title: u?.equipped_title ?? null,
      banner: u?.equipped_banner ?? null,
    },
    owned: invRes.map((it) => ({ type: it.item_type, key: it.item_key })),
    shopItems,
    customBg: cardPrefs.customBg,
    style: cardPrefs.style,
    presets: cardPrefs.presets,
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

/** Ensures a curated badge/title extra is mirrored in `bot.shop_items` so the Discord bot sees its label too. */
export async function ensureCuratedShopItemInDb(item: StudioShopItem): Promise<void> {
  const isCurated = CURATED_SHOP_EXTRAS.some((e) => e.key === item.key);
  if (!isCurated) return;
  await db
    .execute(sql`
      INSERT INTO bot.shop_items (key, type, name, description, price, role_id, meta, enabled)
      VALUES (${item.key}, ${item.type}, ${item.name}, ${item.description}, ${item.price}, NULL, NULL, 1)
      ON CONFLICT (key) DO NOTHING
    `)
    .catch(() => undefined);
}

/** Atomically debits Zeni from `bot.users` and grants an inventory entry in `bot.inventory`. */
export async function purchaseInventoryItemInDb(opts: {
  discordId: string;
  itemType: string;
  itemKey: string;
  price: number;
  label: string;
}): Promise<{ ok: true; balance: number } | { ok: false; reason: string; status: number }> {
  const { discordId, itemType, itemKey, price, label } = opts;
  const nowMs = Date.now();

  const existingRes = await db
    .execute(sql`
      SELECT 1, clock_timestamp() AS _fresh FROM bot.inventory
      WHERE user_id = ${discordId} AND item_type = ${itemType} AND item_key = ${itemKey}
      LIMIT 1
    `)
    .catch(() => []);
  if (toRows(existingRes).length > 0) {
    return { ok: false, reason: "Déjà possédé dans ton inventaire.", status: 409 };
  }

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
      reason: `Solde insuffisant (${price} Ƶ requis).`,
      status: 402,
    };
  }

  try {
    await db.execute(sql`
      INSERT INTO bot.inventory (id, user_id, item_type, item_key, acquired_at)
      SELECT COALESCE(MAX(id), 0) + 1, ${discordId}, ${itemType}, ${itemKey}, ${nowMs}
      FROM bot.inventory
    `);
  } catch {
    await db
      .execute(sql`
        UPDATE bot.users
        SET zeni = zeni + ${price}, updated_at = ${Date.now()}
        WHERE id = ${discordId}
      `)
      .catch(() => undefined);
    return { ok: false, reason: "Impossible d'enregistrer l'achat en base.", status: 500 };
  }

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
 * 2) Tries the bot's signed HMAC `/api/economy/equip|unequip` endpoint (2.5s timeout).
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
        headers: { "content-type": "application/json", ...acting },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2_500),
      });
      if (res.ok) return { synced: true, via: "bot" };
    } catch {
      // Bot HTTP unreachable — real-time PostgreSQL listener handles it within <= 2s.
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

/**
 * Reads the active server XP level curve from `bot.guild_settings` (`xp.thresholds`)
 * merged with `bot.level_rewards` (falling back to `DEFAULT_LEVEL_THRESHOLDS`).
 */
export async function readActiveLevelThresholdsFromDb(): Promise<
  Array<{ level: number; xp: number }>
> {
  const thresholdMap = new Map<number, number>(
    DEFAULT_LEVEL_THRESHOLDS.map((t) => [t.level, t.xp]),
  );

  const settingsRes = await db
    .execute(sql`
      SELECT value
      FROM bot.guild_settings
      WHERE key = 'xp.thresholds'
      LIMIT 1
    `)
    .catch(() => []);
  const settingsVal = toRows<{ value?: string | null }>(settingsRes)[0]?.value;
  if (settingsVal) {
    try {
      const parsed = JSON.parse(settingsVal) as Array<{ level?: unknown; xp?: unknown }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        thresholdMap.clear();
        for (const row of parsed) {
          const lvl = toNumber(row.level, -1);
          const reqXp = toNumber(row.xp, -1);
          if (lvl > 0 && reqXp >= 0) thresholdMap.set(Math.trunc(lvl), Math.trunc(reqXp));
        }
      }
    } catch {
      // keep defaults
    }
  }

  const rewardsRes = await db
    .execute(sql`
      SELECT level, xp_threshold
      FROM bot.level_rewards
      WHERE xp_threshold IS NOT NULL
      ORDER BY level ASC
    `)
    .catch(() => []);
  for (const r of toRows<{ level: number | string; xp_threshold: number | string | null }>(
    rewardsRes,
  )) {
    const lvl = toNumber(r.level, -1);
    const reqXp = toNumber(r.xp_threshold, -1);
    if (lvl > 0 && reqXp >= 0 && !thresholdMap.has(Math.trunc(lvl))) {
      thresholdMap.set(Math.trunc(lvl), Math.trunc(reqXp));
    }
  }

  return [...thresholdMap.entries()]
    .map(([level, xp]) => ({ level, xp }))
    .toSorted((a, b) => a.xp - b.xp || a.level - b.level);
}

/**
 * Reads active XP thresholds (`bot.guild_settings` `xp.thresholds` + `bot.level_rewards`)
 * and the member's race/server level-role transformation ladder (`bot.race_level_roles` /
 * `bot.level_rewards` joined with `bot.discord_roles`), then computes exact XP remaining
 * before unlocking the next form.
 */
export async function readMemberNextFormMilestone(opts: {
  race: string | null | undefined;
  xp: number;
  level: number;
}): Promise<NextFormMilestone> {
  const thresholds = await readActiveLevelThresholdsFromDb();

  const rewardsRes = await db
    .execute(sql`
      SELECT lr.level, lr.role_id, dr.name AS role_name, dr.color AS role_color
      FROM bot.level_rewards lr
      LEFT JOIN bot.discord_roles dr ON dr.id = lr.role_id
      WHERE lr.role_id IS NOT NULL
      ORDER BY lr.level ASC
    `)
    .catch(() => []);
  const rewardRows = toRows<{
    level: number | string;
    role_id: string | null;
    role_name: string | null;
    role_color: number | string | null;
  }>(rewardsRes);

  // 2. Resolve transformation/form ladder for the member's race (fallback to saiyan / level_rewards)
  const cleanRace = opts.race?.trim().toLowerCase() || "saiyan";
  const raceRolesRes = await db
    .execute(sql`
      SELECT rlr.level, rlr.role_id, dr.name AS role_name, dr.color AS role_color
      FROM bot.race_level_roles rlr
      LEFT JOIN bot.discord_roles dr ON dr.id = rlr.role_id
      WHERE LOWER(rlr.race) = ${cleanRace}
      ORDER BY rlr.level ASC
    `)
    .catch(() => []);
  const raceRows = toRows<{
    level: number | string;
    role_id: string | null;
    role_name: string | null;
    role_color: number | string | null;
  }>(raceRolesRes);

  const formRows =
    raceRows.length > 0 ? raceRows : rewardRows.filter((r) => Boolean(r.role_id && r.role_name));

  // Keep highest level per roleId (matches bot `normalizeLadder` behavior)
  const highestByRole = new Map<string, FormLadderEntry>();
  for (const row of formRows) {
    const lvl = Math.trunc(toNumber(row.level, -1));
    const roleId = row.role_id?.trim() || "";
    const roleName = row.role_name?.trim() || "";
    if (lvl <= 0 || !roleId || !roleName) continue;
    const prev = highestByRole.get(roleId);
    if (!prev || lvl > prev.level) {
      highestByRole.set(roleId, {
        level: lvl,
        roleId,
        roleName,
        roleColor: discordColorIntToHex(row.role_color),
      });
    }
  }

  return computeNextFormMilestone({
    xp: opts.xp,
    level: opts.level,
    thresholds,
    forms: [...highestByRole.values()],
  });
}
