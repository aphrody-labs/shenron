import { mangaData } from "@/lib/manga-data";
import { JAPANESE_FULL_COLOR_CATALOGUE } from "@aphrody/shenron-config/manga-catalogue";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { WikiMediaMetrics } from "@/components/wiki/WikiMediaCatalogue";
import { WikiMediaText } from "@/components/wiki/WikiMediaText";
import { getLocale } from "next-intl/server";
import { MangaUIText } from "@/lib/manga-ui-text";
import { SectionHeading } from "@aphrody/shenron-ui/layout/SectionHeading";
import { T } from "@/components/T";
import { ContinueRail } from "@/components/history/ContinueRail";
import { dbUniverse } from "@/lib/db-universe";
import { pageHero } from "@/lib/banner-config";
import { MangaVolumeGrid } from "@/components/manga/MangaVolumeGrid";
import { MangaInfoSection } from "@/components/manga/MangaInfoSection";
import { SERIE_COULEUR } from "@/lib/manga-editions";
import { MangaDialogueSearch } from "@/components/manga/MangaDialogueSearch";
import { ogMeta } from "@/lib/og";
import { LibraryNav } from "@/components/library/LibraryNav";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import IndexLoading from "./IndexLoading";

export const dynamic = "force-dynamic";

const title = "Manga Dragon Ball — l'œuvre originale";
const description =
  "Découvre les tomes de Dragon Ball et Dragon Ball Super, et lis les chapitres planche par planche dans le lecteur de scan DBFR.";

export const metadata: Metadata = {
  title,
  description,
  ...ogMeta({
    title: "Manga Dragon Ball — tomes & chapitres",
    description,
    type: "website",
    canonical: "/wiki/manga",
  }),
};

type MangaSearchParams = Record<string, string | string[] | undefined>;

export default function MangaIndexPage({
  searchParams,
}: {
  searchParams: Promise<MangaSearchParams>;
}) {
  return (
    <Suspense fallback={<IndexLoading />}>
      <MangaIndexContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MangaIndexContent({ searchParams }: { searchParams: Promise<MangaSearchParams> }) {
  const initialParams = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") initialParams.set(key, value);
    else if (Array.isArray(value)) value.forEach((entry) => initialParams.append(key, entry));
  }
  const [
    dbVols,
    dbsVols,
    dbkzVols,
    soshuhenVols,
    animeZVols,
    animeMovieVols,
    dbgtAnimeVols,
    dbsAnimeVols,
    dbjpVols,
    araleVols,
    catalogVols,
    readableData,
    mediaWorksList,
  ] = await Promise.all([
    mangaData.mangaVolumes("DB"),
    mangaData.mangaVolumes("DBS"),
    mangaData.mangaVolumes("DBKZ"),
    mangaData.mangaVolumes("SOSH"),
    mangaData.mangaVolumes("DBZ_ANIME_COMICS"),
    mangaData.mangaVolumes("DB_MOVIES"),
    mangaData.mangaVolumes("DBGT_ANIME_COMICS"),
    mangaData.mangaVolumes("DBS_ANIME_COMICS"),
    mangaData.mangaVolumes("DBJP"),
    mangaData.mangaVolumes("ARALE"),
    mangaData.mangaCatalogVolumes(),
    mangaData.readableMangaChapters(),
    dbUniverse.mediaWorks({ kind: "manga" }),
  ]);

  const mediaWorks = mediaWorksList ?? [];

  const mapVolumes = (
    vols: {
      volumes?: Array<{
        id: number;
        series: string;
        volume_number: number;
        title: string | null;
        cover: string | null;
        published_at?: number | null;
        isbn?: string | null;
        source_url?: string | null;
        source_label?: string | null;
      }>;
    } | null,
  ) =>
    (vols?.volumes ?? [])
      .filter((v) => v.volume_number > 0)
      .map((v) => ({
        id: v.id,
        series: v.series,
        volumeNumber: v.volume_number,
        title: v.title,
        cover: v.cover,
        publishedAt: v.published_at ?? null,
        isbn: v.isbn ?? null,
        sourceUrl: v.source_url ?? null,
        sourceLabel: v.source_label ?? null,
      }));

  const dbVolumes = mapVolumes(dbVols);
  const dbsVolumes = mapVolumes(dbsVols);
  const kanzenbanVolumes = mapVolumes(dbkzVols);
  const soshuhenVolumes = mapVolumes(soshuhenVols);
  const animeZVolumes = mapVolumes(animeZVols);
  const animeMovieVolumes = mapVolumes(animeMovieVols);
  const dbjpVolumes = mapVolumes(dbjpVols);
  const dbgtAnimeVolumes = mapVolumes(dbgtAnimeVols);
  const dbsAnimeVolumes = mapVolumes(dbsAnimeVols);
  const araleVolumes = mapVolumes(araleVols);
  const catalogVolumes = mapVolumes(catalogVols);

  const allChapters = readableData?.chapters ?? [];

  // The catalogue sends chapter metadata once for client filtering and pagination.
  // Reader pages stay on their detail route; only three real preview URLs are warmed on intent.
  const colorChapters = allChapters.filter((ch) => ch.series === SERIE_COULEUR);
  const colorVolumeIds = [
    ...new Set(colorChapters.map((ch) => ch.volume_id).filter((v): v is number => v != null)),
  ];

  const readableChapters = allChapters.map((ch) => ({
    id: ch.id,
    chapter_number: ch.chapter_number,
    title: ch.title,
    series: ch.series,
    cover: ch.cover,
    // Cards only warm the first three images; the reader fetches the full chapter.
    pages: ch.pages?.slice(0, 3),
    volume_id: ch.volume_id,
    reader_extent: ch.reader_extent,
    pageCount: ch.pages?.length ?? 0,
  }));

  // L'éditeur des bannières pilote explicitement ce hero. Les couvertures restent
  // dans la grille : elles ne doivent pas masquer une valeur administrée.
  const heroImage = await pageHero("manga");
  const allVolumes = [
    ...dbVolumes,
    ...dbsVolumes,
    ...kanzenbanVolumes,
    ...soshuhenVolumes,
    ...animeZVolumes,
    ...animeMovieVolumes,
    ...dbgtAnimeVolumes,
    ...dbsAnimeVolumes,
    ...dbjpVolumes,
    ...araleVolumes,
  ];
  const displayedSeries = new Set(allVolumes.map((volume) => volume.series));
  const otherVolumes = catalogVolumes.filter((volume) => !displayedSeries.has(volume.series));
  const completeCatalog = [...allVolumes, ...otherVolumes];
  const readableVolumeIds = new Set(
    allChapters.map((chapter) => chapter.volume_id).filter((id): id is number => id != null),
  );
  for (const volumeId of colorVolumeIds) readableVolumeIds.add(volumeId);
  const readableVolumeCount = completeCatalog.filter((volume) =>
    readableVolumeIds.has(volume.id),
  ).length;
  const coveredVolumes = completeCatalog.filter((volume) => Boolean(volume.cover?.trim())).length;
  const number = new Intl.NumberFormat(await getLocale());

  return (
    <WikiIndexPage
      category="manga"
      eyebrow={<WikiMediaText name="mangaEyebrow" />}
      title={<WikiMediaText name="mangaTitle" />}
      lead={
        <WikiMediaText
          name="mangaLead"
          values={{
            readable: number.format(readableVolumeCount),
            chapters: number.format(allChapters.length),
            total: number.format(completeCatalog.length),
          }}
        />
      }
      image={heroImage}
      crumbs={[{ label: "Manga" }]}
      contributeKey="kit.contribute.what.volume"
    >
      <WikiMediaMetrics
        label={<WikiMediaText name="coverage" />}
        items={[
          {
            key: "catalogued",
            label: <WikiMediaText name="cataloguedVolumes" />,
            value: number.format(completeCatalog.length),
            hint: (
              <WikiMediaText name="coverCount" values={{ count: number.format(coveredVolumes) }} />
            ),
          },
          {
            key: "readable",
            label: <WikiMediaText name="readableVolumes" />,
            value: number.format(readableVolumeCount),
          },
          {
            key: "chapters",
            label: <WikiMediaText name="chapters" />,
            value: number.format(allChapters.length),
          },
          {
            key: "colour",
            label: <WikiMediaText name="colourChapters" />,
            value: number.format(colorChapters.length),
          },
        ]}
      />
      <LibraryNav />
      <ContinueRail kinds={["chapter"]} titleKey="history.resumeReading" />
      <MangaVolumeGrid
        initialSearch={initialParams.toString()}
        dbVolumes={dbVolumes}
        dbsVolumes={dbsVolumes}
        kanzenbanVolumes={kanzenbanVolumes}
        soshuhenVolumes={soshuhenVolumes}
        animeZVolumes={animeZVolumes}
        animeMovieVolumes={animeMovieVolumes}
        dbgtAnimeVolumes={dbgtAnimeVolumes}
        dbsAnimeVolumes={dbsAnimeVolumes}
        dbjpVolumes={dbjpVolumes}
        araleVolumes={araleVolumes}
        otherVolumes={otherVolumes}
        readableChapters={readableChapters}
        colorVolumeIds={colorVolumeIds}
        colorChapterCount={colorChapters.length}
      />
      <details className="mt-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-border/80">
        <summary className="flex min-h-11 cursor-pointer select-none items-center font-semibold text-foreground transition-colors hover:text-dbz-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-lg">
          <MangaUIText name="dialogue" />
        </summary>
        <div className="pt-2">
          <MangaDialogueSearch />
        </div>
      </details>
      <details className="mt-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-border/80">
        <summary className="flex min-h-11 cursor-pointer select-none items-center font-semibold text-foreground transition-colors hover:text-dbz-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-lg">
          <MangaUIText name="details" />
        </summary>
        <p className="text-sm text-[var(--muted-foreground)]">
          <MangaUIText name="sourceLead" />
          {" : "}
          <Link
            href="/sources/dragon-ball"
            className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
          >
            <MangaUIText name="sources" />
          </Link>
        </p>

        {mediaWorks
          .filter((work) => work.editions.length > 0)
          .map((mediaWork) => (
            <section key={mediaWork.id} className="mb-10 space-y-4">
              <SectionHeading
                level={3}
                title={<T k="mangaCatalog.editionsForWork" values={{ title: mediaWork.title }} />}
                actions={
                  // Point d’entrée JSON du même inventaire : un lien interne ordinaire, pas un
                  // nouvel onglet (sous Tauri, `target=_blank` ouvrirait une fenêtre orpheline).
                  <a
                    href={`/api/wiki/media?slug=${encodeURIComponent(mediaWork.slug)}`}
                    className="inline-flex min-h-11 items-center text-sm font-semibold text-dbz-orange hover:underline"
                  >
                    <T k="mangaCatalog.catalogueData" />
                  </a>
                }
              />
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {mediaWork.editions.map((ed) => (
                  <li key={ed.id} className="rounded-xl border border-border bg-card p-4">
                    <p className="flex items-center justify-between gap-2 text-[12px] text-[var(--muted-foreground)]">
                      <span>{ed.edition}</span>
                      <span className="font-semibold text-dbz-orange">{ed.language}</span>
                    </p>
                    <p className="mt-1 font-display font-semibold text-foreground">{ed.label}</p>
                    <p className="mt-2 flex items-center justify-between gap-2 text-[13px] text-[var(--muted-foreground)]">
                      <span>{ed.publisher}</span>
                      {ed.edition !== "full_color" && (
                        <span className="tabular-nums text-foreground">
                          <T k="mangaCatalog.volumeCount" values={{ count: ed.volumes_count }} />
                        </span>
                      )}
                    </p>
                    <p className="mt-2 text-[12px] text-[var(--muted-foreground)]">
                      <T k={`mangaCatalog.pageColor.${ed.page_color}`} />
                    </p>
                    {ed.volumes.length > 0 && (
                      <ul className="mt-3 space-y-2 text-sm">
                        {ed.volumes.map((volume) => (
                          <li key={volume.id}>
                            {volume.href ? (
                              <Link
                                href={volume.href}
                                className="inline-flex min-h-11 items-center text-dbz-orange hover:underline"
                              >
                                {volume.title ?? `#${volume.number}`}
                              </Link>
                            ) : (
                              <span>{volume.title ?? `#${volume.number}`}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {mediaWork.slug === "dragon-ball" && ed.edition === "full_color" && (
                      <p className="mt-2 text-[12px] leading-relaxed text-[var(--muted-foreground)]">
                        <T
                          k="mangaCatalog.japaneseOriginalCatalogueStatus"
                          values={JAPANESE_FULL_COLOR_CATALOGUE}
                        />
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}

        <MangaInfoSection />
      </details>
    </WikiIndexPage>
  );
}
