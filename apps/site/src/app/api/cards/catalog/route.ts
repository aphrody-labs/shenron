// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import type { CardGridItem } from "@/components/wiki/CardCatalogGridClient";
import {
  cleanCardDisplayName,
  extractReleaseYear,
  formatCardSetLabel,
} from "@/components/wiki/card-catalog-theme";
import { assetUrl } from "@/lib/assets";
import {
  type CardCatalogEra,
  type CardCatalogRarityGroup,
  type CardCatalogSort,
  getPublicCardCatalog,
} from "@/lib/card-catalog";

function currency(value: string, code: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function dateLabel(value: string | null, locale: string, precision?: string | null) {
  if (!value) return null;
  const parsed = new Date(`${value}T12:00:00.000Z`);
  const options: Intl.DateTimeFormatOptions =
    precision === "year"
      ? { year: "numeric", timeZone: "UTC" }
      : precision === "month"
        ? { month: "long", year: "numeric", timeZone: "UTC" }
        : { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" };
  const text = new Intl.DateTimeFormat(locale, options).format(parsed);
  return precision === "approximate" ? `~${text}` : text;
}

const VALID_SORTS = new Set<CardCatalogSort>(["default", "setOrder", "newest", "number", "name"]);
const VALID_ERAS = new Set<CardCatalogEra>(["vintage", "2000s", "arcade", "modern"]);
const VALID_RARITY_GROUPS = new Set<CardCatalogRarityGroup>([
  "prism",
  "ultra",
  "super",
  "rare",
  "promo",
]);

/**
 * GET /api/cards/catalog — Paginated public card catalog JSON endpoint backing
 * continuous page-turning in Book mode and seamless infinite scroll in Grid/Table modes.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const sp = url.searchParams;
  const locale = sp.get("locale")?.trim() || "fr";
  const pageRaw = Number.parseInt(sp.get("page") ?? "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const rawSort = sp.get("sort")?.trim() as CardCatalogSort | undefined;
  const sort: CardCatalogSort = rawSort && VALID_SORTS.has(rawSort) ? rawSort : "default";
  const rawEra = sp.get("era")?.trim() as CardCatalogEra | undefined;
  const era = rawEra && VALID_ERAS.has(rawEra) ? rawEra : undefined;
  const rawRg = sp.get("rarityGroup")?.trim() as CardCatalogRarityGroup | undefined;
  const rarityGroup = rawRg && VALID_RARITY_GROUPS.has(rawRg) ? rawRg : undefined;

  try {
    const data = await getPublicCardCatalog({
      page,
      search: sp.get("search")?.trim() || undefined,
      seriesId: sp.get("series")?.trim() || undefined,
      setId: sp.get("set")?.trim() || undefined,
      rarity: sp.get("rarity")?.trim() || undefined,
      rarityGroup,
      language: sp.get("language")?.trim() || undefined,
      region: sp.get("region")?.trim() || undefined,
      year: sp.get("year")?.trim() || undefined,
      era,
      hasImage: sp.get("images") === "1",
      hasBack: sp.get("backs") === "1",
      hasPrice: sp.get("priced") === "1",
      sort,
      skipFacets: true,
    });

    const items: CardGridItem[] = data.rows.map(({ card, set, series }) => {
      const valuation = data.latestValuations.get(card.id);
      const frenchName = card.nameFr ?? (card.language === "fr" ? card.name : null);
      const japaneseName = card.nameJa ?? (card.language === "ja" ? card.name : null);
      const editionLabel =
        card.language === "ja" && card.region === "JP"
          ? locale === "en"
            ? "Japanese edition"
            : locale === "ja"
              ? "日本語版"
              : "Édition japonaise"
          : card.language === "fr" && card.region === "FR"
            ? locale === "en"
              ? "French edition"
              : locale === "ja"
                ? "フランス版"
                : "Édition française"
            : `${card.language} · ${card.region}`;
      const editionShort =
        card.region?.trim().toUpperCase() || card.language?.trim().toUpperCase() || "DB";
      const rawDisplayName =
        locale === "ja"
          ? (japaneseName ?? frenchName ?? card.name)
          : (frenchName ?? japaneseName ?? card.name);
      const displayName = cleanCardDisplayName(rawDisplayName);
      const secondaryName =
        frenchName && japaneseName ? (locale === "ja" ? frenchName : japaneseName) : null;
      const rawDate = card.releaseDate ?? set.releaseDate;
      const releaseDate = dateLabel(rawDate, locale, set.releaseDatePrecision);
      const releaseYear = extractReleaseYear(rawDate);
      const priceLabel = valuation
        ? `${currency(valuation.valueMin, valuation.currency, locale)} – ${currency(valuation.valueMax, valuation.currency, locale)}`
        : null;

      return {
        id: card.id,
        slug: card.slug,
        cardNumber: card.cardNumber,
        displayName,
        secondaryName,
        japaneseName,
        seriesName: series.name,
        setName: formatCardSetLabel(set.name, series.name),
        rarity: card.rarity,
        editionShort,
        editionLabel,
        releaseDate,
        releaseYear,
        frontImageUrl: card.frontImageUrl ? assetUrl(card.frontImageUrl) : null,
        frontImageWidth: card.frontImageWidth,
        frontImageHeight: card.frontImageHeight,
        backImageUrl: card.backImageUrl ? assetUrl(card.backImageUrl) : null,
        priceLabel,
        priceObservedAt: valuation?.observedAt ?? null,
      };
    });

    return NextResponse.json(
      {
        items,
        page: data.page,
        pageCount: data.pageCount,
        total: data.total,
        hasMore: data.page < data.pageCount,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    console.error("[api/cards/catalog] failed:", error);
    return NextResponse.json({ error: "catalog_unavailable", items: [] }, { status: 500 });
  }
}
