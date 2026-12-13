// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  botCharacters,
  botCharacterVariants,
  botCharacterVariantTechniqueUses,
  botSagas,
  botTechniques,
} from "@/db/bot-schema";
import { escapeLike } from "@aphrody/shenron-db/repos/wiki";
import { foldText } from "@aphrody/shenron-config/slug";
import {
  buildTechniqueSearchTerms,
  deduplicateDatabookExcerpts,
  extractDatabookTechniqueExcerpts,
  resolveTechniqueDossierProfile,
  type DatabookTechniqueExcerpt,
  type RelatedTechniqueLink,
  type TechniqueAnimeMention,
  type TechniqueDossierProfile,
  type TechniqueVariantUse,
} from "@/lib/technique-citations";

export interface TechniqueDossierData {
  profile: TechniqueDossierProfile | null;
  databookExcerpts: DatabookTechniqueExcerpt[];
  variantUses: TechniqueVariantUse[];
  animeMentions: TechniqueAnimeMention[];
  relatedTechniques: RelatedTechniqueLink[];
}

type RawDatabookPlateRow = {
  databook_id: number;
  databook_title: string;
  databook_category: string | null;
  page_number: number;
  verified: boolean | null;
  page_image: string | null;
  page_text: string | null;
  page_text_fr: string | null;
};

type RawEpisodeMentionRow = {
  id: number;
  series: string;
  number_in_series: number | null;
  title: string | null;
  synopsis_fr: string | null;
  synopsis: string | null;
};

function makeCharacterSlug(char: { id: number; name: string; nameRomaji: string | null }): string {
  const base = foldText(char.nameRomaji || char.name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base ? `${base}-${char.id}` : String(char.id);
}

function pickFamilyRoot(name: string): string | null {
  const folded = foldText(name);
  const ROOTS = [
    "kamehameha",
    "genkidama",
    "kaioken",
    "galick",
    "garric",
    "final flash",
    "big bang",
    "makankosappo",
    "masenko",
    "kienzan",
    "kikoho",
    "dodonpa",
    "dodompa",
    "taiyoken",
    "morsure du soleil",
    "loup",
    "image remanente",
    "teleportation",
    "mafuba",
    "supernova",
    "rayon mortel",
    "death beam",
    "fantomes kamikazes",
  ];
  for (const root of ROOTS) {
    if (folded.includes(root)) return root;
  }
  return null;
}

async function fetchDatabookExcerpts(
  terms: readonly string[],
): Promise<DatabookTechniqueExcerpt[]> {
  if (terms.length === 0) return [];
  try {
    const patterns = terms.map((t) => `%${escapeLike(t)}%`);
    const likeConditions = sql.join(
      patterns.map(
        (pat) =>
          sql`(coalesce(p->>'text', '') ILIKE ${pat} ESCAPE '\\' OR coalesce(p->>'text_fr', '') ILIKE ${pat} ESCAPE '\\')`,
      ),
      sql` OR `,
    );

    const rows = await db.execute<RawDatabookPlateRow>(sql`
      SELECT
        d.id AS databook_id,
        d.title AS databook_title,
        d.category AS databook_category,
        coalesce((p->>'number')::int, 1) AS page_number,
        coalesce((p->>'verified')::boolean, false) AS verified,
        p->>'image' AS page_image,
        p->>'text' AS page_text,
        p->>'text_fr' AS page_text_fr
      FROM bot.db_databooks d,
           jsonb_array_elements(
             CASE WHEN jsonb_typeof(d.pages) = 'array' THEN d.pages ELSE '[]'::jsonb END
           ) AS p
      WHERE d.visible = true
        AND (${likeConditions})
      ORDER BY
        CASE WHEN d.id IN (4, 19, 6) THEN 0 ELSE 1 END ASC,
        coalesce((p->>'verified')::boolean, false) DESC,
        d.id ASC,
        coalesce((p->>'number')::int, 1) ASC
      LIMIT 18
    `);

    const out: DatabookTechniqueExcerpt[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const excerpt = extractDatabookTechniqueExcerpts({
        databookId: Number(row.databook_id),
        databookTitle: row.databook_title,
        databookCategory: row.databook_category,
        pageNumber: Number(row.page_number),
        verified: Boolean(row.verified),
        image: row.page_image,
        text: row.page_text,
        textFr: row.page_text_fr,
        terms,
      });
      if (!excerpt || seen.has(excerpt.key)) continue;
      seen.add(excerpt.key);
      out.push(excerpt);
      if (out.length >= 10) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchVariantUses(techniqueId: number): Promise<TechniqueVariantUse[]> {
  try {
    const rows = await db
      .select({
        id: botCharacterVariantTechniqueUses.id,
        sourceType: botCharacterVariantTechniqueUses.sourceType,
        sourceLabel: botCharacterVariantTechniqueUses.sourceLabel,
        sourceUrl: botCharacterVariantTechniqueUses.sourceUrl,
        note: botCharacterVariantTechniqueUses.note,
        variantLabel: botCharacterVariants.label,
        variantSlug: botCharacterVariants.slug,
        characterId: botCharacters.id,
        characterName: botCharacters.name,
        characterRomaji: botCharacters.nameRomaji,
        sagaName: botSagas.name,
      })
      .from(botCharacterVariantTechniqueUses)
      .innerJoin(
        botCharacterVariants,
        eq(botCharacterVariantTechniqueUses.variantId, botCharacterVariants.id),
      )
      .innerJoin(botCharacters, eq(botCharacterVariants.characterId, botCharacters.id))
      .leftJoin(botSagas, eq(botCharacterVariants.sagaId, botSagas.id))
      .where(
        and(
          eq(botCharacterVariantTechniqueUses.techniqueId, techniqueId),
          eq(botCharacterVariantTechniqueUses.visible, true),
          eq(botCharacters.visible, true),
        ),
      )
      .orderBy(
        asc(botCharacterVariantTechniqueUses.sortOrder),
        asc(botCharacterVariantTechniqueUses.id),
      )
      .limit(24);

    return rows.map((r) => ({
      id: r.id,
      characterId: r.characterId,
      characterName: r.characterName,
      characterSlug: makeCharacterSlug({
        id: r.characterId,
        name: r.characterName,
        nameRomaji: r.characterRomaji,
      }),
      variantLabel: r.variantLabel,
      variantSlug: r.variantSlug,
      sagaName: r.sagaName ?? null,
      sourceType: r.sourceType,
      sourceLabel: r.sourceLabel,
      sourceUrl: r.sourceUrl ?? null,
      note: r.note ?? null,
    }));
  } catch {
    return [];
  }
}

async function fetchAnimeMentions(terms: readonly string[]): Promise<TechniqueAnimeMention[]> {
  // Filter out overly generic short terms to keep episode matches meaningful.
  const usefulTerms = terms.filter((t) => t.length >= 4);
  if (usefulTerms.length === 0) return [];
  try {
    const patterns = usefulTerms.slice(0, 4).map((t) => `%${escapeLike(t)}%`);
    const conds = sql.join(
      patterns.map(
        (pat) =>
          sql`(coalesce(title, '') ILIKE ${pat} ESCAPE '\\' OR coalesce(synopsis_fr, '') ILIKE ${pat} ESCAPE '\\' OR coalesce(synopsis, '') ILIKE ${pat} ESCAPE '\\')`,
      ),
      sql` OR `,
    );

    const rows = await db.execute<RawEpisodeMentionRow>(sql`
      SELECT id, series, number_in_series, title, synopsis_fr, synopsis
      FROM bot.db_episodes
      WHERE visible = true
        AND (${conds})
      ORDER BY id ASC
      LIMIT 8
    `);

    return rows.map((ep) => {
      const text = (ep.synopsis_fr || ep.synopsis || "").trim();
      const excerpt = text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text;
      return {
        episodeId: Number(ep.id),
        series: ep.series,
        numberInSeries: ep.number_in_series != null ? Number(ep.number_in_series) : null,
        title: ep.title ?? `Épisode ${ep.number_in_series ?? ep.id}`,
        excerpt,
        href: `/wiki/episodes/${ep.id}`,
      };
    });
  } catch {
    return [];
  }
}

async function fetchRelatedTechniques(tech: {
  id: number;
  name: string;
  creatorId: number | null;
}): Promise<RelatedTechniqueLink[]> {
  try {
    const familyRoot = pickFamilyRoot(tech.name);
    const results: RelatedTechniqueLink[] = [];
    const seen = new Set<number>([tech.id]);

    if (familyRoot) {
      const pat = `%${escapeLike(familyRoot)}%`;
      const familyRows = await db.execute<{
        id: number;
        slug: string;
        name: string;
        name_ja: string | null;
        type: string | null;
      }>(sql`
        SELECT id, slug, name, name_ja, type
        FROM bot.db_techniques
        WHERE visible = true
          AND id <> ${tech.id}
          AND name ILIKE ${pat} ESCAPE '\\'
        ORDER BY length(coalesce(article, '')) DESC, id ASC
        LIMIT 8
      `);
      for (const r of familyRows) {
        const id = Number(r.id);
        if (seen.has(id)) continue;
        seen.add(id);
        results.push({
          id,
          slug: r.slug,
          name: r.name,
          nameJa: r.name_ja,
          type: r.type,
          relation: "family",
        });
      }
    }

    if (tech.creatorId != null && results.length < 10) {
      const creatorRows = await db
        .select({
          id: botTechniques.id,
          slug: botTechniques.slug,
          name: botTechniques.name,
          nameJa: botTechniques.nameJa,
          type: botTechniques.type,
        })
        .from(botTechniques)
        .where(
          and(
            eq(botTechniques.visible, true),
            eq(botTechniques.creatorId, tech.creatorId),
            ne(botTechniques.id, tech.id),
          ),
        )
        .limit(8);

      for (const r of creatorRows) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        results.push({
          id: r.id,
          slug: r.slug,
          name: r.name,
          nameJa: r.nameJa ?? null,
          type: r.type ?? null,
          relation: "creator",
        });
        if (results.length >= 12) break;
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Loads the complete enrichment dossier for a technique detail page:
 * curated primary citations, dynamic databook plate excerpts across the entire
 * databook corpus, cited character-variant usages, anime episode mentions,
 * and related family/creator techniques.
 */
export async function getTechniqueDossier(tech: {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  nameRomaji?: string | null;
  creatorId: number | null;
}): Promise<TechniqueDossierData> {
  const profile = resolveTechniqueDossierProfile(tech);
  const searchTerms = buildTechniqueSearchTerms(tech, profile);

  const [rawDatabookExcerpts, variantUses, animeMentions, relatedTechniques] = await Promise.all([
    fetchDatabookExcerpts(searchTerms),
    fetchVariantUses(tech.id),
    fetchAnimeMentions(searchTerms),
    fetchRelatedTechniques({ id: tech.id, name: tech.name, creatorId: tech.creatorId }),
  ]);

  const databookExcerpts = deduplicateDatabookExcerpts(
    rawDatabookExcerpts,
    profile?.citations ?? [],
    profile?.variantGuideQuotes ?? [],
  );

  return {
    profile,
    databookExcerpts,
    variantUses,
    animeMentions,
    relatedTechniques,
  };
}
