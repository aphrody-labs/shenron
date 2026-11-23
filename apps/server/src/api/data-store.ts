// SPDX-License-Identifier: Apache-2.0
/**
 * Consolidated PostgreSQL (`Bun.SQL` via `@aphrody/shenron-db`) + bounded in-process cache
 * + canonical fallback store for `apps/server` backend API and Bun SSR pages.
 *
 * Zero Redis, zero Docker, zero Next.js coupling.
 */
import type { SQL } from "bun";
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
import {
  assetMirrorUrl,
  canonicalLegacyCdnAssetUrl,
  DEFAULT_PUBLIC_ORIGINS,
  joinUrl,
} from "@aphrody/shenron-config/public-urls";
import { closeDb, createBunSql } from "@aphrody/shenron-db";
import type { EpisodeFrame, GameMediaItem } from "@aphrody/shenron-db/bot-schema";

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

export interface DbHealthStatus {
  configured: boolean;
  connected: boolean;
  latencyMs?: number;
}

export interface BackendDataStore {
  checkDb(): Promise<DbHealthStatus>;
  liveFrames(opts?: { series?: string; limit?: number; kind?: string }): Promise<LiveCdnFrame[]>;
  listEpisodes(opts?: {
    series?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<BotEpisodesResponse>;
  getEpisode(slugOrId: string): Promise<BotEpisodeDetail | null>;
  listMovies(opts?: {
    series?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: MovieItem[]; total: number; limit: number; offset: number }>;
  listSagas(opts?: {
    series?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: SagaItem[]; total: number; limit: number; offset: number }>;
  listGames(opts?: {
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: GameItem[]; total: number; limit: number; offset: number }>;
  listCharacters(opts?: {
    q?: string;
    race?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: CharacterItem[]; total: number; limit: number; offset: number }>;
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
  search(opts: { q: string; category?: string; limit?: number }): Promise<BotSearchResponse>;
  botStats(): Promise<BotStatsResponse>;
  getGuildSettings(guildId: string): Promise<BotGuildSettingsResponse>;
  updateGuildSettings(
    guildId: string,
    patch: Record<string, string | null>,
  ): Promise<BotGuildSettingsResponse>;
  botRpc(action: string, params: Record<string, unknown>): Promise<unknown>;
  close(): Promise<void>;
}

export const SERIES_LABELS: Readonly<Record<string, { label: string; era: string }>> = {
  DB: { label: "Dragon Ball", era: "Âge 749–756" },
  DBZ: { label: "Dragon Ball Z", era: "Âge 761–784" },
  DBZ_KAI: { label: "Dragon Ball Z Kai", era: "Âge 761–767" },
  DBZ_KAI_FINAL: { label: "Dragon Ball Z Kai: The Final Chapters", era: "Âge 774–784" },
  DBGT: { label: "Dragon Ball GT", era: "Âge 789–889" },
  DBS: { label: "Dragon Ball Super", era: "Âge 778–780" },
  DBS_BEERUS: { label: "Dragon Ball Super: Beerus", era: "Âge 778" },
  DB_DAIMA: { label: "Dragon Ball DAIMA", era: "Âge 775" },
  SDBH: { label: "Super Dragon Ball Heroes", era: "Hors-série" },
};

const CDN_BASE: string = DEFAULT_PUBLIC_ORIGINS.cdn;

/** Resolve any DB asset path or legacy worker URL onto `https://cdn.dragonballfr.com`. */
export function resolveCdnUrl(raw: string | null | undefined, cdnBase: string = CDN_BASE): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const legacy = canonicalLegacyCdnAssetUrl(trimmed);
  if (legacy) return legacy;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleaned = trimmed.replace(/^\.\//, "").replace(/^\/+/, "");
  return joinUrl(cdnBase, cleaned);
}

/** Build a canonical `<id>-<slug>` path token for an episode. */
export function canonicalEpisodeSlug(ep: {
  id: number;
  slug?: string | null;
  title?: string | null;
  series?: string;
  numberInSeries?: number | null;
}): string {
  const raw = ep.slug?.trim();
  if (raw) {
    return raw.startsWith(`${ep.id}-`) ? raw : `${ep.id}-${raw}`;
  }
  const base = (ep.title ?? `${ep.series ?? "ep"}-${ep.numberInSeries ?? ep.id}`)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return base ? `${ep.id}-${base}` : String(ep.id);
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
      canonicalSlug: "1-dbs-beerus-001",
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
      image: cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_001.webp"),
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
          id: "cdn-preview",
          label: "Extrait CDN Direct (1080p)",
          kind: "direct",
          url: cdn("assets/ext/db_episodes_frames/dbs_beerus/001/preview.mp4"),
          lang: "vostfr",
          provider: "shenron-cdn",
        },
      ],
      subtitles: [
        { lang: "fr", label: "Français", src: cdn("assets/subtitles/dbs_beerus/001.fr.vtt") },
        { lang: "en", label: "English", src: cdn("assets/subtitles/dbs_beerus/001.en.vtt") },
      ],
      frames: [
        {
          id: "dbs-beerus-1-0",
          url: cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_001.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_001.webp"),
          ),
          timecodeSec: 142,
          width: 1920,
          height: 1080,
          caption: "Sanctuaire de Beerus — Éveil céleste",
          isNotable: true,
        },
        {
          id: "dbs-beerus-1-1",
          url: cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_002.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_002.webp"),
          ),
          timecodeSec: 618,
          width: 1920,
          height: 1080,
          caption: "Planète de Maître Kaio — Son Goku à l’entraînement",
          isNotable: true,
        },
        {
          id: "dbs-beerus-1-2",
          url: cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_003.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_003.webp"),
          ),
          timecodeSec: 1120,
          width: 1920,
          height: 1080,
          caption: "Confrontation sur le monde de Kaio",
          isNotable: false,
        },
      ],
      timelineFrames: [
        cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_001.webp"),
        cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_002.webp"),
        cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_003.webp"),
      ],
    },
    {
      id: 154,
      slug: "dbz-001-un-mysterieux-guerrier",
      canonicalSlug: "154-dbz-001-un-mysterieux-guerrier",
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
      image: cdn("assets/ext/db_episodes_frames/dbz/001/frame_001.webp"),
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
          url: cdn("assets/ext/db_episodes_frames/dbz/001/frame_001.webp"),
          mirrorUrl: assetMirrorUrl(cdn("assets/ext/db_episodes_frames/dbz/001/frame_001.webp")),
          timecodeSec: 210,
          width: 1440,
          height: 1080,
          caption: "Arrivée de Raditz sur Terre",
          isNotable: true,
        },
        {
          id: "dbz-1-1",
          url: cdn("assets/ext/db_episodes_frames/dbz/001/frame_002.webp"),
          mirrorUrl: assetMirrorUrl(cdn("assets/ext/db_episodes_frames/dbz/001/frame_002.webp")),
          timecodeSec: 940,
          width: 1440,
          height: 1080,
          caption: "Son Goku et Son Gohan à Kame House",
          isNotable: true,
        },
      ],
      timelineFrames: [
        cdn("assets/ext/db_episodes_frames/dbz/001/frame_001.webp"),
        cdn("assets/ext/db_episodes_frames/dbz/001/frame_002.webp"),
      ],
    },
    {
      id: 248,
      slug: "dbz-095-la-transformation",
      canonicalSlug: "248-dbz-095-la-transformation",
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
      image: cdn("assets/ext/db_episodes_frames/dbz/095/frame_001.webp"),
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
          id: "dbz-95-0",
          url: cdn("assets/ext/db_episodes_frames/dbz/095/frame_001.webp"),
          mirrorUrl: assetMirrorUrl(cdn("assets/ext/db_episodes_frames/dbz/095/frame_001.webp")),
          timecodeSec: 780,
          width: 1440,
          height: 1080,
          caption: "Éveil du Super Saiyan sur Namek",
          isNotable: true,
        },
      ],
      timelineFrames: [cdn("assets/ext/db_episodes_frames/dbz/095/frame_001.webp")],
    },
    {
      id: 801,
      slug: "db-daima-001-conspiracy",
      canonicalSlug: "801-db-daima-001-conspiracy",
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
      image: cdn("assets/ext/db_episodes_frames/db_daima/001/frame_001.webp"),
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
          url: cdn("assets/ext/db_episodes_frames/db_daima/001/frame_001.webp"),
          mirrorUrl: assetMirrorUrl(
            cdn("assets/ext/db_episodes_frames/db_daima/001/frame_001.webp"),
          ),
          timecodeSec: 320,
          width: 1920,
          height: 1080,
          caption: "Le Royaume des Démons — Ouverture DAIMA",
          isNotable: true,
        },
      ],
      timelineFrames: [cdn("assets/ext/db_episodes_frames/db_daima/001/frame_001.webp")],
    },
  ];

  const movies: MovieItem[] = [
    {
      id: 1,
      slug: "dragon-ball-super-broly",
      title: "Dragon Ball Super: Broly",
      titleJa: "ドラゴンボール超 ブロリー",
      series: "DBS",
      releaseDate: 1544745600,
      durationMin: 100,
      synopsis:
        "La rencontre explosive entre Goku, Vegeta et le Saiyan exilé Broly dans les étendues glacées de la Terre.",
      poster: cdn("assets/movies/dragon-ball-super-broly.webp"),
      trailerUrl: null,
    },
    {
      id: 2,
      slug: "dragon-ball-z-battle-of-gods",
      title: "Dragon Ball Z: Battle of Gods",
      titleJa: "ドラゴンボールZ 神と神",
      series: "DBS_BEERUS",
      releaseDate: 1364601600,
      durationMin: 85,
      synopsis:
        "Le Dieu de la Destruction Beerus défie la Terre à la recherche du légendaire Super Saiyan Divin.",
      poster: cdn("assets/movies/battle-of-gods.webp"),
      trailerUrl: null,
    },
    {
      id: 3,
      slug: "dragon-ball-super-super-hero",
      title: "Dragon Ball Super: SUPER HERO",
      titleJa: "ドラゴンボール超 スーパーヒーロー",
      series: "DBS",
      releaseDate: 1654905600,
      durationMin: 100,
      synopsis:
        "Son Gohan et Piccolo affrontent la résurgence de l’Armée du Ruban Rouge et les cyborgs Gamma 1 et Gamma 2.",
      poster: cdn("assets/movies/super-hero.webp"),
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
      image: cdn("assets/ext/db_episodes_frames/dbz/001/frame_001.webp"),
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
      image: cdn("assets/ext/db_episodes_frames/dbz/095/frame_001.webp"),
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
      image: cdn("assets/ext/db_episodes_frames/dbs_beerus/001/frame_001.webp"),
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
      cover: cdn("assets/games/budokai-tenkaichi-3.webp"),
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
      cover: cdn("assets/games/xenoverse-2.webp"),
      officialUrl: "https://store.steampowered.com/app/454650/",
      media: [],
    },
    {
      id: 3,
      slug: "dragon-pixel",
      title: "Dragon Pixel",
      titleJa: "ドラゴンピクセル",
      platforms: "WebGPU, Desktop, Mobile",
      releaseDate: 1767225600,
      publisher: "Shenron Labs",
      developer: "Aphrody Labs",
      description:
        "Jeu d’action natif haute fréquence conçu pour le portail Shenron : combats arcade 120 FPS et défis scouter.",
      cover: cdn("assets/games/dragon-pixel.webp"),
      officialUrl: "https://dragonballfr.com/games",
      media: [],
    },
  ];

  const characters: CharacterItem[] = [
    {
      id: 1,
      name: "Son Goku",
      nameJa: "孫悟空",
      nameRomaji: "Son Gokū",
      race: "Saiyan",
      affiliation: "Z-Fighters",
      ki: "60 000 000",
      maxKi: "Ultra Instinct",
      description:
        "Saiyan élevé sur Terre par Son Gohan, protecteur de l’Univers 7 en quête perpétuelle de dépassement.",
      image: cdn("assets/characters/son-goku.webp"),
    },
    {
      id: 2,
      name: "Beerus",
      nameJa: "ビルス",
      nameRomaji: "Birusu",
      race: "Dieu de la Destruction",
      affiliation: "Univers 7",
      ki: "Divin",
      maxKi: "Hakai",
      description:
        "Dieu de la Destruction de l’Univers 7, accompagné de son maître et ange Whis.",
      image: cdn("assets/characters/beerus.webp"),
    },
    {
      id: 3,
      name: "Vegeta",
      nameJa: "ベジータ",
      nameRomaji: "Bejīta",
      race: "Saiyan",
      affiliation: "Z-Fighters",
      ki: "54 000 000",
      maxKi: "Ultra Ego",
      description:
        "Prince fier des Saiyans, rival éternel de Son Goku et défenseur inflexible de sa famille.",
      image: cdn("assets/characters/vegeta.webp"),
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
      description: "Son Goku terrasse Freezer sur la planète Namek au terme d’un combat légendaire.",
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
      id: 1,
      series: "Dragon Ball",
      volumeNumber: 1,
      title: "Son Goku et ses amis",
      titleJa: "孫悟空と仲間たち",
      publishedAt: 495158400,
      cover: cdn("assets/manga/db/vol-01.webp"),
      isbn: "978-2-7234-3461-4",
    },
    {
      id: 27,
      series: "Dragon Ball",
      volumeNumber: 27,
      title: "Le légendaire Super Saiyan",
      titleJa: "伝説の超サイヤ人",
      publishedAt: 681696000,
      cover: cdn("assets/manga/db/vol-27.webp"),
      isbn: "978-2-7234-3487-4",
    },
    {
      id: 43,
      series: "Dragon Ball Super",
      volumeNumber: 1,
      title: "Les guerriers de l’Univers 6",
      titleJa: "第6宇宙の戦士たち",
      publishedAt: 1459728000,
      cover: cdn("assets/manga/dbs/vol-01.webp"),
      isbn: "978-2-344-01988-7",
    },
  ];

  return { episodes, movies, sagas, games, characters, timeline, mangaVolumes };
}

function buildEpisodeSources(row: {
  video_url?: string | null;
  players?: unknown;
  availability?: unknown;
}): BotEpisodeSource[] {
  const sources: BotEpisodeSource[] = [];
  const seen = new Set<string>();
  const push = (src: BotEpisodeSource) => {
    if (!src.url || seen.has(src.url)) return;
    seen.add(src.url);
    sources.push(src);
  };
  if (row.video_url) {
    const url = resolveCdnUrl(row.video_url) ?? row.video_url;
    push({
      id: "direct-primary",
      label: url.includes(".m3u8") ? "Flux HLS (Direct)" : "Flux Direct (HD)",
      kind: url.includes(".m3u8") ? "hls" : "direct",
      url,
      lang: "vostfr",
      provider: "shenron-cdn",
    });
  }
  const availability = parseJsonArray<{
    provider?: string;
    label?: string;
    url?: string;
    lang?: string;
  }>(row.availability);
  availability.forEach((offer, idx) => {
    if (!offer?.url) return;
    push({
      id: `official-${idx}`,
      label: offer.label ?? offer.provider ?? "Offre officielle",
      kind: "official",
      url: offer.url,
      lang: offer.lang ?? "vostfr",
      provider: offer.provider ?? "official",
    });
  });
  const players = parseJsonArray<{
    name?: string;
    provider?: string;
    embedUrl?: string;
    lang?: string;
  }>(row.players);
  players.forEach((player, idx) => {
    if (!player?.embedUrl) return;
    push({
      id: `embed-${idx}`,
      label: player.name ?? player.provider ?? `Lecteur ${idx + 1}`,
      kind: "embed",
      url: player.embedUrl,
      lang: player.lang ?? "vostfr",
      provider: player.provider ?? "embed",
    });
  });
  return sources;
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
  const fallback = buildFallbackDataset(cdnBase);
  const memoryGuildSettings = new Map<string, { settings: Record<string, string>; updatedAt: number }>();

  let sqlClient: SQL | null = null;
  const getSql = (): SQL | null => {
    if (!databaseUrl) return null;
    if (!sqlClient) {
      sqlClient = createBunSql({ url: databaseUrl, applicationName: "shenron-server" });
    }
    return sqlClient;
  };

  // Bounded in-process TTL cache for live CDN frame reels (no Redis).
  const frameCache = new Map<string, { expiresAt: number; frames: LiveCdnFrame[] }>();
  const FRAME_CACHE_TTL_MS = 30_000;
  const FRAME_CACHE_MAX = 32;

  async function tryQuery<T>(fn: (sql: SQL) => Promise<T>, onFallback: () => T): Promise<T> {
    const sql = getSql();
    if (!sql) return onFallback();
    try {
      return await fn(sql);
    } catch {
      return onFallback();
    }
  }

  return {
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
                    href: `/wiki/episodes/${slug}`,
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
                    href: `/wiki/episodes/${slug}`,
                    isNotable: true,
                    source: "postgres:bot.db_episodes.image",
                  });
                }
              }
            }
          }

          if (wantAll || kindFilter === "movie") {
            const movieRows = await sql`
              SELECT id, slug, title, series, poster
              FROM bot.db_movies
              WHERE visible = true AND poster IS NOT NULL
              ORDER BY release_date DESC NULLS LAST, id DESC
              LIMIT ${Math.min(8, limit)}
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
                href: `/wiki/movies#${row.slug}`,
                isNotable: true,
                source: "postgres:bot.db_movies.poster",
              });
            }
          }

          if ((wantAll && !seriesFilter) || kindFilter === "manga") {
            const mangaRows = await sql`
              SELECT id, series, volume_number, title, cover
              FROM bot.db_manga_volumes
              WHERE visible = true AND cover IS NOT NULL
              ORDER BY id ASC
              LIMIT ${Math.min(6, limit)}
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
                href: `/wiki/manga`,
                isNotable: true,
                source: "postgres:bot.db_manga_volumes.cover",
              });
            }
          }

          if ((wantAll && (!seriesFilter || seriesFilter === "GAMES")) || kindFilter === "game") {
            const gameRows = await sql`
              SELECT id, slug, title, platforms, cover
              FROM bot.db_games
              WHERE visible = true AND cover IS NOT NULL
              ORDER BY release_date DESC NULLS LAST, id DESC
              LIMIT ${Math.min(6, limit)}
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

    async listEpisodes(opts = {}): Promise<BotEpisodesResponse> {
      const series = opts.series?.trim() || null;
      const q = opts.q?.trim() || null;
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);

      return tryQuery(
        async (sql) => {
          const pattern = q ? `%${q.toLowerCase()}%` : null;
          const rows =
            series && pattern
              ? await sql`
                  SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, players, availability, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND upper(series) = ${series.toUpperCase()}
                    AND (lower(coalesce(title, '')) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern} OR lower(coalesce(title_romaji, '')) LIKE ${pattern})
                  ORDER BY number_in_series ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
              : series
                ? await sql`
                    SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, players, availability, frames
                    FROM bot.db_episodes
                    WHERE visible = true AND upper(series) = ${series.toUpperCase()}
                    ORDER BY number_in_series ASC NULLS LAST, id ASC
                    LIMIT ${limit} OFFSET ${offset}
                  `
                : pattern
                  ? await sql`
                      SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, players, availability, frames
                      FROM bot.db_episodes
                      WHERE visible = true
                        AND (lower(coalesce(title, '')) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern} OR lower(coalesce(title_romaji, '')) LIKE ${pattern})
                      ORDER BY id ASC
                      LIMIT ${limit} OFFSET ${offset}
                    `
                  : await sql`
                      SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, video_url, players, availability, frames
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
            const frames = mapEpisodeFrames(row.frames, cdnBase);
            const sources = buildEpisodeSources(row);
            return {
              id,
              slug: (row.slug as string | null) ?? null,
              canonicalSlug: canonicalEpisodeSlug({
                id,
                slug: row.slug as string | null,
                title,
                series: epSeries,
                numberInSeries: num,
              }),
              series: epSeries,
              numberInSeries: num,
              title,
              titleJa: (row.title_ja as string | null) ?? null,
              airDate: row.air_date != null ? Number(row.air_date) : null,
              durationSec: row.duration_sec != null ? Number(row.duration_sec) : null,
              image: resolveCdnUrl(row.image as string | null, cdnBase) ?? frames[0]?.url ?? null,
              frameCount: frames.length,
              playable: sources.length > 0,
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
                         subtitles, players, availability, frames
                  FROM bot.db_episodes
                  WHERE visible = true AND (id = ${parsedId} OR slug = ${token})
                  LIMIT 1
                `
              : await sql`
                  SELECT id, slug, series, number_in_series, title, title_ja, title_romaji, air_date,
                         duration_sec, synopsis, synopsis_fr, official_source_url, image, video_url,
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
          const frames = mapEpisodeFrames(row.frames, cdnBase);
          const sources = buildEpisodeSources(row);
          const subtitles = parseJsonArray<{ lang: string; label: string; src: string }>(
            row.subtitles,
          ).map((track) => ({
            lang: track.lang,
            label: track.label,
            src: resolveCdnUrl(track.src, cdnBase) ?? track.src,
          }));
          return {
            id,
            slug: (row.slug as string | null) ?? null,
            canonicalSlug: canonicalEpisodeSlug({
              id,
              slug: row.slug as string | null,
              title,
              series: epSeries,
              numberInSeries: num,
            }),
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
            playable: sources.length > 0,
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
                SELECT id, slug, title, title_ja, series, release_date, duration_min, synopsis, synopsis_fr, poster, trailer_url
                FROM bot.db_movies
                WHERE visible = true AND (lower(title) LIKE ${pattern} OR lower(coalesce(title_ja, '')) LIKE ${pattern})
                ORDER BY release_date ASC NULLS LAST, id ASC
                LIMIT ${limit} OFFSET ${offset}
              `
            : series
              ? await sql`
                  SELECT id, slug, title, title_ja, series, release_date, duration_min, synopsis, synopsis_fr, poster, trailer_url
                  FROM bot.db_movies
                  WHERE visible = true AND upper(coalesce(series, '')) = ${series.toUpperCase()}
                  ORDER BY release_date ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `
              : await sql`
                  SELECT id, slug, title, title_ja, series, release_date, duration_min, synopsis, synopsis_fr, poster, trailer_url
                  FROM bot.db_movies
                  WHERE visible = true
                  ORDER BY release_date ASC NULLS LAST, id ASC
                  LIMIT ${limit} OFFSET ${offset}
                `;
          const totalRows = await sql`SELECT count(*)::int AS total FROM bot.db_movies WHERE visible = true`;
          const items: MovieItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            slug: String(r.slug),
            title: String(r.title),
            titleJa: (r.title_ja as string | null) ?? null,
            series: (r.series as string | null) ?? null,
            releaseDate: r.release_date != null ? Number(r.release_date) : null,
            durationMin: r.duration_min != null ? Number(r.duration_min) : null,
            synopsis: (r.synopsis_fr as string | null) ?? (r.synopsis as string | null) ?? null,
            poster: resolveCdnUrl(r.poster as string | null, cdnBase),
            trailerUrl: (r.trailer_url as string | null) ?? null,
          }));
          return {
            items,
            total: Number((totalRows as { total?: number }[])[0]?.total ?? items.length),
            limit,
            offset,
          };
        },
        () => {
          let list = fallback.movies;
          if (series) list = list.filter((m) => (m.series ?? "").toUpperCase() === series.toUpperCase());
          if (q) {
            const needle = q.toLowerCase();
            list = list.filter((m) => m.title.toLowerCase().includes(needle));
          }
          return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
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
          const totalRows = await sql`SELECT count(*)::int AS total FROM bot.db_sagas WHERE visible = true`;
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
          if (series) list = list.filter((s) => (s.series ?? "").toUpperCase() === series.toUpperCase());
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
          const totalRows = await sql`SELECT count(*)::int AS total FROM bot.db_games WHERE visible = true`;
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
          const totalRows = await sql`SELECT count(*)::int AS total FROM bot.db_characters WHERE visible = true`;
          const items: CharacterItem[] = (rows as Record<string, unknown>[]).map((r) => ({
            id: Number(r.id),
            name: String(r.name),
            nameJa: (r.name_ja as string | null) ?? null,
            nameRomaji: (r.name_romaji as string | null) ?? null,
            race: (r.race as string | null) ?? null,
            affiliation: (r.affiliation as string | null) ?? null,
            ki: (r.ki as string | null) ?? null,
            maxKi: (r.max_ki as string | null) ?? null,
            description: (r.description as string | null) ?? null,
            image:
              resolveCdnUrl((r.portrait_xv2 as string | null) ?? (r.image as string | null), cdnBase),
          }));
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
          const totalRows = await sql`SELECT count(*)::int AS total FROM bot.db_timeline_events WHERE visible = true`;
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
      const limit = clamp(opts.limit, 50, 1, 200);
      const offset = clamp(opts.offset, 0, 0, 10_000);
      return tryQuery(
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
          const totalRows = await sql`SELECT count(*)::int AS total FROM bot.db_manga_volumes WHERE visible = true`;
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
          href: `/wiki/movies#${m.slug}`,
        });
      }
      for (const s of sagas.items) {
        items.push({
          kind: "saga",
          id: s.id,
          title: s.name,
          subtitle: s.series,
          image: s.image,
          href: `/wiki/episodes?series=${encodeURIComponent(s.episodeSeries ?? s.series ?? "DBZ")}`,
        });
      }
      for (const g of games.items) {
        items.push({
          kind: "game",
          id: g.id,
          title: g.title,
          subtitle: g.platforms,
          image: g.cover,
          href: `/games#${g.slug}`,
        });
      }
      for (const c of characters.items) {
        items.push({
          kind: "character",
          id: c.id,
          title: c.name,
          subtitle: c.race,
          image: c.image,
          href: `/wiki/timeline`,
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
          const [ep, mv, sg, gm, ch, tl, mg, us, tk, gv] = await Promise.all([
            sql`SELECT count(*)::int AS c FROM bot.db_episodes WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_movies WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_sagas WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_games WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_characters WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_timeline_events WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.db_manga_volumes WHERE visible = true`,
            sql`SELECT count(*)::int AS c FROM bot.users`.catch(() => [{ c: 0 }]),
            sql`SELECT count(*)::int AS c FROM bot.tickets WHERE status = 'open'`.catch(() => [{ c: 0 }]),
            sql`SELECT count(*)::int AS c FROM bot.giveaways WHERE ended = 0`.catch(() => [{ c: 0 }]),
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
          for (const row of rows as { key: string; value: string | null; updated_at: number | null }[]) {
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
            settings: { ...(entry?.settings ?? {}) },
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
      switch (action) {
        case "ping":
          return { pong: true, timestamp: new Date().toISOString() };
        case "stats":
          return this.botStats();
        case "wiki.lookup": {
          const q = typeof params.q === "string" ? params.q : "";
          const category = typeof params.category === "string" ? params.category : undefined;
          const limit = typeof params.limit === "number" ? params.limit : 10;
          return this.search({ q, category, limit });
        }
        case "guild.settings.get": {
          const guildId = typeof params.guildId === "string" ? params.guildId : "";
          if (!guildId) throw new Error("guildId is required");
          return this.getGuildSettings(guildId);
        }
        case "guild.settings.set": {
          const guildId = typeof params.guildId === "string" ? params.guildId : "";
          const settings =
            params.settings && typeof params.settings === "object"
              ? (params.settings as Record<string, string | null>)
              : null;
          if (!guildId || !settings) throw new Error("guildId and settings are required");
          return this.updateGuildSettings(guildId, settings);
        }
        case "xp.leaderboard": {
          const limit = clamp(typeof params.limit === "number" ? params.limit : 10, 10, 1, 50);
          return tryQuery(
            async (sql) => {
              const rows = await sql`
                SELECT id, username, xp, level, zeni
                FROM bot.users
                ORDER BY xp DESC NULLS LAST
                LIMIT ${limit}
              `;
              return { items: rows };
            },
            () => ({ items: [] }),
          );
        }
        default:
          throw new Error(`Unknown RPC action: ${action}`);
      }
    },

    async close(): Promise<void> {
      if (sqlClient) {
        await closeDb(sqlClient);
        sqlClient = null;
      }
    },
  };
}
