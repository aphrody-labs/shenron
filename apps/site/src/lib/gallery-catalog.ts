// SPDX-License-Identifier: Apache-2.0
/**
 * Public TV Gallery catalog with smart/fuzzy search, dynamic facets, full sorting,
 * multi-modality media across 100% of the Dragon Ball corpus (characters + XV2 portraits,
 * variants, appearances, relations, arcs, episodes + scene previews, movies, manga volumes &
 * chapters, DragonBallCN & media volumes/publications, databooks, interviews, transformations,
 * techniques, battles, sagas, planets, games, items, dragons, locations, voice actors,
 * contributors, official cards, news, editorial posts, Toriyama SVGs, R2 community uploads,
 * AND every catalogued/orphaned `db_assets` file served nowhere else).
 */
import "server-only";
import { desc, eq, isNotNull } from "drizzle-orm";
import { listToriyamaIcons } from "@aphrody/shenron-ui/toriyama-svg/icons";
import { db } from "@/lib/db";
import { cardCatalogCards, posts } from "@/db/schema";
import {
  botAssets,
  botBattles,
  botCharacterArcs,
  botCharacterRelations,
  botCharacters,
  botCharacterVariantAppearances,
  botCharacterVariants,
  botContributors,
  botDatabooks,
  botDragonballcnVolumes,
  botDragons,
  botEpisodes,
  botGames,
  botItems,
  botLocations,
  botMangaChapters,
  botMangaVolumes,
  botMediaPublications,
  botMediaVolumes,
  botMovies,
  botNews,
  botPlanets,
  botSagas,
  botTechniques,
  botTransformations,
  botVoiceActors,
} from "@/db/bot-schema";
import { assetUrl } from "@/lib/assets";
import { CDN_ORIGIN, SITE_URL } from "@/lib/config";
import {
  filterAndPaginateGallery,
  type GalleryEntityType,
  type GalleryFacets,
  type GalleryFilterOptions,
  type GalleryItem,
  type GalleryLinkedFilter,
  type GalleryMediaKind,
  type GallerySearchResponse,
  type GallerySort,
} from "@/lib/gallery-fuzzy";

export type {
  GalleryEntityType,
  GalleryFacets,
  GalleryItem,
  GalleryLinkedFilter,
  GalleryMediaKind,
  GallerySearchResponse,
  GallerySort,
};

export type GalleryQueryOptions = GalleryFilterOptions;

interface R2ListedObject {
  key: string;
  size: number;
  uploaded?: Date | string;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
}

interface R2BucketLike {
  list(options?: {
    prefix?: string;
    limit?: number;
    include?: Array<"httpMetadata" | "customMetadata">;
  }): Promise<{ objects: R2ListedObject[] }>;
}

const CORPUS_CACHE_TTL_MS = 60_000;
let corpusCache: { expiresAt: number; items: GalleryItem[] } | null = null;
let corpusInFlight: Promise<GalleryItem[]> | null = null;

async function getCdnBucket(): Promise<R2BucketLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketLike } };
    return cf.env?.CDN ?? null;
  } catch {
    return null;
  }
}

function isoFromEpoch(value: Date | number | string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? fallback : value.toISOString();
  if (typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
  }
  if (!Number.isFinite(value)) return fallback;
  const ms = value > 1e12 ? value : value * 1000;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function inferMimeFromPath(path: string, fallback = "image/webp"): string {
  const clean = path.toLowerCase().split("?")[0] ?? "";
  if (clean.endsWith(".svg")) return "image/svg+xml";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".gif")) return "image/gif";
  if (clean.endsWith(".avif")) return "image/avif";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".mp4")) return "video/mp4";
  if (clean.endsWith(".webm")) return "video/webm";
  return fallback;
}

function inferKindFromMime(mime: string): GalleryMediaKind {
  if (mime === "image/svg+xml") return "svg";
  if (mime.startsWith("video/")) return "video";
  return "image";
}

function bucketFromPath(path: string): string {
  const clean = path.replace(/^\.?\/*/, "").toLowerCase();
  if (clean.includes("manga") || clean.includes("dragonballcn")) return "manga";
  if (clean.includes("databook") || clean.includes("interview")) return "databooks";
  if (clean.includes("episode") || clean.includes("movie") || clean.includes("tv")) return "tv";
  if (clean.includes("xv2") || clean.includes("game")) return "games";
  if (clean.includes("wiki")) return "wiki";
  return "assets";
}

function titleFromPath(path: string): string {
  const file = path.split("/").at(-1) ?? path;
  return (
    file
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim() || file
  );
}

/** Expired/ephemeral Discord CDN attachment URLs return 404 once `ex=` elapses. */
function isEphemeralDiscordUrl(url: string): boolean {
  return /^https?:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/attachments\//i.test(url);
}

/** Strip Discord markdown (`**`, `__`, `~~`, backticks) and leading emoji/channel prefixes from news titles. */
function cleanDiscordTitle(raw: string): string {
  return raw
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s・|│›»–—-]+/u, "")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function staticToriyamaSvgItems(): GalleryItem[] {
  const specs = [
    {
      id: "dragon-ball-4",
      title: "Dragon Ball 4 étoiles (Suu Shinchuu)",
      path: "dragon-ball?stars=4&size=512",
      tags: ["dragon-ball", "4-stars", "toriyama", "svg"],
    },
    {
      id: "dragon-ball-1",
      title: "Dragon Ball 1 étoile (Ii Shinchuu)",
      path: "dragon-ball?stars=1&size=512",
      tags: ["dragon-ball", "1-star", "toriyama", "svg"],
    },
    {
      id: "dragon-ball-7",
      title: "Dragon Ball 7 étoiles (Chii Shinchuu)",
      path: "dragon-ball?stars=7&size=512",
      tags: ["dragon-ball", "7-stars", "toriyama", "svg"],
    },
    {
      id: "kinto-un",
      title: "Kinto-Un (Nuage Magique)",
      path: "kinto-un?size=512",
      tags: ["kinto-un", "nuage", "goku", "toriyama", "svg"],
    },
    {
      id: "radar",
      title: "Dragon Radar (Capsule Corp)",
      path: "radar?size=512",
      tags: ["radar", "bulma", "capsule-corp", "toriyama", "svg"],
    },
    {
      id: "kanji-kame",
      title: "Kanji Kame (École de la Tortue)",
      path: "kanji?symbol=kame&size=512",
      tags: ["kanji", "kame", "tortue", "toriyama", "svg"],
    },
    {
      id: "kanji-kaio",
      title: "Kanji Kaio (Roi Kaio)",
      path: "kanji?symbol=kaio&size=512",
      tags: ["kanji", "kaio", "toriyama", "svg"],
    },
  ];
  const heroItems: GalleryItem[] = specs.map((s) => {
    const url = `${SITE_URL}/api/assets/toriyama-svg/${s.path}`;
    return {
      id: `svg-${s.id}`,
      title: s.title,
      kind: "svg",
      entityType: "svg",
      entityId: s.id,
      series: "DB",
      mimeType: "image/svg+xml",
      thumbnailUrl: url,
      url,
      downloadUrl: url,
      contextUrl: `${SITE_URL}/api/assets/toriyama-svg`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&title=${encodeURIComponent(s.title)}&layout=card&embed=1`,
      tags: s.tags,
      linked: true,
      bucket: "toriyama-svg",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
  });

  const iconItems: GalleryItem[] = listToriyamaIcons().map((icon) => {
    const url = `${SITE_URL}/api/assets/toriyama-svg/${encodeURIComponent(icon.id)}?size=256&variant=ink`;
    return {
      id: `svg-icon-${icon.id}`,
      title: `${icon.label} (Tome ${icon.volume}, Ch. ${icon.chapter})`,
      titleJa: icon.labelJa,
      kind: "svg",
      entityType: "svg",
      entityId: icon.id,
      series: icon.volume >= 17 ? "DBZ" : "DB",
      mimeType: "image/svg+xml",
      thumbnailUrl: url,
      url,
      downloadUrl: `${SITE_URL}/api/assets/toriyama-svg/${encodeURIComponent(icon.id)}?size=512&variant=duotone`,
      contextUrl: `${SITE_URL}/api/assets/toriyama-svg`,
      composeUrl: `${SITE_URL}/api/assets/compose?svg=${encodeURIComponent(icon.id)}&title=${encodeURIComponent(icon.label)}&subtitle=${encodeURIComponent(`Tome ${icon.volume} · Chapitre ${icon.chapter}`)}&layout=card`,
      tags: [
        ...icon.tags,
        icon.category,
        `vol-${icon.volume}`,
        `ch-${icon.chapter}`,
        "icon",
        "toriyama",
        "svg",
      ],
      linked: true,
      bucket: "toriyama-svg",
      createdAt: "2026-01-02T00:00:00.000Z",
    };
  });

  return [...heroItems, ...iconItems];
}

async function fetchCommunityUploads(): Promise<GalleryItem[]> {
  const bucket = await getCdnBucket();
  if (!bucket) return [];
  try {
    const listed = await bucket.list({
      prefix: "assets/gallery/public/",
      limit: 500,
      include: ["httpMetadata", "customMetadata"],
    });
    return listed.objects.map((obj) => {
      const meta = obj.customMetadata ?? {};
      const url = `${CDN_ORIGIN}/${obj.key.split("/").map(encodeURIComponent).join("/")}`;
      const name = obj.key.split("/").at(-1) ?? obj.key;
      const title = meta.title || name;
      const series = meta.series || "DB";
      const tags = meta.tags
        ? meta.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : ["community", "upload"];
      return {
        id: `community-${name}`,
        title,
        kind: "community",
        entityType: "community",
        entityId: name,
        series,
        mimeType: obj.httpMetadata?.contentType || "image/webp",
        thumbnailUrl: url,
        url,
        downloadUrl: url,
        contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(url)}`,
        composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
        tags: [...tags, "community"],
        author: meta.author || "Communauté DBFR",
        linked: true,
        bucket: "community",
        createdAt: obj.uploaded ? new Date(obj.uploaded).toISOString() : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

async function buildPublicGalleryCorpus(): Promise<GalleryItem[]> {
  // Sequential queries on Hyperdrive `db` (single `pg.Client` per Workers request; never `Promise.all`).
  const community = await fetchCommunityUploads();
  const chars = await db
    .select({
      id: botCharacters.id,
      slug: botCharacters.slug,
      name: botCharacters.name,
      nameJa: botCharacters.nameJa,
      race: botCharacters.race,
      image: botCharacters.image,
      portraitXv2: botCharacters.portraitXv2,
    })
    .from(botCharacters)
    .where(eq(botCharacters.visible, true))
    .orderBy(desc(botCharacters.id))
    .catch(() => []);

  const episodes = await db
    .select({
      id: botEpisodes.id,
      series: botEpisodes.series,
      numberInSeries: botEpisodes.numberInSeries,
      title: botEpisodes.title,
      titleJa: botEpisodes.titleJa,
      image: botEpisodes.image,
      scenePreview: botEpisodes.scenePreview,
      airDate: botEpisodes.airDate,
    })
    .from(botEpisodes)
    .where(eq(botEpisodes.visible, true))
    .orderBy(desc(botEpisodes.id))
    .catch(() => []);

  const movies = await db
    .select({
      id: botMovies.id,
      slug: botMovies.slug,
      title: botMovies.title,
      titleJa: botMovies.titleJa,
      series: botMovies.series,
      poster: botMovies.poster,
      releaseDate: botMovies.releaseDate,
    })
    .from(botMovies)
    .where(eq(botMovies.visible, true))
    .orderBy(desc(botMovies.id))
    .catch(() => []);

  const mangas = await db
    .select({
      id: botMangaVolumes.id,
      series: botMangaVolumes.series,
      volumeNumber: botMangaVolumes.volumeNumber,
      title: botMangaVolumes.title,
      titleJa: botMangaVolumes.titleJa,
      cover: botMangaVolumes.cover,
      publishedAt: botMangaVolumes.publishedAt,
    })
    .from(botMangaVolumes)
    .where(eq(botMangaVolumes.visible, true))
    .orderBy(desc(botMangaVolumes.id))
    .catch(() => []);

  const mangaChapters = await db
    .select({
      id: botMangaChapters.id,
      series: botMangaChapters.series,
      chapterNumber: botMangaChapters.chapterNumber,
      title: botMangaChapters.title,
      titleJa: botMangaChapters.titleJa,
      cover: botMangaChapters.cover,
      publishedAt: botMangaChapters.publishedAt,
    })
    .from(botMangaChapters)
    .where(isNotNull(botMangaChapters.cover))
    .orderBy(desc(botMangaChapters.id))
    .catch(() => []);

  const mediaVolumes = await db
    .select({
      id: botMediaVolumes.id,
      slug: botMediaVolumes.slug,
      number: botMediaVolumes.number,
      title: botMediaVolumes.title,
      cover: botMediaVolumes.cover,
    })
    .from(botMediaVolumes)
    .where(isNotNull(botMediaVolumes.cover))
    .orderBy(desc(botMediaVolumes.id))
    .catch(() => []);

  const mediaPublications = await db
    .select({
      id: botMediaPublications.id,
      publicationType: botMediaPublications.publicationType,
      title: botMediaPublications.title,
      titleJa: botMediaPublications.titleJa,
      cover: botMediaPublications.cover,
      publishedAt: botMediaPublications.publishedAt,
    })
    .from(botMediaPublications)
    .where(isNotNull(botMediaPublications.cover))
    .orderBy(desc(botMediaPublications.id))
    .catch(() => []);

  const dragonballcnVolumes = await db
    .select({
      did: botDragonballcnVolumes.did,
      category: botDragonballcnVolumes.category,
      title: botDragonballcnVolumes.title,
      arc: botDragonballcnVolumes.arc,
      coverUrl: botDragonballcnVolumes.coverUrl,
      date: botDragonballcnVolumes.date,
    })
    .from(botDragonballcnVolumes)
    .where(isNotNull(botDragonballcnVolumes.coverUrl))
    .catch(() => []);

  const databooks = await db
    .select({
      id: botDatabooks.id,
      title: botDatabooks.title,
      titleJa: botDatabooks.titleJa,
      kind: botDatabooks.kind,
      category: botDatabooks.category,
      cover: botDatabooks.cover,
      publishedAt: botDatabooks.publishedAt,
    })
    .from(botDatabooks)
    .where(eq(botDatabooks.visible, true))
    .orderBy(desc(botDatabooks.id))
    .catch(() => []);

  const transformations = await db
    .select({
      id: botTransformations.id,
      name: botTransformations.name,
      image: botTransformations.image,
    })
    .from(botTransformations)
    .where(eq(botTransformations.visible, true))
    .orderBy(desc(botTransformations.id))
    .catch(() => []);

  const planets = await db
    .select({
      id: botPlanets.id,
      name: botPlanets.name,
      nameJa: botPlanets.nameJa,
      image: botPlanets.image,
    })
    .from(botPlanets)
    .where(isNotNull(botPlanets.image))
    .orderBy(desc(botPlanets.id))
    .catch(() => []);

  const techniques = await db
    .select({
      id: botTechniques.id,
      slug: botTechniques.slug,
      name: botTechniques.name,
      nameJa: botTechniques.nameJa,
      type: botTechniques.type,
      image: botTechniques.image,
    })
    .from(botTechniques)
    .where(isNotNull(botTechniques.image))
    .orderBy(desc(botTechniques.id))
    .catch(() => []);

  const battles = await db
    .select({
      id: botBattles.id,
      slug: botBattles.slug,
      title: botBattles.title,
      titleJa: botBattles.titleJa,
      series: botBattles.series,
      image: botBattles.image,
    })
    .from(botBattles)
    .where(isNotNull(botBattles.image))
    .orderBy(desc(botBattles.id))
    .catch(() => []);

  const contributors = await db
    .select({
      id: botContributors.id,
      slug: botContributors.slug,
      name: botContributors.name,
      nameJa: botContributors.nameJa,
      category: botContributors.category,
      image: botContributors.image,
    })
    .from(botContributors)
    .where(isNotNull(botContributors.image))
    .orderBy(desc(botContributors.id))
    .catch(() => []);

  const characterVariants = await db
    .select({
      id: botCharacterVariants.id,
      slug: botCharacterVariants.slug,
      label: botCharacterVariants.label,
      displayName: botCharacterVariants.displayName,
      nameJa: botCharacterVariants.nameJa,
      form: botCharacterVariants.form,
      image: botCharacterVariants.image,
    })
    .from(botCharacterVariants)
    .where(isNotNull(botCharacterVariants.image))
    .orderBy(desc(botCharacterVariants.id))
    .catch(() => []);

  const variantAppearances = await db
    .select({
      id: botCharacterVariantAppearances.id,
      variantId: botCharacterVariantAppearances.variantId,
      image: botCharacterVariantAppearances.image,
      altText: botCharacterVariantAppearances.altText,
    })
    .from(botCharacterVariantAppearances)
    .where(eq(botCharacterVariantAppearances.visible, true))
    .orderBy(desc(botCharacterVariantAppearances.id))
    .catch(() => []);

  const characterRelations = await db
    .select({
      id: botCharacterRelations.id,
      slug: botCharacterRelations.slug,
      name: botCharacterRelations.name,
      nameJa: botCharacterRelations.nameJa,
      category: botCharacterRelations.category,
      image: botCharacterRelations.image,
    })
    .from(botCharacterRelations)
    .where(isNotNull(botCharacterRelations.image))
    .orderBy(desc(botCharacterRelations.id))
    .catch(() => []);

  const characterArcs = await db
    .select({
      characterId: botCharacterArcs.characterId,
      arcId: botCharacterArcs.arcId,
      note: botCharacterArcs.note,
      appearanceImage: botCharacterArcs.appearanceImage,
    })
    .from(botCharacterArcs)
    .where(isNotNull(botCharacterArcs.appearanceImage))
    .catch(() => []);

  const sagas = await db
    .select({
      id: botSagas.id,
      slug: botSagas.slug,
      name: botSagas.name,
      nameJa: botSagas.nameJa,
      series: botSagas.series,
      image: botSagas.image,
    })
    .from(botSagas)
    .where(eq(botSagas.visible, true))
    .orderBy(desc(botSagas.id))
    .catch(() => []);

  const games = await db
    .select({
      id: botGames.id,
      slug: botGames.slug,
      title: botGames.title,
      titleJa: botGames.titleJa,
      cover: botGames.cover,
      releaseDate: botGames.releaseDate,
    })
    .from(botGames)
    .where(eq(botGames.visible, true))
    .orderBy(desc(botGames.id))
    .catch(() => []);

  const items = await db
    .select({
      id: botItems.id,
      slug: botItems.slug,
      name: botItems.name,
      nameJa: botItems.nameJa,
      category: botItems.category,
      image: botItems.image,
    })
    .from(botItems)
    .where(eq(botItems.visible, true))
    .orderBy(desc(botItems.id))
    .catch(() => []);

  const dragons = await db
    .select({
      id: botDragons.id,
      slug: botDragons.slug,
      name: botDragons.name,
      nameJa: botDragons.nameJa,
      image: botDragons.image,
    })
    .from(botDragons)
    .where(eq(botDragons.visible, true))
    .orderBy(desc(botDragons.id))
    .catch(() => []);

  const locations = await db
    .select({
      id: botLocations.id,
      slug: botLocations.slug,
      name: botLocations.name,
      nameJa: botLocations.nameJa,
      realmType: botLocations.realmType,
      image: botLocations.image,
    })
    .from(botLocations)
    .where(eq(botLocations.visible, true))
    .orderBy(desc(botLocations.id))
    .catch(() => []);

  const voiceActors = await db
    .select({
      id: botVoiceActors.id,
      slug: botVoiceActors.slug,
      name: botVoiceActors.name,
      nameJa: botVoiceActors.nameJa,
      nationality: botVoiceActors.nationality,
      image: botVoiceActors.image,
    })
    .from(botVoiceActors)
    .where(eq(botVoiceActors.visible, true))
    .orderBy(desc(botVoiceActors.id))
    .catch(() => []);

  const cards = await db
    .select({
      id: cardCatalogCards.id,
      slug: cardCatalogCards.slug,
      name: cardCatalogCards.name,
      nameJa: cardCatalogCards.nameJa,
      cardNumber: cardCatalogCards.cardNumber,
      rarity: cardCatalogCards.rarity,
      frontImageUrl: cardCatalogCards.frontImageUrl,
      createdAt: cardCatalogCards.createdAt,
    })
    .from(cardCatalogCards)
    .where(isNotNull(cardCatalogCards.frontImageUrl))
    .orderBy(desc(cardCatalogCards.createdAt))
    .catch(() => []);

  const editorialPosts = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      cover: posts.cover,
      publishedAt: posts.publishedAt,
    })
    .from(posts)
    .where(eq(posts.published, true))
    .orderBy(desc(posts.publishedAt))
    .catch(() => []);

  const news = await db
    .select({
      id: botNews.id,
      title: botNews.title,
      titleJa: botNews.titleJa,
      category: botNews.category,
      image: botNews.image,
      publishedAt: botNews.publishedAt,
    })
    .from(botNews)
    .orderBy(desc(botNews.id))
    .catch(() => []);

  const assets = await db
    .select({
      id: botAssets.id,
      path: botAssets.path,
      mimeType: botAssets.mimeType,
      entityType: botAssets.entityType,
      entityId: botAssets.entityId,
      role: botAssets.role,
      attribution: botAssets.attribution,
      createdAt: botAssets.createdAt,
    })
    .from(botAssets)
    .orderBy(desc(botAssets.id))
    .catch(() => []);

  const allItems: GalleryItem[] = [...community, ...staticToriyamaSvgItems()];
  const seenUrls = new Set<string>(allItems.map((item) => item.url));

  const pushUnique = (item: GalleryItem) => {
    if (!item.url || isEphemeralDiscordUrl(item.url) || seenUrls.has(item.url)) return;
    if (item.thumbnailUrl && isEphemeralDiscordUrl(item.thumbnailUrl)) return;
    allItems.push(item);
    seenUrls.add(item.url);
    if (item.thumbnailUrl) seenUrls.add(item.thumbnailUrl);
  };

  for (const c of chars) {
    const slug = c.slug || String(c.id);
    const img = assetUrl(c.image);
    if (img) {
      pushUnique({
        id: `char-${c.id}`,
        title: c.name,
        titleJa: c.nameJa,
        kind: "image",
        entityType: "character",
        entityId: slug,
        series: "DBZ",
        mimeType: inferMimeFromPath(img),
        thumbnailUrl: img,
        url: img,
        downloadUrl: img,
        contextUrl: `${SITE_URL}/api/assets/context?type=character&slug=${encodeURIComponent(slug)}`,
        composeUrl: `${SITE_URL}/api/assets/compose?type=character&slug=${encodeURIComponent(slug)}&layout=sheet&embed=1`,
        tags: ["personnage", "character", c.race ?? ""].filter(Boolean),
        linked: true,
        bucket: "wiki",
        createdAt: `2025-01-01T00:00:${String(c.id % 60).padStart(2, "0")}.000Z`,
      });
    }
    const xv2 = assetUrl(c.portraitXv2);
    if (xv2 && !seenUrls.has(xv2)) {
      pushUnique({
        id: `char-xv2-${c.id}`,
        title: `${c.name} (Portrait XV2)`,
        titleJa: c.nameJa,
        kind: "image",
        entityType: "character",
        entityId: slug,
        series: "DBZ",
        mimeType: inferMimeFromPath(xv2),
        thumbnailUrl: xv2,
        url: xv2,
        downloadUrl: xv2,
        contextUrl: `${SITE_URL}/api/assets/context?type=character&slug=${encodeURIComponent(slug)}`,
        composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(xv2)}&title=${encodeURIComponent(c.name)}&layout=card&embed=1`,
        tags: ["personnage", "character", "xv2", "portrait", c.race ?? ""].filter(Boolean),
        linked: true,
        bucket: "games",
        createdAt: `2025-01-01T00:00:${String(c.id % 60).padStart(2, "0")}.000Z`,
      });
    }
  }

  for (const ep of episodes) {
    const thumb = assetUrl(ep.image);
    const epNum = ep.numberInSeries ?? ep.id;
    const label = `${ep.series} #${epNum} — ${ep.title || `Épisode ${epNum}`}`;
    const createdAt = isoFromEpoch(
      ep.airDate,
      `2025-06-01T00:00:${String(ep.id % 60).padStart(2, "0")}.000Z`,
    );
    pushUnique({
      id: `ep-vid-${ep.id}`,
      title: label,
      titleJa: ep.titleJa,
      kind: "video",
      entityType: "episode",
      entityId: String(ep.id),
      series: ep.series,
      mimeType: "video/mp4",
      thumbnailUrl: thumb || `${SITE_URL}/api/assets/episode-clip?episode=${ep.id}&kind=frame`,
      url: `${SITE_URL}/api/assets/episode-clip?episode=${ep.id}&kind=video`,
      downloadUrl: `${SITE_URL}/api/assets/episode-clip?episode=${ep.id}&kind=gif&duration=3&fps=10`,
      contextUrl: `${SITE_URL}/api/assets/context?type=episode&id=${ep.id}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=episode&id=${ep.id}&layout=card&embed=1`,
      tags: ["episode", "video", "gif", ep.series],
      linked: true,
      bucket: "tv",
      createdAt,
    });
    const scene = assetUrl(ep.scenePreview);
    if (scene && !seenUrls.has(scene)) {
      pushUnique({
        id: `ep-scene-${ep.id}`,
        title: `${label} (Frame)`,
        titleJa: ep.titleJa,
        kind: "image",
        entityType: "episode",
        entityId: String(ep.id),
        series: ep.series,
        mimeType: inferMimeFromPath(scene),
        thumbnailUrl: scene,
        url: scene,
        downloadUrl: scene,
        contextUrl: `${SITE_URL}/api/assets/context?type=episode&id=${ep.id}`,
        composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(scene)}&title=${encodeURIComponent(label)}&layout=card&embed=1`,
        tags: ["episode", "frame", "scene", ep.series],
        linked: true,
        bucket: "tv",
        createdAt,
      });
    }
  }

  for (const m of movies) {
    const poster = assetUrl(m.poster);
    if (!poster) continue;
    pushUnique({
      id: `movie-${m.id}`,
      title: m.title,
      titleJa: m.titleJa,
      kind: "image",
      entityType: "movie",
      entityId: m.slug,
      series: m.series || "DBZ",
      mimeType: inferMimeFromPath(poster),
      thumbnailUrl: poster,
      url: poster,
      downloadUrl: poster,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(poster)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(poster)}&title=${encodeURIComponent(m.title)}&layout=poster&embed=1`,
      tags: ["film", "movie", "poster", m.series ?? ""].filter(Boolean),
      linked: true,
      bucket: "tv",
      createdAt: isoFromEpoch(
        m.releaseDate,
        `2025-04-01T00:00:${String(m.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  for (const v of mangas) {
    const cover = assetUrl(v.cover);
    if (!cover) continue;
    const title = v.title || `${v.series} Tome ${v.volumeNumber ?? v.id}`;
    pushUnique({
      id: `manga-${v.id}`,
      title,
      titleJa: v.titleJa,
      kind: "image",
      entityType: "manga",
      entityId: String(v.id),
      series: v.series,
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?type=manga&id=${v.id}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=manga&id=${v.id}&layout=poster&embed=1`,
      tags: ["manga", "tome", "volume", v.series],
      linked: true,
      bucket: "manga",
      createdAt: isoFromEpoch(
        v.publishedAt,
        `2025-03-01T00:00:${String(v.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  for (const ch of mangaChapters) {
    const cover = assetUrl(ch.cover);
    if (!cover) continue;
    const title = ch.title || `${ch.series} Chapitre ${ch.chapterNumber ?? ch.id}`;
    pushUnique({
      id: `chapter-${ch.id}`,
      title,
      titleJa: ch.titleJa,
      kind: "image",
      entityType: "chapter",
      entityId: String(ch.id),
      series: ch.series,
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(cover)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(cover)}&title=${encodeURIComponent(title)}&layout=poster&embed=1`,
      tags: ["manga", "chapitre", "chapter", ch.series],
      linked: true,
      bucket: "manga",
      createdAt: isoFromEpoch(
        ch.publishedAt,
        `2025-03-02T00:00:${String(ch.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  for (const mv of mediaVolumes) {
    const cover = assetUrl(mv.cover);
    if (!cover) continue;
    const title = mv.title || `Tome ${mv.number}`;
    pushUnique({
      id: `media-vol-${mv.id}`,
      title,
      kind: "image",
      entityType: "manga",
      entityId: mv.slug,
      series: "DB",
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(cover)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(cover)}&title=${encodeURIComponent(title)}&layout=poster&embed=1`,
      tags: ["manga", "volume", "edition"],
      linked: true,
      bucket: "manga",
      createdAt: `2025-03-03T00:00:${String(mv.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const pub of mediaPublications) {
    const cover = assetUrl(pub.cover);
    if (!cover) continue;
    pushUnique({
      id: `media-pub-${pub.id}`,
      title: pub.title,
      titleJa: pub.titleJa,
      kind: "image",
      entityType: "databook",
      entityId: String(pub.id),
      series: "DB",
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(cover)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(cover)}&title=${encodeURIComponent(pub.title)}&layout=poster&embed=1`,
      tags: ["publication", pub.publicationType],
      linked: true,
      bucket: "databooks",
      createdAt: isoFromEpoch(
        pub.publishedAt,
        `2025-02-05T00:00:${String(pub.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  for (const dbcn of dragonballcnVolumes) {
    const cover = assetUrl(dbcn.coverUrl);
    if (!cover) continue;
    pushUnique({
      id: `dbcn-${dbcn.did}`,
      title: dbcn.title,
      kind: "image",
      entityType: "manga",
      entityId: dbcn.did,
      series: "DB",
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(cover)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(cover)}&title=${encodeURIComponent(dbcn.title)}&layout=poster&embed=1`,
      tags: ["manga", "archive", dbcn.category, dbcn.arc ?? ""].filter(Boolean),
      linked: true,
      bucket: "manga",
      createdAt: isoFromEpoch(dbcn.date, "2025-03-04T00:00:00.000Z"),
    });
  }

  for (const d of databooks) {
    const cover = assetUrl(d.cover);
    if (!cover) continue;
    const isInterview =
      d.kind.toLowerCase() === "interview" || (d.category ?? "").toLowerCase() === "interview";
    pushUnique({
      id: `${isInterview ? "interview" : "databook"}-${d.id}`,
      title: d.title,
      titleJa: d.titleJa,
      kind: "image",
      entityType: isInterview ? "interview" : "databook",
      entityId: String(d.id),
      series: "DB",
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?type=databook&id=${d.id}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=databook&id=${d.id}&layout=poster&embed=1`,
      tags: [isInterview ? "interview" : "databook", d.kind, d.category ?? ""].filter(Boolean),
      linked: true,
      bucket: "databooks",
      createdAt: isoFromEpoch(
        d.publishedAt,
        `2025-02-01T00:00:${String(d.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  for (const t of transformations) {
    const img = assetUrl(t.image);
    if (!img) continue;
    pushUnique({
      id: `transformation-${t.id}`,
      title: t.name,
      kind: "image",
      entityType: "transformation",
      entityId: String(t.id),
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(t.name)}&layout=card&embed=1`,
      tags: ["transformation", "forme"],
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-15T00:00:${String(t.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const p of planets) {
    const img = assetUrl(p.image);
    if (!img) continue;
    pushUnique({
      id: `planet-${p.id}`,
      title: p.name,
      titleJa: p.nameJa,
      kind: "image",
      entityType: "planet",
      entityId: String(p.id),
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(p.name)}&layout=card&embed=1`,
      tags: ["planete", "planet", "cosmologie"],
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-14T00:00:${String(p.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const tech of techniques) {
    const img = assetUrl(tech.image);
    if (!img) continue;
    pushUnique({
      id: `technique-${tech.id}`,
      title: tech.name,
      titleJa: tech.nameJa,
      kind: "image",
      entityType: "technique",
      entityId: tech.slug,
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(tech.name)}&layout=card&embed=1`,
      tags: ["technique", tech.type ?? ""].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-16T00:00:${String(tech.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const b of battles) {
    const img = assetUrl(b.image);
    if (!img) continue;
    pushUnique({
      id: `battle-${b.id}`,
      title: b.title,
      titleJa: b.titleJa,
      kind: "image",
      entityType: "battle",
      entityId: b.slug,
      series: b.series || "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(b.title)}&layout=card&embed=1`,
      tags: ["combat", "battle", b.series ?? ""].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-18T00:00:${String(b.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const contrib of contributors) {
    const img = assetUrl(contrib.image);
    if (!img) continue;
    pushUnique({
      id: `contributor-${contrib.id}`,
      title: contrib.name,
      titleJa: contrib.nameJa,
      kind: "image",
      entityType: "contributor",
      entityId: contrib.slug,
      series: "DB",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(contrib.name)}&layout=card&embed=1`,
      tags: ["staff", "contributor", contrib.category].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-05T00:00:${String(contrib.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const variant of characterVariants) {
    const img = assetUrl(variant.image);
    if (!img) continue;
    const title = variant.displayName || variant.label;
    pushUnique({
      id: `variant-${variant.id}`,
      title,
      titleJa: variant.nameJa,
      kind: "image",
      entityType: "variant",
      entityId: variant.slug,
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
      tags: ["variante", "variant", variant.form ?? ""].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-04T00:00:${String(variant.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const app of variantAppearances) {
    const img = assetUrl(app.image);
    if (!img) continue;
    const title = app.altText || titleFromPath(app.image);
    pushUnique({
      id: `appearance-${app.id}`,
      title,
      kind: "image",
      entityType: "variant",
      entityId: String(app.variantId),
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
      tags: ["apparence", "variant"],
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-04T00:00:${String(app.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const rel of characterRelations) {
    const img = assetUrl(rel.image);
    if (!img) continue;
    pushUnique({
      id: `relation-${rel.id}`,
      title: rel.name,
      titleJa: rel.nameJa,
      kind: "image",
      entityType: "character",
      entityId: rel.slug || String(rel.id),
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(rel.name)}&layout=card&embed=1`,
      tags: ["relation", rel.category].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-03T00:00:${String(rel.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const arc of characterArcs) {
    const img = assetUrl(arc.appearanceImage);
    if (!img) continue;
    const title = arc.note ? arc.note.slice(0, 80) : titleFromPath(img);
    pushUnique({
      id: `char-arc-${arc.characterId}-${arc.arcId}`,
      title,
      kind: "image",
      entityType: "variant",
      entityId: `${arc.characterId}-${arc.arcId}`,
      series: "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
      tags: ["arc", "apparence"],
      linked: true,
      bucket: "wiki",
      createdAt: "2025-01-03T00:00:00.000Z",
    });
  }

  for (const s of sagas) {
    const img = assetUrl(s.image);
    if (!img) continue;
    pushUnique({
      id: `saga-${s.id}`,
      title: s.name,
      titleJa: s.nameJa,
      kind: "image",
      entityType: "saga",
      entityId: s.slug,
      series: s.series || "DBZ",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(s.name)}&layout=poster&embed=1`,
      tags: ["saga", "arc", s.series ?? ""].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-20T00:00:${String(s.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const g of games) {
    const cover = assetUrl(g.cover);
    if (!cover) continue;
    pushUnique({
      id: `game-${g.id}`,
      title: g.title,
      titleJa: g.titleJa,
      kind: "image",
      entityType: "game",
      entityId: g.slug,
      series: "DBZ",
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(cover)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(cover)}&title=${encodeURIComponent(g.title)}&layout=poster&embed=1`,
      tags: ["game", "jeu-video"],
      linked: true,
      bucket: "games",
      createdAt: isoFromEpoch(
        g.releaseDate,
        `2025-02-10T00:00:${String(g.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  for (const it of items) {
    const img = assetUrl(it.image);
    if (!img) continue;
    pushUnique({
      id: `item-${it.id}`,
      title: it.name,
      titleJa: it.nameJa,
      kind: "image",
      entityType: "item",
      entityId: it.slug,
      series: "DB",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?type=item&slug=${encodeURIComponent(it.slug)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(it.name)}&layout=card&embed=1`,
      tags: ["objet", "item", it.category].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-12T00:00:${String(it.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const dr of dragons) {
    const img = assetUrl(dr.image);
    if (!img) continue;
    pushUnique({
      id: `dragon-${dr.id}`,
      title: dr.name,
      titleJa: dr.nameJa,
      kind: "image",
      entityType: "dragon",
      entityId: dr.slug,
      series: "DB",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?type=dragon&slug=${encodeURIComponent(dr.slug)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(dr.name)}&layout=card&embed=1`,
      tags: ["dragon", "shenron"],
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-10T00:00:${String(dr.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const loc of locations) {
    const img = assetUrl(loc.image);
    if (!img) continue;
    pushUnique({
      id: `location-${loc.id}`,
      title: loc.name,
      titleJa: loc.nameJa,
      kind: "image",
      entityType: "location",
      entityId: loc.slug,
      series: "DB",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(loc.name)}&layout=card&embed=1`,
      tags: ["lieu", "location", loc.realmType].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-08T00:00:${String(loc.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const va of voiceActors) {
    const img = assetUrl(va.image);
    if (!img) continue;
    pushUnique({
      id: `va-${va.id}`,
      title: va.name,
      titleJa: va.nameJa,
      kind: "image",
      entityType: "voice_actor",
      entityId: va.slug,
      series: "DB",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(va.name)}&layout=card&embed=1`,
      tags: ["seiyu", "voice-actor", va.nationality].filter(Boolean),
      linked: true,
      bucket: "wiki",
      createdAt: `2025-01-06T00:00:${String(va.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const card of cards) {
    const img = assetUrl(card.frontImageUrl);
    if (!img) continue;
    const title = `${card.name} (${card.cardNumber})`;
    pushUnique({
      id: `card-${card.id}`,
      title,
      titleJa: card.nameJa,
      kind: "image",
      entityType: "card",
      entityId: card.slug,
      series: "DBS",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
      tags: ["card", "carte", card.rarity ?? ""].filter(Boolean),
      linked: true,
      bucket: "cards",
      createdAt: isoFromEpoch(card.createdAt, "2025-05-10T00:00:00.000Z"),
    });
  }

  for (const post of editorialPosts) {
    const cover = assetUrl(post.cover);
    if (!cover) continue;
    pushUnique({
      id: `post-${post.id}`,
      title: post.title,
      kind: "image",
      entityType: "post",
      entityId: post.slug,
      series: "DBS",
      mimeType: inferMimeFromPath(cover),
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(cover)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(cover)}&title=${encodeURIComponent(post.title)}&layout=card&embed=1`,
      tags: ["article", "post", "editorial"],
      linked: true,
      bucket: "news",
      createdAt: isoFromEpoch(post.publishedAt, "2025-05-05T00:00:00.000Z"),
    });
  }

  for (const article of news) {
    const img = assetUrl(article.image);
    if (!img) continue;
    const cleanTitle = cleanDiscordTitle(article.title) || article.title;
    pushUnique({
      id: `news-${article.id}`,
      title: cleanTitle,
      titleJa: article.titleJa,
      kind: "image",
      entityType: "news",
      entityId: String(article.id),
      series: "DBS",
      mimeType: inferMimeFromPath(img),
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(img)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(img)}&title=${encodeURIComponent(cleanTitle)}&layout=card&embed=1`,
      tags: ["news", "actualite", article.category ?? ""].filter(Boolean),
      linked: true,
      bucket: "news",
      createdAt: isoFromEpoch(
        article.publishedAt,
        `2025-05-01T00:00:${String(article.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  // Include every remaining catalogued and unlinked/orphaned asset from `db_assets`,
  // preferring rich entity entries when the same URL is already represented.
  for (const a of assets) {
    const url = assetUrl(a.path);
    if (!url || seenUrls.has(url)) continue;
    const isOrphan = a.entityId == null || !a.entityType;
    const mimeType = a.mimeType || inferMimeFromPath(a.path);
    const kind = inferKindFromMime(mimeType);
    const title = titleFromPath(a.path);
    const bucket = isOrphan ? "orphan" : bucketFromPath(a.path);
    pushUnique({
      id: `asset-${a.id}`,
      title,
      kind,
      entityType: isOrphan ? "orphan" : "asset",
      entityId: String(a.id),
      series: "DB",
      mimeType,
      thumbnailUrl: url,
      url,
      downloadUrl: url,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(url)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
      tags: [
        isOrphan ? "orphan" : "asset",
        isOrphan ? "non-lie" : (a.entityType ?? ""),
        a.role ?? "",
        bucket,
      ].filter(Boolean),
      author: a.attribution,
      linked: !isOrphan,
      bucket,
      createdAt: isoFromEpoch(
        a.createdAt,
        `2025-01-01T00:00:${String(a.id % 60).padStart(2, "0")}.000Z`,
      ),
    });
  }

  return allItems;
}

async function loadPublicGalleryCorpus(): Promise<GalleryItem[]> {
  const now = Date.now();
  if (corpusCache && corpusCache.expiresAt > now) {
    return corpusCache.items;
  }
  if (!corpusInFlight) {
    corpusInFlight = buildPublicGalleryCorpus()
      .then((items) => {
        corpusCache = { expiresAt: Date.now() + CORPUS_CACHE_TTL_MS, items };
        return items;
      })
      .finally(() => {
        corpusInFlight = null;
      });
  }
  return corpusInFlight;
}

export async function queryPublicGallery(
  opts: GalleryQueryOptions,
): Promise<GallerySearchResponse> {
  const corpus = await loadPublicGalleryCorpus();
  return filterAndPaginateGallery(corpus, opts);
}
