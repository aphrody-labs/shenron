// SPDX-License-Identifier: Apache-2.0
/**
 * Consolidated PostgreSQL (`Bun.SQL` via `@aphrody/shenron-db`) + Redis 8 (`Bun.RedisClient`
 * with bounded `MemoryCache` LRU 10k fallback) + canonical fallback store for `apps/server`
 * backend API and Bun SSR pages.
 */
import type { SQL } from "bun";
import type {
  CorpusHitItem as CorpusHit,
  CorpusSearchResult as CorpusSearchResponse,
  RatingSummary,
} from "@aphrody/shenron-api/contract";
import type {
  BotEpisodeDetail,
  BotEpisodeFrame,
  BotEpisodeSource,
  BotEpisodesResponse,
  BotEpisodeSummary,
  BotGuildSettingsResponse,
  BotSearchItem,
  BotSearchResponse,
  BotStatsResponse,
  LiveCdnFrame,
} from "@aphrody/shenron-api/bot-client";
import { createBotRpcHandler } from "./bot-rpc";
import {
  assetMirrorUrl,
  canonicalLegacyCdnAssetUrl,
  DEFAULT_PUBLIC_ORIGINS,
  joinUrl,
} from "@aphrody/shenron-config/public-urls";
import { closeDb, createBunSql } from "@aphrody/shenron-db";
import type { EpisodeFrame, GameMediaItem } from "@aphrody/shenron-db/bot-schema";
import { createResilientRedis, type ResilientRedis } from "@aphrody/shenron-db/redis";

import {
  canonicalCharacterSlug,
  canonicalEpisodeSlug,
  resolveSeriesMeta,
  SERIES_LABELS,
  SERIES_REGISTRY,
  type SeriesMeta,
  seriesCodeFromInput,
  seriesSlugFromCode,
} from "./slugs";
import type { ResolvedMediaStream } from "./stream-proxy";

export {
  canonicalCharacterSlug,
  canonicalEpisodeSlug,
  resolveSeriesMeta,
  SERIES_LABELS,
  SERIES_REGISTRY,
  type SeriesMeta,
  seriesCodeFromInput,
  seriesSlugFromCode,
};

export interface LatestEpisodePill {
  id: number;
  canonicalSlug: string;
  numberInSeries: number | null;
  title: string | null;
  airDate: number | null;
  playable: boolean;
}

export interface SeriesSummaryItem extends SeriesMeta {
  episodeCount: number;
  playableCount: number;
  heroImage: string | null;
  firstEpisodeSlug: string | null;
  latestEpisodes: LatestEpisodePill[];
}

export interface MovieItem {
  id: number;
  slug: string;
  title: string;
  titleJa: string | null;
  series: string | null;
  releaseDate: number | null;
  durationMin: number | null;
  synopsis: string | null;
  poster: string | null;
  trailerUrl: string | null;
  playable?: boolean;
}

export interface MovieDetail extends MovieItem {
  titleRomaji: string | null;
  sources: BotEpisodeSource[];
  subtitles: { lang: string; label: string; src: string }[];
}

export interface SagaItem {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  series: string | null;
  orderIdx: number | null;
  description: string | null;
  image: string | null;
  episodeSeries: string | null;
  episodeStart: number | null;
  episodeEnd: number | null;
  mangaVolumeStart: number | null;
  mangaVolumeEnd: number | null;
}

export interface GameItem {
  id: number;
  slug: string;
  title: string;
  titleJa: string | null;
  platforms: string | null;
  releaseDate: number | null;
  publisher: string | null;
  developer: string | null;
  description: string | null;
  cover: string | null;
  officialUrl: string | null;
  media: GameMediaItem[];
}

export interface CharacterItem {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  nameRomaji: string | null;
  race: string | null;
  affiliation: string | null;
  ki: string | null;
  maxKi: string | null;
  description: string | null;
  image: string | null;
}

export interface CharacterDetail extends CharacterItem {
  article: string | null;
  debutEpisodeId: number | null;
  stats: { label: string; value: string; accent?: string }[];
}

export interface SagaDetail extends SagaItem {
  article: string | null;
  episodes: BotEpisodeSummary[];
}

export interface TimelineItem {
  id: number;
  ageYear: number;
  ageMonth: number | null;
  ageDay: number | null;
  era: string;
  title: string;
  titleJa: string | null;
  description: string;
  charactersInvolved: string[];
  sourceRef: string | null;
  canon: boolean;
  orderIdx: number;
}

export interface MangaVolumeItem {
  id: number;
  series: string;
  volumeNumber: number | null;
  title: string | null;
  titleJa: string | null;
  publishedAt: number | null;
  cover: string | null;
  isbn: string | null;
}

export interface MangaChapterItem {
  id: number;
  series: string;
  chapterNumber: number | null;
  title: string | null;
  titleJa: string | null;
  volumeId: number | null;
  publishedAt: number | null;
  cover: string | null;
  pageCount: number;
  readerExtent: Record<string, unknown> | null;
}

export interface MangaPageItem {
  pageNumber: number;
  url: string;
  chapterId: number;
  chapterNumber: number | null;
  chapterTitle: string | null;
  volumeId: number | null;
  series: string;
  ocrText?: string | null;
}

export interface MangaPagesResponse {
  series: string | null;
  volumeId: number | null;
  chapterId: number | null;
  totalPages: number;
  chapters: MangaChapterItem[];
  pages: MangaPageItem[];
  limit: number;
  offset: number;
}

export interface DatabookPageItem {
  number: number;
  image: string | null;
  text: string | null;
}

export interface DatabookItem {
  id: number;
  kind: string;
  category: string | null;
  title: string;
  titleJa: string | null;
  author: string | null;
  publishedAt: number | null;
  cover: string | null;
  description: string | null;
  isbn: string | null;
  sourceUrl: string | null;
  pageCount: number;
  pages?: DatabookPageItem[];
}

export interface DbHealthStatus {
  configured: boolean;
  connected: boolean;
  latencyMs?: number;
}

export interface CacheHealthStatus {
  configured: boolean;
  mode: "redis" | "memory";
  connected: boolean;
}

export interface SourceItem {
  id: string;
  name: string;
  url: string | null;
  licenseKey: string | null;
  attributionTemplate: string | null;
}

export interface SourcesOverview {
  items: SourceItem[];
  total: number;
  coverage: {
    episodesTotal: number;
    episodesPlayable: number;
    episodesWithFrames: number;
    moviesTotal: number;
    assetsTotal: number;
    externalRecordsTotal: number;
    canonReferencesTotal: number;
    databooksTotal: number;
  };
  generatedAt: string;
}

export type { CorpusHit, CorpusSearchResponse, RatingSummary };

export interface CommentItem {
  id: string;
  targetKind: "post" | "wiki" | "databook" | "tierlist" | "comment";
  targetId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string;
  body: string;
  pinned: boolean;
  likes: number;
  viewerLiked: boolean;
  createdAt: string;
}

export interface RedirectRule {
  sourcePath: string;
  targetPath: string;
  statusCode: 301 | 302 | 307 | 308;
}

export interface BackendDataStore {
  checkDb(): Promise<DbHealthStatus>;
  cacheStatus(): CacheHealthStatus;
  checkCache?(): Promise<CacheHealthStatus>;
  liveFrames(opts?: { series?: string; limit?: number; kind?: string }): Promise<LiveCdnFrame[]>;
  listSeries(): Promise<SeriesSummaryItem[]>;
  listEpisodes(opts?: {
    series?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<BotEpisodesResponse>;
  getEpisode(slugOrId: string): Promise<BotEpisodeDetail | null>;
  getEpisodeNeighbors(episode: {
    id: number;
    series: string;
    numberInSeries: number | null;
  }): Promise<{ prev: BotEpisodeSummary | null; next: BotEpisodeSummary | null }>;
  listMovies(opts?: {
    series?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: MovieItem[]; total: number; limit: number; offset: number }>;
  getMovie(slugOrId: string): Promise<MovieDetail | null>;
  listSagas(opts?: {
    series?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: SagaItem[]; total: number; limit: number; offset: number }>;
  getSaga(slugOrId: string): Promise<SagaDetail | null>;
  listGames(opts?: {
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: GameItem[]; total: number; limit: number; offset: number }>;
  getGame(slugOrId: string): Promise<GameItem | null>;
  listCharacters(opts?: {
    q?: string;
    race?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: CharacterItem[]; total: number; limit: number; offset: number }>;
  getCharacter(slugOrId: string): Promise<CharacterDetail | null>;
  listTimeline(opts?: {
    era?: string;
    canon?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ items: TimelineItem[]; total: number; limit: number; offset: number }>;
  listMangaVolumes(opts?: {
    series?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: MangaVolumeItem[]; total: number; limit: number; offset: number }>;
  listMangaChapters(opts?: {
    series?: string;
    volumeId?: number;
    limit?: number;
    offset?: number;
  }): Promise<{ items: MangaChapterItem[]; total: number; limit: number; offset: number }>;
  listMangaPages(opts?: {
    series?: string;
    volumeId?: number;
    chapterId?: number;
    includeOcr?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<MangaPagesResponse>;
  listDatabooks(opts?: {
    kind?: string;
    category?: string;
    q?: string;
    id?: number;
    includePages?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ items: DatabookItem[]; total: number; limit: number; offset: number }>;
  listSources(): Promise<SourcesOverview>;
  corpusSearch(opts: { q: string; limit?: number; kind?: string }): Promise<CorpusSearchResponse>;
  getRatings(
    targetType: "game" | "episode" | "movie" | "arc",
    targetId: string,
    userId?: string | null,
  ): Promise<RatingSummary>;
  upsertRating(input: {
    targetType: "game" | "episode" | "movie" | "arc";
    targetId: string;
    userId: string;
    score: number;
    comment?: string | null;
  }): Promise<RatingSummary>;
  listComments(
    targetKind: "post" | "wiki" | "databook" | "tierlist" | "comment",
    targetId: string,
    viewerUserId?: string | null,
  ): Promise<CommentItem[]>;
  createComment(input: {
    targetKind: "post" | "wiki" | "databook" | "tierlist" | "comment";
    targetId: string;
    authorId?: string | null;
    authorName: string;
    body: string;
    parentId?: string | null;
  }): Promise<CommentItem>;
  toggleCommentReaction(input: {
    commentId: string;
    userId: string;
  }): Promise<{ reacted: boolean; count: number }>;
  resolveRedirect(sourcePath: string): Promise<RedirectRule | null>;
  resolveStream(
    kind: "episode" | "movie",
    slugOrId: string,
    lang?: string,
  ): Promise<ResolvedMediaStream | null>;
  resolveStreamCandidates(
    kind: "episode" | "movie",
    slugOrId: string,
    lang?: string,
  ): Promise<ResolvedMediaStream[]>;
  search(opts: { q: string; category?: string; limit?: number }): Promise<BotSearchResponse>;
  botStats(): Promise<BotStatsResponse>;
  getGuildSettings(guildId: string): Promise<BotGuildSettingsResponse>;
  updateGuildSettings(
    guildId: string,
    patch: Record<string, string | null>,
  ): Promise<BotGuildSettingsResponse>;
  botRpc(action: string, params: Record<string, unknown>): Promise<unknown>;
  indexerStatus(): Promise<IndexerStatusResponse>;
  invalidateCache(reason?: string): Promise<void>;
  readCache?(key: string): Promise<string | null>;
  writeCache?(key: string, value: string, ttlSeconds?: number): Promise<void>;
  runSql?<T = unknown>(fn: (sql: SQL) => Promise<T>): Promise<T | null>;
  subscribeUpdates?(
    listener: (event: { table: string; op: string; at: number }) => void,
  ): () => void;
  close(): Promise<void>;
}

export interface IndexerCheckpointItem {
  job: string;
  cursor: string | null;
  status: string;
  itemsIndexed: number;
  itemsPublished: number;
  lastRunAt: string | null;
  lastError: string | null;
  updatedAt: string | null;
}

export interface IndexerStatusResponse {
  ok: boolean;
  migrationsApplied: number;
  latestMigrations: string[];
  checkpoints: IndexerCheckpointItem[];
  coverage: {
    episodesTotal: number;
    episodesVisible: number;
    episodesWithVideo: number;
    episodesWithFrames: number;
    episodesBrokenImage: number;
    movies: number;
    games: number;
    gamesCdnCatalog: number;
    characters: number;
    mangaVolumes: number;
    externalSources: number;
    assets: number;
  };
  cache: CacheHealthStatus;
}

const CDN_BASE: string = DEFAULT_PUBLIC_ORIGINS.cdn;

/** Resolve any DB asset path, legacy worker URL, or broken external story still onto `https://cdn.dragonballfr.com`. */
export function resolveCdnUrl(
  raw: string | null | undefined,
  cdnBase: string = CDN_BASE,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const legacy = canonicalLegacyCdnAssetUrl(trimmed);
  if (legacy) return legacy;
  const dbsStoryMatch = /^https?:\/\/dragonball-super\.com\/img\/story\/(.+)$/i.exec(trimmed);
  if (dbsStoryMatch?.[1]) {
    return joinUrl(cdnBase, `assets/crawl/dragon-ball-super.com/${dbsStoryMatch[1]}`);
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/api/")) return trimmed;
  const cleaned = trimmed.replace(/^\.\//, "").replace(/^\/+/, "");
  return joinUrl(cdnBase, cleaned);
}

function clamp(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function parseJsonArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function aspectLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "16:9";
  const ratio = width / height;
  if (ratio < 0.85) return "2:3";
  if (ratio > 2.0) return "21:9";
  return "16:9";
}

interface FallbackDataset {
  episodes: BotEpisodeDetail[];
  movies: MovieItem[];
  sagas: SagaItem[];
  games: GameItem[];
  characters: CharacterItem[];
  timeline: TimelineItem[];
  mangaVolumes: MangaVolumeItem[];
  mangaChapters: (MangaChapterItem & { pageUrls: string[] })[];
  databooks: DatabookItem[];
}

/**
 * Curated canonical Dragon Ball dataset with verified `cdn.dragonballfr.com` asset paths.
 * Used seamlessly when PostgreSQL is unconfigured (desktop/public/test profiles) so the
 * frame-driven UI and API never break or render empty placeholders.
 */
function buildFallbackDataset(cdnBase: string = CDN_BASE): FallbackDataset {
  const cdn = (path: string) => joinUrl(cdnBase, path);
  const episodes: BotEpisodeDetail[] = [
    {
      id: 1,
      slug: "dbs-beerus-001",
      canonicalSlug: "dbs-beerus-001",
      series: "DBS_BEERUS",
      numberInSeries: 1,
      title: "Le réveil du Dieu de la Destruction",
      titleJa: "破壊神ビルスの目覚め",
      titleRomaji: "Hakaishin Birusu no Mezame",
      airDate: 1791590400,
      durationSec: 1440,
      synopsis:
        "Après trente-neuf années de sommeil, Beerus s’éveille avec la prémonition d’un adversaire divin : le Super Saiyan Divin.",
      officialSourceUrl: "https://dragonball-official.com",
      image: cdn("assets/crawl/dragon-ball-super.com/st01-01.jpg"),
      frameCount: 3,
      playable: true,
      sources: [
        {
          id: "official-crunchyroll",
          label: "Crunchyroll Officiel (VOSTFR)",
          kind: "official",
          url: "https://www.crunchyroll.com/series/GR19V7816/dragon-ball-super",
          lang: "vostfr",
          provider: "crunchyroll",
        },
        {
          id: "cdn-direct",
          label: "Flux Direct HD CDN (VOSTFR)",
          kind: "direct",
          url: cdn(
            "media/episodes/875/db6b365d58a933a18176ffd848b23d79513acb899acf7b4a07bd35203949508e/source.mp4",
          ),
          lang: "vostfr",
          provider: "shenron-cdn",
        },
      ],
      subtitles: [],
      frames: [
        {
          id: "dbs-beerus-1-0",
          url: cdn("assets/crawl/dragon-ball-super.com/st01-01.jpg"),
          mirrorUrl: assetMirrorUrl(cdn("assets/crawl/dragon-ball-super.com/st01-01.jpg")),
          timecodeSec: 142,
          width: 1920,
          height: 1080,
          caption: "Sanctuaire de Beerus — Éveil céleste",
          isNotable: true,
        },
        {
          id: "dbs-beerus-1-1",
          url: cdn("assets/crawl/dragon-ball-super.com/st04-01.jpg"),
          mirrorUrl: assetMirrorUrl(cdn("assets/crawl/dragon-ball-super.com/st04-01.jpg")),
          timecodeSec: 618,
          width: 1920,
          height: 1080,
          caption: "Planète de Maître Kaio — Son Goku à l’entraînement",
          isNotable: true,
        },
        {
          id: "dbs-beerus-1-2",
          url: cdn("assets/crawl/dragon-ball-super.com/st05-01.jpg"),
          mirrorUrl: assetMirrorUrl(cdn("assets/crawl/dragon-ball-super.com/st05-01.jpg")),
          timecodeSec: 1120,
          width: 1920,
          height: 1080,
          caption: "Confrontation sur le monde de Kaio",
          isNotable: false,
        },
      ],
      timelineFrames: [
        cdn("assets/crawl/dragon-ball-super.com/st01-01.jpg"),
        cdn("assets/crawl/dragon-ball-super.com/st04-01.jpg"),
        cdn("assets/crawl/dragon-ball-super.com/st05-01.jpg"),
      ],
    },
    {
      id: 154,
      slug: "dbz-001-un-mysterieux-guerrier",
      canonicalSlug: "dbz-001-un-mysterieux-guerrier",
      series: "DBZ",
      numberInSeries: 1,
      title: "Un mystérieux guerrier",
      titleJa: "ミニ悟空はおぼっちゃま！ボク悟飯です。",
      titleRomaji: "Mini Gokū wa Obotchama! Boku Gohan Desu.",
      airDate: 609552000,
      durationSec: 1440,
      synopsis:
        "Cinq ans après le 23e Tenkaichi Budokai, Son Goku présente son fils Son Gohan à Kame House tandis qu’une capsule spatiale s’écrase sur Terre.",
      officialSourceUrl: "https://dragonball-official.com",
      image: cdn("assets/ext/db_episodes/154.jpg"),
      frameCount: 2,
      playable: true,
      sources: [
        {
          id: "official-crunchyroll",
          label: "Crunchyroll Officiel (VOSTFR)",
          kind: "official",
          url: "https://www.crunchyroll.com/series/G9VHN9PPW/dragon-ball-z",
          lang: "vostfr",
          provider: "crunchyroll",
        },
      ],
      subtitles: [],
      frames: [
        {
          id: "dbz-1-0",
          url: cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00001.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00001.webp"),
          ),
          timecodeSec: 210,
          width: 1440,
          height: 1080,
          caption: "Arrivée de Raditz sur Terre",
          isNotable: true,
        },
        {
          id: "dbz-1-1",
          url: cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00002.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00002.webp"),
          ),
          timecodeSec: 940,
          width: 1440,
          height: 1080,
          caption: "Son Goku et Son Gohan à Kame House",
          isNotable: true,
        },
      ],
      timelineFrames: [
        cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00001.webp"),
        cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00002.webp"),
      ],
    },
    {
      id: 248,
      slug: "dbz-095-la-transformation",
      canonicalSlug: "dbz-095-la-transformation",
      series: "DBZ",
      numberInSeries: 95,
      title: "La transformation tant attendue",
      titleJa: "ついに変身！！伝説の超サイヤ人・孫悟空",
      titleRomaji: "Tsui ni Henshin!! Densetsu no Sūpā Saiyajin Son Gokū",
      airDate: 677289600,
      durationSec: 1440,
      synopsis:
        "Submergé par la colère après le sacrifice de Krilin face à Freezer, Son Goku éveille la légende du Super Saiyan sur une planète Namek en agonie.",
      officialSourceUrl: "https://dragonball-official.com",
      image: cdn("assets/ext/db_episodes/248.jpg"),
      frameCount: 1,
      playable: true,
      sources: [
        {
          id: "official-crunchyroll",
          label: "Crunchyroll Officiel (VOSTFR)",
          kind: "official",
          url: "https://www.crunchyroll.com/series/G9VHN9PPW/dragon-ball-z",
          lang: "vostfr",
          provider: "crunchyroll",
        },
      ],
      subtitles: [],
      frames: [
        {
          id: "dbz-95-0",
          url: cdn("assets/ext/db_episodes_frames/DBZ/ep095/frame-00001.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/DBZ/ep095/frame-00001.webp"),
          ),
          timecodeSec: 780,
          width: 1440,
          height: 1080,
          caption: "Éveil du Super Saiyan sur Namek",
          isNotable: true,
        },
      ],
      timelineFrames: [cdn("assets/ext/db_episodes_frames/DBZ/ep095/frame-00001.webp")],
    },
    {
      id: 801,
      slug: "db-daima-001-conspiracy",
      canonicalSlug: "db-daima-001-conspiracy",
      series: "DB_DAIMA",
      numberInSeries: 1,
      title: "Complot",
      titleJa: "インボウ",
      titleRomaji: "Inbō",
      airDate: 1728604800,
      durationSec: 1920,
      synopsis:
        "Depuis le Royaume des Démons, Gomah observe la défaite de Majin Boo et ourdit un vœu auprès de Shenron pour rajeunir Son Goku et ses compagnons.",
      officialSourceUrl: "https://dragonballdaima.com",
      image: cdn("assets/ext/db_episodes/545.jpg"),
      frameCount: 1,
      playable: true,
      sources: [
        {
          id: "official-crunchyroll",
          label: "Crunchyroll Officiel (VOSTFR)",
          kind: "official",
          url: "https://www.crunchyroll.com/series/GG5H5XQ35/dragon-ball-daima",
          lang: "vostfr",
          provider: "crunchyroll",
        },
      ],
      subtitles: [],
      frames: [
        {
          id: "daima-1-0",
          url: cdn("assets/ext/db_episodes_frames/DB_DAIMA/ep001/frame-00001.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/DB_DAIMA/ep001/frame-00001.webp"),
          ),
          timecodeSec: 320,
          width: 1920,
          height: 1080,
          caption: "Le Royaume des Démons — Ouverture DAIMA",
          isNotable: true,
        },
      ],
      timelineFrames: [cdn("assets/ext/db_episodes_frames/DB_DAIMA/ep001/frame-00001.webp")],
    },
  ];

  const movies: MovieItem[] = [
    {
      id: 12,
      slug: "dragon-ball-super-broly",
      title: "Dragon Ball Super: Broly",
      titleJa: "ドラゴンボール超 ブロリー",
      series: "DBS",
      releaseDate: 1544745600,
      durationMin: 100,
      synopsis:
        "La rencontre explosive entre Goku, Vegeta et le Saiyan exilé Broly dans les étendues glacées de la Terre.",
      poster: cdn("assets/ext/db_movies/12.webp"),
      trailerUrl: null,
    },
    {
      id: 13,
      slug: "dragon-ball-z-battle-of-gods",
      title: "Dragon Ball Z: Battle of Gods",
      titleJa: "ドラゴンボールZ 神と神",
      series: "DBS_BEERUS",
      releaseDate: 1364601600,
      durationMin: 85,
      synopsis:
        "Le Dieu de la Destruction Beerus défie la Terre à la recherche du légendaire Super Saiyan Divin.",
      poster: cdn("assets/ext/db_movies/13.webp"),
      trailerUrl: null,
    },
    {
      id: 36,
      slug: "dragon-ball-super-super-hero",
      title: "Dragon Ball Super: SUPER HERO",
      titleJa: "ドラゴンボール超 スーパーヒーロー",
      series: "DBS",
      releaseDate: 1654905600,
      durationMin: 100,
      synopsis:
        "Son Gohan et Piccolo affrontent la résurgence de l’Armée du Ruban Rouge et les cyborgs Gamma 1 et Gamma 2.",
      poster: cdn("assets/ext/db_movies/36.jpg"),
      trailerUrl: null,
    },
  ];

  const sagas: SagaItem[] = [
    {
      id: 1,
      slug: "saga-saiyan",
      name: "Saga Saiyan",
      nameJa: "サイヤ人編",
      series: "DBZ",
      orderIdx: 1,
      description: "De l’arrivée de Raditz à l’affrontement titanesque contre Vegeta et Nappa.",
      image: cdn("assets/ext/db_episodes_frames/DBZ/ep001/frame-00001.webp"),
      episodeSeries: "DBZ",
      episodeStart: 1,
      episodeEnd: 35,
      mangaVolumeStart: 17,
      mangaVolumeEnd: 21,
    },
    {
      id: 2,
      slug: "saga-namek-freezer",
      name: "Saga Namek & Freezer",
      nameJa: "ナメック星・フリーザ編",
      series: "DBZ",
      orderIdx: 2,
      description: "La quête des Dragon Balls de Namek et l’éveil du Super Saiyan face à Freezer.",
      image: cdn("assets/ext/db_episodes_frames/DBZ/ep095/frame-00001.webp"),
      episodeSeries: "DBZ",
      episodeStart: 36,
      episodeEnd: 107,
      mangaVolumeStart: 21,
      mangaVolumeEnd: 28,
    },
    {
      id: 3,
      slug: "saga-beerus",
      name: "Saga Dieu de la Destruction Beerus",
      nameJa: "破壊神ビルス編",
      series: "DBS_BEERUS",
      orderIdx: 3,
      description: "Le réveil de Beerus et l’ascension divine du Super Saiyan God.",
      image: cdn("assets/crawl/dragon-ball-super.com/st01-01.jpg"),
      episodeSeries: "DBS_BEERUS",
      episodeStart: 1,
      episodeEnd: 14,
      mangaVolumeStart: 1,
      mangaVolumeEnd: 1,
    },
  ];

  const games: GameItem[] = [
    {
      id: 1,
      slug: "budokai-tenkaichi-3",
      title: "Dragon Ball Z: Budokai Tenkaichi 3",
      titleJa: "ドラゴンボールZ Sparking! METEOR",
      platforms: "PS2, Wii, WebGPU/WASM Native",
      releaseDate: 1191456000,
      publisher: "Bandai Namco",
      developer: "Spike",
      description:
        "L’arène 3D culte aux 161 combattants, fidèlement préservée et jouable via le lanceur WebGPU/WASM de Shenron.",
      cover: cdn("assets/wiki/games/2bbb8021-97e5-49ac-ab58-e8bae708bbdb.webp"),
      officialUrl: "https://dragonballfr.com/games",
      media: [],
    },
    {
      id: 2,
      slug: "dragon-ball-xenoverse-2",
      title: "Dragon Ball Xenoverse 2",
      titleJa: "ドラゴンボール ゼノバース2",
      platforms: "PC (Steam), PS5, Xbox Series, Switch",
      releaseDate: 1477353600,
      publisher: "Bandai Namco",
      developer: "Dimps",
      description:
        "Protégez la chronologie Dragon Ball à Conton City avec le catalogue complet des techniques et portraits HD.",
      cover: cdn("assets/ext/db_games/3.jpg"),
      officialUrl: "https://store.steampowered.com/app/454650/",
      media: [],
    },
    {
      id: 3,
      slug: "sparking-zero",
      title: "DRAGON BALL: Sparking! ZERO",
      titleJa: "ドラゴンボール Sparking! ZERO",
      platforms: "PC (Steam), PS5, Xbox Series",
      releaseDate: 1728604800,
      publisher: "Bandai Namco",
      developer: "Spike Chunsoft",
      description:
        "Le digne héritier de Sparking! METEOR avec combats destructibles et galerie de techniques 3D.",
      cover: cdn("assets/ext/db_games/2.jpg"),
      officialUrl: "https://store.steampowered.com/app/1790600/",
      media: [],
    },
  ];

  const characters: CharacterItem[] = [
    {
      id: 1,
      slug: "son-goku",
      name: "Son Goku",
      nameJa: "孫悟空",
      nameRomaji: "Son Gokū",
      race: "Saiyan",
      affiliation: "Z-Fighters",
      ki: "60 000 000",
      maxKi: "Ultra Instinct",
      description:
        "Saiyan élevé sur Terre par Son Gohan, protecteur de l’Univers 7 en quête perpétuelle de dépassement.",
      image: cdn("assets/wiki/characters/068c1dc8-22cc-4ee4-9423-17dc101e0705.jpg"),
    },
    {
      id: 208,
      slug: "beerus",
      name: "Beerus",
      nameJa: "ビルス",
      nameRomaji: "Birusu",
      race: "Dieu de la Destruction",
      affiliation: "Univers 7",
      ki: "Divin",
      maxKi: "Hakai",
      description: "Dieu de la Destruction de l’Univers 7, accompagné de son maître et ange Whis.",
      image: cdn("assets/wiki/characters/c208.png"),
    },
    {
      id: 2,
      slug: "vegeta",
      name: "Vegeta",
      nameJa: "ベジータ",
      nameRomaji: "Bejīta",
      race: "Saiyan",
      affiliation: "Z-Fighters",
      ki: "54 000 000",
      maxKi: "Ultra Ego",
      description:
        "Prince fier des Saiyans, rival éternel de Son Goku et défenseur inflexible de sa famille.",
      image: cdn("assets/dbz/characters/vegeta_normal.webp"),
    },
  ];

  const timeline: TimelineItem[] = [
    {
      id: 1,
      ageYear: 737,
      ageMonth: null,
      ageDay: null,
      era: "Origines",
      title: "Destruction de la planète Vegeta",
      titleJa: "惑星ベジータ消滅",
      description: "Freezer anéantit la planète Vegeta ; la capsule de Kakarot atteint la Terre.",
      charactersInvolved: ["Son Goku", "Bardock", "Freezer"],
      sourceRef: "Daizenshuu 7",
      canon: true,
      orderIdx: 1,
    },
    {
      id: 2,
      ageYear: 749,
      ageMonth: 9,
      ageDay: 1,
      era: "Dragon Ball",
      title: "Rencontre entre Son Goku et Bulma",
      titleJa: "悟空とブルマの出会い",
      description: "Début de la quête des sept Dragon Balls dans la vallée du Mont Paozu.",
      charactersInvolved: ["Son Goku", "Bulma"],
      sourceRef: "Tome 1, Chapitre 1",
      canon: true,
      orderIdx: 2,
    },
    {
      id: 3,
      ageYear: 762,
      ageMonth: 12,
      ageDay: 24,
      era: "Dragon Ball Z",
      title: "Bataille de Namek et éveil du Super Saiyan",
      titleJa: "ナメック星決戦・超サイヤ人覚醒",
      description:
        "Son Goku terrasse Freezer sur la planète Namek au terme d’un combat légendaire.",
      charactersInvolved: ["Son Goku", "Freezer", "Krilin", "Piccolo"],
      sourceRef: "Tome 27, Chapitre 317",
      canon: true,
      orderIdx: 3,
    },
    {
      id: 4,
      ageYear: 778,
      ageMonth: 8,
      ageDay: 18,
      era: "Dragon Ball Super",
      title: "Éveil de Beerus et rituel du Super Saiyan Divin",
      titleJa: "破壊神ビルス覚醒・超サイヤ人ゴッド誕生",
      description:
        "Sur Terre, six Saiyans au cœur pur unissent leur lumière pour faire naître le Super Saiyan God.",
      charactersInvolved: ["Son Goku", "Beerus", "Whis", "Vegeta"],
      sourceRef: "Dragon Ball Super: Beerus",
      canon: true,
      orderIdx: 4,
    },
  ];

  const mangaVolumes: MangaVolumeItem[] = [
    {
      id: 82,
      series: "Dragon Ball",
      volumeNumber: 1,
      title: "Son Goku et ses amis",
      titleJa: "孫悟空と仲間たち",
      publishedAt: 495158400,
      cover: cdn("assets/ext/db_manga_volumes/82.jpg"),
      isbn: "978-2-7234-3461-4",
    },
    {
      id: 83,
      series: "Dragon Ball",
      volumeNumber: 2,
      title: "Dragon Ball Vol. 2",
      titleJa: "ドラゴンボール危機一髪",
      publishedAt: 681696000,
      cover: cdn("assets/ext/db_manga_volumes/83.jpg"),
      isbn: "978-2-7234-3487-4",
    },
    {
      id: 84,
      series: "Dragon Ball",
      volumeNumber: 3,
      title: "Dragon Ball Vol. 3",
      titleJa: "天下一武道会はじまる！！",
      publishedAt: 1459728000,
      cover: cdn("assets/ext/db_manga_volumes/84.jpg"),
      isbn: "978-2-344-01988-7",
    },
  ];

  const mangaChapters: (MangaChapterItem & { pageUrls: string[] })[] = [
    {
      id: 1420,
      series: "DB",
      chapterNumber: 1,
      title: "Tome 1 — Son Goku et ses amis",
      titleJa: "孫悟空と仲間たち",
      volumeId: 82,
      publishedAt: 495158400,
      cover: cdn("assets/manga/DB/regular/vol1/001.webp"),
      pageCount: 2,
      readerExtent: { kind: "full" },
      pageUrls: [
        cdn("assets/manga/DB/regular/vol1/001.webp"),
        cdn("assets/manga/DB/regular/vol1/002.webp"),
      ],
    },
  ];

  const databooks: DatabookItem[] = [
    {
      id: 458,
      kind: "artbook",
      category: "Art Book",
      title: "Dragon Ball Super Gallery — Hommage 40e Anniversaire",
      titleJa: "ドラゴンボール スーパーギャラリー",
      author: "Akira Toriyama",
      publishedAt: 1730419200,
      cover: cdn("assets/wiki/databooks/01.jpg"),
      description: "Galerie hommage des 42 couvertures Dragon Ball pour le 40e anniversaire.",
      isbn: null,
      sourceUrl: null,
      pageCount: 2,
      pages: [
        { number: 1, image: cdn("assets/wiki/databooks/01.jpg"), text: null },
        { number: 2, image: cdn("assets/wiki/databooks/02.jpg"), text: null },
      ],
    },
  ];

  return {
    episodes,
    movies,
    sagas,
    games,
    characters,
    timeline,
    mangaVolumes,
    mangaChapters,
    databooks,
  };
}

interface StreamEntry {
  url: string;
  headers?: Record<string, string>;
  type?: string;
  provider?: string;
  at?: number;
}

function parseJsonObject<T>(value: unknown): T | null {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as T;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as T) : null;
    } catch {
      return null;
    }
  }
  return null;
}

function cleanSourceLabel(
  rawName: string | undefined,
  provider: string | undefined,
  lang: string,
): string {
  const base = (rawName || provider || "Lecteur").trim();
  const stripped = base.replace(/^(vostfr|vf|vo)\s*[-·:|]?\s*/i, "").trim() || base;
  const langTag = lang.toUpperCase();
  if (stripped.toUpperCase().includes(langTag)) return stripped;
  return `${stripped} (${langTag})`;
}

const NON_OFFICIAL_PROVIDERS = new Set(["shenron", "shenron-cdn", "internal", "test", "local"]);

function extractYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    let vid = "";
    if (host === "youtu.be") {
      vid = parsed.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
    } else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      if (parsed.pathname.startsWith("/embed/")) vid = parsed.pathname.slice(7).split("/")[0] ?? "";
      else if (parsed.pathname.startsWith("/shorts/"))
        vid = parsed.pathname.slice(8).split("/")[0] ?? "";
      else vid = parsed.searchParams.get("v") ?? "";
    }
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(vid)) return null;
    return `https://www.youtube-nocookie.com/embed/${vid}?rel=0`;
  } catch {
    return null;
  }
}

function isDynamicExpiringStreamHost(rawUrl: string): boolean {
  const lower = rawUrl.toLowerCase();
  return (
    lower.includes("vmbox.space") ||
    lower.includes("vmeas.cloud") ||
    lower.includes("vmcld.space") ||
    lower.includes("vidmoly.") ||
    lower.includes("my.mail.ru") ||
    lower.includes("vidcache.net") ||
    lower.includes("yourupload.com")
  );
}

function buildMediaSources(
  row: {
    video_url?: string | null;
    stream_url?: string | null;
    stream_headers?: unknown;
    stream_provider?: string | null;
    streams?: unknown;
    players?: unknown;
    availability?: unknown;
  },
  proxyKind: "episode" | "movie",
  slugToken: string,
): BotEpisodeSource[] {
  const sources: BotEpisodeSource[] = [];
  const seen = new Set<string>();
  const push = (src: BotEpisodeSource) => {
    if (!src.url || seen.has(src.url)) return;
    seen.add(src.url);
    sources.push(src);
  };

  if (row.video_url) {
    const url = resolveCdnUrl(row.video_url) ?? row.video_url;
    const ytEmbed = extractYouTubeEmbedUrl(url);
    if (ytEmbed) {
      push({
        id: "direct-ytdlp",
        label: "Flux Direct HD (yt-dlp · VOSTFR)",
        kind: "hls",
        url: `/api/v1/stream/${proxyKind}/${encodeURIComponent(slugToken)}`,
        lang: "vostfr",
        provider: "yt-dlp",
      });
      push({
        id: "embed-youtube",
        label: "YouTube Player (VOSTFR)",
        kind: "embed",
        url: ytEmbed,
        lang: "vostfr",
        provider: "youtube",
      });
    } else {
      const isHls = url.toLowerCase().includes(".m3u8");
      const playUrl = isDynamicExpiringStreamHost(url)
        ? `/api/v1/stream/${proxyKind}/${encodeURIComponent(slugToken)}`
        : url;
      push({
        id: "direct-primary",
        label: isHls ? "Flux Direct HLS (VOSTFR)" : "Flux Direct HD (VOSTFR)",
        kind: isHls ? "hls" : "direct",
        url: playUrl,
        lang: "vostfr",
        provider: "shenron-cdn",
      });
    }
  }

  const streamsObj = parseJsonObject<Record<string, StreamEntry>>(row.streams);
  if (streamsObj) {
    for (const langKey of ["vostfr", "vf", "vo"]) {
      const entry = streamsObj[langKey];
      if (!entry?.url) continue;
      const isHls = entry.type === "hls" || entry.url.toLowerCase().includes(".m3u8");
      const hasHeaders = entry.headers && Object.keys(entry.headers).length > 0;
      const playUrl =
        hasHeaders || isHls || isDynamicExpiringStreamHost(entry.url)
          ? `/api/v1/stream/${proxyKind}/${encodeURIComponent(slugToken)}?lang=${encodeURIComponent(langKey)}`
          : (resolveCdnUrl(entry.url) ?? entry.url);
      push({
        id: `stream-${langKey}`,
        label: `Flux ${langKey.toUpperCase()} (${entry.provider ?? (isHls ? "HLS" : "HD")})`,
        kind: isHls ? "hls" : "direct",
        url: playUrl,
        lang: langKey,
        provider: entry.provider ?? "shenron-stream",
      });
    }
  }

  if (row.stream_url) {
    const isHls = row.stream_url.toLowerCase().includes(".m3u8");
    const headersObj = parseJsonObject<Record<string, string>>(row.stream_headers);
    const hasHeaders = headersObj && Object.keys(headersObj).length > 0;
    const playUrl =
      hasHeaders || isHls || isDynamicExpiringStreamHost(row.stream_url)
        ? `/api/v1/stream/${proxyKind}/${encodeURIComponent(slugToken)}`
        : (resolveCdnUrl(row.stream_url) ?? row.stream_url);
    push({
      id: "stream-resolved",
      label: `Flux ${row.stream_provider ?? "HLS"} (VOSTFR)`,
      kind: isHls ? "hls" : "direct",
      url: playUrl,
      lang: "vostfr",
      provider: row.stream_provider ?? "shenron-stream",
    });
  }

  const players = parseJsonArray<{
    name?: string;
    provider?: string;
    embedUrl?: string;
    lang?: string;
  }>(row.players);
  if (players.length > 0) {
    const firstLang = (players[0]?.lang ?? "vostfr").toLowerCase();
    push({
      id: "stream-ytdlp-auto",
      label: `Flux Résolu yt-dlp (${firstLang.toUpperCase()})`,
      kind: "hls",
      url: `/api/v1/stream/${proxyKind}/${encodeURIComponent(slugToken)}?lang=${encodeURIComponent(firstLang)}`,
      lang: firstLang,
      provider: "yt-dlp",
    });
  }
  players.forEach((player, idx) => {
    if (!player?.embedUrl) return;
    const lang = (player.lang ?? "vostfr").toLowerCase();
    const ytEmbed = extractYouTubeEmbedUrl(player.embedUrl);
    push({
      id: `embed-${idx}`,
      label: cleanSourceLabel(player.name, player.provider, lang),
      kind: "embed",
      url: ytEmbed ?? player.embedUrl,
      lang,
      provider: player.provider ?? "embed",
    });
  });

  const availability = parseJsonArray<{
    provider?: string;
    label?: string;
    url?: string;
    lang?: string;
    langs?: string[];
  }>(row.availability);
  availability.forEach((offer, idx) => {
    if (!offer?.url) return;
    const provider = (offer.provider ?? "").trim().toLowerCase();
    const label = (offer.label ?? offer.provider ?? "Plateforme officielle").trim();
    if (NON_OFFICIAL_PROVIDERS.has(provider) || NON_OFFICIAL_PROVIDERS.has(label.toLowerCase())) {
      return;
    }
    const lang = offer.lang ?? offer.langs?.[0] ?? "vostfr";
    push({
      id: `official-${idx}`,
      label: cleanSourceLabel(label, offer.provider, lang),
      kind: "official",
      url: offer.url,
      lang,
      provider: offer.provider ?? "official",
    });
  });

  return sources;
}

function buildEpisodeSources(
  row: {
    video_url?: string | null;
    stream_url?: string | null;
    stream_headers?: unknown;
    stream_provider?: string | null;
    streams?: unknown;
    players?: unknown;
    availability?: unknown;
  },
  slugToken = "0",
): BotEpisodeSource[] {
  return buildMediaSources(row, "episode", slugToken);
}

function mapEpisodeFrames(rawFrames: unknown, cdnBase: string = CDN_BASE): BotEpisodeFrame[] {
  const frames = parseJsonArray<EpisodeFrame>(rawFrames);
  const out: BotEpisodeFrame[] = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (!f?.imagePath) continue;
    const url = resolveCdnUrl(f.imagePath, cdnBase);
    if (!url) continue;
    out.push({
      id: f.sourceId || `frame-${i}`,
      url,
      mirrorUrl: assetMirrorUrl(url),
      timecodeSec: typeof f.timecodeSec === "number" ? f.timecodeSec : null,
      width: typeof f.width === "number" ? f.width : null,
      height: typeof f.height === "number" ? f.height : null,
      caption: f.caption ?? null,
      isNotable: Boolean(f.isNotable),
    });
  }
  return out;
}

/**
 * Create the consolidated data store backed by native `Bun.SQL` when `DATABASE_URL` is set,
 * falling back cleanly to the curated canonical dataset when offline or unconfigured.
 */
export function createBackendDataStore(
  env: Readonly<Record<string, string | undefined>> = process.env,
  options: { cdnBase?: string } = {},
): BackendDataStore {
  const cdnBase = options.cdnBase ?? CDN_BASE;
  const databaseUrl = env.DATABASE_URL?.trim() || "";
  const redisUrl = env.REDIS_URL?.trim() || "";
  const fallback = buildFallbackDataset(cdnBase);
  const memoryGuildSettings = new Map<
    string,
    { settings: Record<string, string>; updatedAt: number }
  >();
  const memoryRatings = new Map<string, Map<string, { score: number; comment: string | null }>>();
  const memoryComments = new Map<string, CommentItem[]>();
  const memoryReactions = new Map<string, Set<string>>();

  const cache: ResilientRedis = createResilientRedis({
    url: redisUrl || undefined,
    name: "shenron-server",
    fallbackToMemory: true,
    maxEntries: 10_000,
    defaultTtlMs: 30_000,
  });
  if (redisUrl) {
    void cache.ping().catch(() => {});
  }

  let sqlClient: SQL | null = null;
  let pgListenStarted = false;
  let pgUnlisten: (() => Promise<void>) | null = null;
  let invalidateTimer: ReturnType<typeof setTimeout> | null = null;
  const updateListeners = new Set<(event: { table: string; op: string; at: number }) => void>();

  const invalidateCacheNow = async (): Promise<void> => {
    frameCache.clear();
    try {
      const matched = await cache.keys("shenron:*");
      for (let i = 0; i < matched.length; i += 200) {
        await cache.del(...matched.slice(i, i + 200));
      }
    } catch {
      // Ignore cache scan failure during fallback transitions.
    }
  };

  const ensurePgListen = (sql: SQL): void => {
    if (pgListenStarted || env.SHENRON_DISABLE_PG_LISTEN === "1") return;
    pgListenStarted = true;
    const listenFn = (
      sql as unknown as {
        listen?: (channel: string, cb: (payload: string) => void) => Promise<unknown>;
      }
    ).listen;
    if (typeof listenFn !== "function") return;
    void Promise.resolve(
      listenFn.call(sql, "shenron_content_updated", (payload) => {
        try {
          const parsed = JSON.parse(payload) as { table?: string; op?: string; at?: number };
          const event = {
            table: String(parsed.table ?? "unknown"),
            op: String(parsed.op ?? "UPDATE"),
            at: typeof parsed.at === "number" ? parsed.at : Date.now() / 1000,
          };
          for (const listener of updateListeners) {
            try {
              listener(event);
            } catch {
              // Isolate subscriber errors
            }
          }
        } catch {
          // Ignore malformed PG NOTIFY payloads
        }
        if (invalidateTimer) clearTimeout(invalidateTimer);
        invalidateTimer = setTimeout(() => {
          invalidateTimer = null;
          void invalidateCacheNow();
        }, 150);
      }),
    )
      .then((handle) => {
        pgUnlisten = async () => {
          if (typeof handle === "function") {
            await (handle as () => Promise<void> | void)();
          } else if (
            handle &&
            typeof handle === "object" &&
            "unlisten" in handle &&
            typeof (handle as { unlisten?: () => Promise<void> | void }).unlisten === "function"
          ) {
            await (handle as { unlisten: () => Promise<void> | void }).unlisten();
          }
        };
        return true;
      })
      .catch(() => {
        pgListenStarted = false;
        return false;
      });
  };

  const getSql = (): SQL | null => {
    if (!databaseUrl) return null;
    if (!sqlClient) {
      sqlClient = createBunSql({ url: databaseUrl, applicationName: "shenron-server" });
      ensurePgListen(sqlClient);
    }
    return sqlClient;
  };

  // Bounded in-process TTL cache layer backed by ResilientRedis (Redis 8 or MemoryCache).
  const frameCache = new Map<string, { expiresAt: number; frames: LiveCdnFrame[] }>();
  const FRAME_CACHE_TTL_MS = 30_000;
  const FRAME_CACHE_MAX = 32;

  async function tryQuery<T>(
    fn: (sql: SQL) => Promise<T>,
    onFallback: () => T | Promise<T>,
  ): Promise<T> {
    const sql = getSql();
    if (!sql) return onFallback();
    try {
      return await fn(sql);
    } catch {
      return onFallback();
    }
  }

  let handleBotRpc: ((action: string, params: Record<string, unknown>) => Promise<unknown>) | null =
    null;

  const store: BackendDataStore = {
    async checkDb(): Promise<DbHealthStatus> {
      const sql = getSql();
      if (!sql) return { configured: false, connected: false };
      const start = performance.now();
      try {
        await sql`SELECT 1 AS ok`;
        return {
          configured: true,
          connected: true,
          latencyMs: Math.max(0, Math.round(performance.now() - start)),
        };
      } catch {
        return { configured: true, connected: false };
      }
    },

    cacheStatus(): CacheHealthStatus {
      return {
        configured: Boolean(redisUrl),
        mode: cache.mode,
        connected: cache.connected || cache.mode === "memory",
      };
    },

    async checkCache(): Promise<CacheHealthStatus> {
      if (redisUrl && !cache.connected) {
        try {
          await cache.ping();
        } catch {
          // ResilientRedis falls back transparently to MemoryCache when unreachable.
        }
      }
      return this.cacheStatus();
    },

    async liveFrames(opts = {}): Promise<LiveCdnFrame[]> {
      const seriesFilter = opts.series?.trim().toUpperCase() || null;
      const kindFilter = opts.kind?.trim().toLowerCase() || "all";
      const limit = clamp(opts.limit, 24, 1, 60);
      const cacheKey = `${seriesFilter ?? "*"}:${kindFilter}:${limit}`;
      const cached = frameCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return cached.frames;

      const frames = await tryQuery<LiveCdnFrame[]>(
        async (sql) => {
          const collected: LiveCdnFrame[] = [];
          const wantAll = kindFilter === "all";

          if (wantAll || kindFilter === "episode") {
            const epRows = seriesFilter
              ? await sql`
                  SELECT id, slug, series, number_in_series, title, image, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND upper(series) = ${seriesFilter}
                    AND (image IS NOT NULL OR frames IS NOT NULL)
                  ORDER BY id DESC
                  LIMIT ${limit}
                `
              : await sql`
                  SELECT id, slug, series, number_in_series, title, image, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND (image IS NOT NULL OR frames IS NOT NULL)
                  ORDER BY id DESC
                  LIMIT ${limit}
                `;
            for (const row of epRows as Record<string, unknown>[]) {
              const id = Number(row.id);
              const series = String(row.series ?? "DBZ");
              const num = row.number_in_series != null ? Number(row.number_in_series) : null;
              const title = String(row.title ?? `${series} #${num ?? id}`);
              const slug = canonicalEpisodeSlug({
                id,
                slug: row.slug as string | null,
                title,
                series,
                numberInSeries: num,
              });
              const meta = SERIES_LABELS[series] ?? { label: series, era: "Dragon Ball" };
              const extracted = mapEpisodeFrames(row.frames, cdnBase);
              const preferred = extracted.filter((f) => f.isNotable).slice(0, 2);
              const picked = preferred.length > 0 ? preferred : extracted.slice(0, 1);
              if (picked.length > 0) {
                for (const frame of picked) {
                  const w = frame.width ?? 1920;
                  const h = frame.height ?? 1080;
                  collected.push({
                    id: `ep-${id}-${frame.id}`,
                    kind: "episode",
                    title,
                    subtitle: frame.caption ?? `${meta.label}${num ? ` · Ép. ${num}` : ""}`,
                    series,
                    era: meta.era,
                    episodeNumber: num,
                    timecodeSec: frame.timecodeSec,
                    url: frame.url,
                    mirrorUrl: frame.mirrorUrl,
                    width: w,
                    height: h,
                    aspectRatio: aspectLabel(w, h),
                    href: `https://tv.dragonballfr.com/watch/${slug}`,
                    isNotable: frame.isNotable,
                    source: "postgres:bot.db_episodes.frames",
                  });
                }
              } else {
                const img = resolveCdnUrl(row.image as string | null, cdnBase);
                if (img) {
                  collected.push({
                    id: `ep-${id}-still`,
                    kind: "episode",
                    title,
                    subtitle: `${meta.label}${num ? ` · Ép. ${num}` : ""}`,
                    series,
                    era: meta.era,
                    episodeNumber: num,
                    timecodeSec: null,
                    url: img,
                    mirrorUrl: assetMirrorUrl(img),
                    width: 1920,
                    height: 1080,
                    aspectRatio: "16:9",
                    href: `https://tv.dragonballfr.com/watch/${slug}`,
                    isNotable: true,
                    source: "postgres:bot.db_episodes.image",
                  });
                }
              }
            }
          }

          if (wantAll || kindFilter === "movie") {
            const movieLimit = kindFilter === "movie" ? limit : Math.min(8, limit);
            const movieRows = await sql`
              SELECT id, slug, title, series, poster
              FROM bot.db_movies
              WHERE visible = true AND poster IS NOT NULL
              ORDER BY release_date DESC NULLS LAST, id DESC
              LIMIT ${movieLimit}
            `;
            for (const row of movieRows as Record<string, unknown>[]) {
              const url = resolveCdnUrl(row.poster as string | null, cdnBase);
              if (!url) continue;
              const series = String(row.series ?? "DBS");
              if (seriesFilter && series.toUpperCase() !== seriesFilter) continue;
              const meta = SERIES_LABELS[series] ?? { label: series, era: "Films" };
              collected.push({
                id: `movie-${row.id}`,
                kind: "movie",
                title: String(row.title ?? "Film Dragon Ball"),
                subtitle: meta.label,
                series,
                era: meta.era,
                episodeNumber: null,
                timecodeSec: null,
                url,
                mirrorUrl: assetMirrorUrl(url),
                width: 1000,
                height: 1500,
                aspectRatio: "2:3",
                href: `https://tv.dragonballfr.com/movies/${row.slug}`,
                isNotable: true,
                source: "postgres:bot.db_movies.poster",
              });
            }
          }

          if ((wantAll && !seriesFilter) || kindFilter === "manga") {
            const mangaLimit = kindFilter === "manga" ? limit : Math.min(6, limit);
            const mangaRows = await sql`
              SELECT id, series, volume_number, title, cover
              FROM bot.db_manga_volumes
              WHERE visible = true AND cover IS NOT NULL
              ORDER BY id ASC
              LIMIT ${mangaLimit}
            `;
            for (const row of mangaRows as Record<string, unknown>[]) {
              const url = resolveCdnUrl(row.cover as string | null, cdnBase);
              if (!url) continue;
              const mangaSeries = String(row.series ?? "DB");
              if (seriesFilter && mangaSeries.toUpperCase() !== seriesFilter) continue;
              const vol = row.volume_number != null ? Number(row.volume_number) : null;
              collected.push({
                id: `manga-${row.id}`,
                kind: "manga",
                title: String(row.title ?? `Tome ${vol ?? row.id}`),
                subtitle: `${mangaSeries}${vol ? ` · Tome ${vol}` : ""}`,
                series: mangaSeries,
                era: "Manga",
                episodeNumber: vol,
                timecodeSec: null,
                url,
                mirrorUrl: assetMirrorUrl(url),
                width: 1000,
                height: 1500,
                aspectRatio: "2:3",
                href: `/wiki/manga/volume/${row.id}`,
                isNotable: true,
                source: "postgres:bot.db_manga_volumes.cover",
              });
            }
          }

          if ((wantAll && (!seriesFilter || seriesFilter === "GAMES")) || kindFilter === "game") {
            const gameLimit = kindFilter === "game" ? limit : Math.min(6, limit);
            const gameRows = await sql`
              SELECT id, slug, title, platforms, cover
              FROM bot.db_games
              WHERE visible = true AND cover IS NOT NULL
              ORDER BY release_date DESC NULLS LAST, id DESC
              LIMIT ${gameLimit}
            `;
            for (const row of gameRows as Record<string, unknown>[]) {
              const url = resolveCdnUrl(row.cover as string | null, cdnBase);
              if (!url) continue;
              collected.push({
                id: `game-${row.id}`,
                kind: "game",
                title: String(row.title ?? "Jeu Dragon Ball"),
                subtitle: row.platforms ? String(row.platforms) : "Jeu natif",
                series: "GAMES",
                era: "Jeux",
                episodeNumber: null,
                timecodeSec: null,
                url,
                mirrorUrl: assetMirrorUrl(url),
                width: 1600,
                height: 900,
                aspectRatio: "16:9",
                href: `/games#${row.slug}`,
                isNotable: true,
                source: "postgres:bot.db_games.cover",
              });
            }
          }

          return collected.slice(0, limit);
        },
        () => {
          const out: LiveCdnFrame[] = [];
          const wantAll = kindFilter === "all";
          if (wantAll || kindFilter === "episode") {
            for (const ep of fallback.episodes) {
              if (seriesFilter && ep.series.toUpperCase() !== seriesFilter) continue;
              const meta = SERIES_LABELS[ep.series] ?? { label: ep.series, era: "Dragon Ball" };
              for (const frame of ep.frames) {
                const w = frame.width ?? 1920;
                const h = frame.height ?? 1080;
                out.push({
                  id: `ep-${ep.id}-${frame.id}`,
                  kind: "episode",
                  title: ep.title ?? `Épisode ${ep.numberInSeries ?? ep.id}`,
                  subtitle: frame.caption ?? `${meta.label} · Ép. ${ep.numberInSeries ?? ep.id}`,
                  series: ep.series,
                  era: meta.era,
                  episodeNumber: ep.numberInSeries,
                  timecodeSec: frame.timecodeSec,
                  url: frame.url,
                  mirrorUrl: frame.mirrorUrl,
                  width: w,
                  height: h,
                  aspectRatio: aspectLabel(w, h),
                  href: `/wiki/episodes/${ep.canonicalSlug}`,
                  isNotable: frame.isNotable,
                  source: "cdn:canonical-fallback",
                });
              }
            }
          }
          if (wantAll || kindFilter === "movie") {
            for (const movie of fallback.movies) {
              if (!movie.poster) continue;
              if (seriesFilter && (movie.series ?? "").toUpperCase() !== seriesFilter) continue;
              out.push({
                id: `movie-${movie.id}`,
                kind: "movie",
                title: movie.title,
                subtitle: movie.titleJa,
                series: movie.series ?? "DBS",
                era: "Films",
                episodeNumber: null,
                timecodeSec: null,
                url: movie.poster,
                mirrorUrl: assetMirrorUrl(movie.poster),
                width: 1000,
                height: 1500,
                aspectRatio: "2:3",
                href: `/wiki/movies#${movie.slug}`,
                isNotable: true,
                source: "cdn:canonical-fallback",
              });
            }
          }
          if ((wantAll && !seriesFilter) || kindFilter === "manga") {
            for (const vol of fallback.mangaVolumes) {
              if (!vol.cover) continue;
              if (seriesFilter && vol.series.toUpperCase() !== seriesFilter) continue;
              out.push({
                id: `manga-${vol.id}`,
                kind: "manga",
                title: vol.title ?? `Tome ${vol.volumeNumber ?? vol.id}`,
                subtitle: `${vol.series} · Tome ${vol.volumeNumber ?? vol.id}`,
                series: vol.series,
                era: "Manga",
                episodeNumber: vol.volumeNumber,
                timecodeSec: null,
                url: vol.cover,
                mirrorUrl: assetMirrorUrl(vol.cover),
                width: 1000,
                height: 1500,
                aspectRatio: "2:3",
                href: "/wiki/manga",
                isNotable: true,
                source: "cdn:canonical-fallback",
              });
            }
          }
          if ((wantAll && (!seriesFilter || seriesFilter === "GAMES")) || kindFilter === "game") {
            for (const game of fallback.games) {
              if (!game.cover) continue;
              out.push({
                id: `game-${game.id}`,
                kind: "game",
                title: game.title,
                subtitle: game.platforms,
                series: "GAMES",
                era: "Jeux",
                episodeNumber: null,
                timecodeSec: null,
                url: game.cover,
                mirrorUrl: assetMirrorUrl(game.cover),
                width: 1600,
                height: 900,
                aspectRatio: "16:9",
                href: `/games#${game.slug}`,
                isNotable: true,
                source: "cdn:canonical-fallback",
              });
            }
          }
          return out.slice(0, limit);
        },
      );

      if (frameCache.size >= FRAME_CACHE_MAX) {
        const firstKey = frameCache.keys().next().value;
        if (firstKey) frameCache.delete(firstKey);
      }
      frameCache.set(cacheKey, { expiresAt: Date.now() + FRAME_CACHE_TTL_MS, frames });
      return frames;
    },

    async listSeries(): Promise<SeriesSummaryItem[]> {
      return tryQuery(
        async (sql) => {
          const rows = await sql`
            SELECT
              upper(series) AS series_code,
              count(*)::int AS episode_count,
              count(*) FILTER (
                WHERE video_url IS NOT NULL
                   OR stream_url IS NOT NULL
                   OR (streams IS NOT NULL AND streams::text <> '{}')
                   OR (players IS NOT NULL AND jsonb_typeof(players) = 'array' AND jsonb_array_length(players) > 0)
              )::int AS playable_count,
              (array_agg(image ORDER BY number_in_series ASC NULLS LAST, id ASC) FILTER (WHERE image IS NOT NULL))[1] AS hero_image,
              (array_agg(coalesce(slug, id::text) ORDER BY number_in_series ASC NULLS LAST, id ASC))[1] AS first_slug
            FROM bot.db_episodes
            WHERE visible = true
            GROUP BY upper(series)
          `;
          const statsByCode = new Map<
            string,
            { count: number; playable: number; hero: string | null; firstSlug: string | null }
          >();
          for (const r of rows as Record<string, unknown>[]) {
            const code = String(r.series_code ?? "");
            statsByCode.set(code, {
              count: Number(r.episode_count ?? 0),
              playable: Number(r.playable_count ?? 0),
              hero: resolveCdnUrl(r.hero_image as string | null, cdnBase),
              firstSlug: (r.first_slug as string | null) ?? null,
            });
          }
          const latestRows = await sql`
            SELECT series_code, id, slug, number_in_series, title, air_date, playable
            FROM (
              SELECT
                upper(series) AS series_code,
                id,
                slug,
                number_in_series,
                title,
                air_date,
                (
                  video_url IS NOT NULL
                  OR stream_url IS NOT NULL
                  OR (streams IS NOT NULL AND streams::text <> '{}')
                  OR (players IS NOT NULL AND jsonb_typeof(players) = 'array' AND jsonb_array_length(players) > 0)
                ) AS playable,
                row_number() OVER (
                  PARTITION BY upper(series)
                  ORDER BY number_in_series DESC NULLS LAST, id DESC
                ) AS rn
              FROM bot.db_episodes
              WHERE visible = true
            ) ranked
            WHERE rn <= 2
            ORDER BY series_code, rn ASC
          `;
          const latestByCode = new Map<string, LatestEpisodePill[]>();
          for (const lr of latestRows as Record<string, unknown>[]) {
            const code = String(lr.series_code ?? "");
            const id = Number(lr.id);
            const num = lr.number_in_series != null ? Number(lr.number_in_series) : null;
            const title = (lr.title as string | null) ?? null;
            const slug = canonicalEpisodeSlug({
              id,
              slug: (lr.slug as string | null) ?? null,
              title,
              series: code,
              numberInSeries: num,
            });
            const arr = latestByCode.get(code) ?? [];
            arr.push({
              id,
              canonicalSlug: slug,
              numberInSeries: num,
              title,
              airDate: lr.air_date != null ? Number(lr.air_date) : null,
              playable: Boolean(lr.playable),
            });
            latestByCode.set(code, arr);
          }
          return SERIES_REGISTRY.map((meta) => {
            const st = statsByCode.get(meta.code);
            return {
              ...meta,
              episodeCount: st?.count ?? 0,
              playableCount: st?.playable ?? 0,
              heroImage: st?.hero ?? null,
              firstEpisodeSlug: st?.firstSlug ?? null,
              latestEpisodes: latestByCode.get(meta.code) ?? [],
            };
          });
        },
        () =>
          SERIES_REGISTRY.map((meta) => {
            const eps = fallback.episodes.filter((e) => e.series.toUpperCase() === meta.code);
            const latest = [...eps]
              .toReversed()
              .slice(0, 2)
              .map((e) => ({
                id: e.id,
                canonicalSlug: e.canonicalSlug,
                numberInSeries: e.numberInSeries,
                title: e.title,
                airDate: e.airDate,
                playable: e.playable,
              }));
            return {
              ...meta,
              episodeCount: eps.length,
              playableCount: eps.filter((e) => e.playable).length,
              heroImage: eps[0]?.image ?? null,
              firstEpisodeSlug: eps[0]?.canonicalSlug ?? null,
              latestEpisodes: latest,
            };
          }),
      );
    },

    async listEpisodes(opts = {}): Promise<BotEpisodesResponse> {
      const series = seriesCodeFromInput(opts.series) ?? null;
      const q = opts.q?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);

      return tryQuery(
        async (sql) => {
          const pattern = q ? `%${q.toLowerCase()}%` : null;
          const rows =
            series && pattern
              ? await sql`
                  SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, stream_url, streams, players, availability, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND upper(series) = ${series.toUpperCase()}
                    AND (lower(coalesce(title, '')) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern} OR lower(coalesce(title_romaji, '')) LIKE ${pattern})
                  ORDER BY number_in_series ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
              : series
                ? await sql`
                    SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, stream_url, streams, players, availability, frames
                    FROM bot.db_episodes
                    WHERE visible = true AND upper(series) = ${series.toUpperCase()}
                    ORDER BY number_in_series ASC NULLS LAST, id ASC
                    LIMIT ${limit} OFFSET ${offset}
                  `
                : pattern
                  ? await sql`
                      SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, stream_url, streams, players, availability, frames
                      FROM bot.db_episodes
                      WHERE visible = true
                        AND (lower(coalesce(title, '')) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern} OR lower(coalesce(title_romaji, '')) LIKE ${pattern})
                      ORDER BY id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `
                  : await sql`
                      SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, stream_url, streams, players, availability, frames
                      FROM bot.db_episodes
                      WHERE visible = true
                      ORDER BY id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `;

          const totalRows =
            series && pattern
              ? await sql`SELECT count(*)::int AS total FROM bot.db_episodes WHERE visible = true AND upper(series) = ${series.toUpperCase()} AND (lower(coalesce(title, '')) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern})`
              : series
                ? await sql`SELECT count(*)::int AS total FROM bot.db_episodes WHERE visible = true AND upper(series) = ${series.toUpperCase()}`
                : pattern
                  ? await sql`SELECT count(*)::int AS total FROM bot.db_episodes WHERE visible = true AND (lower(coalesce(title, '')) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern})`
                  : await sql`SELECT count(*)::int AS total FROM bot.db_episodes WHERE visible = true`;

          const items: BotEpisodeSummary[] = (rows as Record<string, unknown>[]).map((row) => {
            const id = Number(row.id);
            const epSeries = String(row.series ?? "DBZ");
            const num = row.number_in_series != null ? Number(row.number_in_series) : null;
            const title = (row.title as string | null) ?? null;
            const slug = canonicalEpisodeSlug({
              id,
              slug: row.slug as string | null,
              title,
              series: epSeries,
              numberInSeries: num,
            });
            const frames = mapEpisodeFrames(row.frames, cdnBase);
            const sources = buildEpisodeSources(row, slug);
            const playable = sources.some((s) => s.kind !== "official");
            return {
              id,
              slug: (row.slug as string | null) ?? slug,
              canonicalSlug: slug,
              series: epSeries,
              numberInSeries: num,
              title,
              titleJa: (row.title_ja as string | null) ?? null,
              airDate: row.air_date != null ? Number(row.air_date) : null,
              durationSec: row.duration_sec != null ? Number(row.duration_sec) : null,
              image: resolveCdnUrl(row.image as string | null, cdnBase) ?? frames[0]?.url ?? null,
              frameCount: frames.length,
              playable,
            };
          });
          const total = Number((totalRows as { total?: number }[])[0]?.total ?? items.length);
          return { items, total, limit, offset, series };
        },
        () => {
          let filtered = fallback.episodes;
          if (series) {
            const s = series.toUpperCase();
            filtered = filtered.filter((ep) => ep.series.toUpperCase() === s);
          }
          if (q) {
            const needle = q.toLowerCase();
            filtered = filtered.filter(
              (ep) =>
                (ep.title ?? "").toLowerCase().includes(needle) ||
                (ep.titleJa ?? "").toLowerCase().includes(needle) ||
                String(ep.numberInSeries ?? "").includes(needle),
            );
          }
          const page = filtered.slice(offset, offset + limit).map((ep) => ({
            id: ep.id,
            slug: ep.slug,
            canonicalSlug: ep.canonicalSlug,
            series: ep.series,
            numberInSeries: ep.numberInSeries,
            title: ep.title,
            titleJa: ep.titleJa,
            airDate: ep.airDate,
            durationSec: ep.durationSec,
            image: ep.image,
            frameCount: ep.frameCount,
            playable: ep.playable,
          }));
          return { items: page, total: filtered.length, limit, offset, series };
        },
      );
    },

    async getEpisode(slugOrId: string): Promise<BotEpisodeDetail | null> {
      const token = slugOrId.trim();
      if (!token) return null;
      const numericMatch = /^(\d+)(?:-|$)/.exec(token);
      const parsedId = numericMatch ? Number(numericMatch[1]) : null;

      return tryQuery(
        async (sql) => {
          const rows =
            parsedId !== null
              ? await sql`
                  SELECT id, slug, series, number_in_series, title, title_ja, title_romaji, air_date,
                         duration_sec, synopsis, synopsis_fr, official_source_url, image, video_url,
                         stream_url, stream_headers, stream_provider, streams,
                         subtitles, players, availability, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND (id = ${parsedId} OR slug = ${token})
                  LIMIT 1
                `
              : await sql`
                  SELECT id, slug, series, number_in_series, title, title_ja, title_romaji, air_date,
                         duration_sec, synopsis, synopsis_fr, official_source_url, image, video_url,
                         stream_url, stream_headers, stream_provider, streams,
                         subtitles, players, availability, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND slug = ${token}
                  LIMIT 1
                `;
          const row = (rows as Record<string, unknown>[])[0];
          if (!row) return null;
          const id = Number(row.id);
          const epSeries = String(row.series ?? "DBZ");
          const num = row.number_in_series != null ? Number(row.number_in_series) : null;
          const title = (row.title as string | null) ?? null;
          const slug = canonicalEpisodeSlug({
            id,
            slug: row.slug as string | null,
            title,
            series: epSeries,
            numberInSeries: num,
          });
          const frames = mapEpisodeFrames(row.frames, cdnBase);
          const sources = buildEpisodeSources(row, slug);
          const subtitles = parseJsonArray<{ lang: string; label: string; src: string }>(
            row.subtitles,
          ).map((track) => ({
            lang: track.lang,
            label: track.label,
            src: resolveCdnUrl(track.src, cdnBase) ?? track.src,
          }));
          return {
            id,
            slug: (row.slug as string | null) ?? slug,
            canonicalSlug: slug,
            series: epSeries,
            numberInSeries: num,
            title,
            titleJa: (row.title_ja as string | null) ?? null,
            titleRomaji: (row.title_romaji as string | null) ?? null,
            airDate: row.air_date != null ? Number(row.air_date) : null,
            durationSec: row.duration_sec != null ? Number(row.duration_sec) : null,
            synopsis: (row.synopsis_fr as string | null) ?? (row.synopsis as string | null) ?? null,
            officialSourceUrl: (row.official_source_url as string | null) ?? null,
            image: resolveCdnUrl(row.image as string | null, cdnBase) ?? frames[0]?.url ?? null,
            frameCount: frames.length,
            playable: sources.some((s) => s.kind !== "official"),
            sources,
            subtitles,
            frames,
            timelineFrames: frames.map((f) => f.url),
          };
        },
        () => {
          return (
            fallback.episodes.find(
              (ep) =>
                ep.canonicalSlug === token ||
                ep.slug === token ||
                (parsedId !== null && ep.id === parsedId),
            ) ?? null
          );
        },
      );
    },

    async getEpisodeNeighbors(episode: {
      id: number;
      series: string;
      numberInSeries: number | null;
    }): Promise<{ prev: BotEpisodeSummary | null; next: BotEpisodeSummary | null }> {
      const seriesList = await this.listEpisodes({ series: episode.series, limit: 200 });
      const idx = seriesList.items.findIndex((e) => e.id === episode.id);
      if (idx < 0) return { prev: null, next: null };
      return {
        prev: idx > 0 ? (seriesList.items[idx - 1] ?? null) : null,
        next: idx + 1 < seriesList.items.length ? (seriesList.items[idx + 1] ?? null) : null,
      };
    },

    async listMovies(opts = {}) {
      const series = opts.series?.trim() || null;
      const q = opts.q?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      return tryQuery(
        async (sql) => {
          const pattern = q ? `%${q.toLowerCase()}%` : null;
          const rows = pattern
            ? await sql`
                SELECT id, slug, title, title_ja, series, release_date, duration_min, synopsis, synopsis_fr, poster, trailer_url, video_url, stream_url, streams, players
                FROM bot.db_movies
                WHERE visible = true AND (lower(title) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern})
                ORDER BY release_date ASC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
            : series
              ? await sql`
                  SELECT id, slug, title, title_ja, series, release_date, duration_min, synopsis, synopsis_fr, poster, trailer_url, video_url, stream_url, streams, players
                  FROM bot.db_movies
                  WHERE visible = true AND upper(coalesce(series, '')) = ${series.toUpperCase()}
                  ORDER BY release_date ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
              : await sql`
                  SELECT id, slug, title, title_ja, series, release_date, duration_min, synopsis, synopsis_fr, poster, trailer_url, video_url, stream_url, streams, players
                  FROM bot.db_movies
                  WHERE visible = true
                  ORDER BY release_date ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `;
          const totalRows =
            await sql`SELECT count(*)::int AS total FROM bot.db_movies WHERE visible = true`;
          const items: MovieItem[] = (rows as Record<string, unknown>[]).map((r) => {
            const slug = String(r.slug);
            const sources = buildMediaSources(r, "movie", slug);
            return {
              id: Number(r.id),
              slug,
              title: String(r.title),
              titleJa: (r.title_ja as string | null) ?? null,
              series: (r.series as string | null) ?? null,
              releaseDate: r.release_date != null ? Number(r.release_date) : null,
              durationMin: r.duration_min != null ? Number(r.duration_min) : null,
              synopsis: (r.synopsis_fr as string | null) ?? (r.synopsis as string | null) ?? null,
              poster: resolveCdnUrl(r.poster as string | null, cdnBase),
              trailerUrl: (r.trailer_url as string | null) ?? null,
              playable: sources.some((s) => s.kind !== "official"),
            };
          });
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.movies;
          if (series)
            list = list.filter((m) => (m.series ?? "").toUpperCase() === series.toUpperCase());
          if (q) {
            const needle = q.toLowerCase();
            list = list.filter((m) => m.title.toLowerCase().includes(needle));
          }
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
    },

    async getMovie(slugOrId: string): Promise<MovieDetail | null> {
      const token = slugOrId.trim();
      if (!token) return null;
      const numericId = /^\d+$/.test(token) ? Number(token) : null;
      return tryQuery(
        async (sql) => {
          const rows =
            numericId !== null
              ? await sql`
                  SELECT id, slug, title, title_ja, title_romaji, series, release_date, duration_min,
                         synopsis, synopsis_fr, poster, trailer_url, video_url,
                         stream_url, stream_headers, stream_provider, streams,
                         subtitles, players, availability
                  FROM bot.db_movies
                  WHERE visible = true AND (id = ${numericId} OR slug = ${token})
                  LIMIT 1
                `
              : await sql`
                  SELECT id, slug, title, title_ja, title_romaji, series, release_date, duration_min,
                         synopsis, synopsis_fr, poster, trailer_url, video_url,
                         stream_url, stream_headers, stream_provider, streams,
                         subtitles, players, availability
                  FROM bot.db_movies
                  WHERE visible = true AND slug = ${token}
                  LIMIT 1
                `;
          const r = (rows as Record<string, unknown>[])[0];
          if (!r) return null;
          const slug = String(r.slug);
          const sources = buildMediaSources(r, "movie", slug);
          const subtitles = parseJsonArray<{ lang: string; label: string; src: string }>(
            r.subtitles,
          ).map((track) => ({
            lang: track.lang,
            label: track.label,
            src: resolveCdnUrl(track.src, cdnBase) ?? track.src,
          }));
          return {
            id: Number(r.id),
            slug,
            title: String(r.title),
            titleJa: (r.title_ja as string | null) ?? null,
            titleRomaji: (r.title_romaji as string | null) ?? null,
            series: (r.series as string | null) ?? null,
            releaseDate: r.release_date != null ? Number(r.release_date) : null,
            durationMin: r.duration_min != null ? Number(r.duration_min) : null,
            synopsis: (r.synopsis_fr as string | null) ?? (r.synopsis as string | null) ?? null,
            poster: resolveCdnUrl(r.poster as string | null, cdnBase),
            trailerUrl: (r.trailer_url as string | null) ?? null,
            playable: sources.some((s) => s.kind !== "official"),
            sources,
            subtitles,
          };
        },
        () => {
          const found = fallback.movies.find(
            (m) => m.slug === token || (numericId !== null && m.id === numericId),
          );
          if (!found) return null;
          return {
            ...found,
            playable: Boolean(found.playable),
            titleRomaji: null,
            sources: [],
            subtitles: [],
          };
        },
      );
    },

    async listSagas(opts = {}) {
      const series = opts.series?.trim() || null;
      const q = opts.q?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      return tryQuery(
        async (sql) => {
          const rows = series
            ? await sql`
                SELECT id, slug, name, name_ja, series, order_idx, description, image,
                       episode_series, episode_start, episode_end, manga_volume_start, manga_volume_end
                FROM bot.db_sagas
                WHERE visible = true AND upper(coalesce(series, '')) = ${series.toUpperCase()}
                ORDER BY order_idx ASC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
            : await sql`
                SELECT id, slug, name, name_ja, series, order_idx, description, image,
                       episode_series, episode_start, episode_end, manga_volume_start, manga_volume_end
                FROM bot.db_sagas
                WHERE visible = true
                ORDER BY order_idx ASC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `;
          const totalRows =
            await sql`SELECT count(*)::int AS total FROM bot.db_sagas WHERE visible = true`;
          const items: SagaItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            slug: String(r.slug),
            name: String(r.name),
            nameJa: (r.name_ja as string | null) ?? null,
            series: (r.series as string | null) ?? null,
            orderIdx: r.order_idx != null ? Number(r.order_idx) : null,
            description: (r.description as string | null) ?? null,
            image: resolveCdnUrl(r.image as string | null, cdnBase),
            episodeSeries: (r.episode_series as string | null) ?? null,
            episodeStart: r.episode_start != null ? Number(r.episode_start) : null,
            episodeEnd: r.episode_end != null ? Number(r.episode_end) : null,
            mangaVolumeStart: r.manga_volume_start != null ? Number(r.manga_volume_start) : null,
            mangaVolumeEnd: r.manga_volume_end != null ? Number(r.manga_volume_end) : null,
          }));
          return {
            items: q ? items.filter((s) => s.name.toLowerCase().includes(q.toLowerCase())) : items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.sagas;
          if (series)
            list = list.filter((s) => (s.series ?? "").toUpperCase() === series.toUpperCase());
          if (q) list = list.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
    },

    async listGames(opts = {}) {
      const q = opts.q?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      return tryQuery(
        async (sql) => {
          const pattern = q ? `%${q.toLowerCase()}%` : null;
          const rows = pattern
            ? await sql`
                SELECT id, slug, title, title_ja, platforms, release_date, publisher, developer, description, cover, official_url, media
                FROM bot.db_games
                WHERE visible = true AND lower(title) LIKE ${pattern}
                ORDER BY release_date DESC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
            : await sql`
                SELECT id, slug, title, title_ja, platforms, release_date, publisher, developer, description, cover, official_url, media
                FROM bot.db_games
                WHERE visible = true
                ORDER BY release_date DESC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `;
          const totalRows =
            await sql`SELECT count(*)::int AS total FROM bot.db_games WHERE visible = true`;
          const items: GameItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            slug: String(r.slug),
            title: String(r.title),
            titleJa: (r.title_ja as string | null) ?? null,
            platforms: (r.platforms as string | null) ?? null,
            releaseDate: r.release_date != null ? Number(r.release_date) : null,
            publisher: (r.publisher as string | null) ?? null,
            developer: (r.developer as string | null) ?? null,
            description: (r.description as string | null) ?? null,
            cover: resolveCdnUrl(r.cover as string | null, cdnBase),
            officialUrl: (r.official_url as string | null) ?? null,
            media: parseJsonArray<GameMediaItem>(r.media),
          }));
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.games;
          if (q) list = list.filter((g) => g.title.toLowerCase().includes(q.toLowerCase()));
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
    },

    async listCharacters(opts = {}) {
      const q = opts.q?.trim() || null;
      const race = opts.race?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      return tryQuery(
        async (sql) => {
          const pattern = q ? `%${q.toLowerCase()}%` : null;
          const rows = pattern
            ? await sql`
                SELECT id, name, name_ja, name_romaji, race, affiliation, ki, max_ki, description, image, portrait_xv2
                FROM bot.db_characters
                WHERE visible = true AND (lower(name) LIKE ${pattern} OR lower(coalesce(name_ja, '')) LIKE ${pattern})
                ORDER BY id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
            : race
              ? await sql`
                  SELECT id, name, name_ja, name_romaji, race, affiliation, ki, max_ki, description, image, portrait_xv2
                  FROM bot.db_characters
                  WHERE visible = true AND lower(coalesce(race, '')) = ${race.toLowerCase()}
                  ORDER BY id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
              : await sql`
                  SELECT id, name, name_ja, name_romaji, race, affiliation, ki, max_ki, description, image, portrait_xv2
                  FROM bot.db_characters
                  WHERE visible = true
                  ORDER BY id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `;
          const totalRows =
            await sql`SELECT count(*)::int AS total FROM bot.db_characters WHERE visible = true`;
          const items: CharacterItem[] = (rows as Record<string, unknown>[]).map((r) => {
            const id = Number(r.id);
            const name = String(r.name);
            return {
              id,
              slug: canonicalCharacterSlug({ id, slug: (r.slug as string | null) ?? null, name }),
              name,
              nameJa: (r.name_ja as string | null) ?? null,
              nameRomaji: (r.name_romaji as string | null) ?? null,
              race: (r.race as string | null) ?? null,
              affiliation: (r.affiliation as string | null) ?? null,
              ki: (r.ki as string | null) ?? null,
              maxKi: (r.max_ki as string | null) ?? null,
              description: (r.description as string | null) ?? null,
              image: resolveCdnUrl(
                (r.portrait_xv2 as string | null) ?? (r.image as string | null),
                cdnBase,
              ),
            };
          });
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.characters;
          if (race) list = list.filter((c) => (c.race ?? "").toLowerCase() === race.toLowerCase());
          if (q) list = list.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
    },

    async getSaga(slugOrId: string): Promise<SagaDetail | null> {
      const token = slugOrId.trim();
      if (!token) return null;
      const numericId = /^\d+$/.test(token) ? Number(token) : null;
      const saga = await tryQuery<SagaDetail | null>(
        async (sql) => {
          const rows =
            numericId !== null
              ? await sql`
                  SELECT id, slug, name, name_ja, series, order_idx, description, article, image,
                         episode_series, episode_start, episode_end, manga_volume_start, manga_volume_end
                  FROM bot.db_sagas WHERE visible = true AND (id = ${numericId} OR slug = ${token}) LIMIT 1
                `
              : await sql`
                  SELECT id, slug, name, name_ja, series, order_idx, description, article, image,
                         episode_series, episode_start, episode_end, manga_volume_start, manga_volume_end
                  FROM bot.db_sagas WHERE visible = true AND slug = ${token} LIMIT 1
                `;
          const r = (rows as Record<string, unknown>[])[0];
          if (!r) return null;
          return {
            id: Number(r.id),
            slug: String(r.slug),
            name: String(r.name),
            nameJa: (r.name_ja as string | null) ?? null,
            series: (r.series as string | null) ?? null,
            orderIdx: r.order_idx != null ? Number(r.order_idx) : null,
            description: (r.description as string | null) ?? null,
            article: (r.article as string | null) ?? null,
            image: resolveCdnUrl(r.image as string | null, cdnBase),
            episodeSeries: (r.episode_series as string | null) ?? null,
            episodeStart: r.episode_start != null ? Number(r.episode_start) : null,
            episodeEnd: r.episode_end != null ? Number(r.episode_end) : null,
            mangaVolumeStart: r.manga_volume_start != null ? Number(r.manga_volume_start) : null,
            mangaVolumeEnd: r.manga_volume_end != null ? Number(r.manga_volume_end) : null,
            episodes: [],
          };
        },
        () => {
          const found = fallback.sagas.find(
            (s) => s.slug === token || (numericId !== null && s.id === numericId),
          );
          return found ? { ...found, article: null, episodes: [] } : null;
        },
      );
      if (!saga) return null;
      if (saga.episodeSeries) {
        const eps = await this.listEpisodes({ series: saga.episodeSeries, limit: 200 });
        saga.episodes = eps.items.filter((e) => {
          if (saga.episodeStart != null && (e.numberInSeries ?? 0) < saga.episodeStart)
            return false;
          if (saga.episodeEnd != null && (e.numberInSeries ?? 999999) > saga.episodeEnd)
            return false;
          return true;
        });
      }
      return saga;
    },

    async getGame(slugOrId: string): Promise<GameItem | null> {
      const token = slugOrId.trim();
      if (!token) return null;
      const numericId = /^\d+$/.test(token) ? Number(token) : null;
      return tryQuery(
        async (sql) => {
          const rows =
            numericId !== null
              ? await sql`
                  SELECT id, slug, title, title_ja, platforms, release_date, publisher, developer, description, cover, official_url, media
                  FROM bot.db_games WHERE visible = true AND (id = ${numericId} OR slug = ${token}) LIMIT 1
                `
              : await sql`
                  SELECT id, slug, title, title_ja, platforms, release_date, publisher, developer, description, cover, official_url, media
                  FROM bot.db_games WHERE visible = true AND slug = ${token} LIMIT 1
                `;
          const r = (rows as Record<string, unknown>[])[0];
          if (!r) return null;
          return {
            id: Number(r.id),
            slug: String(r.slug),
            title: String(r.title),
            titleJa: (r.title_ja as string | null) ?? null,
            platforms: (r.platforms as string | null) ?? null,
            releaseDate: r.release_date != null ? Number(r.release_date) : null,
            publisher: (r.publisher as string | null) ?? null,
            developer: (r.developer as string | null) ?? null,
            description: (r.description as string | null) ?? null,
            cover: resolveCdnUrl(r.cover as string | null, cdnBase),
            officialUrl: (r.official_url as string | null) ?? null,
            media: parseJsonArray<GameMediaItem>(r.media),
          };
        },
        () =>
          fallback.games.find(
            (g) => g.slug === token || (numericId !== null && g.id === numericId),
          ) ?? null,
      );
    },

    async getCharacter(slugOrId: string): Promise<CharacterDetail | null> {
      const token = slugOrId.trim();
      if (!token) return null;
      const numericId = /^\d+$/.test(token) ? Number(token) : null;
      return tryQuery(
        async (sql) => {
          const rows =
            numericId !== null
              ? await sql`
                  SELECT id, name, name_ja, name_romaji, race, affiliation, ki, max_ki, description,
                         article, debut_episode_id, stats, image, portrait_xv2
                  FROM bot.db_characters
                  WHERE visible = true AND id = ${numericId}
                  LIMIT 1
                `
              : await sql`
                  SELECT id, name, name_ja, name_romaji, race, affiliation, ki, max_ki, description,
                         article, debut_episode_id, stats, image, portrait_xv2
                  FROM bot.db_characters
                  WHERE visible = true AND lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')) = ${token.toLowerCase()}
                  LIMIT 1
                `;
          const r = (rows as Record<string, unknown>[])[0];
          if (!r) return null;
          const id = Number(r.id);
          const name = String(r.name);
          return {
            id,
            slug: canonicalCharacterSlug({ id, name }),
            name,
            nameJa: (r.name_ja as string | null) ?? null,
            nameRomaji: (r.name_romaji as string | null) ?? null,
            race: (r.race as string | null) ?? null,
            affiliation: (r.affiliation as string | null) ?? null,
            ki: (r.ki as string | null) ?? null,
            maxKi: (r.max_ki as string | null) ?? null,
            description: (r.description as string | null) ?? null,
            article: (r.article as string | null) ?? null,
            debutEpisodeId: r.debut_episode_id != null ? Number(r.debut_episode_id) : null,
            stats: parseJsonArray<{ label: string; value: string; accent?: string }>(r.stats),
            image: resolveCdnUrl(
              (r.portrait_xv2 as string | null) ?? (r.image as string | null),
              cdnBase,
            ),
          };
        },
        () => {
          const found = fallback.characters.find(
            (c) => c.slug === token || (numericId !== null && c.id === numericId),
          );
          return found ? { ...found, article: null, debutEpisodeId: null, stats: [] } : null;
        },
      );
    },

    async resolveStreamCandidates(
      kind: "episode" | "movie",
      slugOrId: string,
      lang?: string,
    ): Promise<ResolvedMediaStream[]> {
      const token = slugOrId.trim();
      if (!token) return [];
      const numericMatch = /^(\d+)(?:-|$)/.exec(token);
      const parsedId = numericMatch ? Number(numericMatch[1]) : null;
      const wantedLang = lang?.trim().toLowerCase() || undefined;

      return tryQuery<ResolvedMediaStream[]>(
        async (sql) => {
          const rows =
            kind === "episode"
              ? parsedId !== null
                ? await sql`
                    SELECT id, video_url, stream_url, stream_headers, stream_provider, streams, players
                    FROM bot.db_episodes
                    WHERE visible = true AND (id = ${parsedId} OR slug = ${token})
                    LIMIT 1
                  `
                : await sql`
                    SELECT id, video_url, stream_url, stream_headers, stream_provider, streams, players
                    FROM bot.db_episodes
                    WHERE visible = true AND slug = ${token}
                    LIMIT 1
                  `
              : parsedId !== null
                ? await sql`
                    SELECT id, video_url, stream_url, stream_headers, stream_provider, streams, players
                    FROM bot.db_movies
                    WHERE visible = true AND (id = ${parsedId} OR slug = ${token})
                    LIMIT 1
                  `
                : await sql`
                    SELECT id, video_url, stream_url, stream_headers, stream_provider, streams, players
                    FROM bot.db_movies
                    WHERE visible = true AND slug = ${token}
                    LIMIT 1
                  `;
          const row = (rows as Record<string, unknown>[])[0];
          if (!row) return [];
          const resolvedEpisodeId = kind === "episode" && row.id != null ? Number(row.id) : null;

          const candidates: ResolvedMediaStream[] = [];
          const seen = new Set<string>();
          const pushCandidate = (item: ResolvedMediaStream) => {
            if (!item.url || seen.has(item.url)) return;
            seen.add(item.url);
            candidates.push(item);
          };

          const pythonUrl = env.SHENRON_PYTHON_BACKEND_URL?.trim();
          const playerUrls: string[] = [];
          const rawPlayers = parseJsonArray<{ embedUrl?: string; lang?: string }>(row.players);
          for (const p of rawPlayers) {
            if (!p?.embedUrl) continue;
            if (!wantedLang || !p.lang || p.lang.toLowerCase() === wantedLang) {
              playerUrls.push(p.embedUrl);
            }
          }

          const streamsObj = parseJsonObject<Record<string, StreamEntry>>(row.streams);
          if (streamsObj) {
            const order = [
              ...(wantedLang ? [wantedLang] : []),
              "vostfr",
              "vf",
              "vo",
              ...Object.keys(streamsObj),
            ];
            for (const key of order) {
              const entry = streamsObj[key];
              if (!entry?.url) continue;
              pushCandidate({
                url: entry.url,
                headers: entry.headers ?? {},
                type: entry.type === "hls" || entry.url.includes(".m3u8") ? "hls" : "mp4",
                provider: entry.provider ?? "shenron-stream",
                lang: key,
              });
            }
          }

          if (typeof row.stream_url === "string" && row.stream_url.trim()) {
            const u = row.stream_url.trim();
            pushCandidate({
              url: u,
              headers: parseJsonObject<Record<string, string>>(row.stream_headers) ?? {},
              type: u.includes(".m3u8") ? "hls" : "mp4",
              provider: (row.stream_provider as string | null) ?? "shenron-stream",
              lang: wantedLang ?? "vostfr",
            });
          }

          if (typeof row.video_url === "string" && row.video_url.trim()) {
            const u = resolveCdnUrl(row.video_url, cdnBase) ?? row.video_url.trim();
            if (extractYouTubeEmbedUrl(u)) {
              playerUrls.unshift(u);
            } else {
              pushCandidate({
                url: u,
                headers: {},
                type: u.includes(".m3u8") ? "hls" : "mp4",
                provider: "shenron-cdn",
                lang: wantedLang ?? "vostfr",
              });
            }
          }

          const hasStableCdnDirect = candidates.some((c) => c.url.includes("cdn.dragonballfr.com"));
          if (
            pythonUrl &&
            !hasStableCdnDirect &&
            (playerUrls.length > 0 || candidates.some((c) => isDynamicExpiringStreamHost(c.url)))
          ) {
            try {
              const resolveInputs = [...playerUrls, ...candidates.map((c) => c.url)].slice(0, 6);
              const pyRes = await fetch(`${pythonUrl.replace(/\/+$/, "")}/api/resolve`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  urls: resolveInputs,
                  verify: true,
                  episode_id: resolvedEpisodeId,
                  lang: wantedLang ?? "vostfr",
                  persist: Boolean(resolvedEpisodeId),
                }),
                signal: AbortSignal.timeout(10_000),
              });
              if (pyRes.ok) {
                const resolved = (await pyRes.json()) as {
                  ok?: boolean;
                  url?: string;
                  stream_type?: string;
                  headers?: Record<string, string>;
                  provider?: string;
                };
                if (
                  resolved.ok &&
                  resolved.url &&
                  (resolved.stream_type === "hls" || resolved.stream_type === "mp4")
                ) {
                  candidates.unshift({
                    url: resolved.url,
                    headers: resolved.headers ?? {},
                    type: resolved.stream_type,
                    provider: resolved.provider ?? "yt-dlp",
                    lang: wantedLang ?? "vostfr",
                  });
                }
              }
            } catch {
              // Fall back cleanly to SQL candidates when Python microservice is restarting or offline.
            }
          }

          return candidates;
        },
        () => {
          if (kind === "episode") {
            const ep = fallback.episodes.find(
              (e) =>
                e.canonicalSlug === token ||
                e.slug === token ||
                (parsedId !== null && e.id === parsedId),
            );
            return (ep?.sources ?? [])
              .filter((s) => s.kind === "direct" || s.kind === "hls")
              .map((s) => ({
                url: s.url,
                headers: {},
                type: s.kind === "hls" ? ("hls" as const) : ("mp4" as const),
                provider: s.provider,
                lang: s.lang,
              }));
          }
          return [];
        },
      );
    },

    async resolveStream(
      kind: "episode" | "movie",
      slugOrId: string,
      lang?: string,
    ): Promise<ResolvedMediaStream | null> {
      const candidates = await this.resolveStreamCandidates(kind, slugOrId, lang);
      return candidates[0] ?? null;
    },

    async listSources(): Promise<SourcesOverview> {
      const generatedAt = new Date().toISOString();
      return tryQuery<SourcesOverview>(
        async (sql) => {
          const [sourcesRows, epStats, mvStats, assetsCount, extCount, canonCount, dbkCount] =
            await Promise.all([
              sql`SELECT id, name, url, license_key, attribution_template FROM bot.db_sources ORDER BY name ASC`,
              sql`
                SELECT
                  count(*)::int AS total,
                  count(*) FILTER (
                    WHERE video_url IS NOT NULL
                       OR stream_url IS NOT NULL
                       OR (streams IS NOT NULL AND streams::text <> '{}')
                       OR (players IS NOT NULL AND jsonb_typeof(players) = 'array' AND jsonb_array_length(players) > 0)
                  )::int AS playable,
                  count(*) FILTER (
                    WHERE frames IS NOT NULL AND jsonb_typeof(frames) = 'array' AND jsonb_array_length(frames) > 0
                  )::int AS with_frames
                FROM bot.db_episodes
                WHERE visible = true
              `,
              sql`SELECT count(*)::int AS c FROM bot.db_movies WHERE visible = true`,
              sql`SELECT count(*)::int AS c FROM bot.db_assets`.catch(() => [{ c: 0 }]),
              sql`SELECT count(*)::int AS c FROM public.external_source_records`.catch(() => [
                { c: 0 },
              ]),
              sql`SELECT count(*)::int AS c FROM public.canon_references WHERE visible = true`.catch(
                () => [{ c: 0 }],
              ),
              sql`SELECT count(*)::int AS c FROM bot.db_databooks WHERE visible = true`.catch(
                () => [{ c: 0 }],
              ),
            ]);
          const items: SourceItem[] = (sourcesRows as Record<string, unknown>[]).map((r) => ({
            id: String(r.id),
            name: String(r.name),
            url: (r.url as string | null) ?? null,
            licenseKey: (r.license_key as string | null) ?? null,
            attributionTemplate: (r.attribution_template as string | null) ?? null,
          }));
          const epRow = (epStats as Record<string, unknown>[])[0] ?? {};
          const num = (rows: unknown) => Number((rows as { c?: number }[])[0]?.c ?? 0);
          return {
            items,
            total: items.length,
            coverage: {
              episodesTotal: Number(epRow.total ?? 0),
              episodesPlayable: Number(epRow.playable ?? 0),
              episodesWithFrames: Number(epRow.with_frames ?? 0),
              moviesTotal: num(mvStats),
              assetsTotal: num(assetsCount),
              externalRecordsTotal: num(extCount),
              canonReferencesTotal: num(canonCount),
              databooksTotal: num(dbkCount),
            },
            generatedAt,
          };
        },
        () => {
          const items: SourceItem[] = [
            {
              id: "dragon-ball-official",
              name: "Dragon Ball Official Site (Shueisha / Bird Studio)",
              url: "https://dragon-ball-official.com/",
              licenseKey: "official-reference",
              attributionTemplate: "© Bird Studio / Shueisha, Toei Animation",
            },
            {
              id: "toei-animation",
              name: "Toei Animation — Catalogue Dragon Ball",
              url: "https://www.toei-anim.co.jp/",
              licenseKey: "official-reference",
              attributionTemplate: "© Toei Animation",
            },
            {
              id: "kanzenshuu",
              name: "Kanzenshuu — Archives & Traductions",
              url: "https://www.kanzenshuu.com/",
              licenseKey: "reference-citation",
              attributionTemplate: "Source : Kanzenshuu",
            },
            {
              id: "wikipedia-fr",
              name: "Wikipédia FR — Encyclopédie Dragon Ball",
              url: "https://fr.wikipedia.org/wiki/Dragon_Ball",
              licenseKey: "cc-by-sa-4.0",
              attributionTemplate: "Wikipédia (CC BY-SA 4.0)",
            },
            {
              id: "anilist",
              name: "AniList — Graphe métadonnées Anime",
              url: "https://anilist.co/",
              licenseKey: "public-api",
              attributionTemplate: "Données AniList",
            },
            {
              id: "daizenshuu",
              name: "Daizenshuu 1–7 & Chōzenshū 1–4",
              url: null,
              licenseKey: "editorial-reference",
              attributionTemplate: "Shueisha — Daizenshuu",
            },
          ];
          return {
            items,
            total: items.length,
            coverage: {
              episodesTotal: fallback.episodes.length,
              episodesPlayable: fallback.episodes.filter((e) => e.playable).length,
              episodesWithFrames: fallback.episodes.filter((e) => e.frames.length > 0).length,
              moviesTotal: fallback.movies.length,
              assetsTotal: 0,
              externalRecordsTotal: 0,
              canonReferencesTotal: fallback.timeline.length,
              databooksTotal: 0,
            },
            generatedAt,
          };
        },
      );
    },

    async corpusSearch(opts: {
      q: string;
      limit?: number;
      kind?: string;
    }): Promise<CorpusSearchResponse> {
      const q = opts.q.trim();
      const limit = clamp(opts.limit, 12, 1, 50);
      if (!q) return { query: "", total: 0, hits: [] };
      const pattern = `%${q.toLowerCase()}%`;

      const [dbHits, catalogRes] = await Promise.all([
        tryQuery<CorpusHit[]>(
          async (sql) => {
            const hits: CorpusHit[] = [];
            const [canonRows, extRows, dbkRows] = await Promise.all([
              sql`
                SELECT id, subject, coalesce(text_fr, text) AS snippet, source, href
                FROM public.canon_references
                WHERE visible = true
                  AND (lower(subject) LIKE ${pattern} OR lower(coalesce(text_fr, text)) LIKE ${pattern})
                ORDER BY year DESC NULLS LAST
                LIMIT ${limit}
              `.catch(() => []),
              sql`
                SELECT url, kind, title, excerpt
                FROM public.external_source_records
                WHERE lower(title) LIKE ${pattern} OR lower(coalesce(excerpt, '')) LIKE ${pattern}
                ORDER BY fetched_at DESC
                LIMIT ${limit}
              `.catch(() => []),
              sql`
                SELECT id, title, description, source_url, category
                FROM bot.db_databooks
                WHERE visible = true
                  AND (lower(title) LIKE ${pattern} OR lower(coalesce(description, '')) LIKE ${pattern})
                ORDER BY id ASC
                LIMIT ${Math.min(8, limit)}
              `.catch(() => []),
            ]);
            for (const r of canonRows as Record<string, unknown>[]) {
              hits.push({
                id: `canon:${r.id}`,
                kind: "canon",
                title: String(r.subject ?? "Référence canon"),
                snippet: String(r.snippet ?? "").slice(0, 260),
                url: (r.href as string | null) ?? "/wiki/timeline",
                source: String(r.source ?? "Canon Dragon Ball"),
                score: 0.95,
              });
            }
            for (const r of extRows as Record<string, unknown>[]) {
              hits.push({
                id: `ext:${r.url}`,
                kind: String(r.kind ?? "reference"),
                title: String(r.title ?? r.url),
                snippet: String(r.excerpt ?? "").slice(0, 260),
                url: String(r.url),
                source: "external_source_records",
                score: 0.85,
              });
            }
            for (const r of dbkRows as Record<string, unknown>[]) {
              hits.push({
                id: `databook:${r.id}`,
                kind: "databook",
                title: String(r.title ?? `Databook #${r.id}`),
                snippet: String(r.description ?? "").slice(0, 260),
                url: (r.source_url as string | null) ?? "/sources",
                source: String(r.category ?? "Databook"),
                score: 0.9,
              });
            }
            return hits;
          },
          () => [],
        ),
        this.search({ q, limit }),
      ]);

      const merged: CorpusHit[] = [...dbHits];
      for (const item of catalogRes.items) {
        merged.push({
          id: `${item.kind}:${item.id}`,
          kind: item.kind,
          title: item.title,
          snippet: item.subtitle ?? "",
          url: item.href,
          source: "wiki-catalog",
          score: 0.8,
        });
      }

      const filtered = opts.kind
        ? merged.filter((h) => h.kind.toLowerCase() === opts.kind!.toLowerCase())
        : merged;
      const sliced = filtered.slice(0, limit);
      return { query: q, total: sliced.length, hits: sliced };
    },

    async getRatings(
      targetType: "game" | "episode" | "movie" | "arc",
      targetId: string,
      userId?: string | null,
    ): Promise<RatingSummary> {
      const key = `${targetType}:${targetId}`;
      return tryQuery<RatingSummary>(
        async (sql) => {
          const rows = await sql`
            SELECT score, count(*)::int AS cnt
            FROM site_ratings
            WHERE "targetType" = ${targetType} AND "targetId" = ${targetId}
            GROUP BY score
          `;
          const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
          let count = 0;
          let sum = 0;
          for (const r of rows as { score: number; cnt: number }[]) {
            const s = Math.trunc(Number(r.score));
            const c = Math.trunc(Number(r.cnt));
            if (s >= 1 && s <= 5 && c > 0) {
              distribution[s as 1 | 2 | 3 | 4 | 5] = c;
              count += c;
              sum += s * c;
            }
          }
          let userScore: number | null = null;
          let userComment: string | null = null;
          if (userId) {
            const mine = (await sql`
              SELECT score, comment FROM site_ratings
              WHERE "targetType" = ${targetType} AND "targetId" = ${targetId} AND "userId" = ${userId}
              LIMIT 1
            `) as { score: number; comment: string | null }[];
            if (mine[0]) {
              userScore = Number(mine[0].score);
              userComment = mine[0].comment ?? null;
            }
          }
          return {
            targetType,
            targetId,
            average: count > 0 ? Math.round((sum / count) * 100) / 100 : 0,
            count,
            distribution,
            userScore,
            userComment,
          };
        },
        () => {
          const bucket = memoryRatings.get(key) ?? new Map();
          const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
          let count = 0;
          let sum = 0;
          for (const entry of bucket.values()) {
            const s = entry.score as 1 | 2 | 3 | 4 | 5;
            distribution[s]++;
            count++;
            sum += s;
          }
          const mine = userId ? bucket.get(userId) : undefined;
          return {
            targetType,
            targetId,
            average: count > 0 ? Math.round((sum / count) * 100) / 100 : 0,
            count,
            distribution,
            userScore: mine?.score ?? null,
            userComment: mine?.comment ?? null,
          };
        },
      );
    },

    async upsertRating(input: {
      targetType: "game" | "episode" | "movie" | "arc";
      targetId: string;
      userId: string;
      score: number;
      comment?: string | null;
    }): Promise<RatingSummary> {
      const score = Math.trunc(input.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        throw new RangeError("Score must be an integer between 1 and 5");
      }
      const comment = input.comment?.trim() ? input.comment.trim().slice(0, 2000) : null;
      const key = `${input.targetType}:${input.targetId}`;

      const savedInPg = await tryQuery(
        async (sql) => {
          await sql`
            INSERT INTO site_ratings (id, "targetType", "targetId", "userId", score, comment, "updatedAt")
            VALUES (${crypto.randomUUID()}, ${input.targetType}, ${input.targetId}, ${input.userId}, ${score}, ${comment}, CURRENT_TIMESTAMP)
            ON CONFLICT ("targetType", "targetId", "userId")
            DO UPDATE SET score = EXCLUDED.score, comment = EXCLUDED.comment, "updatedAt" = CURRENT_TIMESTAMP
          `;
          return true;
        },
        () => false,
      );

      if (!savedInPg) {
        let bucket = memoryRatings.get(key);
        if (!bucket) {
          bucket = new Map();
          memoryRatings.set(key, bucket);
        }
        bucket.set(input.userId, { score, comment });
      }

      return this.getRatings(input.targetType, input.targetId, input.userId);
    },

    async listComments(
      targetKind: "post" | "wiki" | "databook" | "tierlist" | "comment",
      targetId: string,
      viewerUserId?: string | null,
    ): Promise<CommentItem[]> {
      const key = `${targetKind}:${targetId}`;
      return tryQuery<CommentItem[]>(
        async (sql) => {
          const rows = (await sql`
            SELECT
              c.id, c."targetKind", c."targetId", c."parentId", c."authorId",
              coalesce(c."authorName", u.username, 'Membre') AS author_name,
              c.body, c.pinned, c."createdAt",
              (SELECT count(*)::int FROM "ContentReaction" r WHERE r."targetKind" = 'comment' AND r."targetId" = c.id) AS likes
            FROM "ContentComment" c
            LEFT JOIN "User" u ON u.id = c."authorId"
            WHERE c."targetKind" = ${targetKind} AND c."targetId" = ${targetId} AND c.status = 'visible'
            ORDER BY c.pinned DESC, c."createdAt" DESC
            LIMIT 60
          `) as Record<string, unknown>[];
          return rows.map((r) => ({
            id: String(r.id),
            targetKind: r.targetKind as CommentItem["targetKind"],
            targetId: String(r.targetId),
            parentId: (r.parentId as string | null) ?? null,
            authorId: (r.authorId as string | null) ?? null,
            authorName: String(r.author_name ?? "Membre"),
            body: String(r.body),
            pinned: Boolean(r.pinned),
            likes: Number(r.likes ?? 0),
            viewerLiked: false,
            createdAt:
              r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt ?? ""),
          }));
        },
        () => {
          const list = memoryComments.get(key) ?? [];
          return list.map((c) => {
            const set = memoryReactions.get(c.id);
            return {
              ...c,
              likes: set ? set.size : c.likes,
              viewerLiked: Boolean(viewerUserId && set?.has(viewerUserId)),
            };
          });
        },
      );
    },

    async createComment(input: {
      targetKind: "post" | "wiki" | "databook" | "tierlist" | "comment";
      targetId: string;
      authorId?: string | null;
      authorName: string;
      body: string;
      parentId?: string | null;
    }): Promise<CommentItem> {
      const body = input.body.trim();
      if (!body) throw new Error("Comment body cannot be empty");
      if (body.length > 4000) throw new RangeError("Comment exceeds 4000 characters");
      const authorName = input.authorName.trim().slice(0, 80) || "Membre";
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const item: CommentItem = {
        id,
        targetKind: input.targetKind,
        targetId: input.targetId,
        parentId: input.parentId ?? null,
        authorId: input.authorId ?? null,
        authorName,
        body,
        pinned: false,
        likes: 0,
        viewerLiked: false,
        createdAt,
      };

      const saved = await tryQuery(
        async (sql) => {
          await sql`
            INSERT INTO "ContentComment" (id, "targetKind", "targetId", "parentId", "authorId", "authorName", body, status)
            VALUES (${id}, ${input.targetKind}, ${input.targetId}, ${input.parentId ?? null}, ${input.authorId ?? null}, ${authorName}, ${body}, 'visible')
          `;
          return true;
        },
        () => false,
      );
      if (!saved) {
        const key = `${input.targetKind}:${input.targetId}`;
        const existing = memoryComments.get(key) ?? [];
        memoryComments.set(key, [item, ...existing].slice(0, 100));
      }
      return item;
    },

    async toggleCommentReaction(input: {
      commentId: string;
      userId: string;
    }): Promise<{ reacted: boolean; count: number }> {
      return tryQuery(
        async (sql) => {
          const del = (await sql`
            DELETE FROM "ContentReaction"
            WHERE "targetKind" = 'comment' AND "targetId" = ${input.commentId} AND "userId" = ${input.userId} AND kind = 'like'
            RETURNING id
          `) as { id: string }[];
          let reacted = false;
          if (del.length === 0) {
            await sql`
              INSERT INTO "ContentReaction" (id, "targetKind", "targetId", "userId", kind)
              VALUES (${crypto.randomUUID()}, 'comment', ${input.commentId}, ${input.userId}, 'like')
              ON CONFLICT ("targetKind", "targetId", "userId", kind) DO NOTHING
            `;
            reacted = true;
          }
          const rows = (await sql`
            SELECT count(*)::int AS c FROM "ContentReaction"
            WHERE "targetKind" = 'comment' AND "targetId" = ${input.commentId} AND kind = 'like'
          `) as { c: number }[];
          return { reacted, count: Number(rows[0]?.c ?? 0) };
        },
        () => {
          let set = memoryReactions.get(input.commentId);
          if (!set) {
            set = new Set();
            memoryReactions.set(input.commentId, set);
          }
          let reacted = false;
          if (set.has(input.userId)) set.delete(input.userId);
          else {
            set.add(input.userId);
            reacted = true;
          }
          return { reacted, count: set.size };
        },
      );
    },

    async resolveRedirect(sourcePath: string): Promise<RedirectRule | null> {
      const normalized = sourcePath.length > 1 ? sourcePath.replace(/\/+$/, "") : "/";
      const cacheKey = `shenron:redirect:${normalized}`;
      try {
        const cached = await cache.get(cacheKey);
        if (cached === "__NONE__") return null;
        if (cached) return JSON.parse(cached) as RedirectRule;
      } catch {
        // ignore cache errors
      }
      const found = await tryQuery<RedirectRule | null>(
        async (sql) => {
          const rows = (await sql`
            SELECT source_path, target_path, status_code
            FROM public.url_redirects
            WHERE source_path = ${normalized} AND visible = true
            LIMIT 1
          `) as { source_path: string; target_path: string; status_code: number }[];
          const r = rows[0];
          if (!r) return null;
          const code =
            r.status_code === 302 || r.status_code === 307 || r.status_code === 308
              ? r.status_code
              : 301;
          return { sourcePath: r.source_path, targetPath: r.target_path, statusCode: code };
        },
        () => null,
      );
      try {
        await cache.set(cacheKey, found ? JSON.stringify(found) : "__NONE__", 120);
      } catch {
        // ignore cache write failure
      }
      return found;
    },

    async listTimeline(opts = {}) {
      const era = opts.era?.trim() || null;
      const canon = opts.canon;
      const limit = clamp(opts.limit, 100, 1, 500);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      return tryQuery(
        async (sql) => {
          const rows =
            era && canon !== undefined
              ? await sql`
                  SELECT id, age_year, age_month, age_day, era, title, title_ja, description, characters_involved, source_ref, canon, order_idx
                  FROM bot.db_timeline_events
                  WHERE visible = true AND lower(era) = ${era.toLowerCase()} AND canon = ${canon}
                  ORDER BY age_year ASC, order_idx ASC, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
              : era
                ? await sql`
                    SELECT id, age_year, age_month, age_day, era, title, title_ja, description, characters_involved, source_ref, canon, order_idx
                    FROM bot.db_timeline_events
                    WHERE visible = true AND lower(era) = ${era.toLowerCase()}
                    ORDER BY age_year ASC, order_idx ASC, id ASC
                    LIMIT ${limit} OFFSET ${offset}
                  `
                : canon !== undefined
                  ? await sql`
                      SELECT id, age_year, age_month, age_day, era, title, title_ja, description, characters_involved, source_ref, canon, order_idx
                      FROM bot.db_timeline_events
                      WHERE visible = true AND canon = ${canon}
                      ORDER BY age_year ASC, order_idx ASC, id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `
                  : await sql`
                      SELECT id, age_year, age_month, age_day, era, title, title_ja, description, characters_involved, source_ref, canon, order_idx
                      FROM bot.db_timeline_events
                      WHERE visible = true
                      ORDER BY age_year ASC, order_idx ASC, id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `;
          const totalRows =
            await sql`SELECT count(*)::int AS total FROM bot.db_timeline_events WHERE visible = true`;
          const items: TimelineItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            ageYear: Number(r.age_year),
            ageMonth: r.age_month != null ? Number(r.age_month) : null,
            ageDay: r.age_day != null ? Number(r.age_day) : null,
            era: String(r.era),
            title: String(r.title),
            titleJa: (r.title_ja as string | null) ?? null,
            description: String(r.description),
            charactersInvolved: parseJsonArray<string>(r.characters_involved),
            sourceRef: (r.source_ref as string | null) ?? null,
            canon: Boolean(r.canon),
            orderIdx: Number(r.order_idx ?? 0),
          }));
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.timeline;
          if (era) list = list.filter((t) => t.era.toLowerCase() === era.toLowerCase());
          if (canon !== undefined) list = list.filter((t) => t.canon === canon);
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
    },

    async listMangaVolumes(opts = {}) {
      const series = opts.series?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 500);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      const cacheKey = `shenron:manga:volumes:${series?.toLowerCase() ?? "*"}:${limit}:${offset}`;
      try {
        const hit = await cache.get(cacheKey);
        if (hit) {
          return JSON.parse(hit) as {
            items: MangaVolumeItem[];
            total: number;
            limit: number;
            offset: number;
          };
        }
      } catch {
        // Proceed to DB query on cache miss/error.
      }
      const result = await tryQuery(
        async (sql) => {
          const rows = series
            ? await sql`
                SELECT id, series, volume_number, title, title_ja, published_at, cover, isbn
                FROM bot.db_manga_volumes
                WHERE visible = true AND lower(series) = ${series.toLowerCase()}
                ORDER BY volume_number ASC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
            : await sql`
                SELECT id, series, volume_number, title, title_ja, published_at, cover, isbn
                FROM bot.db_manga_volumes
                WHERE visible = true
                ORDER BY id ASC
                LIMIT ${limit} OFFSET ${offset}
              `;
          const totalRows = series
            ? await sql`SELECT count(*)::int AS total FROM bot.db_manga_volumes WHERE visible = true AND lower(series) = ${series.toLowerCase()}`
            : await sql`SELECT count(*)::int AS total FROM bot.db_manga_volumes WHERE visible = true`;
          const items: MangaVolumeItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            series: String(r.series),
            volumeNumber: r.volume_number != null ? Number(r.volume_number) : null,
            title: (r.title as string | null) ?? null,
            titleJa: (r.title_ja as string | null) ?? null,
            publishedAt: r.published_at != null ? Number(r.published_at) : null,
            cover: resolveCdnUrl(r.cover as string | null, cdnBase),
            isbn: (r.isbn as string | null) ?? null,
          }));
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.mangaVolumes;
          if (series) list = list.filter((m) => m.series.toLowerCase() === series.toLowerCase());
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
      void cache.set(cacheKey, JSON.stringify(result), 120).catch(() => {});
      return result;
    },

    async listMangaChapters(opts = {}) {
      const series = opts.series?.trim() || null;
      const volumeId =
        opts.volumeId != null && Number.isFinite(opts.volumeId) ? Math.trunc(opts.volumeId) : null;
      const limit = clamp(opts.limit, 100, 1, 500);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      const cacheKey = `shenron:manga:chapters:${series?.toLowerCase() ?? "*"}:${volumeId ?? "*"}:${limit}:${offset}`;
      try {
        const hit = await cache.get(cacheKey);
        if (hit) {
          return JSON.parse(hit) as {
            items: MangaChapterItem[];
            total: number;
            limit: number;
            offset: number;
          };
        }
      } catch {
        // Proceed to DB query.
      }
      const result = await tryQuery(
        async (sql) => {
          const rows =
            volumeId !== null
              ? await sql`
                SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, reader_extent,
                       CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                FROM bot.db_manga_chapters
                WHERE visible = true AND volume_id = ${volumeId}
                ORDER BY chapter_number ASC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
              : series
                ? await sql`
                  SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, reader_extent,
                         CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                  FROM bot.db_manga_chapters
                  WHERE visible = true AND lower(series) = ${series.toLowerCase()}
                  ORDER BY chapter_number ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
                : await sql`
                  SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, reader_extent,
                         CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                  FROM bot.db_manga_chapters
                  WHERE visible = true
                  ORDER BY series ASC, chapter_number ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `;
          const totalRows =
            volumeId !== null
              ? await sql`SELECT count(*)::int AS total FROM bot.db_manga_chapters WHERE visible = true AND volume_id = ${volumeId}`
              : series
                ? await sql`SELECT count(*)::int AS total FROM bot.db_manga_chapters WHERE visible = true AND lower(series) = ${series.toLowerCase()}`
                : await sql`SELECT count(*)::int AS total FROM bot.db_manga_chapters WHERE visible = true`;
          const items: MangaChapterItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            series: String(r.series),
            chapterNumber: r.chapter_number != null ? Number(r.chapter_number) : null,
            title: (r.title as string | null) ?? null,
            titleJa: (r.title_ja as string | null) ?? null,
            volumeId: r.volume_id != null ? Number(r.volume_id) : null,
            publishedAt: r.published_at != null ? Number(r.published_at) : null,
            cover: resolveCdnUrl(r.cover as string | null, cdnBase),
            pageCount: Number(r.page_count ?? 0),
            readerExtent:
              r.reader_extent && typeof r.reader_extent === "object"
                ? (r.reader_extent as Record<string, unknown>)
                : null,
          }));
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.mangaChapters.map(({ pageUrls: _urls, ...rest }) => rest);
          if (volumeId !== null) list = list.filter((c) => c.volumeId === volumeId);
          if (series) list = list.filter((c) => c.series.toLowerCase() === series.toLowerCase());
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
        },
      );
      void cache.set(cacheKey, JSON.stringify(result), 120).catch(() => {});
      return result;
    },

    async listMangaPages(opts = {}) {
      const series = opts.series?.trim() || null;
      const volumeId =
        opts.volumeId != null && Number.isFinite(opts.volumeId) ? Math.trunc(opts.volumeId) : null;
      const chapterId =
        opts.chapterId != null && Number.isFinite(opts.chapterId)
          ? Math.trunc(opts.chapterId)
          : null;
      const includeOcr = Boolean(opts.includeOcr);
      const limit = clamp(opts.limit, 250, 1, 1000);
      const offset = clamp(opts.offset, 0, 0, 50_000);
      const cacheKey = `shenron:manga:pages:${series?.toLowerCase() ?? "*"}:${volumeId ?? "*"}:${chapterId ?? "*"}:${includeOcr ? 1 : 0}:${limit}:${offset}`;
      try {
        const hit = await cache.get(cacheKey);
        if (hit) {
          return JSON.parse(hit) as MangaPagesResponse;
        }
      } catch {
        // Proceed to DB query.
      }
      const result = await tryQuery<MangaPagesResponse>(
        async (sql) => {
          const rows =
            chapterId !== null
              ? await sql`
                SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, pages, reader_extent
                FROM bot.db_manga_chapters
                WHERE visible = true AND id = ${chapterId}
                ORDER BY id ASC
              `
              : volumeId !== null
                ? await sql`
                  SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, pages, reader_extent
                  FROM bot.db_manga_chapters
                  WHERE visible = true AND volume_id = ${volumeId}
                  ORDER BY chapter_number ASC NULLS LAST, id ASC
                `
                : series
                  ? await sql`
                    SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, pages, reader_extent
                    FROM bot.db_manga_chapters
                    WHERE visible = true AND lower(series) = ${series.toLowerCase()}
                    ORDER BY chapter_number ASC NULLS LAST, id ASC
                    LIMIT 25
                  `
                  : await sql`
                    SELECT id, series, chapter_number, title, title_ja, volume_id, published_at, cover, pages, reader_extent
                    FROM bot.db_manga_chapters
                    WHERE visible = true AND pages IS NOT NULL AND jsonb_typeof(pages) = 'array' AND jsonb_array_length(pages) > 0
                    ORDER BY id ASC
                    LIMIT 5
                  `;

          const chapters: MangaChapterItem[] = [];
          const allPages: MangaPageItem[] = [];
          let globalPageNum = 0;

          for (const r of rows as Record<string, unknown>[]) {
            const rawPages = parseJsonArray<string | { url?: string; image?: string }>(r.pages);
            const cid = Number(r.id);
            const cSeries = String(r.series);
            const cNum = r.chapter_number != null ? Number(r.chapter_number) : null;
            const cTitle = (r.title as string | null) ?? null;
            const cVolId = r.volume_id != null ? Number(r.volume_id) : null;

            const resolvedUrls: string[] = [];
            for (const entry of rawPages) {
              const rawUrl =
                typeof entry === "string" ? entry : (entry?.url ?? entry?.image ?? null);
              const url = resolveCdnUrl(rawUrl, cdnBase);
              if (url) resolvedUrls.push(url);
            }

            chapters.push({
              id: cid,
              series: cSeries,
              chapterNumber: cNum,
              title: cTitle,
              titleJa: (r.title_ja as string | null) ?? null,
              volumeId: cVolId,
              publishedAt: r.published_at != null ? Number(r.published_at) : null,
              cover: resolveCdnUrl(r.cover as string | null, cdnBase) ?? resolvedUrls[0] ?? null,
              pageCount: resolvedUrls.length,
              readerExtent:
                r.reader_extent && typeof r.reader_extent === "object"
                  ? (r.reader_extent as Record<string, unknown>)
                  : null,
            });

            for (const url of resolvedUrls) {
              globalPageNum += 1;
              allPages.push({
                pageNumber: globalPageNum,
                url,
                chapterId: cid,
                chapterNumber: cNum,
                chapterTitle: cTitle,
                volumeId: cVolId,
                series: cSeries,
              });
            }
          }

          const sliced = allPages.slice(offset, offset + limit);

          if (includeOcr && sliced.length > 0) {
            const firstChapter = chapters[0];
            if (firstChapter) {
              const ocrTomeKey =
                firstChapter.series === "DBS"
                  ? `ch${firstChapter.id}`
                  : firstChapter.chapterNumber != null
                    ? `vol${firstChapter.chapterNumber}`
                    : null;
              if (ocrTomeKey) {
                const ocrRows = await sql`
                  SELECT planche, text
                  FROM bot.db_manga_pages
                  WHERE lower(series) = ${firstChapter.series.toLowerCase()} AND tome = ${ocrTomeKey}
                  ORDER BY planche ASC
                `.catch(() => []);
                const ocrMap = new Map<number, string>();
                for (const o of ocrRows as Record<string, unknown>[]) {
                  if (o.planche != null && typeof o.text === "string") {
                    ocrMap.set(Number(o.planche), o.text);
                  }
                }
                for (const p of sliced) {
                  const txt = ocrMap.get(p.pageNumber);
                  if (txt) p.ocrText = txt;
                }
              }
            }
          }

          return {
            series: series ?? chapters[0]?.series ?? null,
            volumeId,
            chapterId,
            totalPages: allPages.length,
            chapters,
            pages: sliced,
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.mangaChapters;
          if (chapterId !== null) list = list.filter((c) => c.id === chapterId);
          else if (volumeId !== null) list = list.filter((c) => c.volumeId === volumeId);
          else if (series)
            list = list.filter((c) => c.series.toLowerCase() === series.toLowerCase());
          const chapters: MangaChapterItem[] = list.map(({ pageUrls: _u, ...rest }) => rest);
          const allPages: MangaPageItem[] = [];
          let n = 0;
          for (const ch of list) {
            for (const url of ch.pageUrls) {
              n += 1;
              allPages.push({
                pageNumber: n,
                url,
                chapterId: ch.id,
                chapterNumber: ch.chapterNumber,
                chapterTitle: ch.title,
                volumeId: ch.volumeId,
                series: ch.series,
              });
            }
          }
          return {
            series: series ?? chapters[0]?.series ?? null,
            volumeId,
            chapterId,
            totalPages: allPages.length,
            chapters,
            pages: allPages.slice(offset, offset + limit),
            limit,
            offset,
          };
        },
      );
      void cache.set(cacheKey, JSON.stringify(result), 120).catch(() => {});
      return result;
    },

    async listDatabooks(opts = {}) {
      const kind = opts.kind?.trim() || null;
      const category = opts.category?.trim() || null;
      const q = opts.q?.trim() || null;
      const id = opts.id != null && Number.isFinite(opts.id) ? Math.trunc(opts.id) : null;
      const includePages = Boolean(opts.includePages || id !== null);
      const limit = clamp(opts.limit, 50, 1, 500);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      const cacheKey = `shenron:databooks:${id ?? "*"}:${kind?.toLowerCase() ?? "*"}:${category?.toLowerCase() ?? "*"}:${q?.toLowerCase() ?? "*"}:${includePages ? 1 : 0}:${limit}:${offset}`;
      try {
        const hit = await cache.get(cacheKey);
        if (hit) {
          return JSON.parse(hit) as {
            items: DatabookItem[];
            total: number;
            limit: number;
            offset: number;
          };
        }
      } catch {
        // Proceed to DB query.
      }
      const result = await tryQuery(
        async (sql) => {
          const pattern = q ? `%${q}%` : null;
          const rows =
            id !== null
              ? await sql`
                SELECT id, kind, category, title, title_ja, author, published_at, cover, description, isbn, source_url,
                       pages,
                       CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                FROM bot.db_databooks
                WHERE visible = true AND id = ${id}
                LIMIT 1
              `
              : pattern
                ? await sql`
                  SELECT id, kind, category, title, title_ja, author, published_at, cover, description, isbn, source_url,
                         ${includePages ? sql`pages` : sql`NULL::jsonb AS pages`},
                         CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                  FROM bot.db_databooks
                  WHERE visible = true
                    AND (title ILIKE ${pattern} OR COALESCE(title_ja, '') ILIKE ${pattern} OR COALESCE(description, '') ILIKE ${pattern})
                  ORDER BY published_at DESC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
                : category
                  ? await sql`
                    SELECT id, kind, category, title, title_ja, author, published_at, cover, description, isbn, source_url,
                           ${includePages ? sql`pages` : sql`NULL::jsonb AS pages`},
                           CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                    FROM bot.db_databooks
                    WHERE visible = true AND lower(COALESCE(category, '')) = ${category.toLowerCase()}
                    ORDER BY published_at DESC NULLS LAST, id ASC
                    LIMIT ${limit} OFFSET ${offset}
                  `
                  : kind
                    ? await sql`
                      SELECT id, kind, category, title, title_ja, author, published_at, cover, description, isbn, source_url,
                             ${includePages ? sql`pages` : sql`NULL::jsonb AS pages`},
                             CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                      FROM bot.db_databooks
                      WHERE visible = true AND lower(kind) = ${kind.toLowerCase()}
                      ORDER BY published_at DESC NULLS LAST, id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `
                    : await sql`
                      SELECT id, kind, category, title, title_ja, author, published_at, cover, description, isbn, source_url,
                             ${includePages ? sql`pages` : sql`NULL::jsonb AS pages`},
                             CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END AS page_count
                      FROM bot.db_databooks
                      WHERE visible = true
                      ORDER BY published_at DESC NULLS LAST, id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `;

          const totalRows =
            id !== null
              ? [{ total: (rows as unknown[]).length }]
              : pattern
                ? await sql`SELECT count(*)::int AS total FROM bot.db_databooks WHERE visible = true AND (title ILIKE ${pattern} OR COALESCE(title_ja, '') ILIKE ${pattern} OR COALESCE(description, '') ILIKE ${pattern})`
                : category
                  ? await sql`SELECT count(*)::int AS total FROM bot.db_databooks WHERE visible = true AND lower(COALESCE(category, '')) = ${category.toLowerCase()}`
                  : kind
                    ? await sql`SELECT count(*)::int AS total FROM bot.db_databooks WHERE visible = true AND lower(kind) = ${kind.toLowerCase()}`
                    : await sql`SELECT count(*)::int AS total FROM bot.db_databooks WHERE visible = true`;

          const items: DatabookItem[] = (rows as Record<string, unknown>[]).map((r) => {
            const base: DatabookItem = {
              id: Number(r.id),
              kind: String(r.kind ?? "databook"),
              category: (r.category as string | null) ?? null,
              title: String(r.title ?? ""),
              titleJa: (r.title_ja as string | null) ?? null,
              author: (r.author as string | null) ?? null,
              publishedAt: r.published_at != null ? Number(r.published_at) : null,
              cover: resolveCdnUrl(r.cover as string | null, cdnBase),
              description: (r.description as string | null) ?? null,
              isbn: (r.isbn as string | null) ?? null,
              sourceUrl: (r.source_url as string | null) ?? null,
              pageCount: Number(r.page_count ?? 0),
            };
            if (includePages && r.pages) {
              const rawPages = parseJsonArray<{
                number?: number;
                image?: string;
                url?: string;
                text?: string;
              }>(r.pages);
              base.pages = rawPages.map((p, idx) => ({
                number: p.number != null ? Number(p.number) : idx + 1,
                image: resolveCdnUrl(p.image ?? p.url ?? null, cdnBase),
                text: typeof p.text === "string" && p.text.length > 0 ? p.text : null,
              }));
            }
            return base;
          });

          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.databooks;
          if (id !== null) list = list.filter((d) => d.id === id);
          if (kind) list = list.filter((d) => d.kind.toLowerCase() === kind.toLowerCase());
          if (category)
            list = list.filter((d) => (d.category ?? "").toLowerCase() === category.toLowerCase());
          if (q) {
            const lq = q.toLowerCase();
            list = list.filter(
              (d) =>
                d.title.toLowerCase().includes(lq) ||
                (d.description ?? "").toLowerCase().includes(lq),
            );
          }
          const items = list.slice(offset, offset + limit).map((d) => {
            if (includePages) return d;
            const { pages: _p, ...rest } = d;
            return rest;
          });
          return { items, total: list.length, limit, offset };
        },
      );
      void cache.set(cacheKey, JSON.stringify(result), 120).catch(() => {});
      return result;
    },

    async search(opts): Promise<BotSearchResponse> {
      const q = opts.q.trim();
      const limit = clamp(opts.limit, 20, 1, 100);
      if (!q) return { query: "", total: 0, items: [] };
      const cat = opts.category?.trim().toLowerCase() || null;
      const perBucket = Math.max(3, Math.ceil(limit / 4));

      const [episodes, movies, sagas, games, characters, timeline] = await Promise.all([
        !cat || cat === "episode" || cat === "episodes"
          ? this.listEpisodes({ q, limit: perBucket })
          : Promise.resolve({ items: [], total: 0, limit: 0, offset: 0, series: null }),
        !cat || cat === "movie" || cat === "movies"
          ? this.listMovies({ q, limit: perBucket })
          : Promise.resolve({ items: [], total: 0, limit: 0, offset: 0 }),
        !cat || cat === "saga" || cat === "sagas"
          ? this.listSagas({ q, limit: perBucket })
          : Promise.resolve({ items: [], total: 0, limit: 0, offset: 0 }),
        !cat || cat === "game" || cat === "games"
          ? this.listGames({ q, limit: perBucket })
          : Promise.resolve({ items: [], total: 0, limit: 0, offset: 0 }),
        !cat || cat === "character" || cat === "characters"
          ? this.listCharacters({ q, limit: perBucket })
          : Promise.resolve({ items: [], total: 0, limit: 0, offset: 0 }),
        !cat || cat === "timeline"
          ? this.listTimeline({ limit: 50 })
          : Promise.resolve({ items: [], total: 0, limit: 0, offset: 0 }),
      ]);

      const items: BotSearchItem[] = [];
      for (const ep of episodes.items) {
        items.push({
          kind: "episode",
          id: ep.id,
          title: ep.title ?? `${ep.series} #${ep.numberInSeries ?? ep.id}`,
          subtitle: `${ep.series}${ep.numberInSeries ? ` · Ép. ${ep.numberInSeries}` : ""}`,
          image: ep.image,
          href: `/wiki/episodes/${ep.canonicalSlug}`,
        });
      }
      for (const m of movies.items) {
        items.push({
          kind: "movie",
          id: m.id,
          title: m.title,
          subtitle: m.titleJa,
          image: m.poster,
          href: `/wiki/movies/${m.slug}`,
        });
      }
      for (const s of sagas.items) {
        items.push({
          kind: "saga",
          id: s.id,
          title: s.name,
          subtitle: s.series,
          image: s.image,
          href: `/wiki/sagas/${s.slug}`,
        });
      }
      for (const g of games.items) {
        items.push({
          kind: "game",
          id: g.id,
          title: g.title,
          subtitle: g.platforms,
          image: g.cover,
          href: `/games/${g.slug}`,
        });
      }
      for (const c of characters.items) {
        items.push({
          kind: "character",
          id: c.id,
          title: c.name,
          subtitle: c.race,
          image: c.image,
          href: `/wiki/characters/${c.slug}`,
        });
      }
      const lowerQ = q.toLowerCase();
      for (const t of timeline.items) {
        if (
          !t.title.toLowerCase().includes(lowerQ) &&
          !t.description.toLowerCase().includes(lowerQ)
        )
          continue;
        items.push({
          kind: "timeline",
          id: t.id,
          title: `Âge ${t.ageYear} — ${t.title}`,
          subtitle: t.era,
          image: null,
          href: `/wiki/timeline#age-${t.ageYear}`,
        });
      }

      const sliced = items.slice(0, limit);
      return { query: q, total: sliced.length, items: sliced };
    },

    async botStats(): Promise<BotStatsResponse> {
      const timestamp = new Date().toISOString();
      return tryQuery<BotStatsResponse>(
        async (sql) => {
          const [ep, mv, sg, gm, ch, tl, mg, tk_t, tf, rv, dbk, us, tk, gv] = await Promise.all([
            sql`SELECT count(*)::int AS c FROM bot.db_episodes WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_movies WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_sagas WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_games WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_characters WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_timeline_events WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_manga_volumes WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_techniques WHERE visible = true`.catch(() => [
              { c: 0 },
            ]),
            sql`SELECT count(*)::int AS c FROM bot.db_transformations WHERE visible = true`.catch(
              () => [{ c: 0 }],
            ),
            sql`SELECT count(*)::int AS c FROM public.wiki_revisions`.catch(() => [{ c: 0 }]),
            sql`SELECT count(*)::int AS c FROM bot.db_databooks WHERE visible = true`.catch(() => [
              { c: 0 },
            ]),
            sql`SELECT count(*)::int AS c FROM bot.users`.catch(() => [{ c: 0 }]),
            sql`SELECT count(*)::int AS c FROM bot.tickets WHERE closed = 0`.catch(() => [
              { c: 0 },
            ]),
            sql`SELECT count(*)::int AS c FROM bot.giveaways WHERE ended = 0`.catch(() => [
              { c: 0 },
            ]),
          ]);
          const n = (rows: unknown) => Number((rows as { c?: number }[])[0]?.c ?? 0);
          return {
            counts: {
              episodes: n(ep),
              movies: n(mv),
              sagas: n(sg),
              games: n(gm),
              characters: n(ch),
              timelineEvents: n(tl),
              mangaVolumes: n(mg),
              techniques: n(tk_t),
              transformations: n(tf),
              revisions: n(rv),
              databooks: {
                ouvrages: n(dbk),
                planches: 0,
                transcrites: 0,
              },
              botUsers: n(us),
              activeTickets: n(tk),
              activeGiveaways: n(gv),
            },
            databaseConnected: true,
            timestamp,
          };
        },
        () => ({
          counts: {
            episodes: fallback.episodes.length,
            movies: fallback.movies.length,
            sagas: fallback.sagas.length,
            games: fallback.games.length,
            characters: fallback.characters.length,
            timelineEvents: fallback.timeline.length,
            mangaVolumes: fallback.mangaVolumes.length,
            databooks: {
              ouvrages: fallback.databooks.length,
              planches: fallback.databooks.reduce((acc, d) => acc + (d.pageCount ?? 0), 0),
              transcrites: 0,
            },
            botUsers: 0,
            activeTickets: 0,
            activeGiveaways: 0,
          },
          databaseConnected: false,
          timestamp,
        }),
      );
    },

    async getGuildSettings(guildId: string): Promise<BotGuildSettingsResponse> {
      const prefix = `${guildId}:`;
      return tryQuery(
        async (sql) => {
          const rows = await sql`
            SELECT key, value, updated_at
            FROM bot.guild_settings
            WHERE key LIKE ${`${prefix}%`}
          `;
          const settings: Record<string, string> = {};
          let updatedAt: number | null = null;
          for (const row of rows as {
            key: string;
            value: string | null;
            updated_at: number | null;
          }[]) {
            const shortKey = row.key.slice(prefix.length);
            if (row.value !== null) settings[shortKey] = row.value;
            if (row.updated_at && (!updatedAt || Number(row.updated_at) > updatedAt)) {
              updatedAt = Number(row.updated_at);
            }
          }
          return { guildId, settings, updatedAt };
        },
        () => {
          const entry = memoryGuildSettings.get(guildId);
          return {
            guildId,
            settings: { ...entry?.settings },
            updatedAt: entry?.updatedAt ?? null,
          };
        },
      );
    },

    async updateGuildSettings(
      guildId: string,
      patch: Record<string, string | null>,
    ): Promise<BotGuildSettingsResponse> {
      const nowSec = Math.floor(Date.now() / 1000);
      const prefix = `${guildId}:`;
      return tryQuery(
        async (sql) => {
          for (const [k, v] of Object.entries(patch)) {
            const fullKey = `${prefix}${k}`;
            if (v === null) {
              await sql`DELETE FROM bot.guild_settings WHERE key = ${fullKey}`;
            } else {
              await sql`
                INSERT INTO bot.guild_settings (key, value, updated_at)
                VALUES (${fullKey}, ${v}, ${nowSec})
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
              `;
            }
          }
          return this.getGuildSettings(guildId);
        },
        () => {
          const current = memoryGuildSettings.get(guildId)?.settings ?? {};
          const next = { ...current };
          for (const [k, v] of Object.entries(patch)) {
            if (v === null) delete next[k];
            else next[k] = v;
          }
          memoryGuildSettings.set(guildId, { settings: next, updatedAt: nowSec });
          return { guildId, settings: { ...next }, updatedAt: nowSec };
        },
      );
    },

    async botRpc(action: string, params: Record<string, unknown>): Promise<unknown> {
      handleBotRpc ??= createBotRpcHandler({
        getSql,
        tryQuery,
        botStats: () => store.botStats(),
        corpusSearch: (opts) => store.corpusSearch(opts),
        search: (opts) => store.search(opts),
        getGuildSettings: (guildId) => store.getGuildSettings(guildId),
        updateGuildSettings: (guildId, patch) => store.updateGuildSettings(guildId, patch),
      });
      return handleBotRpc(action, params);
    },

    async indexerStatus(): Promise<IndexerStatusResponse> {
      const cacheStatus = this.cacheStatus();
      return tryQuery<IndexerStatusResponse>(
        async (sql) => {
          const migrations = (await sql`
            SELECT id FROM public.shenron_schema_migrations ORDER BY applied_at DESC LIMIT 8
          `.catch(() => [])) as Array<{ id: string }>;
          const migrationTotalRows = (await sql`
            SELECT count(*)::int AS total FROM public.shenron_schema_migrations
          `.catch(() => [{ total: 0 }])) as Array<{ total: number }>;
          const checkpointRows = (await sql`
            SELECT
              job,
              cursor,
              status,
              items_indexed,
              items_published,
              last_run_at::text AS last_run_at,
              last_error,
              updated_at::text AS updated_at
            FROM public.shenron_indexer_checkpoints
            ORDER BY updated_at DESC
            LIMIT 32
          `.catch(() => [])) as Array<{
            job: string;
            cursor: string | null;
            status: string;
            items_indexed: number;
            items_published: number;
            last_run_at: string | null;
            last_error: string | null;
            updated_at: string | null;
          }>;
          const covRows = (await sql`
            SELECT
              (SELECT count(*)::int FROM bot.db_episodes) AS episodes_total,
              (SELECT count(*)::int FROM bot.db_episodes WHERE visible = true) AS episodes_visible,
              (SELECT count(*)::int FROM bot.db_episodes WHERE visible = true AND (
                coalesce(btrim(video_url), '') <> ''
                OR coalesce(btrim(stream_url), '') <> ''
                OR (jsonb_typeof(streams) = 'array' AND jsonb_array_length(streams) > 0)
                OR (jsonb_typeof(streams) = 'object' AND streams <> '{}'::jsonb)
              )) AS episodes_with_video,
              (SELECT count(*)::int FROM bot.db_episodes WHERE visible = true AND jsonb_typeof(frames) = 'array' AND jsonb_array_length(frames) > 0) AS episodes_with_frames,
              (SELECT count(*)::int FROM bot.db_episodes WHERE visible = true AND (coalesce(btrim(image), '') = '' OR image LIKE '%dragonball-super.com%')) AS episodes_broken_image,
              (SELECT count(*)::int FROM bot.db_movies WHERE visible = true) AS movies,
              (SELECT count(*)::int FROM bot.db_games WHERE visible = true) AS games,
              (SELECT count(*)::int FROM public.games_cdn_catalog) AS games_cdn_catalog,
              (SELECT count(*)::int FROM bot.db_characters WHERE visible = true) AS characters,
              (SELECT count(*)::int FROM bot.db_manga_volumes WHERE visible = true) AS manga_volumes,
              (SELECT count(*)::int FROM public.external_source_records) AS external_sources,
              (SELECT count(*)::int FROM bot.db_assets) AS assets
          `) as Array<Record<string, number>>;
          const c = covRows[0] ?? {};
          return {
            ok: true,
            migrationsApplied: Number(migrationTotalRows[0]?.total ?? 0),
            latestMigrations: migrations.map((m) => m.id),
            checkpoints: checkpointRows.map((row) => ({
              job: row.job,
              cursor: row.cursor,
              status: row.status,
              itemsIndexed: Number(row.items_indexed ?? 0),
              itemsPublished: Number(row.items_published ?? 0),
              lastRunAt: row.last_run_at ?? null,
              lastError: row.last_error ?? null,
              updatedAt: row.updated_at ?? null,
            })),
            coverage: {
              episodesTotal: Number(c.episodes_total ?? 0),
              episodesVisible: Number(c.episodes_visible ?? 0),
              episodesWithVideo: Number(c.episodes_with_video ?? 0),
              episodesWithFrames: Number(c.episodes_with_frames ?? 0),
              episodesBrokenImage: Number(c.episodes_broken_image ?? 0),
              movies: Number(c.movies ?? 0),
              games: Number(c.games ?? 0),
              gamesCdnCatalog: Number(c.games_cdn_catalog ?? 0),
              characters: Number(c.characters ?? 0),
              mangaVolumes: Number(c.manga_volumes ?? 0),
              externalSources: Number(c.external_sources ?? 0),
              assets: Number(c.assets ?? 0),
            },
            cache: cacheStatus,
          };
        },
        () => ({
          ok: true,
          migrationsApplied: 0,
          latestMigrations: [],
          checkpoints: [],
          coverage: {
            episodesTotal: fallback.episodes.length,
            episodesVisible: fallback.episodes.length,
            episodesWithVideo: fallback.episodes.filter((e) =>
              e.sources.some((s) => s.kind === "direct" || s.kind === "hls"),
            ).length,
            episodesWithFrames: fallback.episodes.filter((e) => e.frames.length > 0).length,
            episodesBrokenImage: 0,
            movies: fallback.movies.length,
            games: fallback.games.length,
            gamesCdnCatalog: 0,
            characters: fallback.characters.length,
            mangaVolumes: fallback.mangaVolumes.length,
            externalSources: 0,
            assets: 0,
          },
          cache: cacheStatus,
        }),
      );
    },

    async invalidateCache(): Promise<void> {
      await invalidateCacheNow();
    },

    async readCache(key: string): Promise<string | null> {
      try {
        return await cache.get(key);
      } catch {
        return null;
      }
    },

    async writeCache(key: string, value: string, ttlSeconds = 300): Promise<void> {
      try {
        await cache.set(key, value, ttlSeconds);
      } catch {
        // Resilient cache write is best-effort
      }
    },

    async runSql<T = unknown>(fn: (sql: SQL) => Promise<T>): Promise<T | null> {
      const sql = getSql();
      if (!sql) return null;
      try {
        return await fn(sql);
      } catch {
        return null;
      }
    },

    subscribeUpdates(
      listener: (event: { table: string; op: string; at: number }) => void,
    ): () => void {
      updateListeners.add(listener);
      return () => {
        updateListeners.delete(listener);
      };
    },

    async close(): Promise<void> {
      updateListeners.clear();
      if (invalidateTimer) {
        clearTimeout(invalidateTimer);
        invalidateTimer = null;
      }
      if (pgUnlisten) {
        await pgUnlisten().catch(() => {});
        pgUnlisten = null;
      }
      cache.close();
      if (sqlClient) {
        await closeDb(sqlClient);
        sqlClient = null;
      }
    },
  };
  return store;
}
