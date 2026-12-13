// SPDX-License-Identifier: Apache-2.0
/**
 * Multi-source database & hybrid RAG retrieval engine for Dragon Ball Google Lens.
 *
 * Strictly executes PostgreSQL queries sequentially (Cloudflare Hyperdrive single-client
 * rule) while tolerating offline/degraded PG cleanly so Tier 0 perceptual results
 * remain available.
 */

import { inArray, ilike, or } from "drizzle-orm";
import { botCharacters, botEpisodes } from "@/db/bot-schema";
import { assetUrl } from "@/lib/assets";
import { searchPublicCardsQuick } from "@/lib/card-catalog";
import { SITE_URL } from "@/lib/config";
import { chercherDansPlanches } from "@/lib/databooks-transcription";
import { db } from "@/lib/db";
import { episodeSlug } from "@/lib/episode-series-links";
import { queryPublicGallery } from "@/lib/gallery-catalog";
import { formatEpisodeTimecode, formatSeriesName } from "@/lib/lens-frames";
import type { LensMatch, LensMatchKind, LensVisionInsights } from "@/lib/lens-types";
import { chercherPlanches } from "@/lib/manga-api";
import { chercherScenes } from "@/lib/scene-search";
import { searchShenronRag, usesShenronRag } from "@/lib/site-rag";

const HAS_JAPANESE_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;

function toSiteRelativeHref(href: string | null | undefined, fallback: string): string {
  if (!href) return fallback;
  const trimmed = href.trim();
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const siteOrigin = new URL(SITE_URL).origin;
    if (parsed.origin === siteOrigin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return trimmed;
  } catch {
    return fallback;
  }
}

function emptyCounts(): Record<LensMatchKind, number> {
  return {
    anime: 0,
    manga: 0,
    databook: 0,
    card: 0,
    character: 0,
    gallery: 0,
  };
}

function normalizeImageAsset(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null;
  const resolved = assetUrl(pathOrUrl);
  return resolved || null;
}

const DB_STEP_TIMEOUT_MS = 2_500;

async function withDbTimeout<T>(task: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("lens_db_timeout")), DB_STEP_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function isFatalDbFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("lens_db_timeout") ||
    msg.includes("econnrefused") ||
    msg.includes("enotfound") ||
    msg.includes("etimedout") ||
    msg.includes("connection") ||
    msg.includes("connect") ||
    msg.includes("hyperdrive")
  );
}

async function enrichAnimeEpisodeMatches(matches: LensMatch[]): Promise<{ dbFailed: boolean }> {
  const episodeIds = Array.from(
    new Set(
      matches
        .filter((m) => m.kind === "anime" && typeof m.metadata?.episodeId === "number")
        .map((m) => Number(m.metadata?.episodeId))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  );
  if (episodeIds.length === 0) return { dbFailed: false };

  try {
    const rows = await withDbTimeout(
      db
        .select({
          id: botEpisodes.id,
          series: botEpisodes.series,
          numberInSeries: botEpisodes.numberInSeries,
          title: botEpisodes.title,
          titleJa: botEpisodes.titleJa,
          synopsis: botEpisodes.synopsis,
          synopsisFr: botEpisodes.synopsisFr,
        })
        .from(botEpisodes)
        .where(inArray(botEpisodes.id, episodeIds)),
    );

    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const match of matches) {
      const epId = Number(match.metadata?.episodeId);
      const row = byId.get(epId);
      if (!row) continue;
      const slug = episodeSlug({ id: row.id, title: row.title });
      const tcSec = Number(match.metadata?.timecodeSec ?? 0);
      const seriesLabel = formatSeriesName(row.series ?? String(match.metadata?.series ?? ""));
      const epNum = row.numberInSeries ?? Number(match.metadata?.episodeNumber ?? 0);
      match.title = row.title || match.title;
      match.subtitle = `${seriesLabel} · Ep. ${epNum}`;
      match.locator = `${seriesLabel} · Ep. ${epNum} · ${formatEpisodeTimecode(tcSec)}`;
      match.url = `/tv/watch/${slug}${tcSec > 0 ? `?t=${Math.floor(tcSec)}` : ""}`;
      match.excerptFr = row.synopsisFr ?? row.synopsis ?? match.excerptFr;
      match.excerptJa = row.titleJa ?? match.excerptJa;
      match.canonQuery = row.title ? `${row.title} ${seriesLabel}` : match.canonQuery;
      match.canonUrl = `/wiki/canon?q=${encodeURIComponent(match.canonQuery)}`;
    }
    return { dbFailed: false };
  } catch (error) {
    // Keep base Tier 0 frame metadata cleanly if PostgreSQL is offline or timed out.
    return { dbFailed: isFatalDbFailure(error) };
  }
}

export interface LensDbSearchOutput {
  matches: LensMatch[];
  degradedReason: string | null;
}

export async function runLensMultiSourceSearch(input: {
  vision: LensVisionInsights;
  perceptualMatches: LensMatch[];
  hint?: string | null;
  limitPerSource?: number;
}): Promise<LensDbSearchOutput> {
  const limit = input.limitPerSource ?? 6;
  const collected: LensMatch[] = input.perceptualMatches.map((m) => ({ ...m }));
  const queries = [...input.vision.searchQueries];
  if (input.hint?.trim()) {
    const cleanHint = input.hint.trim();
    if (!queries.some((q) => q.toLowerCase() === cleanHint.toLowerCase())) {
      queries.unshift(cleanHint);
    }
  }

  let dbErrorCount = 0;
  let dbUnavailable = false;

  // Step 1: Enrich Tier 0 perceptual anime matches with canonical episode slugs & titles.
  const epStatus = await enrichAnimeEpisodeMatches(collected);
  if (epStatus.dbFailed) {
    dbErrorCount++;
    dbUnavailable = true;
  }

  const primaryQuery = queries[0] ?? null;
  const secondaryQuery =
    queries.find((q) => q !== primaryQuery && HAS_JAPANESE_RE.test(q)) ?? queries[1] ?? null;

  // Step 2: Query Manga (`bot.db_manga_pages`) sequentially.
  if (primaryQuery && !dbUnavailable) {
    const mangaQueries = [primaryQuery, ...(secondaryQuery ? [secondaryQuery] : [])];
    for (let qi = 0; qi < mangaQueries.length; qi++) {
      if (dbUnavailable) break;
      const q = mangaQueries[qi]!;
      try {
        const res = await withDbTimeout(chercherPlanches(q, { limit }));
        for (const r of res) {
          const isJa = HAS_JAPANESE_RE.test(r.excerpt);
          const fallbackHref = `/wiki/manga?q=${encodeURIComponent(q)}`;
          const href = toSiteRelativeHref(r.href, fallbackHref);
          const chapterLabel = r.chapter_id ? ` · Ch. ${r.chapter_id}` : "";
          const locator = `${r.series} · Vol. ${r.volume}${chapterLabel} · p.${r.page}`;
          const baseScore = Math.min(95, Math.max(52, Math.round(r.score) - qi * 4));
          const canonQuery = `${q} manga ${r.series} p.${r.page}`;

          collected.push({
            id: `manga:${r.series}:${r.volume}:${r.chapter_id ?? "v"}:${r.page}`,
            kind: "manga",
            score: baseScore,
            tier: "vision+db",
            title: `${r.series} · Vol. ${r.volume}`,
            subtitle: r.snippet.replace(/<\/?mark>/g, "").slice(0, 140),
            locator,
            url: href,
            imageUrl: normalizeImageAsset(r.image),
            excerptJa: isJa ? r.excerpt : null,
            excerptFr: isJa ? null : r.excerpt,
            canonQuery,
            canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
            matchSignals: [isJa ? "ocrJa" : "ocrText", "mangaDb"],
            metadata: {
              series: r.series,
              volume: r.volume,
              chapterId: r.chapter_id,
              page: r.page,
            },
          });
        }
      } catch (error) {
        dbErrorCount++;
        if (isFatalDbFailure(error)) dbUnavailable = true;
      }
    }
  }

  // Step 3: Query Databooks (`bot.db_databooks`) sequentially.
  if (primaryQuery && !dbUnavailable) {
    const dbQueries = [primaryQuery, ...(secondaryQuery ? [secondaryQuery] : [])];
    for (let qi = 0; qi < dbQueries.length; qi++) {
      if (dbUnavailable) break;
      const q = dbQueries[qi]!;
      try {
        const res = await withDbTimeout(chercherDansPlanches(q, { limit }));
        res.items.forEach((item, idx) => {
          const itemTitle = item.title?.trim() || `#${item.databookId}`;
          const score = Math.max(50, 91 - idx * 5 - qi * 4);
          const locator = `${itemTitle} · p.${item.number}`;
          const canonQuery = `${itemTitle} ${q}`;
          collected.push({
            id: `databook:${item.databookId}:p${item.number}`,
            kind: "databook",
            score,
            tier: "vision+db",
            title: itemTitle,
            subtitle: item.category ?? "",
            locator,
            url: `/wiki/databooks/${item.databookId}?page=${item.number}`,
            imageUrl: normalizeImageAsset(item.image ?? item.cover),
            excerptJa: item.text ?? null,
            excerptFr: item.textFr ?? null,
            canonQuery,
            canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
            matchSignals: ["databookDb", item.textFr ? "translationFr" : "ocrJa"],
            metadata: {
              databookId: item.databookId,
              page: item.number,
              category: item.category,
            },
          });
        });
      } catch (error) {
        dbErrorCount++;
        if (isFatalDbFailure(error)) dbUnavailable = true;
      }
    }
  }

  // Step 4: Query Anime scenes (`bot.db_episodes`) by text/caption when available.
  if (primaryQuery && !dbUnavailable) {
    try {
      const scenes = await withDbTimeout(chercherScenes(primaryQuery, limit));
      scenes.forEach((scene, idx) => {
        const seriesLabel = formatSeriesName(scene.series);
        const safeTitle = scene.title?.trim() || `${seriesLabel} Ep. ${scene.numberInSeries}`;
        const locator = `${seriesLabel} · Ep. ${scene.numberInSeries}`;
        const url = toSiteRelativeHref(
          scene.href,
          `/tv/watch/${episodeSlug({ id: scene.id, title: safeTitle })}`,
        );
        const canonQuery = `${safeTitle} ${seriesLabel}`;
        collected.push({
          id: `anime-scene:${scene.id}`,
          kind: "anime",
          score: Math.min(92, Math.max(48, Math.round(scene.score) || 84 - idx * 5)),
          tier: "vision+db",
          title: safeTitle,
          subtitle: `${seriesLabel} · Ep. ${scene.numberInSeries}`,
          locator,
          url,
          imageUrl: normalizeImageAsset(scene.image),
          excerptJa: null,
          excerptFr: scene.extrait || null,
          canonQuery,
          canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
          matchSignals: [
            "sceneDb",
            ...(input.vision.characters.length > 0 ? ["visionEntity"] : []),
          ],
          metadata: {
            episodeId: scene.id,
            series: scene.series,
            episodeNumber: scene.numberInSeries,
          },
        });
      });
    } catch (error) {
      dbErrorCount++;
      if (isFatalDbFailure(error)) dbUnavailable = true;
    }
  }

  // Step 5: Query Cards (`card_catalog_cards`).
  const cardQuery =
    input.vision.characters[0] && input.vision.transformations[0]
      ? `${input.vision.characters[0]} ${input.vision.transformations[0]}`
      : (input.vision.characters[0] ?? primaryQuery);

  if (cardQuery && !dbUnavailable) {
    try {
      const cards = await withDbTimeout(searchPublicCardsQuick(cardQuery, { limit }));
      cards.forEach((entry, idx) => {
        const title = entry.card.nameFr ?? entry.card.name;
        const setCode = entry.set.productCode ?? entry.set.slug;
        const locator = `${entry.series.name} · ${setCode} · ${entry.card.cardNumber}`;
        const canonQuery = `${title} ${entry.card.cardNumber}`;
        collected.push({
          id: `card:${entry.card.slug}`,
          kind: "card",
          score: Math.max(46, 86 - idx * 6),
          tier: "vision+db",
          title,
          subtitle: entry.set.name,
          locator,
          url: `/wiki/cards/${entry.card.slug}`,
          imageUrl: normalizeImageAsset(entry.card.frontImageUrl ?? entry.card.backImageUrl),
          excerptJa: entry.card.nameJa ?? null,
          excerptFr: entry.card.description ?? null,
          canonQuery,
          canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
          matchSignals: ["cardCatalog"],
          metadata: {
            cardNumber: entry.card.cardNumber,
            rarity: entry.card.rarity ?? null,
          },
        });
      });
    } catch (error) {
      dbErrorCount++;
      if (isFatalDbFailure(error)) dbUnavailable = true;
    }
  }

  // Step 6: Query Canonical Characters (`bot.db_characters`) for detected entities.
  const charQuery = input.vision.characters[0] ?? primaryQuery;
  if (charQuery && charQuery.length >= 2 && !dbUnavailable) {
    try {
      const pattern = `%${charQuery}%`;
      const chars = await withDbTimeout(
        db
          .select({
            id: botCharacters.id,
            name: botCharacters.name,
            nameJa: botCharacters.nameJa,
            image: botCharacters.image,
            race: botCharacters.race,
            description: botCharacters.description,
          })
          .from(botCharacters)
          .where(or(ilike(botCharacters.name, pattern), ilike(botCharacters.nameJa, pattern)))
          .limit(4),
      );

      chars.forEach((ch, idx) => {
        const canonQuery = ch.name;
        collected.push({
          id: `character:${ch.id}`,
          kind: "character",
          score: Math.max(50, 88 - idx * 5),
          tier: "vision+db",
          title: ch.name,
          subtitle: ch.race ?? "",
          locator: ch.nameJa ? `${ch.name} (${ch.nameJa})` : ch.name,
          url: `/wiki/characters/${ch.id}`,
          imageUrl: normalizeImageAsset(ch.image),
          excerptJa: ch.nameJa ?? null,
          excerptFr: ch.description?.slice(0, 180) ?? null,
          canonQuery,
          canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
          matchSignals: ["characterWiki"],
          metadata: {
            characterId: ch.id,
          },
        });
      });
    } catch (error) {
      dbErrorCount++;
      if (isFatalDbFailure(error)) dbUnavailable = true;
    }
  }

  // Step 7: Query Public Gallery (`queryPublicGallery`).
  if (primaryQuery && !dbUnavailable) {
    try {
      const gal = await withDbTimeout(queryPublicGallery({ q: primaryQuery, limit: 4 }));
      gal.items.forEach((item, idx) => {
        collected.push({
          id: `gallery:${item.id}`,
          kind: "gallery",
          score: Math.max(44, 78 - idx * 5),
          tier: "vision+db",
          title: item.title,
          subtitle: item.series,
          locator: `${item.entityType} · ${item.series}`,
          url: toSiteRelativeHref(item.url, `/tv/gallery?q=${encodeURIComponent(primaryQuery)}`),
          imageUrl: normalizeImageAsset(item.thumbnailUrl ?? item.url),
          excerptJa: null,
          excerptFr: item.author ?? null,
          canonQuery: item.title,
          canonUrl: `/wiki/canon?q=${encodeURIComponent(item.title)}`,
          matchSignals: ["galleryDb"],
        });
      });
    } catch {
      // Gallery lookup stays non-fatal if R2/DB is offline.
    }
  }

  // Step 8: Hybrid RAG cross-check when enabled.
  if (primaryQuery && usesShenronRag()) {
    try {
      const rag = await searchShenronRag(primaryQuery, 5);
      for (const hit of rag.results) {
        const targetText = (hit.snippet || hit.content || hit.title || "").toLowerCase();
        for (const existing of collected) {
          if (
            targetText &&
            (targetText.includes(existing.title.toLowerCase()) ||
              (existing.excerptFr &&
                targetText.includes(existing.excerptFr.slice(0, 32).toLowerCase())))
          ) {
            existing.score = Math.min(100, existing.score + 7);
            existing.tier = "hybrid";
            if (!existing.matchSignals.includes("hybridRag")) {
              existing.matchSignals.push("hybridRag");
            }
          }
        }
      }
    } catch {
      // Graceful non-fatal fallback if RAG sidecar is unavailable.
    }
  }

  // Merge duplicates & preserve highest scoring tier representation.
  const deduped = new Map<string, LensMatch>();
  for (const item of collected) {
    const key = `${item.kind}:${item.url}`;
    const prev = deduped.get(key);
    if (!prev) {
      deduped.set(key, item);
      continue;
    }
    const mergedSignals = Array.from(new Set([...prev.matchSignals, ...item.matchSignals]));
    const boostedScore = Math.min(100, Math.max(prev.score, item.score) + 5);
    const tier = prev.tier !== item.tier || mergedSignals.length >= 3 ? "hybrid" : prev.tier;
    deduped.set(key, {
      ...(item.score > prev.score ? item : prev),
      score: boostedScore,
      tier,
      matchSignals: mergedSignals,
      excerptJa: prev.excerptJa ?? item.excerptJa,
      excerptFr: prev.excerptFr ?? item.excerptFr,
    });
  }

  // Boost kinds aligned with Vision's mediaKindHint
  const candidates = Array.from(deduped.values());
  if (input.vision.mediaKindHint) {
    for (const m of candidates) {
      if (m.kind === input.vision.mediaKindHint) {
        m.score = Math.min(100, m.score + 4);
      }
    }
  }
  const ranked = candidates.toSorted((a, b) => b.score - a.score).slice(0, 30);

  return {
    matches: ranked,
    degradedReason:
      dbErrorCount > 0 && ranked.length === input.perceptualMatches.length
        ? "db_offline_perceptual_only"
        : null,
  };
}

export function summarizeLensCounts(matches: readonly LensMatch[]): Record<LensMatchKind, number> {
  const counts = emptyCounts();
  for (const m of matches) {
    counts[m.kind] = (counts[m.kind] ?? 0) + 1;
  }
  return counts;
}
