// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { cleanCardDisplayName, formatCardSetLabel } from "@/components/wiki/card-catalog-theme";
import { assetUrl } from "@/lib/assets";
import { searchPublicCardsQuick } from "@/lib/card-catalog";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const series = url.searchParams.get("series")?.trim() || undefined;
  const locale = url.searchParams.get("locale")?.trim() || "fr";
  const limitParam = Number.parseInt(url.searchParams.get("limit") ?? "8", 10);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, limitParam), 12) : 8;

  if (q.length < 1) {
    return NextResponse.json({ items: [] });
  }

  try {
    const rows = await searchPublicCardsQuick(q, { seriesId: series, limit });
    const items = rows.map(({ card, set, series: seriesRow, valuation }) => {
      const displayName = cleanCardDisplayName(
        locale === "ja"
          ? (card.nameJa ?? card.nameFr ?? card.name)
          : (card.nameFr ?? card.nameJa ?? card.name),
      );
      const releaseRaw = card.releaseDate ?? set.releaseDate ?? null;
      const releaseYear = releaseRaw && /^\d{4}/.test(releaseRaw) ? releaseRaw.slice(0, 4) : null;
      const priceLabel = valuation
        ? `${Number(valuation.valueMin).toLocaleString(locale)}–${Number(valuation.valueMax).toLocaleString(locale)} ${valuation.currency}`
        : null;
      return {
        id: card.id,
        slug: card.slug,
        cardNumber: card.cardNumber,
        displayName,
        seriesName: seriesRow.name,
        setName: formatCardSetLabel(set.name, seriesRow.name),
        rarity: card.rarity,
        releaseYear,
        editionShort:
          card.region?.trim().toUpperCase() || card.language?.trim().toUpperCase() || "DB",
        frontImageUrl: card.frontImageUrl ? assetUrl(card.frontImageUrl) : null,
        frontImageWidth: card.frontImageWidth,
        frontImageHeight: card.frontImageHeight,
        priceLabel,
      };
    });

    return NextResponse.json(
      { items },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    console.error("[api/cards/search] failed:", error);
    return NextResponse.json({ items: [] }, { status: 500 });
  }
}
