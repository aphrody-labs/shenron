import "server-only";
import { and, asc, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { slugify } from "@aphrody/shenron-config/slug";
import { escapeLike } from "@aphrody/shenron-db/repos/wiki";
import { db } from "@/lib/db";
import { tierlists, tierlistVotes, users, type TierlistItem, type TierlistTier } from "@/db/schema";
import {
  botCharacters,
  botCharacterVariants,
  botMovies,
  botSagas,
  botTechniques,
  botTransformations,
} from "@/db/bot-schema";
import { CHARACTER_DUPLICATE_REDIRECTS } from "@/lib/wiki-slugs";
import { normalizeSeriesLabel, resolveAllCharacterAffiliations } from "@/lib/tierlist-filter";
import { computeTierlistConsensus, type TierlistConsensusResult } from "@/lib/tierlist-consensus";
import {
  buildSagaVersionTierlistPool,
  buildTransformationTierlistPool,
} from "@/lib/character-tierlist-pools";
import { resolveCharacterSagaVisual } from "@/lib/character-manga-panels";

export type { TierlistItem, TierlistTier };

/**
 * Tierlists communautaires : un membre connecté range des « cartes » (images
 * fournies par le wiki) dans des tiers S/A/B/C/D, puis publie sa tierlist sur le
 * site (style forum). Le pool d'images vient d'un template (personnages, etc.) ;
 * la tierlist sauvegardée est un snapshot autonome (items figés en jsonb).
 */

export type TierlistTemplateSource =
  | "characters"
  | "variants"
  | "transformations"
  | "techniques"
  | "sagas"
  | "movies"
  | "none";

export interface TierlistTemplate {
  /** Stable id, stored on the tierlist (`templateKey`) and used in `?template=`. */
  key: string;
  /** Title and description: `tierlists.templates.<messageKey>.{title,description}`. */
  messageKey:
    | "characters"
    | "variants"
    | "transformations"
    | "techniques"
    | "sagas"
    | "movies"
    | "saiyans"
    | "allCharacters"
    | "blank";
  /** Source du pool d'images : personnages/variantes/transformations/techniques/sagas/films, ou `none`. */
  source: TierlistTemplateSource;
  /** Filtre optionnel sur la race (ex: Saiyans). */
  race?: RegExp;
  /** Nombre max d'items dans le pool (les plus canoniques d'abord). */
  limit?: number;
}

export const TIERLIST_TEMPLATES: TierlistTemplate[] = [
  {
    key: "personnages",
    messageKey: "characters",
    source: "characters",
  },
  {
    key: "personnages-variantes",
    messageKey: "variants",
    source: "variants",
  },
  {
    key: "transformations",
    messageKey: "transformations",
    source: "transformations",
  },
  {
    key: "techniques",
    messageKey: "techniques",
    source: "techniques",
  },
  {
    key: "sagas",
    messageKey: "sagas",
    source: "sagas",
  },
  {
    key: "films",
    messageKey: "movies",
    source: "movies",
  },
  {
    key: "saiyans",
    messageKey: "saiyans",
    source: "characters",
    race: /saiyan|saïen|saiyen|saïan/i,
  },
  {
    key: "personnages-all",
    messageKey: "allCharacters",
    source: "characters",
  },
  {
    key: "libre",
    messageKey: "blank",
    source: "none",
  },
];

/** Tiers par défaut d'une nouvelle tierlist (vides). */
const DEFAULT_TIERS: Array<{ label: string; color: string }> = [
  { label: "S", color: "#ff5252" },
  { label: "A", color: "#ff9800" },
  { label: "B", color: "#ffd54f" },
  { label: "C", color: "#66bb6a" },
  { label: "D", color: "#42a5f5" },
];

export function getTierlistTemplate(key: string): TierlistTemplate | undefined {
  return TIERLIST_TEMPLATES.find((t) => t.key === key);
}

/**
 * Range un personnage du wiki dans une catégorie française lisible à partir de
 * sa `race` (champ DB souvent en anglais/espagnol). Sert à regrouper le pool de
 * l'éditeur pour retrouver une carte rapidement (onglets de filtre).
 */
function categoryOf(race: string | null | undefined): string {
  const r = (race ?? "").toLowerCase();
  if (!r) return "Autres";
  if (r.includes("saiyan") || r.includes("saïen") || r.includes("saiyen") || r.includes("saïan")) {
    return "Saiyans";
  }
  if (r.includes("android") || r.includes("androïde") || r.includes("cyborg")) return "Androïdes";
  if (r.includes("namek")) return "Nameks";
  if (
    r.includes("frieza") ||
    r.includes("freezer") ||
    r.includes("freeza") ||
    r.includes("frost")
  ) {
    return "Race de Freezer";
  }
  if (r.includes("majin")) return "Majins";
  if (r.includes("angel") || r.includes("ange")) return "Anges";
  if (r.includes("nucleico") || r.includes("kaio") || r.includes("kaïo") || r.includes("shinjin")) {
    return "Kaïos & divinités";
  }
  if (r.includes("god") || r.includes("dieu") || r.includes("divin")) return "Dieux";
  if (r.includes("demon") || r.includes("démon") || r.includes("makai")) return "Démons";
  if (
    r.includes("human") ||
    r.includes("terrien") ||
    r.includes("humain") ||
    r.includes("earthling")
  ) {
    return "Humains";
  }
  if (r.includes("jiren")) return "Univers 11";
  return "Autres";
}

export function emptyTiers(): TierlistTier[] {
  return DEFAULT_TIERS.map((t, i) => ({
    id: `tier-${i}`,
    label: t.label,
    color: t.color,
    items: [],
  }));
}

/**
 * Charge l'intégralité des personnages canoniques visibles du wiki avec leurs
 * métadonnées enrichies (sagas, séries, race normalisée, affiliation, nom japonais)
 * pour alimenter les filtres et tris de l'éditeur de tierlist.
 */
async function loadEnrichedCharacterPool(opts?: {
  race?: RegExp;
  limit?: number;
}): Promise<TierlistItem[]> {
  try {
    const [charRows, sagaRows, variantRows] = await Promise.all([
      db
        .select({
          id: botCharacters.id,
          name: botCharacters.name,
          nameJa: botCharacters.nameJa,
          image: botCharacters.image,
          // Portrait HQ Xenoverse 2 (carré, cadré visage) — icône idéale de tier list ;
          // préféré à l'artwork plein cadre quand il existe.
          portrait: botCharacters.portraitXv2,
          race: botCharacters.race,
          affiliation: botCharacters.affiliation,
          debutSagaId: botCharacters.debutSagaId,
        })
        .from(botCharacters)
        .where(eq(botCharacters.visible, true))
        .orderBy(asc(botCharacters.id)),
      db
        .select({
          id: botSagas.id,
          name: botSagas.name,
          series: botSagas.series,
          orderIdx: botSagas.orderIdx,
        })
        .from(botSagas)
        .where(eq(botSagas.visible, true))
        .orderBy(asc(botSagas.orderIdx), asc(botSagas.id)),
      db
        .select({
          characterId: botCharacterVariants.characterId,
          sagaId: botCharacterVariants.sagaId,
          affiliation: botCharacterVariants.affiliation,
        })
        .from(botCharacterVariants),
    ]);

    const sagaById = new Map<number, { name: string; series: string | null; order: number }>();
    sagaRows.forEach((s, idx) => {
      sagaById.set(s.id, {
        name: s.name,
        series: normalizeSeriesLabel(s.series),
        order: s.orderIdx ?? idx,
      });
    });

    const variantsByChar = new Map<number, { sagaIds: Set<number>; affiliations: string[] }>();
    for (const v of variantRows) {
      let entry = variantsByChar.get(v.characterId);
      if (!entry) {
        entry = { sagaIds: new Set<number>(), affiliations: [] };
        variantsByChar.set(v.characterId, entry);
      }
      entry.sagaIds.add(v.sagaId);
      if (v.affiliation) entry.affiliations.push(v.affiliation);
    }

    const filtered = charRows
      .filter((c) => !CHARACTER_DUPLICATE_REDIRECTS[c.id])
      .filter((c) => (opts?.race ? !!c.race && opts.race.test(c.race) : true));

    // Mettre les personnages illustrés en tête tout en conservant 100 % du roster wiki.
    filtered.sort((a, b) => {
      const aHasImg = a.portrait || a.image ? 0 : 1;
      const bHasImg = b.portrait || b.image ? 0 : 1;
      if (aHasImg !== bHasImg) return aHasImg - bHasImg;
      return a.id - b.id;
    });

    const sliced = opts?.limit ? filtered.slice(0, opts.limit) : filtered;

    return sliced.map((c) => {
      const variantInfo = variantsByChar.get(c.id);
      const sagaIds = new Set<number>();
      if (c.debutSagaId) sagaIds.add(c.debutSagaId);
      if (variantInfo) {
        for (const sid of variantInfo.sagaIds) sagaIds.add(sid);
      }

      const matchedSagas = [...sagaIds]
        .map((sid) => sagaById.get(sid))
        .filter((s): s is { name: string; series: string | null; order: number } => !!s)
        .toSorted((a, b) => a.order - b.order);

      const sagas: string[] = [];
      const seriesSet = new Set<string>();
      for (const s of matchedSagas) {
        if (!sagas.includes(s.name)) sagas.push(s.name);
        if (s.series) seriesSet.add(s.series);
      }

      const affiliations = resolveAllCharacterAffiliations({
        name: c.name,
        race: c.race,
        affiliation: c.affiliation,
        variantAffiliations: variantInfo?.affiliations,
        sagas,
      });

      const primaryImage = c.image || c.portrait || null;
      const fallbackImage = c.image && c.portrait && c.image !== c.portrait ? c.portrait : null;

      return {
        id: `char:${c.id}`,
        label: c.name,
        image: primaryImage,
        fallbackImage,
        category: categoryOf(c.race),
        sagas: sagas.length > 0 ? sagas : undefined,
        series: seriesSet.size > 0 ? [...seriesSet] : undefined,
        affiliation: affiliations[0] ?? null,
        affiliations: affiliations.length > 0 ? affiliations : undefined,
        nameJa: c.nameJa || null,
      };
    });
  } catch (e) {
    console.error("loadEnrichedCharacterPool failed:", e);
    return [];
  }
}

/** Charge les variantes par saga des personnages du wiki (ex. Goku Enfant, Goku Namek…). */
async function loadVariantsPool(): Promise<TierlistItem[]> {
  try {
    const [variantRows, charRows, sagaRows] = await Promise.all([
      db
        .select({
          id: botCharacterVariants.id,
          slug: botCharacterVariants.slug,
          characterId: botCharacterVariants.characterId,
          sagaId: botCharacterVariants.sagaId,
          label: botCharacterVariants.label,
          displayName: botCharacterVariants.displayName,
          form: botCharacterVariants.form,
          image: botCharacterVariants.image,
          affiliation: botCharacterVariants.affiliation,
        })
        .from(botCharacterVariants)
        .orderBy(asc(botCharacterVariants.characterId), asc(botCharacterVariants.id)),
      db
        .select({
          id: botCharacters.id,
          name: botCharacters.name,
          nameJa: botCharacters.nameJa,
          image: botCharacters.image,
          portrait: botCharacters.portraitXv2,
          race: botCharacters.race,
          affiliation: botCharacters.affiliation,
        })
        .from(botCharacters)
        .where(eq(botCharacters.visible, true)),
      db
        .select({
          id: botSagas.id,
          name: botSagas.name,
          series: botSagas.series,
          orderIdx: botSagas.orderIdx,
        })
        .from(botSagas)
        .where(eq(botSagas.visible, true)),
    ]);

    const charById = new Map(charRows.map((c) => [c.id, c]));
    const sagaById = new Map(sagaRows.map((s) => [s.id, s]));

    const dbItems = variantRows
      .filter((v) => !CHARACTER_DUPLICATE_REDIRECTS[v.characterId] && charById.has(v.characterId))
      .map((v) => {
        const c = charById.get(v.characterId)!;
        const s = sagaById.get(v.sagaId);
        const series = normalizeSeriesLabel(s?.series);
        const title = v.displayName?.trim() || `${c.name} (${v.label})`;
        const curated = resolveCharacterSagaVisual(v.slug, v.characterId, s?.name);
        const primaryImage = v.image || curated?.image || c.image || c.portrait || null;
        const fallbackImage =
          primaryImage !== (c.portrait || c.image) ? c.portrait || c.image || null : null;
        const affiliations = resolveAllCharacterAffiliations({
          name: c.name,
          race: c.race,
          affiliation: v.affiliation || c.affiliation,
          variantAffiliations: [v.affiliation, c.affiliation],
          sagas: s ? [s.name] : undefined,
        });
        return {
          id: `variant:${v.id}`,
          label: title.slice(0, 72),
          image: primaryImage,
          fallbackImage,
          category: categoryOf(c.race),
          sagas: s ? [s.name] : undefined,
          series: series ? [series] : undefined,
          affiliation: affiliations[0] ?? null,
          affiliations: affiliations.length > 0 ? affiliations : undefined,
          nameJa: c.nameJa || null,
        };
      });
    const existingLabels = new Set(dbItems.map((item) => item.label.toLowerCase()));
    const curatedSagas = buildSagaVersionTierlistPool(260).filter(
      (item) => !existingLabels.has(item.label.toLowerCase()),
    );
    return [...dbItems, ...curatedSagas];
  } catch (e) {
    console.error("loadVariantsPool failed:", e);
    return buildSagaVersionTierlistPool(260);
  }
}

/** Charge toutes les transformations visibles du wiki. */
async function loadTransformationsPool(): Promise<TierlistItem[]> {
  try {
    const [rows, chars] = await Promise.all([
      db
        .select({
          id: botTransformations.id,
          name: botTransformations.name,
          image: botTransformations.image,
          characterId: botTransformations.characterId,
        })
        .from(botTransformations)
        .where(eq(botTransformations.visible, true))
        .orderBy(asc(botTransformations.id)),
      db
        .select({
          id: botCharacters.id,
          name: botCharacters.name,
          race: botCharacters.race,
          image: botCharacters.image,
          portrait: botCharacters.portraitXv2,
        })
        .from(botCharacters)
        .where(eq(botCharacters.visible, true)),
    ]);
    const charById = new Map(chars.map((c) => [c.id, c]));
    const dbItems = rows.map((t) => {
      const c = t.characterId ? charById.get(t.characterId) : undefined;
      return {
        id: `transfo:${t.id}`,
        label: t.name,
        image: t.image || c?.image || c?.portrait || null,
        fallbackImage: t.image ? c?.portrait || c?.image || null : null,
        category: c ? categoryOf(c.race) : "Transformations",
      };
    });
    const existingLabels = new Set(dbItems.map((item) => item.label.toLowerCase()));
    const curatedForms = buildTransformationTierlistPool(180).filter(
      (item) => !existingLabels.has(item.label.toLowerCase()),
    );
    return [...dbItems, ...curatedForms];
  } catch (e) {
    console.error("loadTransformationsPool failed:", e);
    return buildTransformationTierlistPool(180);
  }
}

/** Charge les techniques visibles du wiki groupées par type. */
async function loadTechniquesPool(): Promise<TierlistItem[]> {
  try {
    const rows = await db
      .select({
        id: botTechniques.id,
        name: botTechniques.name,
        nameJa: botTechniques.nameJa,
        type: botTechniques.type,
        image: botTechniques.image,
      })
      .from(botTechniques)
      .where(eq(botTechniques.visible, true))
      .orderBy(asc(botTechniques.id));

    rows.sort((a, b) => {
      const aImg = a.image ? 0 : 1;
      const bImg = b.image ? 0 : 1;
      return aImg !== bImg ? aImg - bImg : a.id - b.id;
    });

    return rows.map((t) => ({
      id: `tech:${t.id}`,
      label: t.name,
      image: t.image || null,
      category: t.type?.trim() || "Techniques",
      nameJa: t.nameJa || null,
    }));
  } catch (e) {
    console.error("loadTechniquesPool failed:", e);
    return [];
  }
}

/** Charge toutes les sagas & arcs visibles du wiki groupés par série. */
async function loadSagasPool(): Promise<TierlistItem[]> {
  try {
    const rows = await db
      .select({
        id: botSagas.id,
        name: botSagas.name,
        nameJa: botSagas.nameJa,
        series: botSagas.series,
        image: botSagas.image,
        orderIdx: botSagas.orderIdx,
      })
      .from(botSagas)
      .where(eq(botSagas.visible, true))
      .orderBy(asc(botSagas.orderIdx), asc(botSagas.id));

    return rows.map((s) => {
      const series = normalizeSeriesLabel(s.series) ?? "Autres";
      return {
        id: `saga:${s.id}`,
        label: s.name,
        image: s.image || null,
        category: series,
        series: [series],
        nameJa: s.nameJa || null,
      };
    });
  } catch (e) {
    console.error("loadSagasPool failed:", e);
    return [];
  }
}

/** Charge tous les films & OAV visibles du wiki. */
async function loadMoviesPool(): Promise<TierlistItem[]> {
  try {
    const rows = await db
      .select({
        id: botMovies.id,
        title: botMovies.title,
        titleJa: botMovies.titleJa,
        series: botMovies.series,
        poster: botMovies.poster,
        releaseDate: botMovies.releaseDate,
      })
      .from(botMovies)
      .where(eq(botMovies.visible, true))
      .orderBy(asc(botMovies.releaseDate), asc(botMovies.id));

    return rows.map((m) => {
      const series = normalizeSeriesLabel(m.series) ?? "Films & OAV";
      return {
        id: `movie:${m.id}`,
        label: m.title,
        image: m.poster || null,
        category: series,
        series: [series],
        nameJa: m.titleJa || null,
      };
    });
  } catch (e) {
    console.error("loadMoviesPool failed:", e);
    return [];
  }
}

/** Charge le pool complet d'un template depuis le wiki (PostgreSQL `bot.*`). */
export async function getTierlistPool(templateKey: string): Promise<TierlistItem[]> {
  const tpl = getTierlistTemplate(templateKey);
  if (!tpl || tpl.source === "none") return [];
  if (tpl.source === "variants") return loadVariantsPool();
  if (tpl.source === "transformations") return loadTransformationsPool();
  if (tpl.source === "techniques") return loadTechniquesPool();
  if (tpl.source === "sagas") return loadSagasPool();
  if (tpl.source === "movies") return loadMoviesPool();
  return loadEnrichedCharacterPool({ race: tpl.race, limit: tpl.limit });
}

export interface CreateTierlistInput {
  title: string;
  description?: string | null;
  templateKey?: string | null;
  tiers: TierlistTier[];
  authorId: string;
  /** Tier list officielle (créée par l'équipe). Défaut : false (communautaire). */
  official?: boolean;
  /** Épinglée / mise en avant. Défaut : false. */
  featured?: boolean;
  /** Visible publiquement. Défaut : true. */
  published?: boolean;
}

export async function createTierlist(input: CreateTierlistInput): Promise<{ slug: string }> {
  const base = slugify(input.title, 48) || "tierlist";
  const slug = `${base}-${crypto.randomUUID().slice(0, 6)}`;
  await db.insert(tierlists).values({
    slug,
    title: input.title.slice(0, 120),
    description: input.description?.slice(0, 500) ?? null,
    templateKey: input.templateKey ?? null,
    tiers: input.tiers,
    authorId: input.authorId,
    published: input.published ?? true,
    official: input.official ?? false,
    featured: input.featured ?? false,
  });
  return { slug };
}

/**
 * Pool complet des personnages du wiki, pour bâtir une tier list **officielle**
 * côté admin : pas de filtre de template, métadonnées saga/race/affiliation incluses.
 */
export async function getAdminCharacterPool(limit?: number): Promise<TierlistItem[]> {
  return loadEnrichedCharacterPool(limit ? { limit } : undefined);
}

export type TierlistGallerySort = "featured" | "recent" | "likes";

export async function listTierlists(limit = 60) {
  return db.query.tierlists.findMany({
    where: eq(tierlists.published, true),
    // Mise en avant : featured d'abord, puis officielles, puis les plus récentes.
    orderBy: [desc(tierlists.featured), desc(tierlists.official), desc(tierlists.createdAt)],
    with: { author: true },
    limit,
  });
}

/**
 * Liste filtrable et triable des tierlists publiées pour la galerie `/tierlists`.
 */
export async function listTierlistsGallery(
  opts: {
    sort?: TierlistGallerySort;
    template?: string | null;
    q?: string | null;
    limit?: number;
  } = {},
) {
  const sort = opts.sort ?? "featured";
  const limit = Math.min(120, Math.max(1, opts.limit ?? 60));
  const conds = [eq(tierlists.published, true)];

  if (opts.template && opts.template !== "all") {
    if (opts.template === "personnages") {
      conds.push(inArray(tierlists.templateKey, ["personnages", "personnages-all"]));
    } else if (opts.template === "official") {
      conds.push(eq(tierlists.official, true));
    } else {
      conds.push(eq(tierlists.templateKey, opts.template));
    }
  }
  const q = opts.q?.trim();
  if (q) {
    conds.push(ilike(tierlists.title, `%${escapeLike(q)}%`));
  }

  const orderBy =
    sort === "recent"
      ? [desc(tierlists.createdAt)]
      : [desc(tierlists.featured), desc(tierlists.official), desc(tierlists.createdAt)];

  const lists = await db.query.tierlists.findMany({
    where: and(...conds),
    orderBy,
    with: { author: true },
    limit,
  });

  const likeCounts = await getLikeCountsFor(lists.map((l) => l.id));
  if (sort === "likes") {
    lists.sort(
      (a, b) =>
        (likeCounts[b.id] ?? 0) - (likeCounts[a.id] ?? 0) ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }
  return { lists, likeCounts };
}

/**
 * Calcule le consensus communautaire DBFR sur toutes les tierlists publiées
 * d'un template donné (ou sur l'ensemble des tierlists personnages par défaut).
 */
export async function getCommunityConsensus(
  templateKey = "personnages",
): Promise<TierlistConsensusResult> {
  const keys = templateKey === "personnages" ? ["personnages", "personnages-all"] : [templateKey];
  const lists = await db
    .select({ tiers: tierlists.tiers })
    .from(tierlists)
    .where(and(eq(tierlists.published, true), inArray(tierlists.templateKey, keys)))
    .orderBy(desc(tierlists.createdAt))
    .limit(200);
  return computeTierlistConsensus(lists);
}

export interface CharacterTierlistStanding {
  tierLabel: string;
  tierColor: string;
  votes: number;
  sPercent: number;
  totalLists: number;
  featuredLists: Array<{ slug: string; title: string }>;
}

/**
 * Calcule le rang Consensus DBFR d'un personnage précis (`char:<id>`) à partir
 * des tierlists publiées, avec les liens vers les tierlists qui le classent.
 */
export async function getCharacterTierlistStanding(
  characterId: number,
): Promise<CharacterTierlistStanding | null> {
  try {
    const lists = await db
      .select({
        slug: tierlists.slug,
        title: tierlists.title,
        tiers: tierlists.tiers,
      })
      .from(tierlists)
      .where(
        and(
          eq(tierlists.published, true),
          inArray(tierlists.templateKey, ["personnages", "personnages-all", "saiyans"]),
        ),
      )
      .orderBy(desc(tierlists.featured), desc(tierlists.createdAt))
      .limit(200);

    const targetId = `char:${characterId}`;
    const matchingLists = lists.filter((l) =>
      l.tiers.some((tier) => tier.items.some((item) => item.id === targetId)),
    );
    if (matchingLists.length === 0) return null;

    const consensus = computeTierlistConsensus(matchingLists);
    const matchedTier = consensus.tiers.find((tier) =>
      tier.items.some((item) => item.id === targetId),
    );
    if (!matchedTier) return null;

    let sVotes = 0;
    for (const l of matchingLists) {
      if (l.tiers[0]?.items.some((item) => item.id === targetId)) sVotes += 1;
    }

    return {
      tierLabel: matchedTier.label,
      tierColor: matchedTier.color,
      votes: matchingLists.length,
      sPercent: Math.round((sVotes / matchingLists.length) * 100),
      totalLists: lists.length,
      featuredLists: matchingLists.slice(0, 3).map((l) => ({ slug: l.slug, title: l.title })),
    };
  } catch (e) {
    console.error("getCharacterTierlistStanding failed:", e);
    return null;
  }
}

/** Charge une tierlist par slug pour son auteur (ou un admin), y compris si masquée. */
export async function getTierlistBySlugForEditor(slug: string, authorId: string, isAdmin: boolean) {
  const tl = await db.query.tierlists.findFirst({
    where: eq(tierlists.slug, slug),
    with: { author: true },
  });
  if (!tl) return null;
  if (!isAdmin && tl.authorId !== authorId) return null;
  return tl;
}

/** Met à jour une tierlist appartenant à l'auteur (ou par un admin). */
export async function updateTierlistOwned(
  id: string,
  authorId: string,
  isAdmin: boolean,
  patch: { title: string; description?: string | null; tiers: TierlistTier[] },
): Promise<{ slug: string } | null> {
  const where = isAdmin
    ? eq(tierlists.id, id)
    : and(eq(tierlists.id, id), eq(tierlists.authorId, authorId));
  const [updated] = await db
    .update(tierlists)
    .set({
      title: patch.title.slice(0, 120),
      description: patch.description ? patch.description.slice(0, 500) : null,
      tiers: patch.tiers,
      updatedAt: new Date(),
    })
    .where(where)
    .returning({ slug: tierlists.slug });
  return updated ?? null;
}

export async function getTierlistBySlug(slug: string) {
  return db.query.tierlists.findFirst({
    where: and(eq(tierlists.slug, slug), eq(tierlists.published, true)),
    with: { author: true },
  });
}

export async function listTierlistsByAuthor(authorId: string, limit = 30) {
  return db.query.tierlists.findMany({
    where: eq(tierlists.authorId, authorId),
    orderBy: desc(tierlists.createdAt),
    with: { author: true },
    limit,
  });
}

/**
 * Tierlists publiées par un membre identifié par son `discordId`, avec le
 * compteur de likes pour affichage direct sur `/profile/[id]`.
 */
export async function listPublicTierlistsByDiscordId(discordId: string, limit = 12) {
  const [member] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.discordId, discordId))
    .limit(1);
  if (!member) {
    return { lists: [], likeCounts: {} as Record<string, number>, totalCount: 0 };
  }

  const [lists, countRows] = await Promise.all([
    db.query.tierlists.findMany({
      where: and(eq(tierlists.authorId, member.id), eq(tierlists.published, true)),
      orderBy: [desc(tierlists.featured), desc(tierlists.createdAt)],
      limit,
    }),
    db
      .select({ c: sql<number>`count(*)::int` })
      .from(tierlists)
      .where(and(eq(tierlists.authorId, member.id), eq(tierlists.published, true))),
  ]);

  const likeCounts = await getLikeCountsFor(lists.map((l) => l.id));
  return {
    lists,
    likeCounts,
    totalCount: Number(countRows[0]?.c ?? lists.length),
  };
}

// ── Likes ───────────────────────────────────────────────────────────────────

async function countTierlistLikes(tierlistId: string): Promise<number> {
  const [r] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(tierlistVotes)
    .where(eq(tierlistVotes.tierlistId, tierlistId));
  return Number(r?.c ?? 0);
}

/** Toggle le like d'un user sur une tierlist. Throw si la tierlist n'existe pas (FK). */
export async function toggleTierlistLike(
  tierlistId: string,
  userId: string,
): Promise<{ liked: boolean; count: number }> {
  const del = await db
    .delete(tierlistVotes)
    .where(and(eq(tierlistVotes.tierlistId, tierlistId), eq(tierlistVotes.userId, userId)))
    .returning({ id: tierlistVotes.id });
  let liked: boolean;
  if (del.length > 0) {
    liked = false;
  } else {
    await db.insert(tierlistVotes).values({ tierlistId, userId }).onConflictDoNothing();
    liked = true;
  }
  return { liked, count: await countTierlistLikes(tierlistId) };
}

export async function getTierlistLikeState(
  tierlistId: string,
  userId: string | null,
): Promise<{ liked: boolean; count: number }> {
  const count = await countTierlistLikes(tierlistId);
  if (!userId) return { liked: false, count };
  const [r] = await db
    .select({ id: tierlistVotes.id })
    .from(tierlistVotes)
    .where(and(eq(tierlistVotes.tierlistId, tierlistId), eq(tierlistVotes.userId, userId)))
    .limit(1);
  return { liked: !!r, count };
}

/** Compte de likes pour un lot d'ids (index). */
export async function getLikeCountsFor(ids: string[]): Promise<Record<string, number>> {
  if (ids.length === 0) return {};
  const rows = await db
    .select({ id: tierlistVotes.tierlistId, c: sql<number>`count(*)::int` })
    .from(tierlistVotes)
    .where(inArray(tierlistVotes.tierlistId, ids))
    .groupBy(tierlistVotes.tierlistId);
  const map: Record<string, number> = {};
  for (const r of rows) map[r.id] = Number(r.c);
  return map;
}

/**
 * Supprime une tierlist. Autorisé seulement à son auteur (ou à un admin).
 * Retourne `true` si une ligne a été supprimée.
 */
export async function deleteTierlistOwned(
  id: string,
  authorId: string,
  isAdmin: boolean,
): Promise<boolean> {
  const where = isAdmin
    ? eq(tierlists.id, id)
    : and(eq(tierlists.id, id), eq(tierlists.authorId, authorId));
  const res = await db.delete(tierlists).where(where).returning({ id: tierlists.id });
  return res.length > 0;
}

// ── Administration (modération + curation) ───────────────────────────────────

export type TierlistAdminFilter = "all" | "official" | "community" | "featured" | "hidden";

export interface AdminTierlistRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  templateKey: string | null;
  published: boolean;
  official: boolean;
  featured: boolean;
  itemCount: number;
  likeCount: number;
  authorName: string | null;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Liste TOUTES les tierlists (publiées ou masquées) pour la modération admin,
 * avec auteur, nombre de cartes et likes. Filtre + recherche par titre.
 */
export async function listAllTierlistsAdmin(
  opts: { q?: string; filter?: TierlistAdminFilter; limit?: number; offset?: number } = {},
): Promise<{ rows: AdminTierlistRow[]; total: number }> {
  const limit = Math.min(200, Math.max(1, opts.limit ?? 100));
  const offset = Math.max(0, opts.offset ?? 0);
  const filter = opts.filter ?? "all";
  const q = opts.q?.trim();

  const conds = [];
  if (filter === "official") conds.push(eq(tierlists.official, true));
  else if (filter === "community") conds.push(eq(tierlists.official, false));
  else if (filter === "featured") conds.push(eq(tierlists.featured, true));
  else if (filter === "hidden") conds.push(eq(tierlists.published, false));
  if (q) conds.push(ilike(tierlists.title, `%${escapeLike(q)}%`));
  const where = conds.length ? and(...conds) : undefined;

  const lists = await db.query.tierlists.findMany({
    where,
    orderBy: [desc(tierlists.official), desc(tierlists.featured), desc(tierlists.createdAt)],
    with: { author: true },
    limit,
    offset,
  });

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(tierlists)
    .where(where);

  const likeCounts = await getLikeCountsFor(lists.map((l) => l.id));

  const rows: AdminTierlistRow[] = lists.map((l) => ({
    id: l.id,
    slug: l.slug,
    title: l.title,
    description: l.description,
    templateKey: l.templateKey,
    published: l.published,
    official: l.official,
    featured: l.featured,
    itemCount: l.tiers.reduce((n, t) => n + t.items.length, 0),
    likeCount: likeCounts[l.id] ?? 0,
    authorName: l.author?.username ?? null,
    authorId: l.authorId,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  }));

  return { rows, total: Number(countRow?.total ?? 0) };
}

/** Charge une tierlist par id pour l'éditeur admin (tout état, publié ou non). */
export async function getTierlistForAdmin(id: string) {
  return db.query.tierlists.findFirst({
    where: eq(tierlists.id, id),
    with: { author: true },
  });
}

export interface UpdateTierlistAdminInput {
  title?: string;
  description?: string | null;
  tiers?: TierlistTier[];
  published?: boolean;
  official?: boolean;
  featured?: boolean;
}

/** Met à jour une tierlist (admin, sans contrainte d'auteur). Retourne true si modifiée. */
export async function updateTierlistAdmin(
  id: string,
  patch: UpdateTierlistAdminInput,
): Promise<boolean> {
  const set: Partial<typeof tierlists.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = patch.title.slice(0, 120);
  if (patch.description !== undefined)
    set.description = patch.description ? patch.description.slice(0, 500) : null;
  if (patch.tiers !== undefined) set.tiers = patch.tiers;
  if (patch.published !== undefined) set.published = patch.published;
  if (patch.official !== undefined) set.official = patch.official;
  if (patch.featured !== undefined) set.featured = patch.featured;
  const res = await db
    .update(tierlists)
    .set(set)
    .where(eq(tierlists.id, id))
    .returning({ id: tierlists.id });
  return res.length > 0;
}

/** Suppression admin (sans contrainte d'auteur). Retourne true si supprimée. */
export async function deleteTierlistAdmin(id: string): Promise<boolean> {
  const res = await db
    .delete(tierlists)
    .where(eq(tierlists.id, id))
    .returning({ id: tierlists.id });
  return res.length > 0;
}
