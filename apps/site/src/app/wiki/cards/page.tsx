import Link from "next/link";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { getLocale, getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { CardCatalogGridClient, type CardGridItem } from "@/components/wiki/CardCatalogGridClient";
import { CardCatalogSearchBar } from "@/components/wiki/CardCatalogSearchBar";
import {
  cleanCardDisplayName,
  computeSequentialSetGaps,
  extractReleaseYear,
  formatCardSetLabel,
} from "@/components/wiki/card-catalog-theme";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { assetUrl } from "@/lib/assets";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import {
  type CardCatalogEra,
  type CardCatalogRarityGroup,
  type CardCatalogSort,
  getPublicCardCatalog,
  getPublishedCardCount,
} from "@/lib/card-catalog";

export const revalidate = 3600;

type Params = Promise<{
  page?: string;
  search?: string;
  series?: string;
  set?: string;
  rarity?: string;
  rarityGroup?: string;
  language?: string;
  region?: string;
  year?: string;
  era?: string;
  images?: string;
  backs?: string;
  priced?: string;
  sort?: string;
}>;

function parseSort(value: string | undefined): CardCatalogSort {
  if (value === "setOrder" || value === "newest" || value === "number" || value === "name")
    return value;
  return "default";
}

function parseEra(value: string | undefined): CardCatalogEra | undefined {
  if (value === "vintage" || value === "2000s" || value === "arcade" || value === "modern") {
    return value;
  }
  return undefined;
}

function parseRarityGroup(value: string | undefined): CardCatalogRarityGroup | undefined {
  if (
    value === "prism" ||
    value === "ultra" ||
    value === "super" ||
    value === "rare" ||
    value === "promo"
  ) {
    return value;
  }
  return undefined;
}

function pageNumber(value: string | undefined): number {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 && page < 10_000 ? page : 1;
}

function pageHref(params: Awaited<Params>, page: number): string {
  const query = new URLSearchParams();
  for (const key of [
    "search",
    "series",
    "set",
    "rarity",
    "rarityGroup",
    "language",
    "region",
    "year",
    "era",
    "images",
    "backs",
    "priced",
    "sort",
  ] as const) {
    const value = params[key];
    if (value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `/wiki/cards?${text}` : "/wiki/cards";
}

function visiblePageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 2);
  const end = Math.min(total - 1, current + 2);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Params;
}): Promise<Metadata> {
  const [t, count, params] = await Promise.all([
    getTranslations("cardCatalog"),
    getPublishedCardCount().catch(() => 0),
    searchParams,
  ]);
  const filtered = Boolean(
    params.search ||
    params.series ||
    params.set ||
    params.rarity ||
    params.rarityGroup ||
    params.language ||
    params.region ||
    params.year ||
    params.era ||
    params.images === "1" ||
    params.backs === "1" ||
    params.priced === "1" ||
    (params.sort && params.sort !== "default"),
  );
  const page = pageNumber(params.page);
  const title = t("title");
  const description = t("description");
  const canonical = page > 1 && !filtered ? `/wiki/cards?page=${page}` : "/wiki/cards";
  return {
    title,
    description,
    keywords: mergeKeywords(
      [
        "cartes Dragon Ball",
        "Dragon Ball Carddass",
        "cartes à collectionner Dragon Ball",
        "Super Dragon Ball Heroes",
        "Bandai",
      ],
      DRAGON_BALL_GAMES_KEYWORDS,
    ),
    ...ogMeta({
      title,
      description,
      canonical,
      type: "website",
    }),
    robots:
      count > 0 && !filtered
        ? { index: page === 1, follow: true }
        : { index: false, follow: false },
  };
}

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

export default async function CardCatalogPage({ searchParams }: { searchParams: Params }) {
  const [t, locale, params] = await Promise.all([
    getTranslations("cardCatalog"),
    getLocale(),
    searchParams,
  ]);
  const sort = parseSort(params.sort);
  const era = parseEra(params.era);
  const rarityGroup = parseRarityGroup(params.rarityGroup);
  const hasImage = params.images === "1";
  const hasBack = params.backs === "1";
  const hasPrice = params.priced === "1";
  const data = await getPublicCardCatalog({
    page: pageNumber(params.page),
    search: params.search,
    seriesId: params.series,
    setId: params.set,
    rarity: params.rarity,
    rarityGroup,
    language: params.language,
    region: params.region,
    year: params.year,
    era,
    hasImage,
    hasBack,
    hasPrice,
    sort,
  }).catch((error) => {
    console.error("[wiki/cards] getPublicCardCatalog failed:", error);
    return null;
  });
  const activeFilters = Boolean(
    params.search ||
    params.series ||
    params.set ||
    params.rarity ||
    rarityGroup ||
    params.language ||
    params.region ||
    params.year ||
    era ||
    hasImage ||
    hasBack ||
    hasPrice ||
    sort !== "default",
  );

  const gridItems: CardGridItem[] =
    data?.rows.map(({ card, set, series }) => {
      const valuation = data.latestValuations.get(card.id);
      const frenchName = card.nameFr ?? (card.language === "fr" ? card.name : null);
      const japaneseName = card.nameJa ?? (card.language === "ja" ? card.name : null);
      const editionLabel =
        card.language === "ja" && card.region === "JP"
          ? t("japaneseEdition")
          : card.language === "fr" && card.region === "FR"
            ? t("frenchEdition")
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
    }) ?? [];

  const pageNumbers = data ? visiblePageNumbers(data.page, data.pageCount) : [];
  const activeSeriesObj = data?.series.find((s) => s.id === params.series);
  const seriesLower = activeSeriesObj?.name.toLowerCase() ?? "";
  const bookTheme: "classic" | "carddass-fr" | "heroes" | "seal-wafer" = seriesLower.includes(
    "wafer",
  )
    ? "seal-wafer"
    : seriesLower.includes("heroes")
      ? "heroes"
      : seriesLower.includes("francais") || seriesLower.includes("français")
        ? "carddass-fr"
        : "classic";
  const seriesNameById = new Map(data?.series.map((s) => [s.id, s.name]) ?? []);
  const formattedSets =
    data?.sets.map((s) => ({
      ...s,
      name: formatCardSetLabel(s.name, seriesNameById.get(s.seriesId)),
    })) ?? [];
  const chapterSets = formattedSets.map((s) => ({ id: s.id, name: s.name }));
  const activeSetObj = params.set ? formattedSets.find((s) => s.id === params.set) : null;
  const setCompletion =
    activeSetObj && data?.setCardNumbers
      ? computeSequentialSetGaps(data.setCardNumbers, activeSetObj.name)
      : null;

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: t("title"),
    description: t("description"),
    url: `${SITE_URL}/wiki/cards`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={t("series")}
      title={t("title")}
      lead={t("description")}
      crumbs={[{ label: t("title") }]}
      width="wide"
    >
      <JsonLd data={collectionLd} />
      {/* Smart Series Tabs + Sticky Condensed Search & Filters */}
      {data && (data.catalogTotal > 0 || activeFilters) && (
        <CardCatalogSearchBar
          locale={locale}
          catalogTotal={data.catalogTotal}
          filteredTotal={data.total}
          illustratedTotal={data.illustratedTotal}
          series={data.series}
          sets={formattedSets}
          rarities={data.rarities}
          languages={data.languages}
          regions={data.regions}
          years={data.years}
          current={params}
          labels={{
            allSeries: t("allSeries"),
            searchPlaceholder: t("searchPlaceholder"),
            searchAction: t("searchAction"),
            allSets: t("allSets"),
            allRarities: t("allRarities"),
            allYears: t("allYears"),
            allLanguages: t("allLanguages"),
            allRegions: t("allRegions"),
            sortDefault: t("sortDefault"),
            sortSetOrder: t("sortSetOrder"),
            sortNewest: t("sortNewest"),
            sortNumber: t("sortNumber"),
            sortName: t("sortName"),
            onlyWithImages: t("onlyWithImages"),
            onlyWithBack: t("onlyWithBack"),
            onlyWithPrice: t("onlyWithPrice"),
            filtersToggle: t("filtersToggle"),
            reset: t("reset"),
            quickSearchLoading: t("quickSearchLoading"),
            quickSearchEmpty: t("quickSearchEmpty"),
            quickSearchHint: t("quickSearchHint"),
            results: t("results", { count: data.total.toLocaleString(locale) }),
            statIllustrated: t("statIllustrated", {
              count: data.illustratedTotal.toLocaleString(locale),
            }),
            officialLinesToggle: t("officialLinesToggle"),
            officialLinesPublished: t("officialLinesPublished"),
            officialLinesPlanned: t("officialLinesPlanned"),
            eraVintage: t("eraVintage"),
            era2000s: t("era2000s"),
            eraArcade: t("eraArcade"),
            eraModern: t("eraModern"),
            rarityPrism: t("rarityPrism"),
            rarityUltra: t("rarityUltra"),
            raritySuper: t("raritySuper"),
            rarityRare: t("rarityRare"),
            rarityPromo: t("rarityPromo"),
          }}
        />
      )}

      {!data ? (
        <output className="block rounded-xl border border-border bg-card p-6 text-muted-foreground">
          {t("catalogUnavailable")}
        </output>
      ) : data.total === 0 && !activeFilters ? (
        <section className="grid items-center gap-8 overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8 lg:p-10">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              {t("series")}
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("emptyTitle")}
            </h2>
            <p className="mt-3 max-w-prose leading-7 text-muted-foreground">{t("empty")}</p>
          </div>
        </section>
      ) : gridItems.length === 0 ? (
        <p className="rounded-xl border border-border p-6 text-muted-foreground">
          {t("noResults")}
        </p>
      ) : (
        <>
          {setCompletion && activeSetObj && (
            <section className="mb-4 rounded-2xl border border-amber-500/25 bg-card/85 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground">{activeSetObj.name}</span>
                  <span className="text-muted-foreground">
                    {t("setCompletionStatus", {
                      archived: setCompletion.archivedCount,
                      expected: setCompletion.expectedCount,
                      pct: setCompletion.completionPct,
                    })}
                  </span>
                </div>
                {setCompletion.missingNumbers.length === 0 ? (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    {t("setCompleteBadge")}
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-amber-300">
                      {t("setMissingSlots")} :
                    </span>
                    {setCompletion.missingNumbers.map((num) => (
                      <span
                        key={num}
                        className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200"
                      >
                        #{num}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400"
                  style={{ width: `${setCompletion.completionPct}%` }}
                />
              </div>
            </section>
          )}
          <CardCatalogGridClient
            items={gridItems}
            bookTheme={bookTheme}
            chapterSets={chapterSets}
            activeSetId={params.set}
            activeSeriesId={params.series}
            activeSeriesName={activeSeriesObj?.name}
            initialPage={data.page}
            pageCount={data.pageCount}
            totalMatches={data.total}
            catalogTotal={data.catalogTotal}
            catalogQuery={{
              locale,
              search: params.search,
              series: params.series,
              set: params.set,
              rarity: params.rarity,
              rarityGroup: params.rarityGroup,
              language: params.language,
              region: params.region,
              year: params.year,
              era,
              images: params.images,
              backs: params.backs,
              priced: params.priced,
              sort,
            }}
            labels={{
              viewBook: t("viewBook"),
              viewGrid: t("viewGrid"),
              viewTable: t("viewTable"),
              collectionAll: t("collectionAll"),
              collectionOwned: t("collectionOwned"),
              collectionDuplicate: t("collectionDuplicate"),
              collectionWishlist: t("collectionWishlist"),
              collectionProgress: t("collectionProgress"),
              collectionToggleAria: t("collectionToggleAria"),
              collectionEmptyFilter: t("collectionEmptyFilter"),
              collectionExport: t("collectionExport"),
              collectionImport: t("collectionImport"),
              collectionDashboard: t("collectionDashboard"),
              collectionCopyDiscord: t("collectionCopyDiscord"),
              collectionCopied: t("collectionCopied"),
              collectionGlobalSummary: t("collectionGlobalSummary"),
              loadingMoreCards: t("loadingMoreCards"),
              loadMoreButton: t("loadMoreButton"),
              allCardsLoaded: t("allCardsLoaded"),
              front: t("front"),
              back: t("back"),
              flipCard: t("flipCard"),
              rotatedBadge: t("rotatedBadge"),
              binderPage: t("binderPage"),
              bookSpreadStatus: t("bookSpreadStatus"),
              bookTurnPrev: t("bookTurnPrev"),
              bookTurnNext: t("bookTurnNext"),
              bookEmptySlot: t("bookEmptySlot"),
              bookChaptersLabel: t("bookChaptersLabel"),
              bookFlipAllBack: t("bookFlipAllBack"),
              bookFlipAllFront: t("bookFlipAllFront"),
              bookJumpLabel: t("bookJumpLabel"),
              boosterOpenButton: t("boosterOpenButton"),
              boosterTitle: t("boosterTitle"),
              boosterSubtitle: t("boosterSubtitle"),
              boosterRevealAll: t("boosterRevealAll"),
              boosterDrawAgain: t("boosterDrawAgain"),
              boosterAddAll: t("boosterAddAll"),
              boosterAdded: t("boosterAdded"),
              boosterTapToReveal: t("boosterTapToReveal"),
              boosterPackCount: t("boosterPackCount"),
              quickView: t("quickView"),
              openFullSheet: t("openFullSheet"),
              closeQuickView: t("closeQuickView"),
              auctionsComingSoonTitle: t("auctionsComingSoonTitle"),
              auctionsComingSoonNote: t("auctionsComingSoonNote"),
              noEstimateShort: t("noEstimateShort"),
              colNumber: t("number"),
              colCard: t("details"),
              colSet: t("set"),
              colYear: t("year"),
              colRarity: t("rarity"),
              colPrice: t("estimate"),
              colStatus: t("collectionOwned"),
              releaseDate: t("releaseDate"),
              rarity: t("rarity"),
              edition: t("edition"),
              estimate: t("estimate"),
              rotateCard: t("rotateCard"),
              editCardButton: t("editCardButton"),
            }}
          />

          {/* Numbered Pagination + Direct Page Jump */}
          {data.pageCount > 1 && (
            <nav
              aria-label={t("pagination")}
              className="mt-8 flex flex-wrap items-center justify-center gap-1.5 text-sm"
            >
              {data.page > 1 && (
                <Link
                  rel="prev"
                  href={pageHref(params, data.page - 1)}
                  prefetch={false}
                  className="inline-flex h-10 items-center rounded-lg border border-amber-400/40 bg-card px-3 text-xs font-bold transition-colors hover:border-amber-400 hover:bg-amber-500/10"
                >
                  ← {t("pagePrevious")}
                </Link>
              )}

              {pageNumbers.map((entry, idx) =>
                entry === "ellipsis" ? (
                  <span key={`e-${idx}`} className="px-1.5 text-xs text-muted-foreground">
                    …
                  </span>
                ) : entry === data.page ? (
                  <span
                    key={entry}
                    aria-current="page"
                    className="inline-flex h-10 min-w-10 items-center justify-center rounded-lg border border-amber-400 bg-gradient-to-r from-orange-500 to-amber-400 px-2.5 text-xs font-extrabold text-slate-950"
                  >
                    {entry}
                  </span>
                ) : (
                  <Link
                    key={entry}
                    href={pageHref(params, entry)}
                    prefetch={false}
                    className="inline-flex h-10 min-w-10 items-center justify-center rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-amber-400/60 hover:text-amber-300"
                  >
                    {entry}
                  </Link>
                ),
              )}

              {data.page < data.pageCount && (
                <Link
                  rel="next"
                  href={pageHref(params, data.page + 1)}
                  prefetch={false}
                  className="inline-flex h-10 items-center rounded-lg border border-amber-400/40 bg-card px-3 text-xs font-bold transition-colors hover:border-amber-400 hover:bg-amber-500/10"
                >
                  {t("pageNext")} →
                </Link>
              )}

              <form method="get" className="ml-2 inline-flex items-center gap-1">
                {(
                  [
                    "search",
                    "series",
                    "set",
                    "rarity",
                    "rarityGroup",
                    "language",
                    "region",
                    "year",
                    "era",
                    "images",
                    "backs",
                    "priced",
                    "sort",
                  ] as const
                ).map((key) =>
                  params[key] ? (
                    <input key={key} type="hidden" name={key} value={params[key]} />
                  ) : null,
                )}
                <input
                  type="number"
                  name="page"
                  min={1}
                  max={data.pageCount}
                  placeholder={String(data.page)}
                  aria-label={t("jumpToPage")}
                  className="h-10 w-16 rounded-lg border border-border bg-background px-2 text-center font-mono text-xs text-foreground"
                />
                <button
                  type="submit"
                  className="h-10 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold hover:border-amber-400"
                >
                  {t("go")}
                </button>
              </form>
            </nav>
          )}
          {activeFilters && (
            <p className="mt-5 text-center text-xs text-muted-foreground">{t("filteredNotice")}</p>
          )}
        </>
      )}
    </WikiIndexPage>
  );
}
