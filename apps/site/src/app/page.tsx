import type { Metadata } from "next";
import { db } from "@/lib/db";
import {
  getShenronPersonas,
  getShenronStats,
  getShenronLeaderboardResult,
  getShenronPresence,
} from "@/lib/shenron";
import { HomeView } from "@/components/home/HomeView";
import { getCanonConfig, getCanonReferences } from "@/lib/canon-config";
import { getHomeConfig } from "@/lib/home-config";
import { getSagaBestOf } from "@/lib/home-bestof-data";
import { getHomeCommunityTops } from "@/lib/community-tops-data";
import { botSagas, botCharacters, botTechniques } from "@/db/bot-schema";
import { and, asc, desc, eq, isNotNull, ne, sql } from "drizzle-orm";
import { listFeed } from "@/lib/feed";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS } from "@/lib/seo-keywords";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { readMediaCatalog } from "@/lib/media-catalog";
import { pageHero } from "@/lib/banner-config";
import type { BeerusFeature } from "@/components/home/HomeBeerusFeature";
import type { HomeLiveHub } from "@/components/home/HomeMenuJourney";
import { getEpisodesCached } from "@/lib/episodes-shared";
import { DBS_BEERUS_SERIES_CODE } from "@/lib/episode-series-catalogue";
import { isShenronEpisodeVideoURL } from "@/lib/episode-video-source";
import { markdownToPlainText } from "@/lib/markdown-plain";
import { queryPublicGallery } from "@/lib/gallery-catalog";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";
import { tvCanonicalUrl } from "@/lib/tv";
import { dailyQuoteIndex } from "@/data/home-daily-quotes";
import { dailyQuizSelection } from "@/data/home-daily-quiz";
import { readDailyQuizBank } from "@/lib/daily-quiz-db";

/** Real-time 60s edge ISR; live community state refreshes immediately after hydration. */
export const revalidate = 60;

const HOME_DESCRIPTION =
  "L'encyclopédie francophone de Dragon Ball, DBZ, DBS et Daima : personnages, sagas, manga, databooks officiels, doctrine canon, jeux et communauté DBFR.";

export const metadata: Metadata = {
  title: {
    absolute: "DBFR — L'encyclopédie Dragon Ball",
  },
  description: HOME_DESCRIPTION,
  keywords: [...DRAGON_BALL_CORE_KEYWORDS],
  ...ogMeta({
    title: "DBFR — L'encyclopédie Dragon Ball",
    description: HOME_DESCRIPTION,
    type: "website",
    canonical: "/",
  }),
};

/**
 * Le fil de l'accueil : la manchette et les dernières entrées du fil unifié
 * (`lib/feed` : articles publiés et discussions publiques, même règle de
 * visibilité que `/news/feed`). Une source en panne rend un fil vide, pas une
 * page en erreur.
 */
async function getHomeFeed() {
  try {
    return (await listFeed({ filter: "all", perPage: 7 })).entries;
  } catch (e) {
    console.error("Failed to fetch home feed:", e);
    return [];
  }
}

/** Nombre de portraits présentés par la section « personnages » du deck. */
const VITRINE_PERSONNAGES = 12;
/** Nombre de sagas présentées par la section « sagas » du deck. */
const VITRINE_SAGAS = 8;

/**
 * Douze portraits pour la vitrine — et douze lignes lues, pas 1 300.
 *
 * La requête ramenait la table `db_characters` ENTIÈRE (six colonnes, plus de
 * mille lignes) pour n'en afficher que douze, à chaque régénération de la page,
 * et sans filtrer `visible` : une fiche masquée pouvait s'afficher en vitrine et
 * mener à une page qui répond 404 côté `/wiki/characters/[id]`. Le tri par
 * identifiant rend en outre la sélection stable d'une régénération à l'autre —
 * sans `order by`, l'ordre d'un `limit` n'est garanti par rien.
 */
async function getFeaturedCharacters() {
  try {
    const pool = await db
      .select({
        id: botCharacters.id,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        race: botCharacters.race,
        ki: botCharacters.ki,
        image: botCharacters.image,
      })
      .from(botCharacters)
      .where(
        and(
          eq(botCharacters.visible, true),
          isNotNull(botCharacters.image),
          ne(botCharacters.image, ""),
        ),
      )
      .orderBy(
        desc(
          sql`length(coalesce(${botCharacters.article}, '')) + length(coalesce(${botCharacters.description}, ''))`,
        ),
        asc(botCharacters.id),
      )
      .limit(VITRINE_PERSONNAGES * 4);
    if (pool.length <= VITRINE_PERSONNAGES) return pool;
    const daySeed = Math.floor(Date.now() / 86_400_000);
    const start = (daySeed * VITRINE_PERSONNAGES) % pool.length;
    return Array.from(
      { length: VITRINE_PERSONNAGES },
      (_, idx) => pool[(start + idx) % pool.length]!,
    );
  } catch (e) {
    console.error("Failed to fetch characters:", e);
    return [];
  }
}

async function getSagas() {
  try {
    return await db
      .select({
        id: botSagas.id,
        slug: botSagas.slug,
        name: botSagas.name,
        series: botSagas.series,
        description: botSagas.description,
        image: botSagas.image,
      })
      .from(botSagas)
      .where(eq(botSagas.visible, true))
      .orderBy(botSagas.orderIdx)
      .limit(VITRINE_SAGAS);
  } catch (e) {
    console.error("Failed to fetch sagas:", e);
    return [];
  }
}

async function getFeaturedTechniques() {
  try {
    return await db
      .select({
        id: botTechniques.id,
        slug: botTechniques.slug,
        name: botTechniques.name,
        nameJa: botTechniques.nameJa,
        nameRomaji: botTechniques.nameRomaji,
        type: botTechniques.type,
        description: botTechniques.description,
        image: botTechniques.image,
      })
      .from(botTechniques)
      .where(
        and(
          eq(botTechniques.visible, true),
          isNotNull(botTechniques.nameJa),
          ne(botTechniques.nameJa, ""),
          isNotNull(botTechniques.description),
          ne(botTechniques.description, ""),
        ),
      )
      .orderBy(desc(sql`length(coalesce(${botTechniques.description}, ''))`), asc(botTechniques.id))
      .limit(12);
  } catch (e) {
    console.error("Failed to fetch featured techniques:", e);
    return [];
  }
}

/** Newest Beerus episode and the aired count, for the hero; null when the series cannot be read. */
async function getBeerusFeature(): Promise<BeerusFeature | null> {
  try {
    const data = await getEpisodesCached(DBS_BEERUS_SERIES_CODE, 200, 0);
    const aired = data.episodes
      .map((ep) => {
        if (ep.air_date && ep.air_date * 1000 > Date.now()) return null;
        const videoCandidates = [
          ep.video_url,
          ep.stream_url,
          ...(ep.players?.map((player) => player.embedUrl) ?? []),
        ];
        const firstPartyVideoUrl = videoCandidates.find((candidate): candidate is string => {
          if (!candidate || !URL.canParse(candidate)) return false;
          const url = new URL(candidate);
          return (
            isShenronEpisodeVideoURL(url) && url.pathname.startsWith(`/media/episodes/${ep.id}/`)
          );
        });
        if (!firstPartyVideoUrl) return null;
        return {
          id: ep.id,
          number: ep.number_in_series,
          title: ep.title,
          titleJa: ep.title_ja,
          airDate: ep.air_date,
          image: ep.image || "/banners/dbs-beerus-2026.jpg",
          videoUrl: firstPartyVideoUrl,
          // Synopses are editorial markdown; the hero renders them as a text node.
          synopsis: ep.synopsis ? markdownToPlainText(ep.synopsis) : null,
          duration: ep.duration_sec,
        };
      })
      .filter((ep): ep is NonNullable<typeof ep> => ep !== null);
    const latest = aired.at(-1) ?? null;
    return {
      total: aired.length,
      latest,
      episodes: aired,
    };
  } catch {
    return null;
  }
}

export default async function Home() {
  // Sequential Drizzle reads on Hyperdrive `db` (single `pg.Client` per Workers request).
  const feed = await getHomeFeed();
  const characters = await getFeaturedCharacters();
  const sagas = await getSagas();
  const featuredTechniques = await getFeaturedTechniques();
  const bestof = await getSagaBestOf();
  const communityTops = await getHomeCommunityTops();
  const config = await getHomeConfig();
  const access = await getLaunchConfig().catch(() => null);
  const catalog = await readMediaCatalog().catch(() => null);
  const canonDoctrine = await getCanonConfig();
  const canonReferences = await getCanonReferences();
  const heroFrame = await pageHero("episodes").catch(() => "");
  const beerus = await getBeerusFeature();
  const galleryPreview = await queryPublicGallery({ limit: 1, sort: "newest" }).catch(() => null);
  const dbCatalog = await getPublicDbCatalog().catch(() => null);
  const dailyQuizBank = await readDailyQuizBank().catch(() => []);
  const dailyQuizQuestions = dailyQuizSelection(dailyQuizBank);

  // External HTTP bot API calls (independent of Hyperdrive `db`).
  const [personas, stats, leaderboard, presence] = await Promise.all([
    getShenronPersonas(900).catch(() => []),
    getShenronStats(900),
    getShenronLeaderboardResult(12, true, 900),
    getShenronPresence(900).catch(() => ({ total: 0, online: 0, members: [] })),
  ]);

  const liveHubs: HomeLiveHub[] = [
    {
      href: tvCanonicalUrl("/gallery"),
      labelKey: "categories.gallery.label",
      noteKey: "categories.gallery.blurb",
      count: galleryPreview?.total ?? null,
      external: true,
    },
    {
      href: "/assets",
      labelKey: "categories.assets.label",
      noteKey: "categories.assets.blurb",
      count: dbCatalog?.totalRecords ?? null,
    },
    {
      href: "https://docs.dragonballfr.com",
      labelKey: "openData.links.publicApi",
      noteKey: "openData.subtitle",
      count: dbCatalog?.tableCount ?? null,
      external: true,
    },
  ];

  return (
    <HomeView
      config={config}
      heroFrame={heroFrame}
      beerus={beerus}
      access={access}
      liveHubs={liveHubs}
      stats={stats}
      personas={personas.map((p: any) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        online: p.online,
      }))}
      characters={characters.map((c: any) => ({
        id: c.id,
        name: c.name,
        nameJa: c.nameJa,
        race: c.race,
        ki: c.ki,
        image: c.image,
      }))}
      sagas={sagas.map((s: any) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        series: s.series,
        description: s.description,
        image: s.image,
      }))}
      dailyQuoteIndex={dailyQuoteIndex()}
      dailyQuizQuestions={dailyQuizQuestions}
      dailyQuizBankSize={dailyQuizBank.filter((q) => q.enabled !== false).length}
      featuredTechniques={featuredTechniques.map((t: any) => ({
        id: t.id,
        slug: t.slug,
        name: t.name,
        nameJa: t.nameJa,
        nameRomaji: t.nameRomaji,
        type: t.type,
        description: t.description ? markdownToPlainText(t.description) : null,
        image: t.image,
      }))}
      bestof={bestof}
      communityTops={communityTops}
      feed={feed}
      topMembers={leaderboard.entries.map((m: any) => ({
        rank: m.rank,
        discordId: m.discordId,
        username: m.username,
        avatarUrl: m.avatarUrl,
        xp: m.xp,
        level: m.level,
      }))}
      topMembersAvailable={leaderboard.available}
      presence={presence}
      catalog={catalog}
      canon={{ doctrine: canonDoctrine, references: canonReferences.length }}
    />
  );
}
