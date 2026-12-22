import "server-only";
import type { PublicLeaderboardEntry } from "@aphrody/shenron-api/contract";
import type { CanonPrice } from "@aphrody/shenron-config/economy-canon";
import { and, asc, eq, like, ne, sql, inArray, count } from "drizzle-orm";
import { foldText } from "@aphrody/shenron-config/slug";
import { escapeLike } from "@aphrody/shenron-db/repos/wiki";
import {
  sortCharacterTransformations,
  stripCharacterVersionSuffix,
} from "@/lib/character-page-helpers";
import { DBS_CANONICAL_TECHNIQUES, findDbsCanonicalTechnique } from "@/lib/technique-dbs-catalog";
import { db } from "@/lib/db";
import {
  botCharacters,
  botCharacterContinuities,
  botCharacterTechniques,
  botCharacterVariants,
  botCharacterVariantBattles,
  botCharacterVariantStaffCredits,
  botCharacterVariantVoiceActors,
  botCharacterVariantAppearances,
  botCharacterVariantTechniqueUses,
  botBattles,
  botEpisodes,
  botVoiceActors,
  botMangaChapters,
  botMovies,
  botPlanets,
  botRaces,
  botTechniques,
  botSagas,
  botTransformations,
  botWikiSections,
  type VariantEvidence,
  type VariantKeyEpisode,
  type WikiSectionLink,
  type WikiSource,
} from "@/db/bot-schema";
import {
  normalizeSectionAccent,
  SECTION_ACCENT_SET,
  type SectionAccent,
} from "@/lib/wiki-section-accents";

export type { WikiSource };

/** Champs article communs (long-format + citations). */
interface WithArticle {
  /** Corps markdown long-format encyclopédique, ou null si pas encore rédigé. */
  article: string | null;
  /** Sources citées dans l'article (`[{ n, label, url, kind }]`). */
  articleSources: WikiSource[] | null;
}

// Base de l'API bot résolue par `@/lib/config` (source unique des URL). PAS
// dragonballfr.com (le site lui-même) → sinon les appels runtime boucleraient.
import { API_URL as SHENRON_API_URL } from "@/lib/config";
import { parseLeaderboardPayload } from "@/lib/leaderboard-state";
import { graphiesDeRace, slugDeRace } from "@aphrody/shenron-config/races-alias";
import {
  CHARACTER_DUPLICATE_REDIRECTS,
  formatCharacterSlug,
  formatPlanetSlug,
  formatTransformationSlug,
  resolveCharacterParam,
  resolvePlanetParam,
  resolveTransformationParam,
} from "@/lib/wiki-slugs";
import { findCharacterByCanonicalSlug } from "@/lib/wiki-slugs";

export interface ShenronUser {
  discordId: string;
  username: string | null;
  avatar: string | null;
  avatarUrl: string | null;
  /** Rôle Discord le plus haut (hors @everyone) ; absent sur un bot pas encore redéployé. */
  topRole?: { id: string; name: string; color: string | null } | null;
  level: number;
  xp: number;
  zeni: number;
  xpProgress: {
    current: number;
    nextLevel: number;
    nextLevelXp: number;
    needed: number;
    /** Progress 0..1 within the current tier; absent on a bot not yet redeployed. */
    ratio?: number;
  } | null;
  banner: string | null;
  equipped: {
    card: string | null;
    badge: string | null;
    color: string | null;
    title: string | null;
    banner?: string | null;
  };
  achievements: Array<{ code: string; unlockedAt: string | number }>;
  inventory: Array<{ type: string; key: string }>;
  fusion: {
    partnerId: string;
    partnerName: string;
    createdAt: string | number;
  } | null;
}

/** XP bar fill (0..100) within the current tier, the bot's `/profil` ratio when exposed. */
export function xpProgressPercent(progress: ShenronUser["xpProgress"] | undefined): number {
  if (!progress) return 0;
  const ratio =
    typeof progress.ratio === "number"
      ? progress.ratio
      : progress.current / Math.max(1, progress.nextLevelXp);
  return Math.min(100, Math.max(0, (Number.isFinite(ratio) ? ratio : 0) * 100));
}

export interface ShenronShopItem {
  key: string;
  type: "card" | "badge" | "color" | "title" | "banner" | "quote";
  name: string;
  description: string | null;
  price: number;
  roleId: string | null;
  /** Couleur hex du rôle cosmétique (items color/title/badge) — aperçu swatch. */
  roleColor?: string;
  preview?: string; // URL relative CDN site (ex: /banners/banner-01.jpg)
  /** Prix du jour, indexé sur l'inflation (égal à `price` quand elle est inactive). */
  effectivePrice?: number;
  meta?: Record<string, unknown>;
}

/** Repère de prix canon, avec la planche qui l'imprime. */
export type { CanonPrice };

/** État économique affiché par la boutique. */
export interface ShopEconomy {
  priceIndex: number;
  inflationEnabled: boolean;
  change7d: number;
  ceiling: number;
  canonPrices: CanonPrice[];
  parity: { ratio: number; source: { title: string; url: string } };
}

export type LeaderboardEntry = PublicLeaderboardEntry;

interface PresenceMember {
  id: string;
  username: string;
  avatarUrl: string;
  status: string;
}
export interface ShenronPresence {
  total: number;
  online: number;
  members: PresenceMember[];
}

interface CharacterStat {
  label: string;
  value: string;
  accent?: string;
}

export interface DBCharacter extends WithArticle {
  id: number;
  slug: string;
  name: string;
  /** Nom japonais natif (孫悟空, ベジータ) — enrichi via AniList */
  nameJa: string | null;
  /** Translittération canon (Son Gokuu, Kuririn) — enrichi via AniList */
  nameRomaji: string | null;
  image: string;
  /** Portrait HQ Xenoverse 2 (fallback d'image quand `image` est cassée/404). */
  portraitXv2: string | null;
  ki: string | null;
  maxKi: string | null;
  race: string | null;
  gender: string | null;
  affiliation: string | null;
  description: string | null;
  originPlanetId: number | null;
  /** Stats scouter custom (CharacterStatsPanel). */
  stats: CharacterStat[] | null;
  debutEpisodeId: number | null;
  debutChapterId: number | null;
  debutSagaId: number | null;
}

export interface DBPlanet extends WithArticle {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  nameRomaji: string | null;
  image: string;
  isDestroyed: boolean;
  description: string | null;
}

export interface DBMovie {
  id: number;
  slug: string;
  title: string;
  titleJa: string | null;
  titleRomaji: string | null;
  series: string;
  releaseDate: string | number | null;
  durationMin: number | null;
  synopsis: string | null;
  poster: string | null;
  trailerUrl: string | null;
  malId: number | null;
}

interface DBTransformation {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  image: string;
  ki: string | null;
  characterId: number;
}

export interface DBTechnique extends WithArticle {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  nameRomaji?: string | null;
  description: string | null;
  type: string | null;
  creatorId: number | null;
  creatorSlug?: string | null;
  creatorName: string | null;
  creatorImage: string | null;
  /** Illustration de la technique (portrait XV2 d'un pratiquant). */
  image: string | null;
  battles?: CharacterBattle[];
  /** Personnages pratiquant cette technique (`bot.db_character_techniques`), au-delà du seul créateur/attribution. */
  practitioners?: RelatedCharacter[];
  /** Première apparition dans l'anime, si `debut_episode_id` est renseigné. */
  debutEpisode?: { id: number; numberInSeries: number | null; title: string | null } | null;
  /** Première apparition dans le manga, si `debut_chapter_id` est renseigné. */
  debutChapter?: { id: number; chapterNumber: number | null; title: string | null } | null;
  /** Transformations du même personnage pratiquant — pertinentes quand la technique est liée à une forme précise. */
  relatedTransformations?: Array<{
    id: number;
    slug: string;
    name: string;
    image: string | null;
    hasArticle: boolean;
  }>;
}

export interface DBRace extends WithArticle {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  description: string | null;
}

/** Personnage lié (version alternative ou allié) — carte minimale cliquable. */
export interface RelatedCharacter {
  id: number;
  slug: string;
  name: string;
  image: string | null;
  race: string | null;
}

export type CharacterContinuityChoice = RelatedCharacter & {
  label: string | null;
  isMain: boolean;
  description: string | null;
};

/** Explicit timeline choices curated from the character editor. */
export async function getShenronCharacterContinuities(
  characterId: number,
): Promise<CharacterContinuityChoice[]> {
  try {
    const [membership] = await db
      .select({ characterId: botCharacterContinuities.characterId })
      .from(botCharacterContinuities)
      .where(
        and(
          eq(botCharacterContinuities.versionCharacterId, characterId),
          eq(botCharacterContinuities.visible, true),
        ),
      )
      .limit(1);
    const rootId = membership?.characterId ?? characterId;
    const [root] = await db
      .select({
        id: botCharacters.id,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        nameRomaji: botCharacters.nameRomaji,
        image: botCharacters.image,
        race: botCharacters.race,
        description: botCharacters.description,
      })
      .from(botCharacters)
      .where(and(eq(botCharacters.id, rootId), eq(botCharacters.visible, true)))
      .limit(1);
    if (!root) return [];

    const children = await db
      .select({
        id: botCharacters.id,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        nameRomaji: botCharacters.nameRomaji,
        image: botCharacters.image,
        race: botCharacters.race,
        description: botCharacters.description,
        label: botCharacterContinuities.label,
      })
      .from(botCharacterContinuities)
      .innerJoin(botCharacters, eq(botCharacterContinuities.versionCharacterId, botCharacters.id))
      .where(
        and(
          eq(botCharacterContinuities.characterId, rootId),
          eq(botCharacterContinuities.visible, true),
          eq(botCharacters.visible, true),
        ),
      )
      .orderBy(asc(botCharacterContinuities.sortOrder), asc(botCharacters.id));

    return [{ ...root, label: null }, ...children].map((choice) => ({
      id: choice.id,
      name: choice.name,
      slug: formatCharacterSlug(choice),
      image: choice.image,
      race: choice.race,
      description: choice.description,
      label: choice.label,
      isMain: choice.id === root.id,
    }));
  } catch (error) {
    console.error("[shenron] getShenronCharacterContinuities a échoué:", error);
    return [];
  }
}

export interface CharacterBattle {
  id: number;
  slug: string;
  title: string;
  titleJa: string | null;
  image?: string | null;
  imageAlt?: string | null;
  series: string;
  winnerName: string | null;
  climaxSummary: string | null;
  location: string | null;
}

/** Combats explicitement rattachés à une version, déjà ordonnés dans la saga. */
export async function getShenronCharacterVariantBattles(
  variantId: number,
): Promise<CharacterBattle[]> {
  try {
    const rows = await db
      .select({ battle: botBattles })
      .from(botCharacterVariantBattles)
      .innerJoin(
        botCharacterVariants,
        eq(botCharacterVariantBattles.variantId, botCharacterVariants.id),
      )
      .innerJoin(botBattles, eq(botCharacterVariantBattles.battleId, botBattles.id))
      .where(
        and(
          eq(botCharacterVariantBattles.variantId, variantId),
          eq(botCharacterVariantBattles.visible, true),
          eq(botCharacterVariants.visible, true),
          eq(botBattles.visible, true),
          eq(botCharacterVariants.sagaId, botBattles.sagaId),
        ),
      )
      .orderBy(
        sql`COALESCE(${botBattles.mangaChapterStart}, ${botBattles.episodeStart}, ${botBattles.mangaVolumeStart})`,
        asc(botCharacterVariantBattles.sortOrder),
        asc(botBattles.id),
      )
      .limit(60);
    return rows.map(({ battle }) => ({
      id: battle.id,
      slug: battle.slug,
      title: battle.title,
      titleJa: battle.titleJa,
      image: battle.image,
      imageAlt: battle.imageAlt,
      series: battle.series,
      winnerName: battle.winnerName,
      climaxSummary: battle.climaxSummary,
      location: battle.location,
    }));
  } catch (error) {
    console.error("[shenron] getShenronCharacterVariantBattles a échoué:", error);
    return [];
  }
}

export interface CharacterVariantAppearance {
  id: number;
  variantId: number;
  transformationId: number | null;
  transformationName: string | null;
  image: string;
  altText: string;
  sourceUrl: string | null;
  sortOrder: number;
}

export interface CharacterVariantStaffCredit {
  id: number;
  variantId: number;
  episodeNumber: string;
  sceneTitle: string;
  animationSupervisor: string;
  supervisorSlug: string | null;
  keyAnimators: string | null;
  image: string | null;
  altText: string;
  sourceUrl: string | null;
  episodeUrl: string | null;
  sortOrder: number;
}

export interface CharacterVariantVoiceActor {
  id: number;
  variantId: number;
  voiceActorId: number;
  slug: string;
  name: string;
  nameJa: string | null;
  nationality: string;
  image: string | null;
  roleNotes: string | null;
  sortOrder: number;
}

export async function getShenronCharacterVariantStaffCredits(
  characterId: number,
): Promise<CharacterVariantStaffCredit[]> {
  try {
    const rows = await db
      .select({ credit: botCharacterVariantStaffCredits })
      .from(botCharacterVariantStaffCredits)
      .innerJoin(
        botCharacterVariants,
        eq(botCharacterVariantStaffCredits.variantId, botCharacterVariants.id),
      )
      .where(
        and(
          eq(botCharacterVariants.characterId, characterId),
          eq(botCharacterVariants.visible, true),
          eq(botCharacterVariantStaffCredits.visible, true),
        ),
      )
      .orderBy(
        asc(botCharacterVariantStaffCredits.variantId),
        asc(botCharacterVariantStaffCredits.sortOrder),
        asc(botCharacterVariantStaffCredits.id),
      );
    return rows.map(({ credit }) => credit);
  } catch (error) {
    console.error("[shenron] getShenronCharacterVariantStaffCredits failed:", error);
    return [];
  }
}

export async function getShenronCharacterVariantVoiceActors(
  characterId: number,
): Promise<CharacterVariantVoiceActor[]> {
  try {
    const rows = await db
      .select({ assignment: botCharacterVariantVoiceActors, actor: botVoiceActors })
      .from(botCharacterVariantVoiceActors)
      .innerJoin(
        botCharacterVariants,
        eq(botCharacterVariantVoiceActors.variantId, botCharacterVariants.id),
      )
      .innerJoin(botVoiceActors, eq(botCharacterVariantVoiceActors.voiceActorId, botVoiceActors.id))
      .where(
        and(
          eq(botCharacterVariants.characterId, characterId),
          eq(botCharacterVariants.visible, true),
          eq(botCharacterVariantVoiceActors.visible, true),
          eq(botVoiceActors.visible, true),
        ),
      )
      .orderBy(
        asc(botCharacterVariantVoiceActors.variantId),
        asc(botCharacterVariantVoiceActors.sortOrder),
        asc(botCharacterVariantVoiceActors.id),
      );
    return rows.map(({ assignment, actor }) => ({
      id: assignment.id,
      variantId: assignment.variantId,
      voiceActorId: assignment.voiceActorId,
      slug: actor.slug,
      name: actor.name,
      nameJa: actor.nameJa,
      nationality: actor.nationality,
      image: actor.image,
      roleNotes: assignment.roleNotes,
      sortOrder: assignment.sortOrder,
    }));
  } catch (error) {
    console.error("[shenron] getShenronCharacterVariantVoiceActors failed:", error);
    return [];
  }
}

/** Additional portrait photos explicitly added by an editor for a saga version. */
export async function getShenronCharacterVariantAppearances(
  characterId: number,
): Promise<CharacterVariantAppearance[]> {
  try {
    const rows = await db
      .select({
        appearance: botCharacterVariantAppearances,
        transformationName: botTransformations.name,
      })
      .from(botCharacterVariantAppearances)
      .innerJoin(
        botCharacterVariants,
        eq(botCharacterVariantAppearances.variantId, botCharacterVariants.id),
      )
      .leftJoin(
        botTransformations,
        eq(botCharacterVariantAppearances.transformationId, botTransformations.id),
      )
      .where(
        and(
          eq(botCharacterVariants.characterId, characterId),
          eq(botCharacterVariants.visible, true),
          eq(botCharacterVariantAppearances.visible, true),
          ne(botCharacterVariantAppearances.image, ""),
        ),
      )
      .orderBy(
        asc(botCharacterVariantAppearances.variantId),
        asc(botCharacterVariantAppearances.sortOrder),
        asc(botCharacterVariantAppearances.id),
      );
    return rows.map(({ appearance, transformationName }) => ({
      id: appearance.id,
      variantId: appearance.variantId,
      transformationId: appearance.transformationId,
      transformationName,
      image: appearance.image,
      altText: appearance.altText,
      sourceUrl: appearance.sourceUrl,
      sortOrder: appearance.sortOrder,
    }));
  } catch (error) {
    console.error("[shenron] getShenronCharacterVariantAppearances failed:", error);
    return [];
  }
}

interface CharacterVoiceActor {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  nationality: string;
  roleNotes: string | null;
  image: string | null;
}

export interface CharacterWithRelations extends DBCharacter {
  transformations: DBTransformation[];
  originPlanet: DBPlanet | null;
  techniques: Array<{ technique: DBTechnique }>;
  /** Versions alternatives (même nom racine : `X`, `X (futur)`, `X (Xeno)`…). */
  versions: RelatedCharacter[];
  /** Personnages partageant la même affiliation (alliés / faction). */
  affiliates: RelatedCharacter[];
  battles: CharacterBattle[];
  voiceActors: CharacterVoiceActor[];
}

/** Strips trailing version suffixes so sibling continuities resolve to a shared root name. */
const stripVersionSuffix = stripCharacterVersionSuffix;

/** Normalise (accents retirés, casse/espaces) pour comparer des noms racine. */
const foldName = foldText;

/**
 * Affiliations « poubelle » (statut / fourre-tout) à ne jamais présenter comme
 * « personnages affiliés » : elles regrouperaient des persos sans lien réel.
 * Comparaison sur la forme normalisée (`foldName`).
 */
const AFFILIATION_BLOCKLIST = new Set([
  "decede",
  "decedee",
  "decedes",
  "decedees",
  "other",
  "others",
  "autre",
  "autres",
  "villain",
  "villains",
  "mechant",
  "mechants",
  "inconnu",
  "inconnue",
  "unknown",
  "n/a",
  "na",
  "aucun",
  "aucune",
  "none",
]);

/** Section de contenu éditorial d'une entité wiki (bloc markdown nommé). */
export interface WikiSectionData {
  id: number;
  key: string;
  label: string;
  accent: SectionAccent | null;
  body: string;
  /** Sous-catégorie parente (regroupement), ou null. */
  groupLabel: string | null;
  /** Pages wiki affiliées (cartes photo, liens internes). */
  links: WikiSectionLink[];
}

/**
 * Sections de contenu **visibles** d'une entité (personnage, planète, saga…),
 * triées par `sort_order`. Rendu en sélecteur de catégories sur la page détail.
 * Vides (body blanc) ignorées. Lecture seule, tolérante (jamais throw).
 */
export async function getWikiSections(
  entityType: string,
  entityId: number,
): Promise<WikiSectionData[]> {
  try {
    const rows = await db
      .select()
      .from(botWikiSections)
      .where(
        and(
          eq(botWikiSections.entityType, entityType),
          eq(botWikiSections.entityId, entityId),
          eq(botWikiSections.visible, true),
        ),
      )
      .orderBy(asc(botWikiSections.sortOrder), asc(botWikiSections.id));
    return (
      rows
        // On garde une section qui a du corps OU des pages affiliées (une section
        // purement « liens » — ex. une catégorie de renvois — reste valide).
        .filter((r) => (r.body ?? "").trim().length > 0 || (r.links?.length ?? 0) > 0)
        .map((r) => ({
          id: r.id,
          key: r.key,
          label: r.label,
          accent: (r.accent && SECTION_ACCENT_SET.has(r.accent)
            ? normalizeSectionAccent(r.accent)
            : null) as WikiSectionData["accent"],
          body: r.body ?? "",
          groupLabel: r.groupLabel?.trim() ? r.groupLabel.trim() : null,
          links: Array.isArray(r.links) ? r.links.filter((l) => l && l.href && l.label) : [],
        }))
    );
  } catch (e) {
    console.error("[shenron] getWikiSections a échoué:", e);
    return [];
  }
}

/**
 * Lit la configuration personnalisée du modèle graphique 3D d'un lieu
 * (stockée dans `bot.db_wiki_sections` sous `key = '__cosmology_3d_config__'`, `visible = false`).
 */
export async function getLocation3dOverride(
  locationId: number,
): Promise<Record<string, unknown> | null> {
  try {
    const rows = await db
      .select({ body: botWikiSections.body })
      .from(botWikiSections)
      .where(
        and(
          eq(botWikiSections.entityType, "location"),
          eq(botWikiSections.entityId, locationId),
          eq(botWikiSections.key, "__cosmology_3d_config__"),
        ),
      )
      .limit(1);
    const raw = rows[0]?.body?.trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Wiki Dragon Ball — lu DIRECTEMENT depuis PostgreSQL (schéma `bot`, miroir du
// SQLite du bot). Découplé de l'API REST du bot : les pages /wiki ne dépendent
// plus de la dispo du process bot. Lecture seule, ISR côté pages.
// Les mappers ci-dessous reproduisent à l'identique les shapes que servait
// l'API du bot (WikiService) pour ne rien casser côté pages.
// ─────────────────────────────────────────────────────────────────────────

type CharacterRow = typeof botCharacters.$inferSelect;
type PlanetRow = typeof botPlanets.$inferSelect;
type TransfoRow = typeof botTransformations.$inferSelect;

function mapCharacterStats(raw: unknown): CharacterStat[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: CharacterStat[] = [];
  for (const s of raw) {
    if (!s || typeof s !== "object") continue;
    const o = s as Record<string, unknown>;
    const label = typeof o.label === "string" ? o.label.trim() : "";
    const value = typeof o.value === "string" ? o.value.trim() : "";
    if (!label && !value) continue;
    out.push({
      label,
      value,
      accent: typeof o.accent === "string" && o.accent ? o.accent : undefined,
    });
  }
  return out.length ? out : null;
}

function mapCharacter(r: CharacterRow): DBCharacter {
  return {
    id: r.id,
    slug: formatCharacterSlug(r),
    name: r.name,
    nameJa: r.nameJa,
    nameRomaji: r.nameRomaji,
    image: r.image ?? "",
    portraitXv2: r.portraitXv2 ?? null,
    ki: r.ki,
    maxKi: r.maxKi,
    race: r.race,
    gender: r.gender,
    affiliation: r.affiliation,
    description: r.description,
    originPlanetId: r.originPlanetId,
    stats: mapCharacterStats(r.stats),
    debutEpisodeId: r.debutEpisodeId ?? null,
    debutChapterId: r.debutChapterId ?? null,
    debutSagaId: r.debutSagaId ?? null,
    article: r.article ?? null,
    articleSources: r.articleSources ?? null,
  };
}

function mapPlanet(r: PlanetRow): DBPlanet {
  return {
    id: r.id,
    slug: formatPlanetSlug(r),
    name: r.name,
    nameJa: r.nameJa,
    nameRomaji: r.nameRomaji,
    image: r.image ?? "",
    isDestroyed: !!r.isDestroyed,
    description: r.description,
    article: r.article ?? null,
    articleSources: r.articleSources ?? null,
  };
}

function mapTransfo(r: TransfoRow): DBTransformation {
  return {
    id: r.id,
    slug: formatTransformationSlug(r),
    name: r.name,
    image: r.image ?? "",
    ki: r.ki,
    characterId: r.characterId ?? 0,
  };
}

/**
 * Profil d'un membre, en distinguant les deux échecs.
 *
 * `getShenronUser` rendait `null` aussi bien pour « ce membre n'existe pas » que
 * pour « l'API du bot est injoignable », et la page appelante répondait 404 dans
 * les deux cas — un visiteur voyait donc « profil introuvable » pendant un
 * simple redémarrage du bot, et repartait en croyant son compte perdu.
 */
export type ShenronUserResult =
  | { status: "ok"; user: ShenronUser }
  | { status: "absent" }
  | { status: "unavailable" };

export async function getShenronUserResult(discordId: string): Promise<ShenronUserResult> {
  try {
    const res = await fetch(`${SHENRON_API_URL}/api/public/user/${discordId}`, {
      next: { revalidate: 60 },
      // Délai borné pour basculer rapidement sur PostgreSQL si l'API bot répond 502/timeout.
      signal: AbortSignal.timeout(3_500),
    });
    if (res.ok) {
      return { status: "ok", user: (await res.json()) as ShenronUser };
    }
  } catch (e) {
    console.error("[shenron] getShenronUserResult API bot indisponible, repli PostgreSQL:", e);
  }
  const { readShenronUserFromDb } = await import("@/lib/profile-db-fallback");
  return readShenronUserFromDb(discordId);
}

const SHOP_ITEM_TYPES = new Set<ShenronShopItem["type"]>([
  "card",
  "badge",
  "color",
  "title",
  "banner",
]);

function normalizeShopPreview(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().replace(/^assets\//, "");
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

async function readShopCatalogFromDb(): Promise<ShenronShopItem[]> {
  try {
    const { readMergedShopCatalogFromDb } = await import("@/lib/profile-card-studio-db");
    const merged = await readMergedShopCatalogFromDb();
    return merged.map((it) => ({
      key: it.key,
      type: it.type,
      name: it.name,
      description: it.description,
      price: it.price,
      effectivePrice: it.price,
      roleId: it.roleId,
      roleColor: it.roleColor ?? undefined,
      preview: it.preview,
      meta: it.meta,
    }));
  } catch {
    return [];
  }
}

/** Catalogue complet (API publique + titres/badges/citations curatés payants) + état économique. */
export async function getShenronShopCatalog(): Promise<{
  items: ShenronShopItem[];
  economy: ShopEconomy | null;
}> {
  const { enforcePaidShopPrice } = await import("@/lib/profile-card-media");
  let apiItems: ShenronShopItem[] = [];
  let economy: ShopEconomy | null = null;
  try {
    const res = await fetch(`${SHENRON_API_URL}/api/public/shop`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = (await res.json()) as { items?: ShenronShopItem[]; economy?: ShopEconomy };
      if (Array.isArray(data.items) && data.items.length > 0) {
        apiItems = data.items;
        economy = data.economy ?? null;
      }
    }
  } catch {
    // Fall through to Hyperdrive PostgreSQL catalog read.
  }

  const dbItems = await readShopCatalogFromDb();
  const byKey = new Map<string, ShenronShopItem>();

  for (const item of apiItems) {
    const paidBase = enforcePaidShopPrice(item.price, item.type);
    const paidEffective = enforcePaidShopPrice(item.effectivePrice ?? item.price, item.type);
    byKey.set(item.key, {
      ...item,
      price: paidBase,
      effectivePrice: paidEffective,
    });
  }

  for (const item of dbItems) {
    const existing = byKey.get(item.key);
    if (existing) {
      // Enrich API items with DB roleColor (joined from bot.discord_roles) and preview/meta
      // because /api/public/shop often omits hex role colors.
      byKey.set(item.key, {
        ...existing,
        roleColor: existing.roleColor ?? item.roleColor,
        preview: existing.preview ?? item.preview,
        meta: existing.meta ?? item.meta,
      });
      continue;
    }
    const paidPrice = enforcePaidShopPrice(item.price, item.type);
    const indexedPrice =
      economy?.inflationEnabled && Number.isFinite(economy.priceIndex) && economy.priceIndex > 0
        ? enforcePaidShopPrice(Math.round(paidPrice * economy.priceIndex), item.type)
        : paidPrice;
    byKey.set(item.key, {
      ...item,
      price: paidPrice,
      effectivePrice: indexedPrice,
    });
  }

  return { items: [...byKey.values()], economy };
}

/** Developer account (`BOT_DEV_ID`) is excluded from all public leaderboards. */
const LEADERBOARD_BOT_DEV_ID = (process.env.BOT_DEV_ID ?? "").trim() || "281114294152724491";

export async function getShenronLeaderboardResult(
  limit = 100,
  enrich = true,
  revalidateSec = 60,
  metric: "xp" | "zeni" = "xp",
  period: "general" | "month" = "general",
): Promise<{ entries: LeaderboardEntry[]; available: boolean }> {
  const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)));
  try {
    const now = new Date();
    const monthStartMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
    const monthStartSec = Math.floor(monthStartMs / 1000);
    const periodClause =
      period === "month"
        ? sql`AND (
            (COALESCE(u.updated_at, u.last_message_at, 0) >= ${monthStartSec} AND COALESCE(u.updated_at, u.last_message_at, 0) < 10000000000)
            OR COALESCE(u.updated_at, u.last_message_at, 0) >= ${monthStartMs}
          )`
        : sql``;
    const orderClause =
      metric === "zeni"
        ? sql`ORDER BY COALESCE(u.zeni, 0) DESC, COALESCE(u.xp, 0) DESC, u.id ASC`
        : sql`ORDER BY COALESCE(u.xp, 0) DESC, COALESCE(u.zeni, 0) DESC, u.id ASC`;
    const rows = (await db.execute(sql`
      SELECT
        u.id AS discord_id,
        COALESCE(NULLIF(m.nickname, ''), NULLIF(m.global_name, ''), NULLIF(m.username, '')) AS username,
        m.avatar_hash AS avatar_hash,
        COALESCE(u.xp, 0)::double precision AS xp,
        COALESCE(u.zeni, 0)::bigint AS zeni,
        CASE WHEN COALESCE(u.xp, 0) <= 0 THEN 0 ELSE COALESCE(u.last_level_reached, 1) END::int AS level
      FROM bot.users u
      LEFT JOIN bot.discord_members m ON m.user_id = u.id
      WHERE COALESCE(m.bot, 0) = 0
        AND u.id <> ${LEADERBOARD_BOT_DEV_ID}
        ${periodClause}
      ${orderClause}
      LIMIT ${safeLimit}
    `)) as unknown as Array<{
      discord_id?: string;
      username?: string | null;
      avatar_hash?: string | null;
      xp?: number | string | null;
      zeni?: number | string | null;
      level?: number | string | null;
    }>;
    if (Array.isArray(rows) && rows.length > 0) {
      const entries: LeaderboardEntry[] = rows.map((row, idx) => {
        const discordId = String(row.discord_id ?? "");
        const avatarHash = typeof row.avatar_hash === "string" ? row.avatar_hash.trim() : "";
        return {
          rank: idx + 1,
          discordId,
          username: row.username?.trim() || null,
          avatarUrl:
            enrich && avatarHash
              ? `https://cdn.discordapp.com/avatars/${discordId}/${avatarHash}.webp?size=128`
              : null,
          xp: Number(row.xp ?? 0) || 0,
          zeni: Number(row.zeni ?? 0) || 0,
          level: Number(row.level ?? 0) || 0,
        };
      });
      return { entries, available: true };
    }
  } catch (e) {
    console.error("[shenron] getShenronLeaderboard DB lookup failed, falling back to API:", e);
  }

  try {
    const res = await fetch(
      `${SHENRON_API_URL}/api/public/leaderboard?limit=${safeLimit}&metric=${metric}&period=${period}${enrich ? "&enrich=1" : ""}`,
      {
        next: { revalidate: revalidateSec },
      },
    );
    if (!res.ok) return { entries: [], available: false };
    const data = await res.json();
    const parsed = parseLeaderboardPayload<LeaderboardEntry>(data);
    if (!parsed.available) return parsed;
    const filtered: LeaderboardEntry[] = [];
    for (const entry of parsed.entries) {
      if (entry.discordId === LEADERBOARD_BOT_DEV_ID) continue;
      filtered.push({
        rank: filtered.length + 1,
        discordId: entry.discordId,
        username: entry.username,
        avatarUrl: entry.avatarUrl,
        xp: entry.xp,
        zeni: entry.zeni,
        level: entry.level,
      });
    }
    return { entries: filtered, available: true };
  } catch (e) {
    console.error("[shenron] getShenronLeaderboard a échoué:", e);
    return { entries: [], available: false };
  }
}

export async function getShenronLeaderboard(
  limit = 100,
  enrich = true,
  revalidateSec = 60,
  metric: "xp" | "zeni" = "xp",
  period: "general" | "month" = "general",
): Promise<LeaderboardEntry[]> {
  return (await getShenronLeaderboardResult(limit, enrich, revalidateSec, metric, period)).entries;
}

/**
 * Présence live du serveur (compteur en ligne + échantillon de membres) pour le
 * widget « connectés » de la home. Dégradation gracieuse en `{0,0,[]}`.
 */
export async function getShenronPresence(revalidateSec = 30): Promise<ShenronPresence> {
  try {
    const res = await fetch(`${SHENRON_API_URL}/api/public/presence`, {
      next: { revalidate: revalidateSec },
    });
    if (!res.ok) return { total: 0, online: 0, members: [] };
    const d = await res.json();
    return {
      total: Number(d.total ?? 0),
      online: Number(d.online ?? 0),
      members: Array.isArray(d.members) ? d.members : [],
    };
  } catch {
    return { total: 0, online: 0, members: [] };
  }
}

/** Colonnes strictement nécessaires à une grille / une liste de personnages. */
const CHARACTER_CARD_COLUMNS = {
  id: botCharacters.id,
  name: botCharacters.name,
  nameJa: botCharacters.nameJa,
  nameRomaji: botCharacters.nameRomaji,
  image: botCharacters.image,
  portraitXv2: botCharacters.portraitXv2,
  ki: botCharacters.ki,
  maxKi: botCharacters.maxKi,
  race: botCharacters.race,
  gender: botCharacters.gender,
  affiliation: botCharacters.affiliation,
  originPlanetId: botCharacters.originPlanetId,
} as const;

/** Personnage réduit à ce qu'une liste affiche (ni article, ni description). */
export type DBCharacterCard = {
  [K in keyof typeof CHARACTER_CARD_COLUMNS]: DBCharacter[K & keyof DBCharacter];
} & { slug: string };

/**
 * Personnages pour les LISTES — sans les colonnes de texte long.
 *
 * `getShenronCharacters()` faisait un `SELECT *` sur les 1 323 fiches : 1,34 Mio
 * transférés et désérialisés à chaque rendu, dont **767 Kio pour la seule
 * colonne `article`** (le corps rédactionnel de la fiche). Or aucune des cinq
 * pages appelantes n'affiche l'article : elles montrent un nom, une image, une
 * race. Le `generateStaticParams` de la fiche personnage, lui, n'avait besoin
 * que de l'`id` — et chargeait tout le corpus.
 */
export async function getShenronCharacterCards(query?: string): Promise<DBCharacterCard[]> {
  try {
    const q = query?.trim();
    const base = db.select(CHARACTER_CARD_COLUMNS).from(botCharacters);
    const rows = q
      ? await base
          .where(
            and(
              like(sql`lower(${botCharacters.name})`, `%${escapeLike(q.toLowerCase())}%`),
              eq(botCharacters.visible, true),
            ),
          )
          .limit(25)
      : await base.where(eq(botCharacters.visible, true));
    return rows
      .filter((r) => !CHARACTER_DUPLICATE_REDIRECTS[r.id])
      .map((r) => Object.assign(r, { slug: formatCharacterSlug(r) })) as DBCharacterCard[];
  } catch (e) {
    console.error("[shenron] getShenronCharacterCards a échoué:", e);
    throw new Error("Character cards are temporarily unavailable.", { cause: e });
  }
}

/**
 * Identifiants des fiches visibles, dans l'ordre des identifiants.
 *
 * `generateStaticParams` n'a besoin que de ça. Il appelait
 * `getShenronCharacterCards()`, qui ramène douze colonnes des 1 323 fiches
 * visibles, pour n'en garder que cent identifiants : douze mille valeurs
 * transférées et désérialisées à chaque build, au moment précis où la machine
 * manque de mémoire (cf. `172cebb7^:docs/guides/pieges.md`).
 *
 * Le tri par identifiant n'est pas cosmétique : sans `order by`, PostgreSQL ne
 * garantit AUCUN ordre, donc le lot prérendu changeait d'un build à l'autre et
 * le cache repartait de zéro sans qu'on sache pourquoi.
 */
export async function getShenronCharacterIds(limite?: number): Promise<number[]> {
  try {
    const base = db
      .select({ id: botCharacters.id })
      .from(botCharacters)
      .where(eq(botCharacters.visible, true))
      .orderBy(asc(botCharacters.id));
    const rows = limite != null ? await base.limit(limite) : await base;
    return rows.map((r) => r.id);
  } catch (e) {
    console.error("[shenron] getShenronCharacterIds a échoué:", e);
    throw new Error("Character identifiers are temporarily unavailable.", { cause: e });
  }
}

export async function getShenronMovies(): Promise<DBMovie[]> {
  try {
    return (await db.select().from(botMovies).where(eq(botMovies.visible, true))) as DBMovie[];
  } catch (e) {
    console.error("[shenron] getShenronMovies a échoué:", e);
    return [];
  }
}

/**
 * Une version d'un personnage à une saga (`bot.db_character_variants`), déjà
 * jointe à sa saga pour l'affichage.
 */
export interface CharacterVariant {
  id: number;
  slug: string;
  label: string;
  displayName: string | null;
  nameJa: string | null;
  form: string | null;
  image: string | null;
  age: number | null;
  powerLevel: string | null;
  ki: string | null;
  maxKi: string | null;
  role: string | null;
  affiliation: string | null;
  summary: string | null;
  article: string | null;
  highlights: string[] | null;
  firstVolume: number | null;
  lastVolume: number | null;
  firstEpisode: number | null;
  lastEpisode: number | null;
  /** Épisodes de la saga dont le titre nomme le personnage. */
  keyEpisodes: VariantKeyEpisode[] | null;
  /** Série des épisodes de la saga (« DBZ », « DBGT »…) — la numérotation
   *  repart à 1 d'une série à l'autre, l'afficher sans elle induirait en erreur. */
  episodeSeries: string | null;
  /** Méthode de mesure ("ocr-manga", "synopsis-episodes", les deux) ou "editorial". */
  origin: string | null;
  evidence: VariantEvidence | null;
  transformationIds: number[] | null;
  techniqueIds: number[] | null;
  sagaId: number;
  sagaName: string;
  sagaSlug: string;
  sagaSeries: string | null;
  sagaImage: string | null;
}

/**
 * Versions d'un personnage saga par saga, dans l'ordre de la chronologie.
 *
 * Tri sur `db_sagas.order_idx` et non sur `sort_order` de la variante : l'ordre
 * qui compte est celui du récit, et il vit sur la saga. `sort_order` ne sert
 * qu'à départager deux variantes d'une même saga après une reprise éditoriale.
 */
export interface CharacterRelationItem {
  id: number;
  characterId: number;
  variantId: number | null;
  relatedCharacterId: number | null;
  category: "family" | "friend" | "enemy";
  relationType: string | null;
  name: string;
  nameJa: string | null;
  image: string | null;
  slug: string | null;
  description: string | null;
  sortOrder: number;
}

export async function getShenronCharacterRelations(
  characterId: number,
  variantId?: number,
): Promise<CharacterRelationItem[]> {
  try {
    const variantFilter =
      variantId == null
        ? sql`variant_id IS NULL`
        : sql`(variant_id IS NULL OR variant_id = ${variantId})`;
    const rows = await db.execute<{
      id: number;
      character_id: number;
      related_character_id: number | null;
      variant_id: number | null;
      category: string;
      relation_type: string | null;
      name: string;
      name_ja: string | null;
      image: string | null;
      slug: string | null;
      description: string | null;
      sort_order: number;
    }>(
      sql`SELECT id, character_id, variant_id, related_character_id, category, relation_type, name, name_ja, image, slug, description, sort_order
          FROM bot.db_character_relations
          WHERE character_id = ${characterId} AND visible = true
            AND ${variantFilter}
          ORDER BY sort_order ASC, id ASC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      characterId: Number(r.character_id),
      variantId: r.variant_id == null ? null : Number(r.variant_id),
      relatedCharacterId: r.related_character_id ? Number(r.related_character_id) : null,
      category: (r.category as "family" | "friend" | "enemy") || "friend",
      relationType: r.relation_type,
      name: r.name,
      nameJa: r.name_ja,
      image: r.image,
      slug: r.slug,
      description: r.description,
      sortOrder: Number(r.sort_order),
    }));
  } catch (e) {
    console.error("[shenron] getShenronCharacterRelations a échoué:", e);
    return [];
  }
}

export async function getShenronCharacterVariants(
  characterId: number,
): Promise<CharacterVariant[]> {
  try {
    const rows = await db
      .select({ v: botCharacterVariants, s: botSagas })
      .from(botCharacterVariants)
      .innerJoin(botSagas, eq(botCharacterVariants.sagaId, botSagas.id))
      .where(
        and(
          eq(botCharacterVariants.characterId, characterId),
          eq(botCharacterVariants.visible, true),
        ),
      )
      .orderBy(
        sql`CASE ${botSagas.series}
          WHEN 'DB' THEN 0
          WHEN 'DBZ' THEN 1
          WHEN 'DB_DAIMA' THEN 2
          WHEN 'DBS' THEN 3
          WHEN 'DBS_MANGA' THEN 4
          WHEN 'DBS_MOVIE' THEN 5
          WHEN 'DBGT' THEN 6
          ELSE 7
        END`,
        asc(botSagas.orderIdx),
        asc(botCharacterVariants.sortOrder),
      );
    return rows.map(({ v, s }) => ({
      id: v.id,
      slug: v.slug,
      label: v.label,
      displayName: v.displayName,
      nameJa: v.nameJa,
      form: v.form,
      image: v.image,
      age: v.age,
      powerLevel: v.powerLevel,
      ki: v.ki,
      maxKi: v.maxKi,
      role: v.role,
      affiliation: v.affiliation,
      summary: v.summary,
      article: v.article ?? null,
      highlights: v.highlights ?? null,
      firstVolume: v.firstVolume,
      lastVolume: v.lastVolume,
      firstEpisode: v.firstEpisode,
      lastEpisode: v.lastEpisode,
      keyEpisodes: v.keyEpisodes ?? null,
      episodeSeries: s.episodeSeries,
      origin: v.origin,
      evidence: v.evidence ?? null,
      transformationIds: v.transformationIds ?? null,
      techniqueIds: v.techniqueIds ?? null,
      sagaId: s.id,
      sagaName: s.name,
      sagaSlug: s.slug,
      sagaSeries: s.series,
      sagaImage: s.image,
    }));
  } catch (e) {
    console.error("[shenron] getShenronCharacterVariants a échoué:", e);
    return [];
  }
}

export interface CharacterVariantTechniqueUse {
  id: number;
  variantId: number;
  techniqueId: number;
  sourceType: string;
  sourceLabel: string;
  sourceUrl: string | null;
  note: string | null;
  sortOrder: number;
  sagaName: string;
  sagaSeries: string | null;
  variantSlug: string;
}

/** Cited technique appearances, ordered by saga chronology and occurrence order. */
export async function getShenronCharacterVariantTechniqueUses(
  characterId: number,
): Promise<CharacterVariantTechniqueUse[]> {
  try {
    const rows = await db
      .select({
        use: botCharacterVariantTechniqueUses,
        variant: botCharacterVariants,
        saga: botSagas,
      })
      .from(botCharacterVariantTechniqueUses)
      .innerJoin(
        botCharacterVariants,
        eq(botCharacterVariantTechniqueUses.variantId, botCharacterVariants.id),
      )
      .innerJoin(botSagas, eq(botCharacterVariants.sagaId, botSagas.id))
      .where(
        and(
          eq(botCharacterVariants.characterId, characterId),
          eq(botCharacterVariants.visible, true),
          eq(botCharacterVariantTechniqueUses.visible, true),
        ),
      )
      .orderBy(
        asc(botSagas.orderIdx),
        asc(botCharacterVariantTechniqueUses.sortOrder),
        asc(botCharacterVariantTechniqueUses.id),
      );
    return rows.map(({ use, variant, saga }) => ({
      id: use.id,
      variantId: variant.id,
      techniqueId: use.techniqueId,
      sourceType: use.sourceType,
      sourceLabel: use.sourceLabel,
      sourceUrl: use.sourceUrl,
      note: use.note,
      sortOrder: use.sortOrder,
      sagaName: saga.name,
      sagaSeries: saga.series,
      variantSlug: variant.slug,
    }));
  } catch (error) {
    console.error("[shenron] getShenronCharacterVariantTechniqueUses a échoué:", error);
    return [];
  }
}

/** Version d'un personnage, réduite à ce qu'affiche une carte de grille. */
export interface VariantCard {
  id: number;
  characterId: number;
  /** Nom du personnage, sans le suffixe de saga. */
  name: string;
  /** Libellé de la saga — affiché entre parenthèses derrière le nom. */
  saga: string;
  sagaId: number;
  slug: string;
  /** Image PROPRE à la version, `null` si elle hérite de celle du personnage. */
  image: string | null;
  /** Image du personnage, servant de repli. */
  characterImage: string | null;
  race: string | null;
  form: string | null;
}

/**
 * Toutes les versions par saga, pour la grille globale des personnages.
 *
 * Volontairement réduite aux champs d'une carte : la fiche détail a déjà
 * `getShenronCharacterVariants`, qui rend tout. Envoyer les 451 variantes
 * complètes dans la charge d'un index en doublerait le poids pour des données
 * que la grille n'affiche pas.
 *
 * L'image de la version prime, celle du personnage sert de repli : une variante
 * n'a pas forcément son illustration propre (au 2026-08-27, aucune ne
 * l'avait), et une carte vide serait pire que la même image répétée.
 */
export async function getShenronVariantCards(): Promise<VariantCard[]> {
  try {
    const rows = await db
      .select({
        id: botCharacterVariants.id,
        characterId: botCharacterVariants.characterId,
        slug: botCharacterVariants.slug,
        label: botCharacterVariants.label,
        form: botCharacterVariants.form,
        image: botCharacterVariants.image,
        sagaId: botSagas.id,
        sagaName: botSagas.name,
        name: botCharacters.name,
        race: botCharacters.race,
        characterImage: botCharacters.image,
      })
      .from(botCharacterVariants)
      .innerJoin(botSagas, eq(botCharacterVariants.sagaId, botSagas.id))
      .innerJoin(botCharacters, eq(botCharacterVariants.characterId, botCharacters.id))
      .where(and(eq(botCharacterVariants.visible, true), eq(botCharacters.visible, true)))
      .orderBy(asc(botCharacters.name), asc(botSagas.series), asc(botSagas.orderIdx));
    return rows.map((r) => ({
      id: r.id,
      characterId: r.characterId,
      name: r.name,
      saga: r.sagaName,
      sagaId: r.sagaId,
      slug: r.slug,
      image: r.image,
      characterImage: r.characterImage,
      race: r.race,
      form: r.form,
    }));
  } catch (e) {
    console.error("[shenron] getShenronVariantCards a échoué:", e);
    throw new Error("Character variants are temporarily unavailable.", { cause: e });
  }
}

/**
 * Nombre de versions par saga. Sert à décider si la bascule « Versions » a un
 * sens — la page n'a pas besoin des 451 lignes pour afficher un bouton.
 */
export async function countVariantCards(): Promise<number> {
  try {
    // Les deux jointures ne sont pas décoratives : ce compteur doit rendre
    // EXACTEMENT ce que `getShenronVariantCards` — la source de la grille —
    // finit par afficher, et cette lecture-là écarte les versions rattachées à
    // une fiche masquée comme celles dont la saga n'existe plus. Sans elles, le
    // compteur annonçait « 12 / 451 versions » pour une liste qui n'en contient
    // pas 451. Toute jointure ajoutée là-bas doit l'être ici aussi.
    const [r] = await db
      .select({ n: count() })
      .from(botCharacterVariants)
      .innerJoin(botSagas, eq(botCharacterVariants.sagaId, botSagas.id))
      .innerJoin(botCharacters, eq(botCharacterVariants.characterId, botCharacters.id))
      .where(and(eq(botCharacterVariants.visible, true), eq(botCharacters.visible, true)));
    return Number(r?.n ?? 0);
  } catch (e) {
    console.error("[shenron] countVariantCards a échoué:", e);
    throw new Error("Character variant count is temporarily unavailable.", { cause: e });
  }
}

/** Personnage relevé dans une saga (lecture inverse des variantes). */
export interface SagaCharacter {
  characterId: number;
  slug: string;
  name: string;
  image: string | null;
  race: string | null;
  form: string | null;
  role: string | null;
  firstVolume: number | null;
  lastVolume: number | null;
  /** Nombre de planches du manga où le nom a été relevé. */
  planches: number | null;
  /** Nombre de synopsis d'épisode où le nom a été relevé. */
  synopsis: number | null;
  /** Poids de preuve, toutes sources confondues — sert au tri. */
  poids: number;
}

/**
 * Qui apparaît dans cette saga — la lecture inverse de `getShenronCharacterVariants`.
 *
 * Trié par volume de preuve décroissant : sur une saga, les personnages relevés
 * sur cent planches sont ceux du récit, ceux relevés sur trois sont cités en
 * passant. Un tri alphabétique mettrait Bacterian avant Goku.
 */
export async function getShenronSagaCharacters(sagaId: number): Promise<SagaCharacter[]> {
  try {
    const rows = await db
      .select({ v: botCharacterVariants, c: botCharacters })
      .from(botCharacterVariants)
      .innerJoin(botCharacters, eq(botCharacterVariants.characterId, botCharacters.id))
      .where(
        and(
          eq(botCharacterVariants.sagaId, sagaId),
          eq(botCharacterVariants.visible, true),
          eq(botCharacters.visible, true),
        ),
      );
    const tous = rows
      .map(({ v, c }) => ({
        characterId: c.id,
        slug: formatCharacterSlug(c),
        name: c.name,
        image: c.image,
        race: c.race,
        form: v.form,
        role: v.role,
        firstVolume: v.firstVolume,
        lastVolume: v.lastVolume,
        planches: v.evidence?.planches || null,
        synopsis: v.evidence?.synopsis || null,
        // Une saga sans manga (GT, Daima, Super) n'a QUE des synopsis : trier
        // sur les seules planches y mettrait tout le monde à zéro, donc dans
        // l'ordre alphabétique — Bébi après Baba.
        poids: (v.evidence?.planches ?? 0) + (v.evidence?.synopsis ?? 0) * 3,
      }))
      .toSorted((a, b) => b.poids - a.poids || a.name.localeCompare(b.name, "fr"));

    // La base porte des fiches en double pour plusieurs personnages majeurs
    // (« Goku » id 1 ET « Son Goku », « Gohan » ET « Son Gohan ») : mesurées
    // sur les mêmes graphies, elles produisent deux entrées identiques dans
    // la liste d'une saga. On n'en montre qu'une — celle qui porte le plus de
    // preuve, l'id le plus petit départageant. Ce n'est PAS un correctif du
    // doublon en base, seulement le refus de l'afficher deux fois.
    const vues = new Map<string, SagaCharacter>();
    for (const p of tous) {
      const cle = foldName(stripVersionSuffix(p.name).replace(/^son\s+/i, ""));
      const dejaLa = vues.get(cle);
      if (
        !dejaLa ||
        p.poids > dejaLa.poids ||
        (p.poids === dejaLa.poids && p.characterId < dejaLa.characterId)
      ) {
        vues.set(cle, p);
      }
    }
    return [...vues.values()].toSorted(
      (a, b) => b.poids - a.poids || a.name.localeCompare(b.name, "fr"),
    );
  } catch (e) {
    console.error("[shenron] getShenronSagaCharacters a échoué:", e);
    return [];
  }
}

export async function getShenronCharacter(
  idOrSlug: number | string,
): Promise<CharacterWithRelations | null> {
  try {
    let id: number | null = null;
    let canonicalSlug: string | null = null;
    if (typeof idOrSlug === "number") {
      id = idOrSlug;
    } else {
      const resolved = resolveCharacterParam(idOrSlug);
      canonicalSlug = resolved.canonicalSlug;
      if (resolved.id !== null) {
        id = resolved.id;
      }
    }

    let c: CharacterRow | undefined;
    if (id !== null) {
      [c] = await db
        .select()
        .from(botCharacters)
        .where(and(eq(botCharacters.id, id), eq(botCharacters.visible, true)))
        .limit(1);
    }

    if (!c && typeof idOrSlug === "string") {
      canonicalSlug ??= resolveCharacterParam(idOrSlug).canonicalSlug;
      const all = await db.select().from(botCharacters).where(eq(botCharacters.visible, true));
      c = canonicalSlug
        ? findCharacterByCanonicalSlug(all, canonicalSlug)
        : all.find((char) => formatCharacterSlug(char) === idOrSlug);
      if (c) id = c.id;
    }

    if (!c || id === null) return null;

    const redirectedTargetId = CHARACTER_DUPLICATE_REDIRECTS[c.id];
    if (redirectedTargetId && redirectedTargetId !== c.id) {
      return getShenronCharacter(redirectedTargetId);
    }

    // Les cinq requêtes qui suivent ne dépendent QUE de la ligne `c` déjà
    // chargée, jamais les unes des autres — elles étaient pourtant enchaînées :
    // cinq allers-retours en série sur le chemin de rendu de CHAQUE fiche de
    // personnage. Un seul `Promise.all` ramène la latence à celle de la plus
    // lente. Les branches inutiles rendent un tableau vide sans toucher la base.
    const rootRaw = stripVersionSuffix(c.name);
    const selfRoot = foldName(rootRaw);
    const aff = (c.affiliation ?? "").trim();
    // Préfixe insensible casse+accents : « Végéta (futur) » est bien candidat de
    // « Vegeta ». `%`, `_` et l'antislash sont échappés pour LIKE.
    const versionPrefix = `${escapeLike(rootRaw)}%`;

    const [
      transfoRows,
      planetRow,
      techRows,
      versionCandidates,
      affiliateRows,
      battleRows,
      allVoiceActors,
    ] = await Promise.all([
      db
        .select()
        .from(botTransformations)
        .where(and(eq(botTransformations.characterId, id), eq(botTransformations.visible, true))),
      c.originPlanetId != null
        ? db
            .select()
            .from(botPlanets)
            .where(and(eq(botPlanets.id, c.originPlanetId), eq(botPlanets.visible, true)))
            .limit(1)
        : Promise.resolve([]),
      db
        .select({ t: botTechniques })
        .from(botCharacterTechniques)
        .innerJoin(botTechniques, eq(botCharacterTechniques.techniqueId, botTechniques.id))
        .where(and(eq(botCharacterTechniques.characterId, id), eq(botTechniques.visible, true))),
      // Versions alternatives : « Freezer » ↔ « Freezer (futur) » / « (Xeno) ».
      // Candidats par préfixe (indexable), puis filtre sur le nom racine
      // normalisé côté JS — plus sûr qu'un regex en SQL.
      selfRoot.length >= 2
        ? db
            .select({
              id: botCharacters.id,
              name: botCharacters.name,
              image: botCharacters.image,
              race: botCharacters.race,
            })
            .from(botCharacters)
            .where(
              and(
                eq(botCharacters.visible, true),
                ne(botCharacters.id, id),
                sql`unaccent(lower(${botCharacters.name})) like unaccent(lower(${versionPrefix}))`,
              ),
            )
            .orderBy(asc(botCharacters.name))
            .limit(80)
        : Promise.resolve([]),
      // Personnages affiliés : même affiliation (hors valeurs poubelle).
      aff && !AFFILIATION_BLOCKLIST.has(foldName(aff))
        ? db
            .select({
              id: botCharacters.id,
              name: botCharacters.name,
              image: botCharacters.image,
              race: botCharacters.race,
            })
            .from(botCharacters)
            .where(
              and(
                eq(botCharacters.visible, true),
                ne(botCharacters.id, id),
                eq(botCharacters.affiliation, aff),
              ),
            )
            .orderBy(asc(botCharacters.name))
            .limit(16)
        : Promise.resolve([]),
      // Combats légendaires impliquant ce personnage
      db
        .select({
          id: botBattles.id,
          slug: botBattles.slug,
          title: botBattles.title,
          titleJa: botBattles.titleJa,
          series: botBattles.series,
          winnerName: botBattles.winnerName,
          climaxSummary: botBattles.climaxSummary,
          location: botBattles.location,
        })
        .from(botBattles)
        .where(
          and(
            eq(botBattles.visible, true),
            sql`unaccent(lower(${botBattles.title})) like unaccent(lower(${"%" + rootRaw + "%"})) or unaccent(lower(${botBattles.winnerName})) like unaccent(lower(${"%" + rootRaw + "%"}))`,
          ),
        )
        .limit(12),
      // Casting et comédiens de doublage
      db
        .select({
          id: botVoiceActors.id,
          slug: botVoiceActors.slug,
          name: botVoiceActors.name,
          nameJa: botVoiceActors.nameJa,
          nationality: botVoiceActors.nationality,
          image: botVoiceActors.image,
          roles: botVoiceActors.roles,
        })
        .from(botVoiceActors)
        .where(eq(botVoiceActors.visible, true)),
    ]);

    const transformations = sortCharacterTransformations(transfoRows.map(mapTransfo));
    const originPlanet = planetRow[0] ? mapPlanet(planetRow[0]) : null;
    const versions: RelatedCharacter[] = versionCandidates
      .filter((r) => foldName(stripVersionSuffix(r.name)) === selfRoot)
      .slice(0, 16)
      .map((r) => ({
        id: r.id,
        slug: formatCharacterSlug(r),
        name: r.name,
        image: r.image,
        race: r.race,
      }));
    const affiliates: RelatedCharacter[] = affiliateRows.map((r) => ({
      id: r.id,
      slug: formatCharacterSlug(r),
      name: r.name,
      image: r.image,
      race: r.race,
    }));

    const techniques = techRows.map((r) => ({
      technique: {
        id: r.t.id,
        slug: r.t.slug,
        name: r.t.name,
        description: r.t.description,
        type: r.t.type,
        creatorId: r.t.creatorId,
        creatorName: null,
        creatorImage: null,
        image: r.t.image ?? null,
        article: r.t.article ?? null,
        articleSources: r.t.articleSources ?? null,
      } satisfies DBTechnique,
    }));

    const battles: CharacterBattle[] = battleRows.map((b) => ({
      id: b.id,
      slug: b.slug,
      title: b.title,
      titleJa: b.titleJa,
      series: b.series,
      winnerName: b.winnerName,
      climaxSummary: b.climaxSummary,
      location: b.location,
    }));

    const voiceActors: CharacterVoiceActor[] = allVoiceActors.flatMap((va) => {
      const matchingRole = va.roles.find((r) => {
        const rNorm = foldName(r.characterName);
        return rNorm.includes(selfRoot) || selfRoot.includes(rNorm);
      });
      if (!matchingRole) return [];
      return [
        {
          id: va.id,
          slug: va.slug,
          name: va.name,
          nameJa: va.nameJa,
          nationality: va.nationality,
          image: va.image ?? null,
          roleNotes: matchingRole.series || matchingRole.notes || null,
        },
      ];
    });

    return {
      ...mapCharacter(c),
      transformations,
      originPlanet,
      techniques,
      versions,
      affiliates,
      battles,
      voiceActors,
    };
  } catch (e) {
    console.error("[shenron] getShenronCharacter a échoué:", e);
    return null;
  }
}

export async function getShenronTechniques(): Promise<DBTechnique[]> {
  try {
    const rows = await db
      .select({ t: botTechniques, name: botCharacters.name, image: botCharacters.image })
      .from(botTechniques)
      .leftJoin(botCharacters, eq(botTechniques.creatorId, botCharacters.id))
      .where(eq(botTechniques.visible, true));
    const dbItems: DBTechnique[] = rows.map((r) => ({
      id: r.t.id,
      slug: r.t.slug,
      name: r.t.name,
      nameJa: r.t.nameJa ?? null,
      nameRomaji: r.t.nameRomaji ?? null,
      description: r.t.description,
      type: r.t.type,
      creatorId: r.t.creatorId,
      creatorName: r.name ?? null,
      creatorImage: r.image ?? null,
      // Historical images may be game portraits; consumers qualify scene provenance.
      image: r.t.image ?? null,
      article: r.t.article ?? null,
      articleSources: r.t.articleSources ?? null,
    }));

    const existingSlugs = new Set(dbItems.map((t) => t.slug.toLowerCase()));
    const creatorImageByName = new Map<string, string>();
    for (const item of dbItems) {
      if (item.creatorName && item.creatorImage) {
        creatorImageByName.set(item.creatorName.toLowerCase(), item.creatorImage);
      }
    }

    const dbsAdditions: DBTechnique[] = [];
    for (const entry of DBS_CANONICAL_TECHNIQUES) {
      const taken =
        existingSlugs.has(entry.slug.toLowerCase()) ||
        (entry.aliases ?? []).some((a) => existingSlugs.has(a.toLowerCase()));
      if (taken) continue;
      dbsAdditions.push({
        id: entry.id,
        slug: entry.slug,
        name: entry.name,
        nameJa: entry.nameJa,
        nameRomaji: entry.nameRomaji,
        description: entry.description,
        type: entry.type,
        creatorId: null,
        creatorName: entry.creatorName,
        creatorImage: creatorImageByName.get(entry.creatorName.toLowerCase()) ?? null,
        image: null,
        article: entry.article,
        articleSources: [...entry.articleSources],
      });
    }

    return [...dbItems, ...dbsAdditions];
  } catch (e) {
    console.error("[shenron] getShenronTechniques a échoué:", e);
    return [];
  }
}

export async function getShenronTechnique(slug: string): Promise<DBTechnique | null> {
  try {
    const [r] = await db
      .select({
        t: botTechniques,
        charId: botCharacters.id,
        charName: botCharacters.name,
        charNameJa: botCharacters.nameJa,
        charNameRomaji: botCharacters.nameRomaji,
        charImage: botCharacters.image,
        charVisible: botCharacters.visible,
      })
      .from(botTechniques)
      .leftJoin(botCharacters, eq(botTechniques.creatorId, botCharacters.id))
      .where(and(eq(botTechniques.slug, slug), eq(botTechniques.visible, true)))
      .limit(1);
    if (!r || !r.t) {
      const dbsEntry = findDbsCanonicalTechnique(slug);
      if (!dbsEntry) return null;

      let creatorId: number | null = null;
      let creatorSlug: string | null = null;
      let creatorImage: string | null = null;
      const practitioners: RelatedCharacter[] = [];
      try {
        const wantedNames = new Set(
          [dbsEntry.creatorName, ...dbsEntry.practitionerNames].map((n) => n.toLowerCase()),
        );
        const chars = await db
          .select({
            id: botCharacters.id,
            name: botCharacters.name,
            nameJa: botCharacters.nameJa,
            nameRomaji: botCharacters.nameRomaji,
            image: botCharacters.image,
            race: botCharacters.race,
          })
          .from(botCharacters)
          .where(eq(botCharacters.visible, true));

        const seenIds = new Set<number>();
        for (const c of chars) {
          const lower = c.name.toLowerCase();
          if (!wantedNames.has(lower)) continue;
          const cSlug = formatCharacterSlug(c);
          if (lower === dbsEntry.creatorName.toLowerCase() && creatorId == null) {
            creatorId = c.id;
            creatorSlug = cSlug;
            creatorImage = c.image;
          }
          if (!seenIds.has(c.id)) {
            seenIds.add(c.id);
            practitioners.push({
              id: c.id,
              slug: cSlug,
              name: c.name,
              image: c.image,
              race: c.race,
            });
          }
        }
      } catch {
        // Fallback gracieux sans pratiquants liés
      }

      return {
        id: dbsEntry.id,
        slug: dbsEntry.slug,
        name: dbsEntry.name,
        nameJa: dbsEntry.nameJa,
        nameRomaji: dbsEntry.nameRomaji,
        description: dbsEntry.description,
        type: dbsEntry.type,
        creatorId,
        creatorSlug,
        creatorName: dbsEntry.creatorName,
        creatorImage,
        image: null,
        article: dbsEntry.article,
        articleSources: [...dbsEntry.articleSources],
        practitioners,
        battles: [],
        debutEpisode: null,
        debutChapter: null,
        relatedTransformations: [],
      };
    }

    let creatorId = r.t.creatorId;
    let creatorName = r.charName ?? null;
    let creatorImage = r.charImage ?? null;
    let creatorSlug: string | null = null;

    if (r.charId != null) {
      const targetRedirectId = CHARACTER_DUPLICATE_REDIRECTS[r.charId];
      if (targetRedirectId) {
        const [canonicalChar] = await db
          .select({
            id: botCharacters.id,
            name: botCharacters.name,
            nameJa: botCharacters.nameJa,
            nameRomaji: botCharacters.nameRomaji,
            image: botCharacters.image,
          })
          .from(botCharacters)
          .where(and(eq(botCharacters.id, targetRedirectId), eq(botCharacters.visible, true)))
          .limit(1);
        if (canonicalChar) {
          creatorId = canonicalChar.id;
          creatorName = canonicalChar.name;
          creatorImage = canonicalChar.image;
          creatorSlug = formatCharacterSlug(canonicalChar);
        }
      } else if (r.charVisible) {
        creatorSlug = formatCharacterSlug({
          id: r.charId,
          name: r.charName ?? "",
          nameJa: r.charNameJa,
          nameRomaji: r.charNameRomaji,
        });
      } else {
        creatorId = null;
        creatorName = null;
        creatorImage = null;
      }
    }

    let battles: CharacterBattle[] = [];
    try {
      const allBattles = await db.select().from(botBattles).where(eq(botBattles.visible, true));
      const techNameLower = r.t.name.toLowerCase();
      battles = allBattles
        .filter((b) => {
          if (b.techniquesUsed && Array.isArray(b.techniquesUsed)) {
            if (
              b.techniquesUsed.some(
                (tu) =>
                  typeof tu === "string" &&
                  (tu.toLowerCase().includes(techNameLower) ||
                    techNameLower.includes(tu.toLowerCase())),
              )
            ) {
              return true;
            }
          }
          if (b.climaxSummary && b.climaxSummary.toLowerCase().includes(techNameLower)) {
            return true;
          }
          return false;
        })
        .map((b) => ({
          id: b.id,
          slug: b.slug,
          title: b.title,
          titleJa: b.titleJa,
          series: b.series,
          winnerName: b.winnerName,
          climaxSummary: b.climaxSummary,
          location: b.location,
        }));
    } catch {}

    // Pratiquants, première apparition et transformations liées — indépendants
    // les uns des autres, un seul aller-retour.
    const [practitionerRows, debutEpisodeRows, debutChapterRows, relatedTransfoRows] =
      await Promise.all([
        db
          .select({
            id: botCharacters.id,
            name: botCharacters.name,
            nameJa: botCharacters.nameJa,
            nameRomaji: botCharacters.nameRomaji,
            image: botCharacters.image,
            race: botCharacters.race,
          })
          .from(botCharacterTechniques)
          .innerJoin(botCharacters, eq(botCharacterTechniques.characterId, botCharacters.id))
          .where(
            and(eq(botCharacterTechniques.techniqueId, r.t.id), eq(botCharacters.visible, true)),
          ),
        r.t.debutEpisodeId != null
          ? db
              .select({
                id: botEpisodes.id,
                numberInSeries: botEpisodes.numberInSeries,
                title: botEpisodes.title,
              })
              .from(botEpisodes)
              .where(eq(botEpisodes.id, r.t.debutEpisodeId))
              .limit(1)
          : Promise.resolve([]),
        r.t.debutChapterId != null
          ? db
              .select({
                id: botMangaChapters.id,
                chapterNumber: botMangaChapters.chapterNumber,
                title: botMangaChapters.title,
              })
              .from(botMangaChapters)
              .where(eq(botMangaChapters.id, r.t.debutChapterId))
              .limit(1)
          : Promise.resolve([]),
        creatorId != null
          ? db
              .select({
                id: botTransformations.id,
                name: botTransformations.name,
                image: botTransformations.image,
                article: botTransformations.article,
              })
              .from(botTransformations)
              .where(
                and(
                  eq(botTransformations.characterId, creatorId),
                  eq(botTransformations.visible, true),
                ),
              )
          : Promise.resolve([]),
      ]);

    const practitioners: RelatedCharacter[] = practitionerRows.map((p) => ({
      id: p.id,
      slug: formatCharacterSlug(p),
      name: p.name,
      image: p.image,
      race: p.race,
    }));

    return {
      id: r.t.id,
      slug: r.t.slug,
      name: r.t.name,
      nameJa: r.t.nameJa ?? null,
      nameRomaji: r.t.nameRomaji ?? null,
      description: r.t.description,
      type: r.t.type,
      creatorId,
      creatorSlug,
      creatorName,
      creatorImage,
      // Illustration propre à la technique (portrait XV2). Distincte du
      // portrait du créateur, qui n'existe que sur 11 fiches.
      image: r.t.image ?? null,
      article: r.t.article ?? null,
      articleSources: r.t.articleSources ?? null,
      battles,
      practitioners,
      debutEpisode: debutEpisodeRows[0]
        ? {
            id: debutEpisodeRows[0].id,
            numberInSeries: debutEpisodeRows[0].numberInSeries,
            title: debutEpisodeRows[0].title,
          }
        : null,
      debutChapter: debutChapterRows[0]
        ? {
            id: debutChapterRows[0].id,
            chapterNumber: debutChapterRows[0].chapterNumber,
            title: debutChapterRows[0].title,
          }
        : null,
      relatedTransformations: relatedTransfoRows.map((t) => ({
        id: t.id,
        slug: formatTransformationSlug(t),
        name: t.name,
        image: t.image,
        // Même seuil que `getShenronTransformation` : une forme sans article
        // n'a pas de page, le lien serait un 404.
        hasArticle: !!t.article && t.article.trim().length > 50,
      })),
    };
  } catch (e) {
    console.error("[shenron] getShenronTechnique a échoué:", e);
    return null;
  }
}

export async function getShenronRaces(): Promise<DBRace[]> {
  try {
    return (await db.select().from(botRaces).where(eq(botRaces.visible, true))) as DBRace[];
  } catch (e) {
    console.error("[shenron] getShenronRaces a échoué:", e);
    return [];
  }
}

/** Transformation avec son article, son personnage porteur et ses sœurs. */
export interface DBTransformationDetail {
  id: number;
  slug: string;
  name: string;
  image: string | null;
  ki: string | null;
  article: string | null;
  articleSources: unknown;
  character: { id: number; slug: string; name: string; image: string | null } | null;
  /** Autres transformations du même personnage, pour naviguer entre les formes. */
  voisines: Array<{
    id: number;
    slug: string;
    name: string;
    image: string | null;
    aArticle: boolean;
  }>;
}

/**
 * Transformations qui MÉRITENT une page : celles qui portent un article.
 *
 * 23 des 81 en ont un — « Super Saiyan » fait 3 175 caractères — et aucun
 * n'était lisible nulle part : l'index regroupe par nom et renvoie vers la
 * fiche du personnage, sans jamais afficher le texte. Générer les 81 pages
 * produirait en revanche 58 pages quasi vides, c'est-à-dire du contenu mince
 * annoncé à un moteur de recherche.
 */
export async function getTransformationsAvecArticle(): Promise<
  Array<{ id: number; slug: string }>
> {
  try {
    const rows = await db
      .select({ id: botTransformations.id, name: botTransformations.name })
      .from(botTransformations)
      .where(
        and(
          eq(botTransformations.visible, true),
          sql`length(trim(coalesce(${botTransformations.article}, ''))) > 50`,
        ),
      );
    return rows.map((r) => ({
      id: r.id,
      slug: formatTransformationSlug(r),
    }));
  } catch (e) {
    console.error("[shenron] getTransformationsAvecArticle a échoué:", e);
    return [];
  }
}

export async function getShenronTransformation(
  idOrSlug: number | string,
): Promise<DBTransformationDetail | null> {
  try {
    let id: number | null = null;
    if (typeof idOrSlug === "number") {
      id = idOrSlug;
    } else {
      const resolved = resolveTransformationParam(idOrSlug);
      if (resolved.id !== null) {
        id = resolved.id;
      }
    }

    let row: { t: TransfoRow; c: CharacterRow | null } | undefined;
    if (id !== null) {
      [row] = await db
        .select({ t: botTransformations, c: botCharacters })
        .from(botTransformations)
        .leftJoin(botCharacters, eq(botTransformations.characterId, botCharacters.id))
        .where(and(eq(botTransformations.id, id), eq(botTransformations.visible, true)))
        .limit(1);
    } else if (typeof idOrSlug === "string") {
      const all = await db
        .select({ t: botTransformations, c: botCharacters })
        .from(botTransformations)
        .leftJoin(botCharacters, eq(botTransformations.characterId, botCharacters.id))
        .where(eq(botTransformations.visible, true));
      row = all.find((r) => formatTransformationSlug(r.t) === idOrSlug);
      if (row) id = row.t.id;
    }

    if (!row || id === null) return null;

    const voisines = row.t.characterId
      ? await db
          .select({
            id: botTransformations.id,
            name: botTransformations.name,
            image: botTransformations.image,
            article: botTransformations.article,
          })
          .from(botTransformations)
          .where(
            and(
              eq(botTransformations.characterId, row.t.characterId),
              eq(botTransformations.visible, true),
              ne(botTransformations.id, id),
            ),
          )
      : [];

    return {
      id: row.t.id,
      slug: formatTransformationSlug(row.t),
      name: row.t.name,
      image: row.t.image,
      ki: row.t.ki,
      article: row.t.article ?? null,
      articleSources: row.t.articleSources ?? null,
      character: row.c
        ? {
            id: row.c.id,
            slug: formatCharacterSlug(row.c),
            name: row.c.name,
            image: row.c.image,
          }
        : null,
      voisines: voisines.map((v) => ({
        id: v.id,
        slug: formatTransformationSlug(v),
        name: v.name,
        image: v.image,
        // Une forme sans article n'a pas de page : le lien serait un 404.
        aArticle: !!v.article && v.article.trim().length > 50,
      })),
    };
  } catch (e) {
    console.error("[shenron] getShenronTransformation a échoué:", e);
    return null;
  }
}

export async function getShenronRace(
  slug: string,
): Promise<(DBRace & { characters: DBCharacter[]; homePlanet: DBPlanet | null }) | null> {
  try {
    const [r] = await db
      .select()
      .from(botRaces)
      .where(and(eq(botRaces.slug, slug), eq(botRaces.visible, true)))
      .limit(1);
    if (!r) return null;

    // Deux temps : la requête ramène les personnages dont la graphie brute est
    // candidate, puis `slugDeRace` trie — la désambiguïsation Kaïo/Kaïoshin se
    // joue sur le NOM du personnage (`Nucleico` étiquette les deux races), ce
    // qu'aucun `where` sur la seule colonne `race` ne peut faire.
    const rawRaces = graphiesDeRace(r.slug, r.name);
    const characters = (
      await db
        .select()
        .from(botCharacters)
        .where(and(inArray(botCharacters.race, rawRaces), eq(botCharacters.visible, true)))
    )
      .filter((c) => slugDeRace(c.race, c.name) === r.slug)
      .map(mapCharacter);

    let homePlanet: DBPlanet | null = null;
    if (r.homePlanetId) {
      const [p] = await db
        .select()
        .from(botPlanets)
        .where(and(eq(botPlanets.id, r.homePlanetId), eq(botPlanets.visible, true)))
        .limit(1);
      if (p) {
        homePlanet = mapPlanet(p);
      }
    }

    return { ...(r as DBRace), characters, homePlanet };
  } catch (e) {
    console.error("[shenron] getShenronRace a échoué:", e);
    return null;
  }
}

export async function getShenronPlanet(
  idOrSlug: number | string,
): Promise<(DBPlanet & { characters: DBCharacter[] }) | null> {
  try {
    let id: number | null = null;
    if (typeof idOrSlug === "number") {
      id = idOrSlug;
    } else {
      const resolved = resolvePlanetParam(idOrSlug);
      if (resolved.id !== null) {
        id = resolved.id;
      }
    }

    let p: PlanetRow | undefined;
    if (id !== null) {
      [p] = await db
        .select()
        .from(botPlanets)
        .where(and(eq(botPlanets.id, id), eq(botPlanets.visible, true)))
        .limit(1);
    } else if (typeof idOrSlug === "string") {
      const all = await db.select().from(botPlanets).where(eq(botPlanets.visible, true));
      p = all.find((planet) => formatPlanetSlug(planet) === idOrSlug);
      if (p) id = p.id;
    }

    if (!p || id === null) return null;
    const characters = (
      await db
        .select()
        .from(botCharacters)
        .where(and(eq(botCharacters.originPlanetId, id), eq(botCharacters.visible, true)))
    ).map(mapCharacter);
    return { ...mapPlanet(p), characters };
  } catch (e) {
    console.error("[shenron] getShenronPlanet a échoué:", e);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Runtime du bot (XP/zeni/shop/personas live) — reste sur l'API REST : ces
// données changent en continu et n'ont pas de sens à miroiter (le miroir a
// 30 min de retard, inacceptable pour un leaderboard).
// ─────────────────────────────────────────────────────────────────────────

export interface PersonaInfo {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  online: boolean;
  wsPing: number;
  intents: number;
  guildCount: number;
  commandCount: number;
}

export interface CommandInfo {
  name: string;
  description: string;
  type: number;
  options?: Array<{
    name: string;
    description?: string;
    type: number;
    required?: boolean;
  }>;
}

export interface ShenronStats {
  users: number;
  totalXp: number;
  totalZeni: number;
  achievementsUnlocked: number;
  shopItems: number;
  inventoryItems: number;
}

/**
 * Statistiques du bot.
 *
 * `revalidateSec` est un PARAMÈTRE parce que la fraîcheur utile dépend de la
 * page : sur `/stats` elle est le sujet, sur l'accueil elle est remplacée par
 * le suivi temps réel dès l'hydratation. Et en Next, le `revalidate` le plus
 * court d'une route l'emporte sur tous les autres — un `fetch` à 30 s ici
 * annulait silencieusement le `revalidate = 900` déclaré par la page d'accueil,
 * qui continuait donc à se régénérer toutes les 30 secondes.
 */
export async function getShenronStats(revalidateSec = 30): Promise<ShenronStats> {
  const fallback: ShenronStats = {
    users: 0,
    totalXp: 0,
    totalZeni: 0,
    achievementsUnlocked: 0,
    shopItems: 0,
    inventoryItems: 0,
  };
  try {
    const res = await fetch(`${SHENRON_API_URL}/api/public/stats`, {
      next: { revalidate: revalidateSec },
    });
    if (!res.ok) return fallback;
    return { ...fallback, ...(await res.json()) };
  } catch {
    return fallback;
  }
}

export async function getShenronPersonas(revalidateSec = 30): Promise<PersonaInfo[]> {
  try {
    const res = await fetch(`${SHENRON_API_URL}/api/public/personas`, {
      next: { revalidate: revalidateSec },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.personas || [];
  } catch {
    return [];
  }
}

export async function getShenronCommands(): Promise<Record<string, CommandInfo[]>> {
  try {
    const res = await fetch(`${SHENRON_API_URL}/api/public/commands`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return {};
    const data = await res.json();
    return data.commands || {};
  } catch {
    return {};
  }
}
