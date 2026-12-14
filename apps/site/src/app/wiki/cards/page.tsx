import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CardCatalogArtwork } from "@/components/wiki/CardCatalogArtwork";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { getPublicCardCatalog, getPublishedCardCount } from "@/lib/card-catalog";

export const revalidate = 3600;

type Params = Promise<{
  search?: string;
  series?: string;
  language?: string;
  region?: string;
}>;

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
  const filtered = Boolean(params.search || params.series || params.language || params.region);
  const description = t("description");
  return {
    title: t("title"),
    description,
    alternates: { canonical: "/wiki/cards" },
    robots:
      count > 0 && !filtered ? { index: true, follow: true } : { index: false, follow: false },
  };
}

function currency(value: string, code: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    maximumFractionDigits: 4,
  }).format(Number(value));
}

function rarityStyle(rarity: string | null | undefined) {
  const code = rarity?.trim().toUpperCase() ?? "";
  if (/^(LR|SEC|SCR|UR|GOD|GDR|PRISM)/.test(code)) {
    return {
      cardBorder:
        "border-[var(--brand-gold)]/40 hover:border-[var(--brand-gold)] hover:shadow-[0_14px_32px_-10px_color-mix(in_srgb,var(--brand-gold)_40%,transparent)]",
      badge: "border-[var(--brand-gold)]/50 bg-[var(--brand-gold)]/15 text-[var(--brand-gold)]",
      accent: "from-[var(--brand-gold)]/25 via-[var(--brand-orange)]/10 to-transparent",
    };
  }
  if (/^(SR|SP|PR|CP)/.test(code)) {
    return {
      cardBorder:
        "border-[var(--brand-blue)]/35 hover:border-[var(--brand-blue)] hover:shadow-[0_14px_32px_-10px_color-mix(in_srgb,var(--brand-blue)_35%,transparent)]",
      badge: "border-[var(--brand-blue)]/45 bg-[var(--brand-blue)]/15 text-[var(--brand-blue)]",
      accent: "from-[var(--brand-blue)]/25 via-transparent to-[var(--brand-orange)]/10",
    };
  }
  if (/^(R|UC)/.test(code)) {
    return {
      cardBorder:
        "border-[var(--brand-orange)]/35 hover:border-[var(--brand-orange)] hover:shadow-[0_14px_32px_-10px_color-mix(in_srgb,var(--brand-orange)_35%,transparent)]",
      badge:
        "border-[var(--brand-orange)]/45 bg-[var(--brand-orange)]/15 text-[var(--brand-orange)]",
      accent: "from-[var(--brand-orange)]/25 via-transparent to-[var(--brand-gold)]/10",
    };
  }
  return {
    cardBorder:
      "border-border/80 hover:border-[var(--brand-orange)]/60 hover:shadow-[0_14px_32px_-10px_color-mix(in_srgb,var(--brand-orange)_28%,transparent)]",
    badge: "border-border bg-muted/70 text-foreground",
    accent: "from-[var(--brand-orange)]/20 via-transparent to-[var(--brand-gold)]/15",
  };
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
  const data = await getPublicCardCatalog({
    search: params.search,
    seriesId: params.series,
    language: params.language,
    region: params.region,
  }).catch(() => null);
  const activeFilters = Boolean(params.search || params.series || params.language || params.region);

  return (
    <WikiIndexPage
      eyebrow={t("series")}
      title={t("title")}
      lead={t("description")}
      crumbs={[{ label: t("title") }]}
      width="wide"
    >
      {data && data.total > 0 && (
        <div className="mb-5 flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--brand-orange)] shadow-[0_0_10px_var(--brand-orange)]"
          />
          <p className="text-sm font-medium text-foreground/90">
            {t("results", { count: data.total.toLocaleString(locale) })}
          </p>
        </div>
      )}

      {data && (data.total > 0 || activeFilters) && (
        <form
          method="get"
          className="mb-7 grid gap-3 rounded-2xl border border-[var(--brand-orange)]/25 bg-gradient-to-br from-card via-card to-[var(--brand-orange)]/[0.04] p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className="grid gap-1 text-sm text-muted-foreground">
            <span>{t("search")}</span>
            <input
              name="search"
              type="search"
              defaultValue={params.search}
              autoComplete="off"
              className="min-h-11 rounded-md border border-border bg-background px-3 text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            />
          </label>
          <label className="grid gap-1 text-sm text-muted-foreground">
            <span>{t("series")}</span>
            <select
              name="series"
              defaultValue={params.series ?? ""}
              className="min-h-11 rounded-md border border-border bg-background px-3 text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <option value="">{t("allSeries")}</option>
              {data.series.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-muted-foreground">
            <span>{t("language")}</span>
            <select
              name="language"
              defaultValue={params.language ?? ""}
              className="min-h-11 rounded-md border border-border bg-background px-3 text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <option value="">{t("allLanguages")}</option>
              {data.languages.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-muted-foreground">
            <span>{t("region")}</span>
            <select
              name="region"
              defaultValue={params.region ?? ""}
              className="min-h-11 rounded-md border border-border bg-background px-3 text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <option value="">{t("allRegions")}</option>
              {data.regions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button
              className="min-h-11 flex-1 rounded-md bg-gradient-to-r from-[var(--brand-orange)] to-[var(--brand-gold)] px-4 font-semibold text-[var(--brand-ink)] shadow-xs transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:active:scale-100"
              type="submit"
            >
              {t("searchAction")}
            </button>
            <Link
              className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm transition-colors hover:border-[var(--brand-gold)]/50 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              href="/wiki/cards"
            >
              {t("reset")}
            </Link>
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
          <div
            aria-hidden="true"
            className="relative mx-auto aspect-[4/3] w-full max-w-sm overflow-hidden rounded-xl border border-border/70 bg-background"
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,var(--muted),transparent_68%)]" />
            <div className="absolute left-[18%] top-[21%] h-[62%] w-[40%] -rotate-12 rounded-xl border border-border bg-card shadow-xl" />
            <div className="absolute left-[43%] top-[14%] h-[68%] w-[42%] rotate-[8deg] rounded-xl border border-primary/30 bg-card shadow-2xl">
              <div className="absolute inset-2 rounded-lg border border-border/80" />
              <div className="absolute inset-x-4 top-4 h-[58%] rounded-md border border-border/70 bg-muted/50" />
              <div className="absolute inset-x-4 bottom-4 h-2 rounded-full bg-muted" />
              <div className="absolute inset-x-4 bottom-8 h-1.5 w-1/2 rounded-full bg-muted/70" />
            </div>
          </div>
        </section>
      ) : data.rows.length === 0 ? (
        <p className="rounded-xl border border-border p-6 text-muted-foreground">
          {t("noResults")}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
            {data.rows.map(({ card, set, series }, index) => {
              const valuation = data.latestValuations.get(card.id);
              const frenchName = card.nameFr ?? (card.language === "fr" ? card.name : null);
              const japaneseName = card.nameJa ?? (card.language === "ja" ? card.name : null);
              const editionLabel =
                card.language === "ja" && card.region === "JP"
                  ? t("japaneseEdition")
                  : card.language === "fr" && card.region === "FR"
                    ? t("frenchEdition")
                    : `${card.language} · ${card.region}`;
              const displayName =
                locale === "ja"
                  ? (japaneseName ?? frenchName ?? card.name)
                  : (frenchName ?? japaneseName ?? card.name);
              const releaseDate = dateLabel(
                card.releaseDate ?? set.releaseDate,
                locale,
                set.releaseDatePrecision,
              );
              const style = rarityStyle(card.rarity);
              return (
                <article
                  key={card.id}
                  style={{ animationDelay: `${Math.min(index, 27) * 25}ms` }}
                  className={`group relative min-w-0 overflow-hidden rounded-xl border bg-gradient-to-b from-card to-background/95 transition-[border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-1.5 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both motion-reduce:animate-none motion-reduce:transform-none motion-reduce:transition-none ${style.cardBorder}`}
                >
                  <div className="flex h-full flex-col">
                    <CardCatalogArtwork
                      src={card.frontImageUrl}
                      alt={`${displayName} — ${t("front")}`}
                      cardNumber={card.cardNumber}
                      rarity={card.rarity}
                      width={card.frontImageWidth}
                      height={card.frontImageHeight}
                      priority={index < 21}
                      accentGradient={style.accent}
                    />
                    <div className="flex flex-1 flex-col gap-1.5 p-3">
                      <p className="line-clamp-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        {series.name} · {set.name}
                      </p>
                      <h2 className="line-clamp-2 min-h-10 text-sm font-bold leading-snug text-foreground transition-colors duration-200 group-hover:text-[var(--brand-gold)]">
                        {displayName}
                      </h2>
                      {frenchName && japaneseName && (
                        <p className="line-clamp-1 text-[11px] text-muted-foreground/90">
                          {locale === "ja" ? frenchName : japaneseName}
                        </p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1.5">
                        <span className="rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground/90">
                          {card.cardNumber}
                        </span>
                        {card.rarity && (
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
                          >
                            {card.rarity}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {editionLabel}
                        {releaseDate ? ` · ${releaseDate}` : ""}
                      </p>
                      {valuation && (
                        <p className="rounded-md bg-[var(--brand-gold)]/10 px-2 py-1 text-[11px] font-medium text-[var(--brand-gold)]">
                          {t("estimateRange", {
                            min: currency(valuation.valueMin, valuation.currency, locale),
                            max: currency(valuation.valueMax, valuation.currency, locale),
                          })}{" "}
                          <span className="text-[10px] text-muted-foreground">
                            {valuation.observedAt}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {activeFilters && (
            <p className="mt-5 text-center text-xs text-muted-foreground">{t("filteredNotice")}</p>
          )}
        </>
      )}
    </WikiIndexPage>
  );
}
