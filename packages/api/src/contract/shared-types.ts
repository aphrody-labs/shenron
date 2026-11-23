// SPDX-License-Identifier: Apache-2.0
/**
 * Shared pure domain contracts across `@aphrody/shenron-api`, `apps/bot`,
 * `apps/server`, and `apps/site` (`canonical single source of truth`).
 *
 * Runtime class: `pure` — pure TypeScript definitions, constants, and predicates
 * with zero Node/Bun/runtime-specific imports.
 */

export type { CanonPrice, CanonSource } from "@aphrody/shenron-config/economy-canon";

// ── Canon tiers (bot + site doctrine) ───────────────────────────────────────

export type CanonTier =
  | "CANON_ABSOLU"
  | "CANON_SUPERVISE"
  | "EXTENSION_OFFICIELLE"
  | "NON_CANON_DERIVE"
  | "APOCRYPHE_FANON";

export const CANON_TIERS: readonly CanonTier[] = [
  "CANON_ABSOLU",
  "CANON_SUPERVISE",
  "EXTENSION_OFFICIELLE",
  "NON_CANON_DERIVE",
  "APOCRYPHE_FANON",
];

export function isCanonTier(value: unknown): value is CanonTier {
  return typeof value === "string" && (CANON_TIERS as readonly string[]).includes(value);
}

// ── Ratings ─────────────────────────────────────────────────────────────────

export type RatingTargetType = "game" | "episode" | "movie" | "arc";

export interface RatingSummaryBase {
  average: number;
  count: number;
}

export interface RatingSummary extends RatingSummaryBase {
  targetType: RatingTargetType;
  targetId: string;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  userScore: number | null;
  userComment: string | null;
}

// ── Corpus & RAG search ─────────────────────────────────────────────────────

export interface CorpusHitItem {
  id: string;
  kind: string;
  title: string;
  snippet: string;
  url: string;
  source: string;
  score: number;
}

export interface CorpusSearchResult {
  query: string;
  total: number;
  hits: CorpusHitItem[];
}

export interface RagChunkDetails {
  rowid: number;
  title: string;
  url: string;
  kind: string;
  snippet: string;
  entity?: string | null;
  source_id?: string | null;
  content?: string | null;
}

// ── Leaderboards ────────────────────────────────────────────────────────────

export interface PublicLeaderboardEntry {
  rank: number;
  discordId: string;
  username: string | null;
  avatarUrl: string | null;
  xp: number;
  zeni: number;
  level: number;
}

export interface BotLeaderboardRow {
  id: string;
  username: string | null;
  xp: number;
  level: number;
  zeni: number;
}

// ── Wiki shared DTOs ────────────────────────────────────────────────────────

export interface WikiCharacterRecord {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  nameRomaji?: string | null;
  ki: string | null;
  maxKi: string | null;
  race: string | null;
  gender: string | null;
  description: string | null;
  image: string | null;
  portraitXv2?: string | null;
  affiliation: string | null;
  originPlanetId: number | null;
}

export interface WikiPlanetRecord {
  id: number;
  slug?: string | null;
  name: string;
  nameJa?: string | null;
  nameRomaji?: string | null;
  isDestroyed: boolean | null;
  description: string | null;
  image: string | null;
}

export interface WikiTransformationRecord {
  id: number;
  slug?: string | null;
  name: string;
  nameJa?: string | null;
  image: string | null;
  ki: string | null;
  characterId: number | null;
}

export interface WikiTechniqueRecord {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  nameRomaji?: string | null;
  type: string | null;
  description: string | null;
  creatorId: number | null;
  image?: string | null;
}

export interface WikiRaceRecord {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  description: string | null;
  image?: string | null;
}

export interface WikiMovieRecord {
  id: number;
  slug: string;
  title: string;
  titleFr?: string | null;
  titleJa?: string | null;
  titleRomaji?: string | null;
  series?: string | null;
  releaseDate?: string | number | null;
  releaseYear?: number | null;
  durationMin?: number | null;
  synopsis?: string | null;
  poster?: string | null;
  image?: string | null;
  trailerUrl?: string | null;
  malId?: number | null;
}

export interface WikiNewsRecord {
  id: number;
  sourceId: string;
  sourceUrl: string;
  title: string;
  titleJa: string | null;
  excerpt: string | null;
  category: string | null;
  publishedAt: Date | string;
  fetchedAt: Date | string;
  image: string | null;
}

export interface WikiCharacterWithRelations extends WikiCharacterRecord {
  transformations: WikiTransformationRecord[];
  originPlanet: WikiPlanetRecord | null;
  techniques: { characterId: number; techniqueId: number; technique: WikiTechniqueRecord }[];
}
