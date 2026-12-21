import "server-only";

import { and, asc, count, desc, eq, gt, ilike, inArray, or, sql } from "drizzle-orm";
import { cache } from "react";
import { compareCardSetsChronologically } from "@/components/wiki/card-catalog-theme";
import { db, schema } from "@/lib/db";

export const CARD_CATALOG_ADMIN_PAGE_SIZE = 50;

const publishedCatalogWhere = and(
  eq(schema.cardCatalogCards.status, "published"),
  eq(schema.cardCatalogSets.status, "published"),
  eq(schema.cardCatalogSeries.status, "published"),
);

type CachedCardCatalogFacets = {
  expiresAt: number;
  series: Array<{ id: string; name: string; count: number }>;
  allSets: Array<{ id: string; name: string; seriesId: string }>;
  rarities: string[];
  languages: string[];
  regions: string[];
  years: string[];
  catalogTotal: number;
};

const FACETS_TTL_MS = 60_000;
let cachedFacets: CachedCardCatalogFacets | null = null;

export const getPublishedCardCount = cache(async (): Promise<number> => {
  if (cachedFacets && cachedFacets.expiresAt > Date.now()) {
    return cachedFacets.catalogTotal;
  }
  const [row] = await db
    .select({ value: count() })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(publishedCatalogWhere);
  return Number(row?.value ?? 0);
});

/** One illustrated public card for the portal; never ship the full catalogue to select artwork. */
export const getPublishedCardArtwork = cache(async () => {
  const [row] = await db
    .select({
      id: schema.cardCatalogCards.id,
      title: schema.cardCatalogCards.name,
      image: schema.cardCatalogCards.frontImageUrl,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(
      and(
        publishedCatalogWhere,
        sql`nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is not null`,
      ),
    )
    .orderBy(asc(schema.cardCatalogCards.cardNumber), asc(schema.cardCatalogCards.id))
    .limit(1);
  return row;
});

/** Cards per page: multiple of 7 so the 7-column desktop grid has complete rows. */
export const CARD_CATALOG_PAGE_SIZE = 49;

export type CardCatalogSort = "default" | "setOrder" | "newest" | "number" | "name";
export type CardCatalogEra = "vintage" | "2000s" | "arcade" | "modern";
export type CardCatalogRarityGroup = "prism" | "ultra" | "super" | "rare" | "promo";

export async function getPublicCardCatalog(
  filters: {
    page?: number;
    search?: string;
    seriesId?: string;
    setId?: string;
    rarity?: string;
    rarityGroup?: CardCatalogRarityGroup;
    language?: string;
    region?: string;
    year?: string;
    era?: CardCatalogEra;
    hasImage?: boolean;
    hasBack?: boolean;
    hasPrice?: boolean;
    sort?: CardCatalogSort;
    skipFacets?: boolean;
  } = {},
) {
  const conditions = [publishedCatalogWhere];
  if (filters.seriesId) conditions.push(eq(schema.cardCatalogSeries.id, filters.seriesId));
  if (filters.setId) conditions.push(eq(schema.cardCatalogSets.id, filters.setId));
  if (filters.rarity) conditions.push(eq(schema.cardCatalogCards.rarity, filters.rarity));
  if (filters.rarityGroup === "prism") {
    conditions.push(
      sql`upper(coalesce(${schema.cardCatalogCards.rarity}, '')) ~ '^(LR|SEC|SCR|GDR|PRISM|HOLO|GOLD|L$)'`,
    );
  } else if (filters.rarityGroup === "ultra") {
    conditions.push(
      sql`upper(coalesce(${schema.cardCatalogCards.rarity}, '')) ~ '^(UR|GOD|MR|DR|M$)'`,
    );
  } else if (filters.rarityGroup === "super") {
    conditions.push(sql`upper(coalesce(${schema.cardCatalogCards.rarity}, '')) ~ '^(SR|SP|CP)'`);
  } else if (filters.rarityGroup === "rare") {
    conditions.push(sql`upper(coalesce(${schema.cardCatalogCards.rarity}, '')) ~ '^(R|UC|RARE)'`);
  } else if (filters.rarityGroup === "promo") {
    conditions.push(sql`upper(coalesce(${schema.cardCatalogCards.rarity}, '')) ~ '^(PR|PROMO|P$)'`);
  }
  if (filters.language) conditions.push(eq(schema.cardCatalogCards.language, filters.language));
  if (filters.region) conditions.push(eq(schema.cardCatalogCards.region, filters.region));
  const cleanYear = filters.year?.trim();
  if (cleanYear && /^\d{4}$/.test(cleanYear)) {
    conditions.push(
      sql`to_char(COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate}), 'YYYY') = ${cleanYear}`,
    );
  }
  if (filters.era === "vintage") {
    conditions.push(
      sql`EXTRACT(YEAR FROM COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate})) BETWEEN 1988 AND 1999`,
    );
  } else if (filters.era === "2000s") {
    conditions.push(
      sql`EXTRACT(YEAR FROM COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate})) BETWEEN 2000 AND 2009`,
    );
  } else if (filters.era === "arcade") {
    conditions.push(
      sql`EXTRACT(YEAR FROM COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate})) BETWEEN 2010 AND 2023`,
    );
  } else if (filters.era === "modern") {
    conditions.push(
      sql`EXTRACT(YEAR FROM COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate})) >= 2024`,
    );
  }
  if (filters.hasImage) {
    conditions.push(sql`nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is not null`);
  }
  if (filters.hasBack) {
    conditions.push(sql`nullif(btrim(${schema.cardCatalogCards.backImageUrl}), '') is not null`);
  }
  if (filters.hasPrice) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM ${schema.cardCatalogValuations} WHERE ${schema.cardCatalogValuations.cardId} = ${schema.cardCatalogCards.id})`,
    );
  }
  const term = filters.search?.trim().slice(0, 80);
  if (term) {
    const pattern = `%${term.replace(/[\\%_]/g, (part) => `\\${part}`)}%`;
    conditions.push(
      or(
        ilike(schema.cardCatalogCards.name, pattern),
        ilike(schema.cardCatalogCards.nameJa, pattern),
        ilike(schema.cardCatalogCards.nameFr, pattern),
        ilike(schema.cardCatalogCards.cardNumber, pattern),
        ilike(schema.cardCatalogCards.rarity, pattern),
        ilike(schema.cardCatalogSets.name, pattern),
        ilike(schema.cardCatalogSeries.name, pattern),
      )!,
    );
  }

  const [countRow] = await db
    .select({
      total: count(),
      illustrated: sql<number>`count(*) FILTER (WHERE nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is not null)`,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(...conditions));
  const total = Number(countRow?.total ?? 0);
  const illustratedTotal = Number(countRow?.illustrated ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / CARD_CATALOG_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.trunc(filters.page ?? 1) || 1), pageCount);

  const hasArtworkRank = sql`CASE WHEN nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is not null THEN 0 ELSE 1 END`;
  const numberPrefix = sql`regexp_replace(${schema.cardCatalogCards.cardNumber}, '[0-9]+.*$', '')`;
  const numberNumeric = sql`COALESCE(substring(${schema.cardCatalogCards.cardNumber} from '([0-9]+)')::integer, 999999)`;
  // Chronological era rank matching `getCardSetChronoKey` across all official eras.
  const setEraRank = sql`CASE
    WHEN ${schema.cardCatalogSets.name} ~* '^serie\\s*0\\b' THEN 0
    WHEN ${schema.cardCatalogSets.name} ~* '^partie\\s*[0-9]+' THEN 1
    WHEN ${schema.cardCatalogSets.name} ~* '^seal\\s+wafer\\s+original' THEN 12
    WHEN ${schema.cardCatalogSets.name} ~* 'limited\\s+metal' THEN 13
    WHEN ${schema.cardCatalogSets.name} ~* 'seal\\s+snack' THEN 14
    WHEN ${schema.cardCatalogSets.name} ~* 'itajaga' THEN 15
    WHEN ${schema.cardCatalogSets.name} ~* '(\\[|【)W[0-9]+' THEN 16
    WHEN ${schema.cardCatalogSets.name} ~ '(\\[|【)超[0-9]+' THEN 18
    WHEN ${schema.cardCatalogSets.name} ~* '40(th|周年)' THEN 19
    WHEN ${schema.cardCatalogSets.name} ~* 'promotional\\s+cards.*\\((pre-gm|gm|jm|gdm)\\)' THEN 50
    WHEN ${schema.cardCatalogSets.name} ~* '\\mGDM[0-9]+' THEN 40
    WHEN ${schema.cardCatalogSets.name} ~* '\\mJM[0-9]+' THEN 30
    WHEN ${schema.cardCatalogSets.name} ~* '\\mGM[0-9]+' THEN 20
    WHEN ${schema.cardCatalogSets.name} ~* '\\mSH[0-9]+' THEN 52
    WHEN ${schema.cardCatalogSets.name} ~* '\\mUM[0-9]+|universe\\s+mission' THEN 54
    WHEN ${schema.cardCatalogSets.name} ~* '\\mBM[0-9]+|big\\s+bang\\s+mission' THEN 56
    WHEN ${schema.cardCatalogSets.name} ~* '\\mUGM[0-9]+|ultra\\s+god\\s+mission' THEN 58
    WHEN ${schema.cardCatalogSets.name} ~* '\\mMM[0-9]+|meteor\\s+mission' THEN 60
    WHEN ${schema.cardCatalogSets.name} ~* '\\mFS[0-9]+' THEN 62
    WHEN ${schema.cardCatalogSets.name} ~* '\\mFB[0-9]+' THEN 64
    WHEN ${schema.cardCatalogSets.name} ~* '\\mSB[0-9]+' THEN 65
    WHEN ${schema.cardCatalogSets.name} ~* '\\mST[0-9]+' THEN 66
    WHEN ${schema.cardCatalogSets.name} ~* '\\mSDV[0-9]+' THEN 68
    WHEN ${schema.cardCatalogSets.name} ~* '\\mSD[0-9]+' THEN 70
    WHEN ${schema.cardCatalogSets.name} ~* '\\mBT[0-9]+' THEN 72
    WHEN ${schema.cardCatalogSets.name} ~* '\\mTB[0-9]+' THEN 73
    WHEN ${schema.cardCatalogSets.name} ~* '\\mEX[0-9]+' THEN 74
    WHEN ${schema.cardCatalogSets.name} ~* '\\mDB[0-9]+' THEN 75
    WHEN ${schema.cardCatalogSets.name} ~* '\\mUB[0-9]+' THEN 76
    WHEN ${schema.cardCatalogSets.name} ~* 'promotional\\s+cards|promo' THEN 85
    WHEN ${schema.cardCatalogSets.name} ~ '^第[0-9]+弾' OR ${schema.cardCatalogSets.name} ~* '\\mPart\\s*[0-9]+' THEN 10
    ELSE 90
  END`;
  const setNumberNumeric = sql`CASE
    WHEN ${schema.cardCatalogSets.name} ~* 'promotional\\s+cards.*\\(pre-gm\\)' THEN 1
    WHEN ${schema.cardCatalogSets.name} ~* 'promotional\\s+cards.*\\(gm\\)' THEN 2
    WHEN ${schema.cardCatalogSets.name} ~* 'promotional\\s+cards.*\\(jm\\)' THEN 3
    WHEN ${schema.cardCatalogSets.name} ~* 'promotional\\s+cards.*\\(gdm\\)' THEN 4
    ELSE COALESCE(substring(${schema.cardCatalogSets.name} from '([0-9]{1,6})')::integer, 999999)
  END`;
  const orderByClauses =
    filters.sort === "newest"
      ? [
          desc(
            sql`COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate}, DATE '0001-01-01')`,
          ),
          asc(hasArtworkRank),
          asc(schema.cardCatalogSeries.name),
          asc(setEraRank),
          asc(setNumberNumeric),
          asc(numberPrefix),
          asc(numberNumeric),
          asc(schema.cardCatalogCards.slug),
        ]
      : filters.sort === "name"
        ? [
            asc(
              sql`COALESCE(nullif(btrim(${schema.cardCatalogCards.nameFr}), ''), ${schema.cardCatalogCards.name})`,
            ),
            asc(schema.cardCatalogCards.slug),
          ]
        : filters.sort === "number"
          ? [
              asc(numberPrefix),
              asc(numberNumeric),
              asc(schema.cardCatalogCards.cardNumber),
              asc(schema.cardCatalogSeries.name),
              asc(schema.cardCatalogCards.slug),
            ]
          : filters.sort === "setOrder" || Boolean(filters.setId)
            ? [
                asc(schema.cardCatalogSeries.name),
                asc(setEraRank),
                asc(setNumberNumeric),
                asc(schema.cardCatalogSets.name),
                asc(numberPrefix),
                asc(numberNumeric),
                asc(schema.cardCatalogCards.cardNumber),
                asc(schema.cardCatalogCards.slug),
              ]
            : [
                asc(hasArtworkRank),
                asc(schema.cardCatalogSeries.name),
                asc(setEraRank),
                asc(setNumberNumeric),
                asc(schema.cardCatalogSets.name),
                asc(numberPrefix),
                asc(numberNumeric),
                asc(schema.cardCatalogCards.cardNumber),
                asc(schema.cardCatalogCards.slug),
              ];

  const rows = await db
    .select({
      card: schema.cardCatalogCards,
      set: schema.cardCatalogSets,
      series: schema.cardCatalogSeries,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(...conditions))
    .orderBy(...orderByClauses)
    .limit(CARD_CATALOG_PAGE_SIZE)
    .offset((page - 1) * CARD_CATALOG_PAGE_SIZE);

  const visibleRows = rows;
  const cardIds = visibleRows.map(({ card }) => card.id);
  const valuationRows = cardIds.length
    ? await db
        .select()
        .from(schema.cardCatalogValuations)
        .where(inArray(schema.cardCatalogValuations.cardId, cardIds))
        .orderBy(
          desc(schema.cardCatalogValuations.observedAt),
          desc(schema.cardCatalogValuations.createdAt),
        )
    : [];
  const latest = new Map<string, (typeof valuationRows)[number]>();
  for (const valuation of valuationRows) {
    if (!latest.has(valuation.cardId)) latest.set(valuation.cardId, valuation);
  }

  if (filters.skipFacets) {
    return {
      rows: visibleRows,
      latestValuations: latest,
      total,
      catalogTotal: cachedFacets?.catalogTotal ?? total,
      illustratedTotal,
      page,
      pageCount,
      series: [],
      sets: [],
      setCardNumbers: [],
      rarities: [],
      languages: [],
      regions: [],
      years: [],
    };
  }

  const facets = await getCardCatalogFacets();
  const activeSetNumbers = filters.setId
    ? await db
        .select({ cardNumber: schema.cardCatalogCards.cardNumber })
        .from(schema.cardCatalogCards)
        .innerJoin(
          schema.cardCatalogSets,
          eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id),
        )
        .innerJoin(
          schema.cardCatalogSeries,
          eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
        )
        .where(and(publishedCatalogWhere, eq(schema.cardCatalogSets.id, filters.setId)))
    : [];

  const filteredSets = filters.seriesId
    ? facets.allSets.filter((s) => s.seriesId === filters.seriesId)
    : facets.allSets;

  return {
    rows: visibleRows,
    latestValuations: latest,
    total,
    catalogTotal: facets.catalogTotal,
    illustratedTotal,
    page,
    pageCount,
    series: facets.series,
    sets: filteredSets,
    setCardNumbers: activeSetNumbers.map((row) => row.cardNumber),
    rarities: facets.rarities,
    languages: facets.languages,
    regions: facets.regions,
    years: facets.years,
  };
}

async function getCardCatalogFacets(): Promise<CachedCardCatalogFacets> {
  const now = Date.now();
  if (cachedFacets && cachedFacets.expiresAt > now) {
    return cachedFacets;
  }

  // Strictly sequential queries on Cloudflare Hyperdrive (never Promise.all on one pg.Client).
  const seriesRows = await db
    .select({
      id: schema.cardCatalogSeries.id,
      name: schema.cardCatalogSeries.name,
      count: count(),
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(publishedCatalogWhere)
    .groupBy(schema.cardCatalogSeries.id, schema.cardCatalogSeries.name)
    .orderBy(asc(schema.cardCatalogSeries.name));

  const rawSets = await db
    .selectDistinct({
      id: schema.cardCatalogSets.id,
      name: schema.cardCatalogSets.name,
      seriesId: schema.cardCatalogSets.seriesId,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(publishedCatalogWhere)
    .orderBy(asc(schema.cardCatalogSets.name));

  const rarityRows = await db
    .selectDistinct({ value: schema.cardCatalogCards.rarity })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(
      and(
        publishedCatalogWhere,
        sql`nullif(btrim(${schema.cardCatalogCards.rarity}), '') is not null`,
      ),
    )
    .orderBy(asc(schema.cardCatalogCards.rarity));

  const languageRows = await db
    .selectDistinct({ value: schema.cardCatalogCards.language })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(publishedCatalogWhere)
    .orderBy(asc(schema.cardCatalogCards.language));

  const regionRows = await db
    .selectDistinct({ value: schema.cardCatalogCards.region })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(publishedCatalogWhere)
    .orderBy(asc(schema.cardCatalogCards.region));

  const yearRows = await db
    .selectDistinct({
      value: sql<
        string | null
      >`to_char(COALESCE(${schema.cardCatalogCards.releaseDate}, ${schema.cardCatalogSets.releaseDate}), 'YYYY')`,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(publishedCatalogWhere);

  const series = seriesRows.map((item) => ({
    id: item.id,
    name: item.name,
    count: Number(item.count ?? 0),
  }));
  const seriesOrderById = new Map(series.map((item, idx) => [item.id, idx]));
  const allSets = [...rawSets].toSorted((a, b) => {
    const sa = seriesOrderById.get(a.seriesId) ?? 999;
    const sb = seriesOrderById.get(b.seriesId) ?? 999;
    if (sa !== sb) return sa - sb;
    return compareCardSetsChronologically(a, b);
  });
  const years = yearRows
    .map((row) => row.value)
    .filter((value): value is string => Boolean(value && /^\d{4}$/.test(value)))
    .toSorted((a, b) => b.localeCompare(a));
  const catalogTotal = series.reduce((acc, item) => acc + item.count, 0);

  cachedFacets = {
    expiresAt: now + FACETS_TTL_MS,
    series,
    allSets,
    rarities: rarityRows.map((row) => row.value).filter((value): value is string => Boolean(value)),
    languages: languageRows.map((row) => row.value),
    regions: regionRows.map((row) => row.value),
    years,
    catalogTotal,
  };
  return cachedFacets;
}

export async function searchPublicCardsQuick(
  query: string,
  options: { seriesId?: string; limit?: number } = {},
) {
  const term = query.trim().slice(0, 80);
  if (term.length < 1) return [];
  const limit = Math.min(Math.max(1, options.limit ?? 8), 16);
  const pattern = `%${term.replace(/[\\%_]/g, (part) => `\\${part}`)}%`;
  const conditions = [
    publishedCatalogWhere,
    or(
      ilike(schema.cardCatalogCards.cardNumber, pattern),
      ilike(schema.cardCatalogCards.name, pattern),
      ilike(schema.cardCatalogCards.nameFr, pattern),
      ilike(schema.cardCatalogCards.nameJa, pattern),
      ilike(schema.cardCatalogCards.rarity, pattern),
      ilike(schema.cardCatalogSets.name, pattern),
      ilike(schema.cardCatalogSeries.name, pattern),
    )!,
  ];
  if (options.seriesId) {
    conditions.push(eq(schema.cardCatalogSeries.id, options.seriesId));
  }
  const rows = await db
    .select({
      card: schema.cardCatalogCards,
      set: schema.cardCatalogSets,
      series: schema.cardCatalogSeries,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(...conditions))
    .orderBy(
      asc(
        sql`CASE WHEN lower(${schema.cardCatalogCards.cardNumber}) = lower(${term}) THEN 0 WHEN nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is not null THEN 1 ELSE 2 END`,
      ),
      asc(schema.cardCatalogSeries.name),
      asc(schema.cardCatalogCards.cardNumber),
    )
    .limit(limit);

  const cardIds = rows.map(({ card }) => card.id);
  const valuationRows = cardIds.length
    ? await db
        .select()
        .from(schema.cardCatalogValuations)
        .where(inArray(schema.cardCatalogValuations.cardId, cardIds))
        .orderBy(
          desc(schema.cardCatalogValuations.observedAt),
          desc(schema.cardCatalogValuations.createdAt),
        )
    : [];
  const latest = new Map<string, (typeof valuationRows)[number]>();
  for (const valuation of valuationRows) {
    if (!latest.has(valuation.cardId)) latest.set(valuation.cardId, valuation);
  }
  return rows.map((row) => ({ ...row, valuation: latest.get(row.card.id) ?? null }));
}

export async function getPublishedCardBySlug(slug: string) {
  const [row] = await db
    .select({
      card: schema.cardCatalogCards,
      set: schema.cardCatalogSets,
      series: schema.cardCatalogSeries,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(eq(schema.cardCatalogCards.slug, slug), publishedCatalogWhere))
    .limit(1);
  if (!row) return null;

  const baseSearchName = (row.card.nameFr ?? row.card.name ?? "")
    .replace(/^Carddass FR #[A-Za-z0-9-]+\s*\(.*\)$/i, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .trim();

  // Strictly sequential queries on Cloudflare Hyperdrive (never Promise.all on one pg.Client).
  const valuations = await db
    .select()
    .from(schema.cardCatalogValuations)
    .where(eq(schema.cardCatalogValuations.cardId, row.card.id))
    .orderBy(
      desc(schema.cardCatalogValuations.observedAt),
      desc(schema.cardCatalogValuations.createdAt),
    );
  const setCards = await db
    .select({
      id: schema.cardCatalogCards.id,
      slug: schema.cardCatalogCards.slug,
      name: schema.cardCatalogCards.name,
      nameFr: schema.cardCatalogCards.nameFr,
      nameJa: schema.cardCatalogCards.nameJa,
      cardNumber: schema.cardCatalogCards.cardNumber,
      rarity: schema.cardCatalogCards.rarity,
      language: schema.cardCatalogCards.language,
      region: schema.cardCatalogCards.region,
      frontImageUrl: schema.cardCatalogCards.frontImageUrl,
      frontImageWidth: schema.cardCatalogCards.frontImageWidth,
      frontImageHeight: schema.cardCatalogCards.frontImageHeight,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(eq(schema.cardCatalogCards.setId, row.set.id), publishedCatalogWhere))
    .orderBy(
      asc(sql`CASE WHEN ${schema.cardCatalogCards.cardNumber} ~ '^[0-9]+$' THEN 0 ELSE 1 END`),
      asc(
        sql`CASE WHEN ${schema.cardCatalogCards.cardNumber} ~ '^[0-9]+$' THEN lpad(${schema.cardCatalogCards.cardNumber}, 12, '0') ELSE ${schema.cardCatalogCards.cardNumber} END`,
      ),
      asc(schema.cardCatalogCards.slug),
    );
  const crossEditionCards =
    baseSearchName.length >= 3
      ? await db
          .select({
            id: schema.cardCatalogCards.id,
            slug: schema.cardCatalogCards.slug,
            name: schema.cardCatalogCards.name,
            nameFr: schema.cardCatalogCards.nameFr,
            nameJa: schema.cardCatalogCards.nameJa,
            cardNumber: schema.cardCatalogCards.cardNumber,
            rarity: schema.cardCatalogCards.rarity,
            region: schema.cardCatalogCards.region,
            frontImageUrl: schema.cardCatalogCards.frontImageUrl,
            seriesName: schema.cardCatalogSeries.name,
            setName: schema.cardCatalogSets.name,
          })
          .from(schema.cardCatalogCards)
          .innerJoin(
            schema.cardCatalogSets,
            eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id),
          )
          .innerJoin(
            schema.cardCatalogSeries,
            eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
          )
          .where(
            and(
              publishedCatalogWhere,
              sql`${schema.cardCatalogSeries.id} <> ${row.series.id}`,
              sql`nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is not null`,
              or(
                ilike(schema.cardCatalogCards.nameFr, baseSearchName),
                ilike(schema.cardCatalogCards.name, baseSearchName),
              )!,
            ),
          )
          .orderBy(asc(schema.cardCatalogSeries.name), asc(schema.cardCatalogCards.cardNumber))
          .limit(7)
      : [];

  const currentIndex = setCards.findIndex((item) => item.id === row.card.id);
  const previousCard = currentIndex > 0 ? (setCards[currentIndex - 1] ?? null) : null;
  const nextCard =
    currentIndex >= 0 && currentIndex < setCards.length - 1
      ? (setCards[currentIndex + 1] ?? null)
      : null;
  const start = Math.max(0, Math.min(currentIndex - 3, setCards.length - 7));
  const neighbors = setCards.slice(start, start + 7);

  return {
    ...row,
    valuations,
    setTotal: setCards.length,
    previousCard,
    nextCard,
    neighbors,
    crossEditionCards,
  };
}

export async function getCardCatalogAdminData(filters: { search?: string; after?: string } = {}) {
  const term = filters.search?.trim().slice(0, 80);
  const cardFilterConditions = [];
  if (term) {
    const pattern = `%${term.replace(/[\\%_]/g, (part) => `\\${part}`)}%`;
    cardFilterConditions.push(
      or(
        ilike(schema.cardCatalogCards.name, pattern),
        ilike(schema.cardCatalogCards.nameJa, pattern),
        ilike(schema.cardCatalogCards.nameFr, pattern),
        ilike(schema.cardCatalogCards.cardNumber, pattern),
        ilike(schema.cardCatalogSets.name, pattern),
        ilike(schema.cardCatalogSeries.name, pattern),
      )!,
    );
  }
  const cardConditions = [...cardFilterConditions];
  if (filters.after) cardConditions.push(gt(schema.cardCatalogCards.slug, filters.after));
  const series = await db
    .select()
    .from(schema.cardCatalogSeries)
    .orderBy(asc(schema.cardCatalogSeries.name));
  const sets = await db
    .select({
      set: schema.cardCatalogSets,
      seriesName: schema.cardCatalogSeries.name,
      seriesStatus: schema.cardCatalogSeries.status,
    })
    .from(schema.cardCatalogSets)
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .orderBy(asc(schema.cardCatalogSeries.name), asc(schema.cardCatalogSets.name));
  const cards = await db
    .select({
      card: schema.cardCatalogCards,
      setName: schema.cardCatalogSets.name,
      seriesName: schema.cardCatalogSeries.name,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(...cardConditions))
    .orderBy(asc(schema.cardCatalogCards.slug))
    .limit(CARD_CATALOG_ADMIN_PAGE_SIZE + 1);
  const cardCountRow = await db.select({ value: count() }).from(schema.cardCatalogCards);
  const filteredCardCountRow = await db
    .select({ value: count() })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(and(...cardFilterConditions));
  const hasMoreCards = cards.length > CARD_CATALOG_ADMIN_PAGE_SIZE;
  const visibleCards = hasMoreCards ? cards.slice(0, CARD_CATALOG_ADMIN_PAGE_SIZE) : cards;
  const cardIds = visibleCards.map((row) => row.card.id);
  const valuations = cardIds.length
    ? await db
        .select({
          valuation: schema.cardCatalogValuations,
          cardName: schema.cardCatalogCards.name,
          cardSlug: schema.cardCatalogCards.slug,
        })
        .from(schema.cardCatalogValuations)
        .innerJoin(
          schema.cardCatalogCards,
          eq(schema.cardCatalogValuations.cardId, schema.cardCatalogCards.id),
        )
        .where(inArray(schema.cardCatalogValuations.cardId, cardIds))
        .orderBy(desc(schema.cardCatalogValuations.observedAt))
    : [];
  return {
    series,
    sets,
    cards: visibleCards,
    cardCount: Number(cardCountRow[0]?.value ?? 0),
    filteredCardCount: Number(filteredCardCountRow[0]?.value ?? 0),
    valuations,
    hasMoreCards,
    nextCardCursor: hasMoreCards ? (visibleCards.at(-1)?.card.slug ?? null) : null,
  };
}
