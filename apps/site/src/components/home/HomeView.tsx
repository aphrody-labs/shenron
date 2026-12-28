/**
 * Compact homepage identity and configured editorial content.
 * The shared shell provides catalogue navigation; the home omits its former
 * anchor strip, universe counters, history rail and repeated Beerus promotion.
 * News and mini-games remain at the bottom of the editorial flow.
 */
import Link from "next/link";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { AdUnit } from "@/components/ads/AdUnit";
import { T } from "@/components/T";
import { FeedLead, FeedStream } from "@/components/feed/FeedStream";
import { CommunityTops } from "@/components/ratings/CommunityTops";
import type { MediaCatalog } from "@/components/stream/MediaCatalogRails";
import { WikiImg } from "@/components/wiki/WikiImg";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import type { CanonConfig } from "@/lib/canon-engine";
import type { CommunityTopsPayload } from "@/lib/community-tops";
import { HOME_TOPS_MIN_ENTRY_VOTES } from "@/lib/home-tops";
import type { FeedEntry } from "@/lib/feed";
import type { BestOfSagaView } from "@/lib/home-bestof";
import {
  DEFAULT_PLAY_CARDS,
  SECTION_DESTINATIONS,
  SECTION_SCENE,
  type HomeConfig,
  type HomeSectionConfig,
  type HomeSectionId,
} from "@aphrody/shenron-config/home";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { publicShellJourneys } from "@/lib/shell-nav";
import { HomeCanonArbitre } from "./HomeCanonArbitre";
import { HomeDailyHub } from "./HomeDailyHub";
import { HOME_GAMES, HomeGames } from "./HomeGames";
import { HomeHero } from "./HomeHero";
import { HomeContinueStrip } from "./HomeContinueStrip";
import type { BeerusFeature } from "./HomeBeerusFeature";
import { HomeGuardians, HomeLiveDock, HomeLiveProvider } from "./HomeLive";
import { HomeMenuJourney, type HomeLiveHub } from "./HomeMenuJourney";
import { HomeSection } from "./HomeSection";
import { HomeTiltCard } from "./HomeTiltCard";
import { HomeUniverseTabs, type UniverseTabItem } from "./HomeUniverseTabs";
import { SectionScene } from "./SectionScene";
import { HomeScreenDeck } from "./HomeScreenDeck";
import { SagaBestOf } from "./SagaBestOf";
import type { DailyQuizEntry } from "@/data/home-daily-quiz";
import type { FeaturedCharacter, FeaturedTechnique, SagaTeaser } from "./types";
import type { BotStats, PersonaLive, PresenceState, TopMember } from "./useLiveBotState";

export interface HomeViewProps {
  config: HomeConfig;
  heroFrame?: string;
  beerus?: BeerusFeature | null;
  access: AccessSnapshot | null;
  liveHubs?: readonly HomeLiveHub[];
  stats: BotStats;
  personas: PersonaLive[];
  topMembers: TopMember[];
  topMembersAvailable: boolean;
  presence: PresenceState;
  characters: FeaturedCharacter[];
  sagas: SagaTeaser[];
  bestof: BestOfSagaView[];
  communityTops: CommunityTopsPayload | null;
  /** Fil unifié (`lib/feed`) : articles et discussions publiques. */
  feed: FeedEntry[];
  catalog: MediaCatalog | null;
  canon: { doctrine: CanonConfig; references: number };
  dailyQuoteIndex?: number;
  dailyQuizQuestions?: DailyQuizEntry[];
  dailyQuizBankSize?: number;
  featuredTechniques?: FeaturedTechnique[];
}

/**
 * Top 3 boards for the home: the page loads them ranked among entries with at least three
 * votes (`getHomeCommunityTops`); a board left without podium is hidden, and with no board
 * left the block is hidden instead of rendering an empty podium. The entry floor is applied
 * here again so a payload from another source cannot bring a one-vote 5.0 back.
 */
export function homeCommunityTops(tops: CommunityTopsPayload | null): CommunityTopsPayload | null {
  if (!tops) return null;
  const boards = tops.boards
    .map((board) => ({
      ...board,
      entries: board.entries
        .filter((entry) => entry.count >= HOME_TOPS_MIN_ENTRY_VOTES)
        .map((entry, index) => Object.assign({}, entry, { rank: index + 1 })),
    }))
    .filter((board) => board.entries.length > 0);
  return boards.length > 0 ? { ...tops, boards } : null;
}

const OMITTED: ReadonlySet<string> = new Set(["universe"]);
/** Sections rendered outside the ordered editorial flow (dock latéral + pied de page). */
const FIXED: ReadonlySet<string> = new Set(["news", "pantheon", "community", "guardians"]);
const UNIVERSE_TAB_IDS: ReadonlySet<string> = new Set(["personnages", "sagas", "bestof"]);

const card =
  "home-card-sheen cursor-pointer rounded-xl border border-white/[0.12] bg-dbz-card/85 transition-[border-color,background-color,color,box-shadow,scale,translate] duration-200 ease-out hover:-translate-y-1 hover:border-[var(--brand-gold,#d3bf69)] hover:shadow-[0_12px_28px_-10px_rgba(254,134,72,0.35),3px_3px_0_rgb(0_0_0_/_85%)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:shadow-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange,#fe8648)]";

function sagaSeriesAccent(series: string | null | undefined): string {
  const s = (series ?? "").toUpperCase();
  if (s.includes("SUPER") || s === "DBS")
    return "from-violet-500 via-fuchsia-400 to-cyan-400 text-violet-200 border-violet-400/35 bg-violet-500/15";
  if (s.includes("DAIMA"))
    return "from-rose-500 via-orange-400 to-amber-300 text-rose-200 border-rose-400/35 bg-rose-500/15";
  if (s.includes("GT"))
    return "from-sky-500 via-indigo-400 to-blue-400 text-sky-200 border-sky-400/35 bg-sky-500/15";
  if (s.includes("Z"))
    return "from-amber-400 via-dbz-orange to-yellow-300 text-amber-200 border-amber-400/35 bg-amber-500/15";
  return "from-dbz-orange via-amber-400 to-dbz-gold text-orange-200 border-dbz-orange/35 bg-dbz-orange/15";
}

const label = (s: HomeSectionConfig, fallback: string) =>
  s.title.trim() || s.navLabel.trim() || fallback;

/**
 * Destinations déjà ouvertes par un bloc de la page : « Explorer aussi » ne
 * les répète pas. Exporté pour les tests.
 */
export function coveredDestinations(
  config: HomeConfig,
  shown: ReadonlySet<string>,
  access: AccessSnapshot | null = null,
): string[] {
  const covered = new Set<string>(
    publicShellJourneys(access).flatMap((group) => group.items.map((item) => item.href)),
  );
  covered.add("/wiki/search");
  covered.add("/wiki/gifs");
  // Bloc fixe des mini-jeux.
  covered.add("/games");
  for (const game of HOME_GAMES) covered.add(game.href);
  for (const section of config.sections) {
    if (!section.enabled || !shown.has(section.id)) continue;
    for (const href of SECTION_DESTINATIONS[section.id as HomeSectionId] ?? []) covered.add(href);
  }
  if (config.canon.enabled) covered.add("/wiki/canon");
  return [...covered];
}

export function HomeView(rawProps: HomeViewProps) {
  const props = { ...rawProps, communityTops: homeCommunityTops(rawProps.communityTops) };
  const { config, access, feed, bestof, communityTops } = props;
  const enabled = new Map(config.sections.filter((s) => s.enabled).map((s) => [s.id, s]));

  // Un bloc activé mais sans matière ne s'affiche pas (et ne couvre donc rien).
  const hasMatter = (s: HomeSectionConfig): boolean => {
    switch (s.id) {
      case "news":
        return feed.length > 0;
      case "bestof":
        return bestof.length > 0;
      case "tops":
        return communityTops != null;
      case "personnages":
        return props.characters.length > 0;
      case "sagas":
        return props.sagas.length > 0;
      case "guardians":
        return props.personas.length > 0;
      case "pantheon":
        return props.topMembers.length > 0;
      case "community":
        return props.personas.length > 0 || props.presence.total > 0 || props.stats.users > 0;
      case "custom":
        return Boolean(s.body?.trim());
      default:
        return !s.isCustom || Boolean(s.body?.trim());
    }
  };
  const shown = new Set(
    config.sections.filter((s) => s.enabled && !OMITTED.has(s.id) && hasMatter(s)).map((s) => s.id),
  );
  const flow = config.sections.filter((s) => shown.has(s.id) && !FIXED.has(s.id));

  const news = enabled.get("news");
  const pantheon = enabled.get("pantheon");
  const community = enabled.get("community");
  const play = enabled.get("play");
  const showCommunity = Boolean(community) && shown.has("community");
  const showPantheon = Boolean(pantheon) && shown.has("pantheon");
  const showGuardians = shown.has("guardians");
  const showDock = showCommunity || showPantheon || showGuardians;
  const covered = coveredDestinations(config, shown, access);
  const showJourney =
    (config.journey.enabled &&
      config.journey.destinations.some(
        (destination) => destination.enabled && !covered.includes(destination.href),
      )) ||
    (props.liveHubs?.length ?? 0) > 0;

  const compactCanon = config.canon.enabled ? (
    <HomeCanonArbitre
      config={config.canon}
      doctrine={props.canon.doctrine}
      references={props.canon.references}
      compact
    />
  ) : null;

  // Regroupe Personnages, Sagas et Best-Of en un seul bloc à onglets « Explorer l'univers ».
  const universeSections = flow.filter((s) => UNIVERSE_TAB_IDS.has(s.id));
  const universeTabs: UniverseTabItem[] = universeSections.map((s) => ({
    id: s.id as UniverseTabItem["id"],
    label: label(s, ""),
    subtitle: s.subtitle || undefined,
    moreHref:
      s.id === "personnages"
        ? "/wiki/characters"
        : s.id === "sagas"
          ? "/wiki/sagas"
          : "/wiki/sagas",
    moreLabel: s.id === "personnages" ? <T k="home.characters.all" /> : <T k="home.sagas.all" />,
    content: <UniverseTabContent section={s} {...props} />,
  }));
  const firstUniverseId = universeSections[0]?.id ?? null;

  // Each editorial section keeps the real clip selected in the home configuration.
  const blocks = flow.flatMap((s) => {
    if (UNIVERSE_TAB_IDS.has(s.id)) {
      if (s.id !== firstUniverseId) return [];
      return [
        <SectionScene key={s.id} scene={s.scene}>
          <HomeUniverseTabs tabs={universeTabs} topBar={compactCanon} />
        </SectionScene>,
      ];
    }
    return [
      <SectionScene key={s.id} scene={s.scene}>
        <EditorialBlock section={s} {...props} className="" />
      </SectionScene>,
    ];
  });
  if (compactCanon && firstUniverseId === null) {
    blocks.push(
      <SectionScene key="canon" scene={SECTION_SCENE.guardians}>
        <div className="mx-auto w-full max-w-[var(--shell-max,80rem)] px-[var(--shell-pad,1rem)]">
          {compactCanon}
        </div>
      </SectionScene>,
    );
  }

  return (
    <HomeLiveProvider
      stats={props.stats}
      personas={props.personas}
      topMembers={props.topMembers}
      topMembersAvailable={props.topMembersAvailable}
      presence={props.presence}
    >
      {showDock && (
        <HomeLiveDock
          variant="desktop"
          showCommunity={showCommunity}
          showPantheon={showPantheon}
          showGuardians={showGuardians}
        />
      )}
      <HomeScreenDeck>
        <HomeHero hero={config.hero} heroFrame={props.heroFrame} beerus={props.beerus} />
        <HomeContinueStrip />

        {showDock && (
          <div className="xl:hidden">
            <HomeLiveDock
              variant="mobile"
              showCommunity={showCommunity}
              showPantheon={showPantheon}
              showGuardians={showGuardians}
            />
          </div>
        )}

        <SectionScene scene={SECTION_SCENE.guardians}>
          <HomeDailyHub
            dailyQuoteIndex={props.dailyQuoteIndex ?? 0}
            dailyQuizQuestions={props.dailyQuizQuestions}
            dailyQuizBankSize={props.dailyQuizBankSize}
            featuredTechniques={props.featuredTechniques ?? []}
          />
        </SectionScene>

        {blocks}

        {showJourney && (
          <SectionScene scene={SECTION_SCENE.universe}>
            <HomeMenuJourney
              access={access}
              config={config.journey}
              covered={covered}
              liveHubs={props.liveHubs}
            />
          </SectionScene>
        )}

        {/* Tout en bas, dans cet ordre : les dernières nouvelles, puis les mini-jeux. */}
        {news && shown.has("news") && (
          <SectionScene scene={news.scene}>
            <HomeSection
              id="actualites"
              title={label(news, "") || <T k="home.news.index.title" />}
              subtitle={news.subtitle || undefined}
              moreHref="/news"
              moreLabel={<T k="home.news.all" />}
            >
              <HomeNews entries={feed} />
            </HomeSection>
          </SectionScene>
        )}

        <div key="home-games-slot">
          <AdUnit
            placement="display"
            className="mx-auto max-w-[var(--shell-max,1180px)] px-[var(--shell-pad,1.5rem)] my-8"
          />
          <SectionScene scene={play?.scene}>
            <HomeGames />
          </SectionScene>
        </div>
      </HomeScreenDeck>
    </HomeLiveProvider>
  );
}

/** Une manchette façon Une Shōnen Jump, puis le fil en cartes lumineuses. */
function HomeNews({ entries }: { entries: FeedEntry[] }) {
  const lead = entries.find((e) => e.kind === "article" && e.image) ?? null;
  const rest = entries.filter((e) => e !== lead).slice(0, lead ? 4 : 6);
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {lead && (
        <div className="home-card-sheen relative overflow-hidden rounded-2xl border border-amber-300/30 bg-gradient-to-b from-amber-500/[0.08] via-dbz-card/90 to-dbz-bg/95 p-1.5 shadow-[0_14px_38px_-14px_rgba(0,0,0,0.75)]">
          <span className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center rounded-full bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-3 py-0.5 text-[0.6875rem] font-black uppercase tracking-wider text-black shadow-md">
            <T k="accueil.news.featured" />
          </span>
          <FeedLead entry={lead} />
        </div>
      )}
      {rest.length > 0 && (
        <div
          className={`rounded-2xl border border-white/12 bg-dbz-card/75 p-3.5 backdrop-blur-sm sm:p-4 ${
            lead ? "" : "md:col-span-2"
          }`}
        >
          <FeedStream entries={rest} compact />
        </div>
      )}
    </div>
  );
}

/** Contenu d'un onglet du bloc « Explorer l'univers » (Personnages, Sagas, Best-Of). */
function UniverseTabContent({
  section,
  access,
  bestof,
  catalog,
  characters,
  sagas,
}: HomeViewProps & { section: HomeSectionConfig }) {
  switch (section.id) {
    case "bestof":
      return <SagaBestOf sagas={bestof} catalog={catalog} access={access} />;
    case "personnages":
      return (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5 lg:grid-cols-6">
          {characters.map((c) => (
            <li key={c.id}>
              <HomeTiltCard className="rounded-xl">
                <ClientGatedWrap
                  access={access}
                  href={`/wiki/characters/${c.id}`}
                  className={`group relative block aspect-[3/4] overflow-hidden ${card}`}
                >
                  <WikiImg
                    src={c.image}
                    alt=""
                    sizes="(min-width: 1024px) 15vw, (min-width: 640px) 23vw, 46vw"
                    className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.07] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2.5 pb-2.5 pt-10">
                    <span className="block truncate font-display text-sm font-extrabold text-white transition-colors group-hover:text-dbz-gold">
                      {c.name}
                    </span>
                    {c.race && (
                      <span className="mt-1 inline-block max-w-full truncate rounded-full border border-dbz-orange/35 bg-dbz-orange/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-200">
                        {c.race}
                      </span>
                    )}
                  </span>
                </ClientGatedWrap>
              </HomeTiltCard>
            </li>
          ))}
        </ul>
      );
    case "sagas":
      return (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sagas.map((s, idx) => {
            const accent = sagaSeriesAccent(s.series);
            const stepNum = String(idx + 1).padStart(2, "0");
            return (
              <li key={s.id}>
                <ClientGatedWrap
                  access={access}
                  href={s.slug ? `/wiki/sagas/${s.slug}` : "/wiki/sagas"}
                  className={`group relative flex min-h-40 h-full flex-col justify-end gap-1.5 overflow-hidden p-4 ${card}`}
                >
                  {s.image ? (
                    <>
                      <WikiImg
                        src={s.image}
                        alt=""
                        sizes="(min-width: 1024px) 24vw, (min-width: 640px) 48vw, 96vw"
                        className="absolute inset-0 h-full w-full object-cover opacity-40 transition-transform duration-500 ease-out group-hover:scale-105 group-hover:opacity-55 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/35"
                      />
                    </>
                  ) : null}
                  <span
                    aria-hidden
                    className={`absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r ${accent}`}
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute right-3 top-2 z-10 select-none font-display text-3xl font-black tabular-nums text-white/[0.12] transition-colors group-hover:text-amber-300/30"
                  >
                    {stepNum}
                  </span>
                  <span className="relative z-10 flex flex-col gap-1.5">
                    {s.series && (
                      <span
                        className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-[0.6875rem] font-bold backdrop-blur-sm ${accent}`}
                      >
                        {s.series}
                      </span>
                    )}
                    <span className="font-display text-[0.95rem] font-extrabold text-white transition-colors group-hover:text-dbz-gold">
                      {s.name}
                    </span>
                    {s.description && (
                      <span className="line-clamp-2 text-xs leading-relaxed text-white/75">
                        {s.description}
                      </span>
                    )}
                  </span>
                </ClientGatedWrap>
              </li>
            );
          })}
        </ul>
      );
    default:
      return null;
  }
}

/** Un bloc éditorial piloté par `/admin/home`. */
function EditorialBlock({
  section,
  className,
  access,
  bestof,
  catalog,
  communityTops,
  characters,
  sagas,
}: HomeViewProps & { section: HomeSectionConfig; className: string }) {
  const title = label(section, "");
  const subtitle = section.subtitle || undefined;

  if (section.isCustom) {
    const body = section.body?.trim();
    return (
      <HomeSection id={section.id} title={title} subtitle={subtitle} className={className}>
        {body ? (
          <div className="home-custom-body max-w-3xl leading-relaxed text-white/80">
            <WikiMarkdown body={body} />
          </div>
        ) : null}
      </HomeSection>
    );
  }

  switch (section.id) {
    case "bestof":
      return (
        <HomeSection id="bestof" title={title} subtitle={subtitle} className={className}>
          <SagaBestOf sagas={bestof} catalog={catalog} access={access} />
        </HomeSection>
      );
    case "tops":
      return communityTops ? (
        <HomeSection
          id="tops"
          title={title}
          subtitle={subtitle}
          moreHref="/rankings"
          moreLabel={<T k="accueil.more" />}
          className={className}
        >
          <CommunityTops data={communityTops} compact showHeader={false} />
        </HomeSection>
      ) : null;
    case "personnages":
      return (
        <HomeSection
          id="personnages"
          title={title}
          subtitle={subtitle}
          moreHref="/wiki/characters"
          moreLabel={<T k="home.characters.all" />}
          className={className}
        >
          <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 lg:grid-cols-6">
            {characters.map((c) => (
              <li key={c.id}>
                <HomeTiltCard className="rounded-xl">
                  <ClientGatedWrap
                    access={access}
                    href={`/wiki/characters/${c.id}`}
                    className={`group relative block aspect-[3/4] overflow-hidden ${card}`}
                  >
                    <WikiImg
                      src={c.image}
                      alt=""
                      sizes="(min-width: 1024px) 15vw, (min-width: 640px) 23vw, 31vw"
                      className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.07] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2.5 pb-2.5 pt-10">
                      <span className="block truncate font-display text-[0.8125rem] font-extrabold text-white transition-colors group-hover:text-dbz-gold">
                        {c.name}
                      </span>
                      {c.race && (
                        <span className="mt-1 inline-block max-w-full truncate rounded-full border border-dbz-orange/35 bg-dbz-orange/15 px-2 py-0.5 text-[0.625rem] font-semibold text-amber-200">
                          {c.race}
                        </span>
                      )}
                    </span>
                  </ClientGatedWrap>
                </HomeTiltCard>
              </li>
            ))}
          </ul>
        </HomeSection>
      );
    case "sagas":
      return (
        <HomeSection
          id="sagas"
          title={title}
          subtitle={subtitle}
          moreHref="/wiki/sagas"
          moreLabel={<T k="home.sagas.all" />}
          className={className}
        >
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {sagas.map((s, idx) => {
              const accent = sagaSeriesAccent(s.series);
              const stepNum = String(idx + 1).padStart(2, "0");
              return (
                <li key={s.id}>
                  <ClientGatedWrap
                    access={access}
                    href={s.slug ? `/wiki/sagas/${s.slug}` : "/wiki/sagas"}
                    className={`group relative flex min-h-40 h-full flex-col justify-end gap-1.5 overflow-hidden p-4 ${card}`}
                  >
                    {s.image ? (
                      <>
                        <WikiImg
                          src={s.image}
                          alt=""
                          sizes="(min-width: 1024px) 24vw, (min-width: 640px) 48vw, 96vw"
                          className="absolute inset-0 h-full w-full object-cover opacity-40 transition-transform duration-500 ease-out group-hover:scale-105 group-hover:opacity-55 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        />
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/35"
                        />
                      </>
                    ) : null}
                    <span
                      aria-hidden
                      className={`absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r ${accent}`}
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute right-3 top-2 z-10 select-none font-display text-3xl font-black tabular-nums text-white/[0.12] transition-colors group-hover:text-amber-300/30"
                    >
                      {stepNum}
                    </span>
                    <span className="relative z-10 flex flex-col gap-1.5">
                      {s.series && (
                        <span
                          className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-[0.6875rem] font-bold backdrop-blur-sm ${accent}`}
                        >
                          {s.series}
                        </span>
                      )}
                      <span className="font-display text-[0.95rem] font-extrabold text-white transition-colors group-hover:text-dbz-gold">
                        {s.name}
                      </span>
                      {s.description && (
                        <span className="line-clamp-2 text-xs leading-relaxed text-white/75">
                          {s.description}
                        </span>
                      )}
                    </span>
                  </ClientGatedWrap>
                </li>
              );
            })}
          </ul>
        </HomeSection>
      );
    case "guardians":
      return <HomeGuardians title={title} className={className} />;
    case "play":
      return (
        <HomeSection id="play" title={title} subtitle={subtitle} className={className}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(section.cards ?? DEFAULT_PLAY_CARDS)
              .filter((c) => c.href !== "/games")
              .map((c) => (
                <li key={c.href + c.title}>
                  <Link
                    href={c.href}
                    className={`group flex h-full min-h-16 flex-col justify-center p-4 ${card}`}
                  >
                    <span className="font-display text-[0.9375rem] font-bold text-white transition-colors group-hover:text-dbz-gold">
                      {c.title}
                    </span>
                    <span className="mt-0.5 text-sm text-white/60">{c.desc}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </HomeSection>
      );
    default:
      return null;
  }
}
