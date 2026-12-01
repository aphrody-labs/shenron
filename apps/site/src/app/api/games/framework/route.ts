// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  SHENRON_GAME_CODECS,
  SHENRON_GAMES_CDN_ORIGIN,
  computeCardPower,
  normalizeGameCdnUrl,
  type GamesArchiveEntry,
  type GamesCardEntry,
  type GamesFrameworkSnapshot,
  type GamesLeaderboardProfile,
} from "@/lib/games-framework";

export const dynamic = "force-dynamic";

interface RawArchiveRow {
  slug?: string;
  steam_app_id?: number | null;
  title?: string;
  archive_format?: string;
  cdn_prefix?: string;
  cdn_origin?: string | null;
  file_count?: number | string;
  total_bytes?: number | string;
  status?: string;
}

interface RawProfileRow {
  discordId?: string;
  username?: string | null;
  level?: number | string;
  wins?: number | string;
  losses?: number | string;
  zeni?: number | string;
}

interface RawCountRow {
  cards?: number | string;
  series?: number | string;
  profiles?: number | string;
}

function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

interface RawCardRow {
  id?: string;
  slug?: string;
  name?: string;
  nameFr?: string | null;
  cardNumber?: string | null;
  rarity?: string | null;
  frontImageUrl?: string | null;
}

export async function loadGamesFrameworkSnapshot(): Promise<GamesFrameworkSnapshot> {
  let postgresOk = false;
  let archives: GamesArchiveEntry[] = [];
  let profiles: GamesLeaderboardProfile[] = [];
  let cards: GamesCardEntry[] = [];
  let cardCount = 0;
  let cardSeriesCount = 0;
  let playerProfiles = 0;

  try {
    const [archiveRes, profileRes, countRes, cardRes] = await Promise.all([
      db.execute(sql`
        SELECT slug, steam_app_id, title,
               engine_format AS archive_format,
               virtual_root AS cdn_prefix,
               cdn_origin,
               installed_files AS file_count,
               installed_bytes AS total_bytes,
               status
        FROM games_cdn_catalog
        ORDER BY installed_bytes DESC, title ASC
      `),
      db.execute(sql`
        SELECT "discordId", COALESCE(username, "discordId") AS username,
               COALESCE("soloWins", 0) + 1 AS level,
               COALESCE("pvpWins", 0) AS wins,
               COALESCE("pvpLosses", 0) AS losses,
               COALESCE(zenis, 0) AS zeni
        FROM "DragonCrystalProfile"
        ORDER BY "pvpWins" DESC, zenis DESC
        LIMIT 25
      `),
      db.execute(sql`
        SELECT
          (SELECT count(*)::int FROM "CardCatalogCard") AS cards,
          (SELECT count(*)::int FROM "CardCatalogSeries") AS series,
          (SELECT count(*)::int FROM "DragonCrystalProfile") AS profiles
      `),
      db.execute(sql`
        SELECT id, slug, name, "nameFr", "cardNumber", rarity, "frontImageUrl"
        FROM "CardCatalogCard"
        WHERE "frontImageUrl" IS NOT NULL AND "frontImageUrl" LIKE 'https://%'
        ORDER BY "createdAt" DESC
        LIMIT 48
      `),
    ]);

    postgresOk = true;
    archives = rowsOf<RawArchiveRow>(archiveRes).map((row) => {
      const prefix = String(row.cdn_prefix ?? `/Game/${row.slug ?? ""}`);
      return {
        slug: String(row.slug ?? ""),
        steamAppId: row.steam_app_id != null ? Number(row.steam_app_id) : null,
        title: String(row.title ?? row.slug ?? ""),
        archiveFormat: String(row.archive_format ?? "unknown"),
        cdnPrefix: prefix,
        cdnUrl: normalizeGameCdnUrl(row.cdn_origin, prefix),
        fileCount: Number(row.file_count ?? 0),
        totalBytes: Number(row.total_bytes ?? 0),
        status: String(row.status ?? "catalog"),
      };
    });

    profiles = rowsOf<RawProfileRow>(profileRes).map((row) => ({
      discordId: String(row.discordId ?? ""),
      username: String(row.username ?? "Guerrier"),
      level: Number(row.level ?? 1),
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      zeni: Number(row.zeni ?? 0),
    }));

    cards = rowsOf<RawCardRow>(cardRes).map((row) => {
      const rarity = String(row.rarity ?? "C");
      const cardNumber = String(row.cardNumber ?? row.id ?? "001");
      return {
        id: String(row.id ?? ""),
        slug: String(row.slug ?? ""),
        name: String(row.nameFr || row.name || "Carte Dragon Ball"),
        cardNumber,
        rarity,
        frontImageUrl: String(row.frontImageUrl ?? ""),
        power: computeCardPower(rarity, cardNumber),
      };
    });

    const counts = rowsOf<RawCountRow>(countRes)[0];
    cardCount = Number(counts?.cards ?? 0);
    cardSeriesCount = Number(counts?.series ?? 0);
    playerProfiles = Number(counts?.profiles ?? profiles.length);
  } catch {
    postgresOk = false;
  }

  const indexedFiles = archives.reduce((acc, a) => acc + a.fileCount, 0);
  const indexedBytes = archives.reduce((acc, a) => acc + a.totalBytes, 0);

  return {
    generatedAt: new Date().toISOString(),
    runtime: "bun+cloudflare-workers",
    storage: {
      postgres: postgresOk,
      cdnOrigin: SHENRON_GAMES_CDN_ORIGIN,
      edgeCacheTtlSeconds: 120,
    },
    totals: {
      archives: archives.length,
      indexedFiles,
      indexedBytes,
      cardCount,
      cardSeriesCount,
      playerProfiles,
      codecs: SHENRON_GAME_CODECS.length,
    },
    archives,
    profiles,
    cards,
    codecs: SHENRON_GAME_CODECS,
  };
}

export async function GET() {
  const snapshot = await loadGamesFrameworkSnapshot();
  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "public, max-age=30, s-maxage=120, stale-while-revalidate=600",
    },
  });
}
