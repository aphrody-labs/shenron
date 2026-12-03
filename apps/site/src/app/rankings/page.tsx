import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { SectionHeading } from "@aphrody/shenron-ui/layout/SectionHeading";
import { Trophee } from "@aphrody/shenron-ui/icones";
import { GatedLink } from "@/components/GatedLink";
import { Avatar } from "@/components/Avatar";
import { T, TNumber } from "@/components/T";
import { Zeni } from "@/components/Zeni";
import { VieEmpty } from "@/components/site/VieEmpty";
import { SectionDivider } from "@aphrody/shenron-ui/vie/SectionDivider";
import { CommunityTopsFull } from "@/components/ratings/CommunityTops";
import { Podium, PodiumCard, RANK_META, type PodiumRank } from "@/components/ratings/Podium";
import { TopRatersBoard, TopZeniBoard } from "@/components/contest/ContestBoards";
import { getCommunityTops } from "@/lib/community-tops-data";
import { getShenronLeaderboard, type LeaderboardEntry } from "@/lib/shenron";
import { getTopRaters, type ContributorRow } from "@/lib/contributors";
import { ogMeta } from "@/lib/og";
import { RankingsAnchorNav, RankingsDomainBar } from "./RankingsNav";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Classements — Top 10 & Panthéon des Guerriers",
  description:
    "Top 10 global, épisodes DB, DBZ, Super, Super: Beerus, DBGT, Daima, Kai, arcs, films, jeux et Panthéon des Guerriers du serveur DBFR — classés par les votes et le Ki de la communauté.",
  ...ogMeta({
    title: "Classements — Top 10 & Panthéon des Guerriers",
    description:
      "Les Top 10 œuvres et le Panthéon des combattants de la communauté Dragon Ball FR.",
    type: "website",
    canonical: "/rankings",
  }),
};

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere";

/** Une marche du Panthéon : le guerrier, son niveau, son XP. */
function WarriorStep({ entry, rank }: { entry: LeaderboardEntry | undefined; rank: PodiumRank }) {
  if (!entry) return null;
  const name = entry.username ?? (
    <T k="communaute.classements.page.warriorFallback" values={{ id: entry.discordId.slice(-4) }} />
  );
  return (
    <PodiumCard rank={rank} href={`/profile/${entry.discordId}`}>
      <div className="flex flex-col gap-2 px-3 pb-3 pt-10">
        <Avatar
          src={entry.avatarUrl}
          userId={entry.discordId}
          size={rank === 1 ? 80 : 64}
          className={`rounded-full border-2 ${RANK_META[rank].border} ${rank === 1 ? "h-16 w-16 sm:h-20 sm:w-20" : "h-12 w-12 sm:h-16 sm:w-16"}`}
          fluid
          fallback={
            <span className="flex h-full w-full items-center justify-center bg-black/40 text-white/30">
              <Trophee className="h-7 w-7" aria-hidden />
            </span>
          }
        />
        <p className="line-clamp-1 text-sm font-bold text-white group-hover:text-dbz-orange">
          {name}
        </p>
        <dl className="space-y-0.5 text-[0.75rem] text-white/60">
          <div className="flex justify-between gap-2">
            <dt>
              <T k="communaute.classements.levelCol" />
            </dt>
            <dd className="font-bold tabular-nums text-white">{entry.level}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>
              <T k="communaute.classements.xpCol" />
            </dt>
            <dd className="font-bold tabular-nums text-white">
              <TNumber value={entry.xp} />
            </dd>
          </div>
          {rank === 1 && (
            <div className="flex justify-between gap-2">
              <dt>
                <T k="communaute.classements.zeniCol" />
              </dt>
              <dd className="font-bold tabular-nums text-white">
                <Zeni value={entry.zeni} />
              </dd>
            </div>
          )}
        </dl>
      </div>
    </PodiumCard>
  );
}

export default async function ClassementsPage() {
  const [data, warriors, raters, richest] = await Promise.all([
    getCommunityTops(),
    getShenronLeaderboard(3, true, 60, "xp", "general").catch(() => [] as LeaderboardEntry[]),
    // Postgres du site : indépendant de l'API du bot, donc le classement du
    // concours reste affiché même quand le bot est hors ligne.
    getTopRaters(20).catch(() => [] as ContributorRow[]),
    getShenronLeaderboard(20, true, 60, "zeni", "general").catch(() => [] as LeaderboardEntry[]),
  ]);

  return (
    <PageShell width="wide" rhythm="tight">
      {/* Pont staff → gestion des classements, invisible pour les visiteurs. */}
      <RankingsDomainBar className="mb-6" />

      <PageHeader
        title={<T k="communaute.classements.page.title" />}
        subtitle={<T k="communaute.classements.page.subtitle" />}
        art="spheres"
        className="mb-8"
      />

      <div className="xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-10">
        <RankingsAnchorNav focusClassName={FOCUS} />

        <div className="min-w-0 space-y-14">
          <p className="max-w-3xl text-[0.9375rem] leading-relaxed text-white/70">
            <T k="communaute.classements.page.intro" />
            {data.globalVotes > 0 && (
              <>
                {" "}
                <T
                  k={
                    data.globalVotes > 1
                      ? "communaute.classements.page.votesMany"
                      : "communaute.classements.page.votesOne"
                  }
                  values={{ count: data.globalVotes }}
                />
              </>
            )}
          </p>

          <section id="guerriers" className="scroll-mt-24 space-y-6">
            <SectionHeading
              title={<T k="communaute.classements.page.anchorWarriors" />}
              standfirst={<T k="communaute.classements.page.warriorsStandfirst" />}
              actions={
                <Link
                  href="/leaderboard"
                  className={`inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition-colors hover:border-white/50 ${FOCUS}`}
                >
                  <T k="vie.cta.fullBoard" />
                </Link>
              }
            />
            {warriors.length > 0 ? (
              <Podium render={(rank) => <WarriorStep entry={warriors[rank - 1]} rank={rank} />} />
            ) : (
              <VieEmpty kind="warriors" />
            )}
          </section>

          <SectionDivider className="-my-4" />

          <section aria-labelledby="concours-titre" className="space-y-6">
            <SectionHeading
              id="concours-titre"
              title={<T k="communaute.classements.page.championsTitle" />}
              standfirst={<T k="communaute.classements.page.championsStandfirst" />}
            />
            <div className="grid gap-6 lg:grid-cols-2">
              <TopRatersBoard rows={raters} />
              <TopZeniBoard rows={richest} />
            </div>
          </section>

          <SectionDivider className="-my-4" />

          <section className="space-y-6">
            <SectionHeading
              title={<T k="communaute.classements.page.worksTitle" />}
              standfirst={<T k="communaute.classements.page.worksStandfirst" />}
            />
            <CommunityTopsFull data={data} />
          </section>

          <section className="rounded-lg border border-white/12 p-5 sm:p-7">
            <h2 className="text-[clamp(1.25rem,1.1rem+0.8vw,1.625rem)] font-[850] leading-tight tracking-[-0.02em] text-white">
              <T k="communaute.classements.page.ctaTitle" />
            </h2>
            <p className="mt-2 max-w-xl text-sm text-white/65">
              <T k="communaute.classements.page.ctaText" />
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/wiki/episodes"
                className={`inline-flex min-h-11 items-center rounded-full bg-dbz-orange px-5 text-sm font-bold text-black transition-colors hover:bg-white ${FOCUS}`}
              >
                <T k="communaute.classements.page.rateEpisode" />
              </Link>
              <Link
                href="/wiki/movies"
                className={`inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:border-white/50 ${FOCUS}`}
              >
                <T k="communaute.classements.page.rateMovie" />
              </Link>
              <GatedLink
                href="/wiki/games"
                className={`inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:border-white/50 ${FOCUS}`}
              >
                <T k="communaute.classements.page.rateGame" />
              </GatedLink>
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  );
}
