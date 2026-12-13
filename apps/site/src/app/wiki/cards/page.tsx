import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CardCatalogGridClient, type CardGridItem } from "@/components/wiki/CardCatalogGridClient";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { assetUrl } from "@/lib/assets";
import {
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
  language?: string;
  region?: string;
  images?: string;
  sort?: string;
}>;

function parseSort(value: string | undefined): CardCatalogSort {
  if (value === "newest" || value === "number" || value === "name") return value;
  return "default";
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
    "language",
    "region",
    "images",
    "sort",
  ] as const) {
    const value = params[key];
    if (value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `/wiki/cards?${text}` : "/wiki/cards";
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
    params.language ||
    params.region ||
    params.images === "1" ||
    (params.sort && params.sort !== "default"),
  );
  const page = pageNumber(params.page);
  const description = t("description");
  return {
    title: t("title"),
    description,
    alternates: { canonical: page > 1 && !filtered ? `/wiki/cards?page=${page}` : "/wiki/cards" },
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
  const hasImage = params.images === "1";
  const data = await getPublicCardCatalog({
    page: pageNumber(params.page),
    search: params.search,
    seriesId: params.series,
    setId: params.set,
    rarity: params.rarity,
    language: params.language,
    region: params.region,
    hasImage,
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
    params.language ||
    params.region ||
    hasImage ||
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
      const displayName =
        locale === "ja"
          ? (japaneseName ?? frenchName ?? card.name)
          : (frenchName ?? japaneseName ?? card.name);
      const secondaryName =
        frenchName && japaneseName ? (locale === "ja" ? frenchName : japaneseName) : null;
      const releaseDate = dateLabel(
        card.releaseDate ?? set.releaseDate,
        locale,
        set.releaseDatePrecision,
      );
      const priceLabel = valuation
        ? `${currency(valuation.valueMin, valuation.currency, locale)} – ${currency(valuation.valueMax, valuation.currency, locale)}`
        : null;
      return {
        id: card.id,
        slug: card.slug,
        cardNumber: card.cardNumber,
        displayName,
        secondaryName,
        seriesName: series.name,
        setName: set.name,
        rarity: card.rarity,
        editionShort,
        editionLabel,
        releaseDate,
        frontImageUrl: card.frontImageUrl ? assetUrl(card.frontImageUrl) : null,
        frontImageWidth: card.frontImageWidth,
        frontImageHeight: card.frontImageHeight,
        priceLabel,
      };
    }) ?? [];

  return (
    <WikiIndexPage
      eyebrow={t("series")}
      title={t("title")}
      lead={t("description")}
      crumbs={[{ label: t("title") }]}
      width="wide"
    >
      {/* Vibrant Dragon Ball Ki Aura Stats Strip */}
      {data && data.total > 0 && (
        <section className="relative mb-5 overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-r from-orange-500/15 via-amber-400/10 to-sky-500/15 p-4 shadow-sm">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-orange-500 via-amber-300 to-sky-400"
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 animate-pulse rounded-full bg-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.9)]"
              />
              <p className="text-sm font-bold text-foreground">
                {t("results", { count: data.total.toLocaleString(locale) })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-amber-200">
                {t("statIllustrated", { count: data.illustratedTotal.toLocaleString(locale) })}
              </span>
              <span className="rounded-full border border-orange-400/40 bg-orange-500/15 px-3 py-1 text-orange-200">
                {t("statSeries", { count: data.series.length.toLocaleString(locale) })}
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-sky-200">
                {t("statSets", { count: data.sets.length.toLocaleString(locale) })}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Enhanced Filter Bar */}
      {data && (data.total > 0 || activeFilters) && (
        <form
          method="get"
          className="mb-6 grid gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-br from-card via-card to-orange-500/[0.06] p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8"
        >
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground xl:col-span-2">
            <span>{t("search")}</span>
            <input
              name="search"
              type="search"
              defaultValue={params.search}
              autoComplete="off"
              className="min-h-10 rounded-lg border border-border bg-background/90 px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            <span>{t("series")}</span>
            <select
              name="series"
              defaultValue={params.series ?? ""}
              className="min-h-10 rounded-lg border border-border bg-background/90 px-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
            >
              <option value="">{t("allSeries")}</option>
              {data.series.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            <span>{t("set")}</span>
            <select
              name="set"
              defaultValue={params.set ?? ""}
              className="min-h-10 rounded-lg border border-border bg-background/90 px-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
            >
              <option value="">{t("allSets")}</option>
              {data.sets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            <span>{t("rarity")}</span>
            <select
              name="rarity"
              defaultValue={params.rarity ?? ""}
              className="min-h-10 rounded-lg border border-border bg-background/90 px-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
            >
              <option value="">{t("allRarities")}</option>
              {data.rarities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            <span>{t("language")}</span>
            <select
              name="language"
              defaultValue={params.language ?? ""}
              className="min-h-10 rounded-lg border border-border bg-background/90 px-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
            >
              <option value="">{t("allLanguages")}</option>
              {data.languages.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            <span>{t("sortLabel")}</span>
            <select
              name="sort"
              defaultValue={sort}
              className="min-h-10 rounded-lg border border-border bg-background/90 px-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
            >
              <option value="default">{t("sortDefault")}</option>
              <option value="newest">{t("sortNewest")}</option>
              <option value="number">{t("sortNumber")}</option>
              <option value="name">{t("sortName")}</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button
              className="min-h-10 flex-1 rounded-lg bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-400 px-3.5 text-sm font-extrabold text-slate-950 shadow-[0_6px_18px_-6px_rgba(249,115,22,0.75)] transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
              type="submit"
            >
              {t("searchAction")}
            </button>
            {activeFilters && (
              <Link
                className="inline-flex min-h-10 items-center rounded-lg border border-border px-2.5 text-xs font-semibold transition-colors hover:border-amber-400/50 hover:bg-muted"
                href="/wiki/cards"
              >
                {t("reset")}
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1 sm:col-span-2 lg:col-span-4 xl:col-span-8">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground/90">
              <input
                type="checkbox"
                name="images"
                value="1"
                defaultChecked={hasImage}
                className="h-4 w-4 rounded border-border accent-amber-400"
              />
              <span>{t("onlyWithImages")}</span>
            </label>
            {data.regions.length > 0 && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span>{t("region")}</span>
                <select
                  name="region"
                  defaultValue={params.region ?? ""}
                  className="rounded-md border border-border bg-background/90 px-2 py-1 text-xs text-foreground"
                >
                  <option value="">{t("allRegions")}</option>
                  {data.regions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </form>
      )}

      {!data ? (
        <output className="block rounded-xl border border-border bg-card p-6 text-muted-foreground">
          {t("catalogUnavailable")}
        </output>
      ) : data.total === 0 && !activeFilters ? (
        <section className="grid items-center gap-8 overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.8fr)] lg:p-10">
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
          <CardCatalogGridClient
            items={gridItems}
            labels={{
              viewGrid: t("viewGrid"),
              viewBinder: t("viewBinder"),
              collectionAll: t("collectionAll"),
              collectionOwned: t("collectionOwned"),
              collectionDuplicate: t("collectionDuplicate"),
              collectionWishlist: t("collectionWishlist"),
              collectionProgress: t("collectionProgress"),
              collectionToggleAria: t("collectionToggleAria"),
              collectionEmptyFilter: t("collectionEmptyFilter"),
              front: t("front"),
              rotatedBadge: t("rotatedBadge"),
              binderPage: t("binderPage"),
            }}
          />

          {data.pageCount > 1 && (
            <nav
              aria-label={t("pagination")}
              className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm"
            >
              {data.page > 1 ? (
                <Link
                  rel="prev"
                  href={pageHref(params, data.page - 1)}
                  className="inline-flex min-h-10 items-center rounded-lg border border-amber-400/40 bg-card px-3.5 font-semibold transition-colors hover:border-amber-400 hover:bg-amber-500/10"
                >
                  ← {t("pagePrevious")}
                </Link>
              ) : null}
              <span className="rounded-lg border border-border bg-card/80 px-3.5 py-2 text-xs font-semibold text-muted-foreground">
                {t("pageStatus", { page: data.page, count: data.pageCount })}
              </span>
              {data.page < data.pageCount ? (
                <Link
                  rel="next"
                  href={pageHref(params, data.page + 1)}
                  className="inline-flex min-h-10 items-center rounded-lg border border-amber-400/40 bg-card px-3.5 font-semibold transition-colors hover:border-amber-400 hover:bg-amber-500/10"
                >
                  {t("pageNext")} →
                </Link>
              ) : null}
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
