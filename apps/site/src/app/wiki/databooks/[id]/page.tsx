import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DomainBar } from "@/components/kit";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { LienExterne, Livre, Micro } from "@aphrody/shenron-ui/icones";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import { DatabookReader } from "@/components/databooks/DatabookReader";
import { ViewTransition } from "@aphrody/shenron-ui/layout/ViewTransition";
import { WikiEditBar } from "@/components/wiki/WikiEditBar";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { resolveDatabookCategory } from "@/lib/databook-categories";
import { assetUrl, dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { mediaCanonicalUrl } from "@/lib/tv";
import { JsonLd } from "@/components/JsonLd";
import { isDatabookIndexable, parseDatabookId } from "@/lib/databooks-rules";
import { toMillis, yearOf } from "@/lib/epoch";
import { FavoriteButton } from "@/components/FavoriteButton";
import { TrackHistory } from "@/components/history/TrackHistory";
import { EntityAssetActionBar } from "@/components/media/EntityAssetActionBar";
import { MediaPager } from "@/components/media/MediaPager";
import { AccesApi } from "@/components/manga/AccesApi";
import { databookVariantUrl, publicDatabookImage } from "@/lib/databook-media";
import { T, TDate } from "@/components/T";

export const revalidate = 3600;

// Les anciennes fiches Anime Comics ont été fusionnées dans les volumes Manga
// équivalents. On garde une redirection permanente pour tous les liens et
// signets historiques, sans exposer une fiche vide après le masquage logique.
const MIGRATED_ANIME_COMICS: Record<number, number> = {
  32: 417,
  33: 416,
  48: 420,
  312: 418,
  443: 404,
  444: 405,
  445: 406,
  446: 407,
  447: 408,
  448: 409,
  449: 410,
  450: 411,
  451: 412,
  452: 413,
  453: 414,
  454: 415,
  455: 416,
  456: 417,
};

const MIGRATED_BOOKS_TO_MANGA: Record<number, number> = {
  ...MIGRATED_ANIME_COMICS,
  465: 701,
  469: 702,
  470: 703,
  471: 704,
  472: 705,
  473: 706,
  474: 707,
  475: 708,
  476: 709,
  477: 710,
  478: 711,
  479: 712,
  480: 713,
  481: 714,
  482: 715,
  483: 716,
  484: 717,
  485: 718,
};

const MIGRATED_LIGHT_NOVELS = new Set([58, 59]);

/**
 * Description de repli, composée à partir des données réelles de la fiche.
 *
 * 272 des 318 databooks n'ont pas de description rédigée. Le repli était une
 * seule phrase gabarit — donc **272 méta-descriptions identiques**, exactement ce
 * qu'un moteur traite comme du contenu dupliqué. Ici, catégorie, auteur, année et
 * nombre de planches produisent une phrase différente par ouvrage, à partir de
 * faits vérifiés plutôt que d'un texte inventé.
 */
function descriptionDeRepli(book: {
  title: string;
  title_ja: string | null;
  author: string | null;
  published_at: number | null;
  category: string | null;
  kind: string;
  pages: { image: string | null }[];
}): string {
  const nature =
    book.kind === "interview"
      ? "Interview"
      : book.kind === "artbook"
        ? "Artbook"
        : (book.category ?? "Guide officiel");
  const bouts: string[] = [`${nature} Dragon Ball : ${book.title}`];
  if (book.title_ja) bouts.push(book.title_ja);
  const meta: string[] = [];
  if (book.author) meta.push(book.author);
  const annee = yearOf(book.published_at);
  if (annee !== null) meta.push(String(annee));
  const planches = book.pages.filter((p) => publicDatabookImage(p.image)).length;
  if (planches > 0) meta.push(`${planches} planche${planches > 1 ? "s" : ""} consultables`);
  if (meta.length) bouts.push(meta.join(" · "));
  return `${bouts.join(" — ")}.`;
}

function plainText(md: string, max = 160): string {
  const t = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[#*_`>~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

// Pré-rend tous les databooks au build → cache CDN.
// Utilise `databookIds()` pour ne transférer que les entiers d'identifiants sans charger
// les gros payloads JSONB (pages, transcriptions textuelles) en mémoire de build.
export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const ids = await dbUniverse.databookIds();
  return (ids ?? []).map((id) => ({ id: String(id) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const n = parseDatabookId(id);
  if (n !== null && MIGRATED_LIGHT_NOVELS.has(n)) permanentRedirect(mediaCanonicalUrl("/manga"));
  if (n !== null && MIGRATED_BOOKS_TO_MANGA[n])
    permanentRedirect(mediaCanonicalUrl(`/manga/volume/${MIGRATED_BOOKS_TO_MANGA[n]}`));
  const book = n === null ? null : await dbUniverse.databook(n);
  if (!book) notFound();
  const description = book.description ? plainText(book.description) : descriptionDeRepli(book);
  const coverRaw = publicDatabookImage(book.cover);
  const cover = coverRaw ? (databookVariantUrl(coverRaw, null) ?? assetUrl(coverRaw)) : undefined;
  const indexable = isDatabookIndexable(book);
  return {
    title: `${book.title} — Databooks`,
    description,
    keywords: mergeKeywords(
      [
        book.title,
        book.title_ja,
        book.category,
        book.author,
        book.isbn,
        "databooks Dragon Ball",
        "Daizenshuu",
        "Chozenshu",
        "guides officiels Akira Toriyama",
      ],
      DRAGON_BALL_MEDIA_KEYWORDS,
    ),
    robots: indexable ? { index: true, follow: true } : { index: false, follow: true },
    ...ogMeta({
      title: book.title,
      description,
      image: cover,
      // `n` et non `id` : `parseDatabookId` accepte les zéros de tête, donc
      // `/wiki/databooks/007` servait la fiche 7 en se déclarant canonique à
      // SA propre URL — un doublon indexable fabricable depuis l'extérieur.
      canonical: mediaCanonicalUrl(`/databooks/${n}`),
    }),
  };
}

export default async function DatabookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = parseDatabookId(id);
  if (n !== null && MIGRATED_LIGHT_NOVELS.has(n)) permanentRedirect(mediaCanonicalUrl("/manga"));
  if (n !== null && MIGRATED_BOOKS_TO_MANGA[n])
    permanentRedirect(mediaCanonicalUrl(`/manga/volume/${MIGRATED_BOOKS_TO_MANGA[n]}`));
  // Sequential Hyperdrive reads: avoid concurrent pg.Client contention on Cloudflare Workers.
  const book = n === null ? null : await dbUniverse.databook(n);
  if (!book) notFound();
  const neighbors = await dbUniverse
    .databookNeighbors(book.id)
    .catch(() => ({ prev: null, next: null, related: [] }));

  const prevBook = neighbors?.prev ?? null;
  const nextBook = neighbors?.next ?? null;
  const relatedBooks = neighbors?.related ?? [];

  const category = resolveDatabookCategory(book.category);
  const isInterview = book.kind === "interview" || category === "Interview";
  const coverRaw = publicDatabookImage(book.cover);
  const coverOriginal = coverRaw
    ? (databookVariantUrl(coverRaw, null) ?? assetUrl(coverRaw))
    : null;
  const coverDisplay = coverRaw ? (databookVariantUrl(coverRaw, 720) ?? coverOriginal) : null;
  const coverThumb = coverRaw ? (databookVariantUrl(coverRaw, 360) ?? coverDisplay) : null;
  const coverAmbient = coverRaw ? (databookVariantUrl(coverRaw, 160) ?? coverDisplay) : null;
  // Les scans publics DragonballCN sont des pages consultables et comptent
  // comme contenu, au même titre qu'une planche locale ou transcrite.
  const filledPages = book.pages.filter(
    (p) => Boolean(publicDatabookImage(p.image)) || Boolean(p.text?.trim()),
  );
  const hasPages = filledPages.length > 0;
  // Une fiche reste utile avant la fin de sa transcription : le repli ne
  // prétend pas résumer l'ouvrage, il expose uniquement ses métadonnées
  // structurées déjà vérifiées.
  const displayDescription = book.description?.trim() || descriptionDeRepli(book);

  // Charge initiale du lecteur. Mesuré le 2026-08-31 avant ce découpage :
  // `/wiki/databooks/4` (Daizenshuu 7, 313 planches) pesait 459 Ko, dont
  // 412 Ko de charge RSC — l'essentiel étant 281 197 signes de japonais que
  // le visiteur ne verra jamais, puisqu'il lit une planche à la fois. On
  // n'envoie que les premières ; `aDuTexte` dit au lecteur qu'une
  // transcription existe pour les autres, sans la transporter.
  const TEXTES_EMBARQUES = 4;
  const pagesDuLecteur = book.pages.map((p, i) => ({
    number: p.number,
    image: publicDatabookImage(p.image),
    text: i < TEXTES_EMBARQUES ? p.text : null,
    aDuTexte: Boolean(p.text && p.text.trim()),
    // Booléen, donc négligeable dans la charge RSC — contrairement aux
    // transcriptions, qu'on ne transporte plus qu'à la demande.
    verifiee: p.verifiee === true,
  }));

  // Balisage de la fiche. Les 318 databooks n'avaient AUCUN JSON-LD alors que
  // tous les autres types du wiki en ont un : ni type d'entité, ni auteur, ni
  // date pour les moteurs. Une interview est un `Article`, un artbook ou un
  // guide est un `Book`.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": isInterview ? "Article" : "Book",
    url: mediaCanonicalUrl(`/databooks/${book.id}`),
    name: book.title,
    headline: book.title,
    alternateName: book.title_ja ?? undefined,
    inLanguage: "fr",
    image: coverOriginal || undefined,
    description: book.description ? plainText(book.description, 300) : undefined,
    author: book.author ? { "@type": "Person", name: book.author } : undefined,
    datePublished: book.published_at
      ? new Date(toMillis(book.published_at)).toISOString().split("T")[0]
      : undefined,
    // `numberOfPages` n'a de sens que pour un ouvrage réellement paginé.
    // Les planches RÉELLEMENT présentes, pas les emplacements : un ouvrage
    // peut porter des slots créés au studio avant numérisation, et annoncer
    // à Google plus de pages que la fiche n'en montre.
    ...(isInterview
      ? {}
      : { isbn: book.isbn ?? undefined, numberOfPages: filledPages.length || undefined }),
    isBasedOn: book.source_url ?? undefined,
  };

  // `min-w-0` sur le conteneur : c'est un élément flex de `main` (colonne).
  // Sans lui il garde `min-width: auto`, donc la largeur MIN-CONTENT de ses
  // enfants — et le lecteur en mode paginé (carrousel Swiper) la fait exploser.
  // Mesuré sur mobile 390 px : la page passait à 1 200 px de large et défilait
  // horizontalement dès qu'on basculait en mode paginé.
  return (
    <div className="wiki-container min-w-0">
      <JsonLd data={jsonLd as never} />
      <TrackHistory
        kind="databook"
        id={book.id}
        title={book.title}
        href={`/wiki/databooks/${book.id}`}
        image={coverThumb ?? coverRaw}
        caption={`${category}${filledPages.length ? ` · ${filledPages.length} pages` : ""}`}
      />
      <DomainBar domain="wiki" />
      <Breadcrumbs
        items={[
          {
            label: "Databooks",
            display: <T k="wiki.databooks.breadcrumb" />,
            href: "/wiki/databooks",
          },
          { label: book.title },
        ]}
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/wiki/databooks"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dbz-border/60 bg-dbz-surface/50 px-3 py-1.5 text-xs font-medium text-dbz-muted transition-colors hover:border-dbz-orange/50 hover:text-dbz-text"
        >
          <Livre className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
          <T k="wiki.databooks.detail.backToLibrary" />
        </Link>
        <WikiEditBar
          table="db_databooks"
          id={book.id}
          indexHref="/wiki/databooks"
          label={book.title}
        />
      </div>

      {/* Hero éditorial : couverture en vedette + métadonnées structurées + accès direct aux planches */}
      <section className="relative overflow-hidden rounded-2xl border border-dbz-orange/30 bg-dbz-card/85 p-5 shadow-lg shadow-black/30 sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] bg-gradient-to-r from-dbz-orange via-dbz-yellow/70 to-transparent"
        />
        {coverAmbient && (
          <img
            src={coverAmbient}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-[0.12] blur-3xl saturate-125"
          />
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-dbz-bg/60 via-dbz-card/85 to-dbz-bg/95"
        />

        <div className="relative z-10 flex flex-col gap-6 sm:gap-8 lg:flex-row lg:items-start lg:gap-10">
          {/* Couverture (format livre avec tranche discrète) */}
          <div className="mx-auto w-full max-w-[260px] shrink-0 sm:max-w-[280px] lg:mx-0 lg:w-[270px]">
            <div className="relative overflow-hidden rounded-xl border border-white/15 bg-zinc-950 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)]">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 z-20 w-[4px] bg-gradient-to-r from-black/50 via-white/20 to-transparent"
              />
              {coverDisplay ? (
                <ViewTransition name={`databook-img-${book.id}`} share="morph">
                  <img
                    src={coverDisplay}
                    width={400}
                    height={600}
                    fetchPriority="high"
                    decoding="async"
                    alt={book.title}
                    className="relative z-10 mx-auto h-auto max-h-[44vh] w-full object-contain lg:max-h-none"
                  />
                </ViewTransition>
              ) : (
                <div className="relative z-10 flex aspect-[2/3] items-center justify-center bg-zinc-900">
                  {isInterview ? (
                    <Micro className="h-16 w-16 text-white/20" />
                  ) : (
                    <Livre className="h-16 w-16 text-white/20" />
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Identité + actions + fiche technique */}
          <div className="min-w-0 flex-1 space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <DragonBall stars={4} size={18} decorative />
                <span className="inline-flex items-center rounded-md border border-dbz-orange/35 bg-dbz-orange/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
                  <T
                    k={
                      isInterview
                        ? "wiki.databooks.detail.kindInterview"
                        : "wiki.databooks.detail.kindDatabook"
                    }
                  />
                </span>
                <span className="inline-flex items-center rounded-md border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/75">
                  {category}
                </span>
              </div>

              <h1 className="font-saiyan text-[clamp(1.75rem,5.5vw,2.75rem)] uppercase leading-[1.08] tracking-wide text-white [overflow-wrap:anywhere]">
                {book.title}
              </h1>

              {book.title_ja && (
                <p
                  lang="ja"
                  className="font-jp text-base font-bold tracking-wider text-dbz-yellow/90 [overflow-wrap:anywhere] sm:text-lg"
                >
                  {book.title_ja}
                </p>
              )}
            </div>

            {/* Actions principales */}
            <div className="flex flex-wrap items-center gap-3">
              {hasPages && (
                <a
                  href="#databook-page-reader-heading"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-dbz-orange px-5 py-2.5 text-sm font-bold text-black transition-colors hover:bg-dbz-yellow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-yellow"
                >
                  <Livre className="h-4 w-4" aria-hidden />
                  <T
                    k="wiki.databooks.detail.readPlatesCta"
                    values={{ count: filledPages.length }}
                  />
                </a>
              )}
              <FavoriteButton
                kind="databook"
                id={book.id}
                title={book.title}
                href={`/wiki/databooks/${book.id}`}
                image={coverRaw}
                caption={category}
              />
              {book.source_url && (
                <a
                  href={book.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-orange/50 hover:text-dbz-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
                >
                  <LienExterne className="h-3.5 w-3.5" aria-hidden />
                  <T k="episodePage.officialSource" />
                </a>
              )}
            </div>

            {/* Grille de métadonnées compacte */}
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-black/25 p-3.5 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-[11px] text-white/50">
                  <T k="catalog.fields.category" />
                </dt>
                <dd className="mt-0.5 font-semibold text-dbz-orange">{category}</dd>
              </div>
              {book.published_at && (
                <div>
                  <dt className="text-[11px] text-white/50">
                    <T k="catalog.fields.publishedAt" />
                  </dt>
                  <dd className="mt-0.5 font-semibold text-white">
                    <TDate value={toMillis(book.published_at)} format="long" />
                  </dd>
                </div>
              )}
              {book.author && (
                <div>
                  <dt className="text-[11px] text-white/50">
                    <T k="catalog.fields.author" />
                  </dt>
                  <dd className="mt-0.5 break-words font-semibold text-white">{book.author}</dd>
                </div>
              )}
              {hasPages && (
                <div>
                  <dt className="text-[11px] text-white/50">
                    <T k="catalog.fields.pageCount" />
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-white">
                    {filledPages.length}
                  </dd>
                </div>
              )}
              {book.isbn && (
                <div className="col-span-2 sm:col-span-2">
                  <dt className="text-[11px] text-white/50">
                    <T k="mangaCatalog.isbn" />
                  </dt>
                  <dd className="mt-0.5 break-all font-semibold tabular-nums text-white/90">
                    {book.isbn}
                  </dd>
                </div>
              )}
            </dl>

            {/* Résumé éditorial */}
            <div className="prose prose-invert wiki-content max-w-none rounded-xl border border-white/10 bg-dbz-surface/40 p-4 text-sm sm:p-5">
              <WikiMarkdown body={displayDescription} />
            </div>
          </div>
        </div>
      </section>

      {/* Lecteur planche par planche (image + texte sous chaque page).
			    Hors du layout 2 colonnes pour maximiser la largeur utile et
			    éviter que le chrome/nav masque le haut des scans. */}
      {hasPages && (
        <section
          className="mt-10 min-w-0 space-y-4 sm:mt-16"
          aria-labelledby="databook-page-reader-heading"
        >
          <div className="flex items-end justify-between gap-4 border-b border-dbz-border/50 pb-3">
            <h2
              id="databook-page-reader-heading"
              className="scroll-mt-36 font-saiyan text-2xl uppercase tracking-wider text-dbz-yellow sm:text-3xl"
            >
              <T k="wiki.databooks.detail.pagesTitle" />
            </h2>
            <span className="hidden text-[11px] font-bold uppercase tracking-widest text-white/50 sm:inline">
              <T k="wiki.databooks.detail.pagesHint" />
            </span>
          </div>
          {/* Les numéros éditoriaux exacts sont conservés (les slots vides
					    sont filtrés dans le reader), mais la transcription n'est
					    embarquée que pour les premières planches : le reste arrive
					    de `/api/databooks/:id/texts` au fil de la lecture. */}
          <DatabookReader
            pages={pagesDuLecteur}
            title={book.title}
            bookId={book.id}
            coverUrl={coverThumb}
            category={category}
          />
        </section>
      )}

      {relatedBooks.length > 0 && (
        <section className="mt-12 space-y-4" aria-labelledby="databook-same-collection-heading">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="databook-same-collection-heading"
              className="flex items-center gap-2 font-display text-lg font-bold text-white sm:text-xl"
            >
              <span className="inline-block h-4 w-1 rounded-full bg-dbz-orange" aria-hidden />
              <T k="wiki.databooks.detail.sameCollectionTitle" />
            </h2>
            <span className="text-xs text-white/50 tabular-nums">
              <T
                k="wiki.databooks.detail.sameCollectionCount"
                values={{ count: relatedBooks.length }}
              />
            </span>
          </div>
          <ul className="-mx-1 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {relatedBooks.map((rel) => {
              const relCover = databookVariantUrl(rel.cover, 360);
              const relYear = yearOf(rel.publishedAt);
              return (
                <li key={rel.id} className="w-[146px] shrink-0 snap-start sm:w-[162px]">
                  <Link
                    href={`/wiki/databooks/${rel.id}`}
                    className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg"
                  >
                    <div className="profile-card-holo relative aspect-[2/3] overflow-hidden rounded-r-xl rounded-l-[4px] border border-white/15 border-l-2 border-l-white/30 bg-dbz-card shadow-md shadow-black/40 transition-all duration-300 group-hover:-translate-y-1 group-hover:border-dbz-orange/80">
                      {relCover ? (
                        <img
                          src={relCover}
                          alt={rel.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-900 p-3 text-center">
                          <Livre className="h-7 w-7 text-white/25" aria-hidden />
                          <span className="line-clamp-3 text-[11px] font-semibold text-white/65">
                            {rel.title}
                          </span>
                        </div>
                      )}
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/40 via-white/10 to-transparent"
                      />
                    </div>
                    <p className="mt-2 line-clamp-2 font-display text-xs font-semibold leading-snug text-white/90 transition-colors group-hover:text-dbz-orange">
                      {rel.title}
                    </p>
                    {relYear !== null && (
                      <p className="mt-0.5 text-[10px] tabular-nums text-white/50">{relYear}</p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="mt-10 space-y-6">
        <EntityAssetActionBar
          entityType="databook"
          entityId={String(book.id)}
          title={book.title}
          coverUrl={coverOriginal}
        />

        <AccesApi
          chemin={`/api/databooks/${book.id}`}
          legende={`${book.title} — ${filledPages.length} planches indexées`}
          variantes={[
            {
              label: "Transcriptions",
              chemin: `/api/databooks/${book.id}/texts`,
            },
            {
              label: "Contexte & Assets",
              chemin: `/api/assets/context?type=databook&id=${book.id}`,
            },
          ]}
        />

        {(prevBook || nextBook) && (
          <MediaPager
            ariaLabel="Navigation entre databooks"
            ratio="poster"
            prev={
              prevBook
                ? {
                    href: `/wiki/databooks/${prevBook.id}`,
                    label: "Databook précédent",
                    title: prevBook.title,
                    image: databookVariantUrl(prevBook.cover, 160),
                  }
                : null
            }
            next={
              nextBook
                ? {
                    href: `/wiki/databooks/${nextBook.id}`,
                    label: "Databook suivant",
                    title: nextBook.title,
                    image: databookVariantUrl(nextBook.cover, 160),
                  }
                : null
            }
          />
        )}
      </div>

      <EntityParticipation
        kind="databook"
        id={book.id}
        path={`/wiki/databooks/${book.id}`}
        label={book.title}
        contributeColumn={null}
      />
    </div>
  );
}
