import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import type { CreativeWork, WithContext } from "schema-dts";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { ReportButton } from "@/components/ReportButton";
import { CardDetailAdminEditor } from "@/components/wiki/CardDetailAdminEditor";
import { CardDetailShowcase } from "@/components/wiki/CardDetailShowcase";
import { CardDetailTranscriptionSection } from "@/components/wiki/CardDetailTranscriptionSection";
import {
  cleanCardDisplayName,
  extractReleaseYear,
  formatCardSetLabel,
  getRarityTheme,
} from "@/components/wiki/card-catalog-theme";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { assetUrl } from "@/lib/assets";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { getPublishedCardBySlug } from "@/lib/card-catalog";

export const revalidate = 3600;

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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [entry, locale, t] = await Promise.all([
    getPublishedCardBySlug(slug).catch(() => null),
    getLocale(),
    getTranslations("cardCatalog"),
  ]);
  if (!entry) return { title: t("title") };
  const { card, set, series } = entry;
  const displayName =
    locale === "ja"
      ? (card.nameJa ?? card.nameFr ?? card.name)
      : (card.nameFr ?? card.nameJa ?? card.name);
  const title = `${displayName} (${card.cardNumber}) — ${series.name}`;
  const description = `${displayName} · ${series.name} · ${set.name} (#${card.cardNumber})`;
  const image = card.frontImageUrl ? assetUrl(card.frontImageUrl) : undefined;
  return {
    title,
    description,
    keywords: mergeKeywords(
      [displayName, card.nameJa, card.cardNumber, series.name, set.name, card.rarity, "carte Dragon Ball"],
      DRAGON_BALL_GAMES_KEYWORDS,
    ),
    ...ogMeta({
      title,
      description,
      image,
      canonical: `/wiki/cards/${card.slug}`,
      type: "article",
    }),
  };
}

export default async function OfficialCardDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [entry, locale, t] = await Promise.all([
    getPublishedCardBySlug(slug).catch(() => null),
    getLocale(),
    getTranslations("cardCatalog"),
  ]);
  if (!entry) notFound();

  const {
    card,
    set,
    series,
    valuations,
    previousCard,
    nextCard,
    neighbors,
    setTotal,
    crossEditionCards,
  } = entry;
  const formattedSetName = formatCardSetLabel(set.name, series.name);
  const frenchName = card.nameFr ?? (card.language === "fr" ? card.name : null);
  const japaneseName = card.nameJa ?? (card.language === "ja" ? card.name : null);
  const rawDisplayName =
    locale === "ja"
      ? (japaneseName ?? frenchName ?? card.name)
      : (frenchName ?? japaneseName ?? card.name);
  const displayName = cleanCardDisplayName(rawDisplayName);
  const editionLabel =
    card.language === "ja" && card.region === "JP"
      ? t("japaneseEdition")
      : card.language === "fr" && card.region === "FR"
        ? t("frenchEdition")
        : `${card.language} · ${card.region}`;
  const rawDate = card.releaseDate ?? set.releaseDate;
  const releaseDate = dateLabel(rawDate, locale, set.releaseDatePrecision);
  const releaseYear = extractReleaseYear(rawDate);
  const latestValuation = valuations[0] ?? null;
  const theme = getRarityTheme(card.rarity);

  const cardLd: WithContext<CreativeWork> = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: displayName,
    alternateName: japaneseName ?? undefined,
    identifier: card.cardNumber,
    description: `${displayName} · ${series.name} · ${formattedSetName} (#${card.cardNumber})`,
    url: `${SITE_URL}/wiki/cards/${card.slug}`,
    image: card.frontImageUrl ? assetUrl(card.frontImageUrl) : undefined,
    datePublished: rawDate ?? undefined,
    inLanguage: card.language || "fr",
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: series.name,
    },
  };

  return (
    <WikiIndexPage
      eyebrow={`${series.name} · ${formattedSetName}`}
      title={displayName}
      lead={`#${card.cardNumber}${card.rarity ? ` · ${card.rarity}` : ""} · ${editionLabel}`}
      crumbs={[{ label: t("title"), href: "/wiki/cards" }, { label: displayName }]}
      width="wide"
    >
      <JsonLd data={cardLd} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/wiki/cards?series=${encodeURIComponent(series.id)}&set=${encodeURIComponent(set.id)}`}
            prefetch={false}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-400/35 bg-card px-3.5 text-sm font-semibold transition-colors hover:border-amber-400 hover:bg-amber-500/10"
          >
            ← {t("backToCatalog")}
          </Link>
          <Suspense fallback={null}>
            <CardDetailAdminEditor
              card={{
                id: card.id,
                slug: card.slug,
                setId: card.setId,
                seriesName: series.name,
                setName: set.name,
                cardNumber: card.cardNumber,
                name: card.name,
                nameFr: card.nameFr,
                nameJa: card.nameJa,
                rarity: card.rarity,
                language: card.language,
                region: card.region,
                releaseDate: card.releaseDate,
                status: card.status,
                description: card.description,
                frontImageUrl: card.frontImageUrl,
                frontImageWidth: card.frontImageWidth,
                frontImageHeight: card.frontImageHeight,
                frontImageRights: card.frontImageRights,
                backImageUrl: card.backImageUrl,
                backImageRights: card.backImageRights,
                sourceLabel: card.sourceLabel,
                sourceUrl: card.sourceUrl,
              }}
            />
          </Suspense>
          <ReportButton inline />
        </div>
        <div className="flex items-center gap-2">
          {previousCard && (
            <Link
              href={`/wiki/cards/${encodeURIComponent(previousCard.slug)}`}
              prefetch={false}
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold transition-colors hover:border-amber-400/60"
            >
              ← #{previousCard.cardNumber}
            </Link>
          )}
          <span className="rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5 text-xs font-mono text-muted-foreground">
            {formattedSetName} ({setTotal})
          </span>
          {nextCard && (
            <Link
              href={`/wiki/cards/${encodeURIComponent(nextCard.slug)}`}
              prefetch={false}
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold transition-colors hover:border-amber-400/60"
            >
              #{nextCard.cardNumber} →
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* Left: Interactive 3D Card Showcase */}
        <CardDetailShowcase
          cardId={card.id}
          displayName={displayName}
          cardNumber={card.cardNumber}
          rarity={card.rarity}
          seriesName={series.name}
          setName={set.name}
          frontImageUrl={card.frontImageUrl ? assetUrl(card.frontImageUrl) : null}
          frontImageWidth={card.frontImageWidth}
          frontImageHeight={card.frontImageHeight}
          backImageUrl={card.backImageUrl ? assetUrl(card.backImageUrl) : null}
          labels={{
            front: t("front"),
            back: t("back"),
            flipCard: t("flipCard"),
            rotateCard: t("rotateCard"),
            zoomCard: t("zoomCard"),
            closeZoom: t("closeZoom"),
            collectionOwned: t("collectionOwned"),
            collectionDuplicate: t("collectionDuplicate"),
            collectionWishlist: t("collectionWishlist"),
            backPlaceholderNote: t("backPlaceholderNote"),
          }}
        />

        {/* Right: Structured Editorial Sheet */}
        <div className="space-y-6">
          {/* 4 Express Key-Fact Tiles (Price, Date, Rarity, Edition) */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/15 to-orange-500/5 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
                {t("estimate")}
              </p>
              <p className="mt-1 text-sm font-extrabold text-amber-300">
                {latestValuation
                  ? `${currency(latestValuation.valueMin, latestValuation.currency, locale)} – ${currency(latestValuation.valueMax, latestValuation.currency, locale)}`
                  : t("noEstimateShort")}
              </p>
              {latestValuation && (
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {latestValuation.condition} · {latestValuation.observedAt}
                </p>
              )}
            </div>
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t("releaseDate")}
              </p>
              <p className="mt-1 text-sm font-extrabold text-foreground">
                {releaseDate ?? releaseYear ?? "—"}
              </p>
              {releaseYear && (
                <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{releaseYear}</p>
              )}
            </div>
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t("rarity")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-sm font-extrabold text-foreground">
                  #{card.cardNumber}
                </span>
                {card.rarity && (
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${theme.badge}`}
                  >
                    {card.rarity}
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t("edition")}
              </p>
              <p className="mt-1 text-sm font-extrabold text-foreground">{editionLabel}</p>
              {series.publisher && (
                <p className="mt-0.5 text-[10px] text-muted-foreground">{series.publisher}</p>
              )}
            </div>
          </section>

          {/* Model-Aware Structured Recto & Verso Transcription Showcase */}
          <CardDetailTranscriptionSection
            seriesName={series.name}
            description={card.description}
            labels={{
              title: t("transcriptionTitle"),
              modelLabel: t("transcriptionModelLabel"),
              specsTitle: t("transcriptionSpecsTitle"),
              frontTitle: t("transcriptionFrontTitle"),
              backTitle: t("transcriptionBackTitle"),
              originalLabel: t("transcriptionOriginal"),
              frenchLabel: t("transcriptionFrench"),
              pendingNotice: t("transcriptionPending"),
              pendingSide: t("transcriptionPendingSide"),
            }}
          />

          {/* Native DBFR Auctions & Exchange Teaser (zero external purchase links) */}
          <section className="rounded-2xl border border-amber-400/30 bg-gradient-to-r from-orange-500/12 via-amber-500/10 to-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  {t("auctionsComingSoonTitle")}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t("auctionsComingSoonNote")}
                </p>
              </div>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-200">
                {t("comingSoonBadge")}
              </span>
            </div>
          </section>

          {/* Core Identity Panel */}
          <section className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-card via-card to-orange-500/[0.05] p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
                #{card.cardNumber}
              </span>
              {card.rarity && (
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider ${theme.badge}`}
                >
                  {card.rarity}
                </span>
              )}
              <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200">
                {editionLabel}
              </span>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {frenchName && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("nameFr")}
                  </dt>
                  <dd className="mt-0.5 font-semibold text-foreground">{frenchName}</dd>
                </div>
              )}
              {japaneseName && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("nameJa")}
                  </dt>
                  <dd className="mt-0.5 font-semibold text-foreground">{japaneseName}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("series")}
                </dt>
                <dd className="mt-0.5">
                  <Link
                    href={`/wiki/cards?series=${encodeURIComponent(series.id)}`}
                    className="font-semibold text-amber-300 hover:underline"
                  >
                    {series.name}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("set")}
                </dt>
                <dd className="mt-0.5">
                  <Link
                    href={`/wiki/cards?series=${encodeURIComponent(series.id)}&set=${encodeURIComponent(set.id)}`}
                    className="font-semibold text-amber-300 hover:underline"
                  >
                    {set.name}
                  </Link>
                </dd>
              </div>
              {releaseDate && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("releaseDate")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">{releaseDate}</dd>
                </div>
              )}
              {series.publisher && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("publisher")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">{series.publisher}</dd>
                </div>
              )}
              {set.productCode && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("productCode")}
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs text-foreground">{set.productCode}</dd>
                </div>
              )}
            </dl>

            {/* Bridge to Shenron Wiki Characters */}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-4">
              <Link
                href={`/wiki/characters?search=${encodeURIComponent(displayName.split(" ")[0] ?? displayName)}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-orange-400/40 bg-orange-500/15 px-3 text-xs font-bold text-orange-200 transition-colors hover:bg-orange-500/25"
              >
                {t("exploreWikiCharacter")} →
              </Link>
            </div>
          </section>

          {/* Price Valuation History */}
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-bold text-foreground">{t("estimateHistory")}</h2>
            {valuations.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">{t("noEstimate")}</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {valuations.map((val) => (
                  <li
                    key={val.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-amber-300">
                        {t("estimateRange", {
                          min: currency(val.valueMin, val.currency, locale),
                          max: currency(val.valueMax, val.currency, locale),
                        })}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {t("estimateCondition", { condition: val.condition })} ·{" "}
                        {t("estimateDate", { date: val.observedAt })}
                      </p>
                    </div>
                    {val.sourceUrl && (
                      <a
                        href={val.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-sky-300 hover:underline"
                      >
                        {val.sourceLabel} ↗
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-muted-foreground">{t("notFinancialAdvice")}</p>
          </section>

          {/* Editorial Sources & Image Provenance */}
          <section className="rounded-2xl border border-border bg-card p-5 text-xs">
            <h2 className="text-sm font-bold text-foreground">{t("sources")}</h2>
            <div className="mt-2.5 space-y-2 text-muted-foreground">
              <p>
                <span className="font-semibold text-foreground">{t("source")}:</span>{" "}
                <a
                  href={card.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 hover:underline"
                >
                  {card.sourceLabel} ↗
                </a>{" "}
                ({t("sourceAccessed", { date: card.sourceAccessedAt })})
              </p>
              {card.frontImageSourceUrl && (
                <p>
                  <span className="font-semibold text-foreground">{t("imageCredit")}:</span>{" "}
                  <a
                    href={card.frontImageSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-300 hover:underline"
                  >
                    {card.frontImageRights || card.frontImageSourceUrl} ↗
                  </a>
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Cross-Edition Counterpart Cards Strip */}
      {crossEditionCards.length > 0 && (
        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">{t("crossEditionCards")}</h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {crossEditionCards.map((other) => {
              const oName = cleanCardDisplayName(
                locale === "ja"
                  ? (other.nameJa ?? other.nameFr ?? other.name)
                  : (other.nameFr ?? other.nameJa ?? other.name),
              );
              const oTheme = getRarityTheme(other.rarity);
              return (
                <Link
                  key={other.id}
                  href={`/wiki/cards/${encodeURIComponent(other.slug)}`}
                  prefetch={false}
                  className={`group relative block aspect-[59/86] overflow-hidden rounded-xl border bg-slate-950 transition-transform duration-200 hover:-translate-y-1 ${oTheme.border}`}
                >
                  {other.frontImageUrl ? (
                    <img
                      src={assetUrl(other.frontImageUrl)}
                      alt={oName}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-slate-900 font-mono text-xs font-bold text-amber-200">
                      #{other.cardNumber}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-2 pt-6 pb-1.5">
                    <p className="truncate font-mono text-[9px] font-bold text-sky-300">
                      {other.seriesName}
                    </p>
                    <p className="line-clamp-1 text-[11px] font-bold text-white">
                      #{other.cardNumber} {oName}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Same Set Neighbors Strip (7-column aligned) */}
      {neighbors.length > 1 && (
        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">{t("sameSetCards")}</h2>
            <Link
              href={`/wiki/cards?series=${encodeURIComponent(series.id)}&set=${encodeURIComponent(set.id)}`}
              prefetch={false}
              className="text-xs font-semibold text-amber-300 hover:underline"
            >
              {t("viewWholeSet")} →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {neighbors.map((neighbor) => {
              const isCurrent = neighbor.id === card.id;
              const nName =
                locale === "ja"
                  ? (neighbor.nameJa ?? neighbor.nameFr ?? neighbor.name)
                  : (neighbor.nameFr ?? neighbor.nameJa ?? neighbor.name);
              const nTheme = getRarityTheme(neighbor.rarity);
              return (
                <Link
                  key={neighbor.id}
                  href={`/wiki/cards/${encodeURIComponent(neighbor.slug)}`}
                  prefetch={false}
                  className={`group relative block aspect-[59/86] overflow-hidden rounded-xl border bg-slate-950 transition-transform duration-200 hover:-translate-y-1 ${
                    isCurrent ? "border-amber-400 ring-2 ring-amber-400/60" : nTheme.border
                  }`}
                >
                  {neighbor.frontImageUrl ? (
                    <img
                      src={assetUrl(neighbor.frontImageUrl)}
                      alt={nName}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-slate-900 font-mono text-xs font-bold text-amber-200">
                      #{neighbor.cardNumber}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-2 pt-6 pb-1.5">
                    <p className="font-mono text-[10px] font-bold text-amber-300">
                      #{neighbor.cardNumber}
                    </p>
                    <p className="line-clamp-1 text-[11px] font-bold text-white">{nName}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </WikiIndexPage>
  );
}
