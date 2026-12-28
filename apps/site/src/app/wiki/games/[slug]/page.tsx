import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { GameMediaGallery } from "@/components/wiki/GameMediaGallery";
import { GameRosterSection } from "@/components/wiki/GameRosterSection";
import { resolveGameRoster } from "@/lib/game-roster-resolve";
import { EntityRating, EntityRatingSummary } from "@/components/ratings/EntityRating";
import { CommunityRankBadge } from "@/components/ratings/CommunityRankBadge";
import { SITE_URL } from "@/lib/config";
import { dbUniverse, assetUrl } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { T, TDate } from "@/components/T";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { VideoGame, WithContext } from "schema-dts";

export const revalidate = 3600;

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const r = await dbUniverse.games();
  return (r?.games ?? []).map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const g = await dbUniverse.game(slug);
  if (!g) notFound();
  const description = g.description ?? `${g.title} (${g.developer ?? "Bandai Namco"}).`;
  return {
    title: `${g.title} — Jeu vidéo Dragon Ball`,
    description,
    keywords: mergeKeywords(
      [g.title, g.title_ja, g.developer, g.publisher, "jeu vidéo Dragon Ball"],
      DRAGON_BALL_GAMES_KEYWORDS,
    ),
    ...ogMeta({
      title: `${g.title} — DBFR`,
      description,
      image: g.cover ? assetUrl(g.cover) : undefined,
      canonical: `/wiki/games/${slug}`,
    }),
  };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await dbUniverse.game(slug);
  if (!g) notFound();

  const roster = await resolveGameRoster(slug, g.characters ?? []);

  const platforms = (g.platforms ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const jsonLdData: WithContext<VideoGame> = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: g.title,
    alternateName: g.title_ja ?? undefined,
    url: `${SITE_URL}/wiki/games/${slug}`,
    image: g.cover ? assetUrl(g.cover) : undefined,
    description: g.description ?? undefined,
    genre: "Fighting",
    inLanguage: "fr",
    author: g.developer ? { "@type": "Organization", name: g.developer } : undefined,
    publisher: g.publisher ? { "@type": "Organization", name: g.publisher } : undefined,
    gamePlatform: platforms,
    datePublished: g.release_date
      ? new Date(g.release_date * 1000).toISOString().split("T")[0]
      : undefined,
  };

  return (
    <WikiDetailPage
      entity={g.title}
      source="db_games"
      jsonLd={jsonLdData}
      crumbs={[
        {
          label: "Jeux vidéo",
          display: <T k="accueil.games.videoGamesTitle" />,
          href: "/wiki/games",
        },
        { label: g.title },
      ]}
      edit={{ table: "db_games", id: g.id, indexHref: "/wiki/games", label: g.title }}
      header={
        <WikiEntityHeader
          name={g.title}
          nameJa={g.title_ja}
          chips={
            <span className="font-display font-semibold text-[12px] tracking-[0.18em] uppercase text-dbz-orange">
              Bandai Namco Entertainment
            </span>
          }
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <EntityRatingSummary targetType="game" targetId={g.id} />
            <CommunityRankBadge kind="game" targetId={g.id} />
          </div>
        </WikiEntityHeader>
      }
      aside={
        <>
          {g.cover && (
            <div className="relative mx-auto w-40 sm:w-48 aspect-[3/4] rounded-xl overflow-hidden border border-white/10 bg-black">
              <Image
                src={assetUrl(g.cover)}
                alt={g.title}
                fill
                sizes="192px"
                className="object-cover"
                priority
              />
            </div>
          )}
          <dl className="grid gap-6 p-6 rounded-xl bg-white/[0.04] border border-white/[0.06]">
            {g.release_date && (
              <div>
                <dt className="font-display font-semibold text-[11px] tracking-[0.16em] uppercase text-white/50 mb-1.5">
                  <T k="wiki.gameDetail.releaseDate" />
                </dt>
                <dd className="text-white text-[15px]">
                  <TDate value={g.release_date * 1000} format="long" />
                </dd>
              </div>
            )}
            {g.developer && (
              <div>
                <dt className="font-display font-semibold text-[11px] tracking-[0.16em] uppercase text-white/50 mb-1.5">
                  <T k="wiki.gameDetail.developer" />
                </dt>
                <dd className="text-white text-[15px]">{g.developer}</dd>
              </div>
            )}
            {g.publisher && (
              <div>
                <dt className="font-display font-semibold text-[11px] tracking-[0.16em] uppercase text-white/50 mb-1.5">
                  <T k="wiki.gameDetail.publisher" />
                </dt>
                <dd className="text-white text-[15px]">{g.publisher}</dd>
              </div>
            )}
            {roster.characters.length > 0 && (
              <div>
                <dt className="font-display font-semibold text-[11px] tracking-[0.16em] uppercase text-white/50 mb-1.5">
                  <T k="wiki.gameDetail.rosterTitle" />
                </dt>
                <dd className="text-white text-[15px] font-semibold tabular-nums">
                  {roster.totalSlots && roster.totalSlots > roster.characters.length ? (
                    <T
                      k="wiki.gameDetail.rosterAsideCountWithSlots"
                      values={{ count: roster.characters.length, slots: roster.totalSlots }}
                    />
                  ) : (
                    <T
                      k="wiki.gameDetail.rosterAsideCount"
                      values={{ count: roster.characters.length }}
                    />
                  )}
                </dd>
              </div>
            )}
            {platforms.length > 0 && (
              <div>
                <dt className="font-display font-semibold text-[11px] tracking-[0.16em] uppercase text-white/50 mb-1.5">
                  <T k="wiki.gameDetail.platforms" />
                </dt>
                <dd className="flex flex-wrap gap-1.5">
                  {platforms.map((p) => (
                    <span
                      key={p}
                      className="text-[11px] font-display font-semibold tracking-[0.10em] uppercase px-2.5 py-1 rounded-full bg-dbz-orange/15 text-dbz-orange"
                    >
                      {p}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </>
      }
    >
      {g.description && (
        <section className="mb-12">
          <h2 className="font-display font-bold text-[20px] text-white border-b border-white/10 pb-2 mb-4">
            <T k="wiki.gameDetail.description" />
          </h2>
          <div className="prose prose-invert max-w-none wiki-content">
            <WikiMarkdown body={g.description} />
          </div>
        </section>
      )}

      {g.media && g.media.length > 0 && <GameMediaGallery media={g.media} title={g.title} />}

      <GameRosterSection
        characters={roster.characters}
        totalSlots={roster.totalSlots}
        hubHref={roster.hubHref}
        unannounced={roster.unannounced}
      />

      {g.official_url && (
        <a
          href={g.official_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center h-12 px-6 rounded-full bg-dbz-orange hover:bg-white text-black font-display font-bold text-[13px] tracking-[0.10em] uppercase transition-colors"
        >
          <T k="wiki.gameDetail.officialPage" />
        </a>
      )}

      {/* Notes & avis — dernier bloc */}
      <div className="mt-16">
        <EntityRating targetType="game" targetId={g.id} signinCallback={`/wiki/games/${slug}`} />
      </div>
      <EntityParticipation
        kind="wiki"
        table="db_games"
        id={g.id}
        path={`/wiki/games/${slug}`}
        label={g.title}
      />
    </WikiDetailPage>
  );
}
