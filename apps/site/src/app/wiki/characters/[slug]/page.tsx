import { hasEditorialDatabase } from "@/lib/prerender";
import { clampTitle } from "@/lib/seo-title";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { TrackView } from "@/components/TrackView";
import { WikiArticle, WikiSources } from "@/components/wiki/WikiArticle";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { CategorizedAffiliates } from "@/components/wiki/CategorizedAffiliates";
import { getShenronCharacterRelations, type CharacterRelationItem } from "@/lib/shenron";
import { CharacterSagaVariants } from "@/components/wiki/CharacterSagaVariants";
import { CharacterPageSelectors } from "@/components/wiki/CharacterPageSelectors";
import { WikiSectionsReader, type ReaderPanel } from "@/components/wiki/WikiSectionsReader";
import { WikiImg } from "@/components/wiki/WikiImg";
import { CharacterPortraitWithTransformations } from "@/components/wiki/CharacterPortraitWithTransformations";
import { AdminEditModeOnly, AdminInlineEditButton } from "@/components/wiki/AdminInlineEditButton";
import { resolveAllCharacterAffiliations, resolveCharacterRaceBadge } from "@/lib/tierlist-filter";
import { computeBattleRecord } from "@/lib/character-battle-record";
import { getCharacterTierlistStanding } from "@/lib/tierlists";
import { CharacterCollectorCardButton } from "@/components/wiki/CharacterCollectorCardButton";
import { CharacterAffinityButtons } from "@/components/wiki/CharacterAffinityButtons";
import { CharacterPwsBadge } from "@/components/wiki/CharacterPwsBadge";
import { CharacterHistoryTimeline } from "@/components/wiki/CharacterHistoryTimeline";
import {
  buildChronologicalHistory,
  splitHistoryIntoChapters,
} from "@/lib/character-history-chronology";
import { DEFAULT_POWER_SCALING_CONFIG } from "@/lib/canon-engine";
import { mergeGokuSagaBattles } from "@/lib/character-battles-enrichment";
import { BuuFormsHierarchyChart } from "@/components/wiki/BuuFormsHierarchyChart";
import {
  buildCharacterLiveVersionChoices,
  classifyCharacterProfileBucket,
  filterGokuRelationsBySaga,
  isTransformedCharacterForm,
  mergeCharacterRelations,
  normalizeCharacterVersionLabel,
  resolveCharacterSagaOfficialReadings,
} from "@/lib/character-page-helpers";
import {
  enrichSonGokuVariants,
  isKidBuuCharacter,
  isMajinBooMainCharacter,
  KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS,
  KID_BUU_SUPPLEMENTAL_RELATIONS,
  KID_BUU_SUPPLEMENTAL_SOURCES,
  KID_BUU_SUPPLEMENTAL_STATS,
  KID_BUU_SUPPLEMENTAL_TECHNIQUES,
  MAJIN_BOO_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS,
  MAJIN_BOO_SUPPLEMENTAL_SOURCES,
  MAJIN_BOO_SUPPLEMENTAL_STATS,
  MAJIN_BOO_SUPPLEMENTAL_TECHNIQUES,
  resolveSupplementalGokuSagaAbilities,
} from "@/lib/character-saga-enrichment";
import { WikiCitationsDossier } from "@/components/wiki/WikiCitationsDossier";
import { resolveCharacterCitations } from "@/lib/character-citations";
import { getCharacterFicheRecord } from "@/lib/character-fiches-loader";
import { resolveCharacterTheme } from "@/lib/character-fiches-enrichment";
import {
  CharacterBiographyAccordion,
  CharacterCapabilitiesPanel,
  CharacterDifferencesGuidesPanel,
  CharacterOverviewPanel,
} from "@/components/wiki/CharacterFicheSections";
import { ChevronDown, Sparkles } from "lucide-react";
import Link from "next/link";
import {
  buildWikiContentPanels,
  normalizeCharacterProfileBody,
  type ContentPanel,
} from "@/lib/wiki-panels";
import { PWS_GROUP_NAME } from "@/lib/wiki-section-groups";
import { TECH_SECTION_KEYS, TRANSFO_SECTION_KEYS } from "@/lib/wiki-article-sections";
import {
  getShenronCharacter,
  getShenronCharacterCards,
  getShenronCharacterContinuities,
  getShenronCharacterIds,
  getShenronCharacterVariants,
  getShenronCharacterVariantBattles,
  getShenronCharacterVariantStaffCredits,
  getShenronCharacterVariantTechniqueUses,
  getShenronCharacterVariantVoiceActors,
  getShenronCharacterVariantAppearances,
  type CharacterWithRelations,
  type CharacterBattle,
  type CharacterVariantStaffCredit,
  type WikiSource,
} from "@/lib/shenron";
import { assetUrl } from "@/lib/db-universe";
import { SITE_URL } from "@/lib/config";
import type { Metadata } from "next";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { notFound, permanentRedirect } from "next/navigation";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { GatedWrap } from "@/components/GatedLink";
import { cache, type ReactNode } from "react";
import type { Person, WithContext } from "schema-dts";
import type { SectionAccent } from "@/lib/wiki-section-accents";
import { capParams } from "@/lib/prerender";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { slugDeRace } from "@aphrody/shenron-config/races-alias";
import { pickBestImage } from "@/lib/image-variants";
import { getLocale, getTranslations } from "next-intl/server";
import { T } from "@/components/T";
import { verifiedCharacterVariantImage } from "@/lib/wiki-image-evidence";
import { resolveCharacterSagaVisual } from "@/lib/character-manga-panels";
import {
  enrichCharacterTeamVariants,
  filterCharacterTeamVariantsByTimeline,
  getCharacterTeamProfile,
  getCharacterTeamTimelineChoices,
} from "@/lib/character-team-versions";
import {
  createGokuPreviewVariants,
  filterGokuVariantsByTimeline,
  getGokuSeriesTimelineChoices,
  getGokuPreviewTimelines,
  getGokuPreviewRelationSlugs,
  getGokuPreviewBattles,
  getGokuPreviewSummaryArticle,
  resolveGokuPreviewTimeline,
  shouldUseGokuShowcasePreview,
} from "@/lib/goku-character-preview";
import { CHARACTER_CANONICAL_SLUGS, resolveCharacterParam } from "@/lib/wiki-slugs";

export const dynamic = "force-dynamic";

/** Fiches prérendues au build ; l'ISR sert toutes les autres à la demande. */
const PRERENDU = 100;

function PreviewBattleCard({
  battle,
  image,
  accent,
  imageAlt,
  outcomeLabel,
}: {
  battle: CharacterBattle;
  image: string;
  accent: string;
  imageAlt: string;
  outcomeLabel: string;
}) {
  return (
    <article className="dbz-panel relative isolate min-h-36 overflow-hidden border-dbz-red/25">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-2/5 sm:w-1/3">
        <WikiImg
          src={image}
          alt={imageAlt}
          className="h-full w-full object-cover object-top opacity-65"
          loading="lazy"
        />
        <div className={`absolute inset-0 bg-gradient-to-r ${accent} via-black/20 to-dbz-bg`} />
      </div>
      <div className="relative z-10 flex min-h-36 flex-col justify-center py-4 pl-24 pr-4 sm:py-5 sm:pl-[28%] sm:pr-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-dbz-red sm:text-xs">
          {battle.series} <span className="px-1 text-white/30">·</span> {battle.location}
          <span className="px-1 text-white/30">·</span> {outcomeLabel}: {battle.winnerName}
        </p>
        <h3 className="mt-1 font-saiyan text-lg text-white sm:text-2xl">{battle.title}</h3>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-white/75 sm:text-sm sm:leading-6">
          {battle.climaxSummary}
        </p>
      </div>
    </article>
  );
}

function techniqueSourceHref(value: string | null): string | null {
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "dragonballfr.com" &&
      !url.username &&
      !url.password
      ? `${url.pathname}${url.search}${url.hash}`
      : null;
  } catch {
    return null;
  }
}

function internalWikiSources(sources: WikiSource[] | null): WikiSource[] {
  return (sources ?? []).flatMap((source) => {
    if (!source.url) return [source];
    try {
      const url = new URL(source.url, "https://dragonballfr.com");
      if (url.hostname !== "dragonballfr.com") return [];
      return [{ ...source, url: `${url.pathname}${url.search}${url.hash}` }];
    } catch {
      return [];
    }
  });
}

const GOKU_RELATION_PREVIEW: Array<
  Omit<
    Pick<CharacterRelationItem, "category" | "relationType" | "name" | "nameJa" | "slug">,
    "slug"
  > & {
    slug: string;
  }
> = [
  ["family", "Père", "Bardock", "バーダック", "baddack"],
  ["family", "Mère", "Gine", "ギネ", "gine"],
  [
    "family",
    "Grand-père adoptif",
    "Grand-père Son Gohan",
    "孫悟飯（じいちゃん）",
    "grand-pere-gohan",
  ],
  ["family", "Frère aîné", "Raditz", "ラディッツ", "raditz"],
  ["family", "Épouse", "Chichi", "チチ", "chichi"],
  ["family", "Beau-père", "Gyumao (Roi Taureau)", "牛魔王", "gyumao"],
  ["family", "Fils aîné", "Son Gohan", "孫悟飯", "son-gohan"],
  ["family", "Fils cadet", "Son Goten", "孫悟天", "son-goten"],
  ["family", "Belle-fille", "Videl", "ビーデル", "videl"],
  ["family", "Petite-fille", "Pan", "パン", "pan"],
  ["friend", "Meilleur ami", "Krillin", "クリリン", "krillin"],
  ["friend", "Amie et alliée", "Bulma", "ブルマ", "bulma"],
  ["friend", "Maître", "Tortue Géniale", "武天老師", "tortue-geniale"],
  ["friend", "Allié", "Piccolo", "ピッコロ", "piccolo"],
  ["friend", "Rival et allié", "Vegeta", "ベジータ", "vegeta"],
  ["friend", "Compagnon", "Yamcha", "ヤムチャ", "yamcha"],
  ["friend", "Compagnon", "Tenshinhan", "天津飯", "tenshinhan"],
  ["friend", "Allié", "Chaozu", "餃子", "chaozu"],
  ["friend", "Disciple", "Uub", "ウーブ", "uub"],
  ["enemy", "Ennemi", "Kid Buu", "魔人ブウ（純粋）", "kid-buu"],
  ["enemy", "Ennemi", "Freezer", "フリーザ", "freezer"],
  ["enemy", "Ennemi", "Cell", "セル", "cell"],
  ["enemy", "Ennemi", "Piccolo Daimaô", "ピッコロ大魔王", "piccolo-daimao"],
  ["enemy", "Ennemi", "Général Red", "レッド総帥", "general-red"],
].map(([category, relationType, name, nameJa, slug]) => ({
  category: category as CharacterRelationItem["category"],
  relationType,
  name,
  nameJa,
  slug,
}));

const normalizeVersionLabel = normalizeCharacterVersionLabel;

const TRANSFORMATION_NAMES_JA: Record<string, string> = {
  "super-saiyan": "超サイヤ人",
  "super-saiyan-2": "超サイヤ人2",
  "super-saiyan-3": "超サイヤ人3",
  "super-saiyan-4": "超サイヤ人4",
  "super-saiyan-god": "超サイヤ人ゴッド",
  "super-saiyan-blue": "超サイヤ人ブルー",
  "golden-great-ape": "黄金大猿",
  "great-ape": "大猿",
  ozaru: "大猿",
  kaioken: "界王拳",
  "ultra-instinct": "身勝手の極意",
  "ultra-instinct-sign": "身勝手の極意“兆”",
};

const TECHNIQUE_PREVIEW_IMAGES: Record<string, string> = {
  kamehameha: "/techniques/kamehameha.webp",
  "genki-dama": "/techniques/genkidama.webp",
  "teleportation-instantanee": "/techniques/teleportation.webp",
  kaioken: "/techniques/kaioken.webp",
};

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const ids = await getShenronCharacterIds(PRERENDU);
  return capParams(
    ids.map((id) => ({ slug: CHARACTER_CANONICAL_SLUGS[id] || String(id) })),
    PRERENDU,
  );
}

// Mémoïsé par requête : generateMetadata + le composant partagent un seul fetch.
const getChar = cache((idOrSlug: string | number) => getShenronCharacter(idOrSlug));

// Résumé texte brut pour <meta description> (markdown/HTML retirés, tronqué).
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = resolveCharacterParam(slug);
  const c = await getChar(resolved.canonicalSlug ?? resolved.id ?? slug);
  if (!c) notFound();
  const heroImage = pickBestImage([c.image, c.portraitXv2]) ?? c.image;
  const img = heroImage ? assetUrl(heroImage) : undefined;
  const description = c.description
    ? plainText(c.description)
    : `${c.name} — fiche personnage Dragon Ball : race, techniques, transformations et lore sur DBFR.`;
  const pageTitle = clampTitle(
    c.nameJa ? `${c.name} (${c.nameJa})` : c.name,
    " — Personnage Dragon Ball",
  );
  return {
    title: pageTitle,
    description,
    keywords: mergeKeywords(
      [c.name, c.nameJa, c.race, "personnage Dragon Ball"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    ...ogMeta({
      title: `${c.name} — DBFR`,
      description,
      image: img ?? null,
      canonical: `/wiki/characters/${c.slug}`,
    }),
  };
}

export default async function CharacterPage({
  params,
  searchParams,
  preview = false,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{
    saga?: string | string[];
    timeline?: string | string[];
    demoAppearances?: string | string[];
  }>;
  preview?: boolean;
}) {
  const [{ slug }, query] = await Promise.all([
    params,
    searchParams ??
      Promise.resolve(
        {} as {
          saga?: string | string[];
          timeline?: string | string[];
          demoAppearances?: string | string[];
        },
      ),
  ]);
  const resolved = resolveCharacterParam(slug);
  const localGokuPreview: CharacterWithRelations = {
    id: -9900,
    slug: "son-goku",
    name: "Son Goku",
    nameJa: "孫悟空",
    nameRomaji: "Son Gokuu",
    image: "/dbz/characters/goku.webp",
    portraitXv2: null,
    ki: null,
    maxKi: null,
    race: "Saiyan",
    gender: "Male",
    affiliation: "Guerriers Z",
    description: "Aperçu local de la fiche de Son Goku.",
    article: null,
    articleSources: null,
    originPlanetId: null,
    stats: null,
    debutEpisodeId: null,
    debutChapterId: null,
    debutSagaId: null,
    transformations: [
      {
        id: -9301,
        slug: "super-saiyan",
        name: "Super Saiyan",
        nameJa: "超サイヤ人",
        image: "/dbz/transformations/goku-ssj.webp",
        ki: null,
        characterId: -9900,
      },
      {
        id: -9302,
        slug: "super-saiyan-2",
        name: "Super Saiyan 2",
        nameJa: "超サイヤ人2",
        image: "/dbz/transformations/goku-ssj2.webp",
        ki: null,
        characterId: -9900,
      },
      {
        id: -9303,
        slug: "super-saiyan-3",
        name: "Super Saiyan 3",
        nameJa: "超サイヤ人3",
        image: "/dbz/transformations/goku-ssj3.webp",
        ki: null,
        characterId: -9900,
      },
    ],
    originPlanet: null,
    techniques: [
      {
        technique: {
          id: -9401,
          slug: "kamehameha",
          name: "Kamehameha",
          nameJa: null,
          nameRomaji: null,
          description: null,
          type: "Ki",
          creatorId: null,
          creatorSlug: null,
          creatorName: "Tortue Géniale",
          creatorImage: null,
          image: "/techniques/kamehameha.webp",
          article: null,
          articleSources: null,
        },
      },
      {
        technique: {
          id: -9402,
          slug: "genki-dama",
          name: "Genki Dama",
          nameJa: null,
          nameRomaji: null,
          description: null,
          type: "Ki",
          creatorId: null,
          creatorSlug: null,
          creatorName: null,
          creatorImage: null,
          image: "/techniques/genkidama.webp",
          article: null,
          articleSources: null,
        },
      },
      {
        technique: {
          id: -9403,
          slug: "teleportation-instantanee",
          name: "Transmission instantanée",
          nameJa: null,
          nameRomaji: null,
          description: null,
          type: "Déplacement",
          creatorId: null,
          creatorSlug: null,
          creatorName: null,
          creatorImage: null,
          image: "/techniques/teleportation.webp",
          article: null,
          articleSources: null,
        },
      },
      {
        technique: {
          id: -9404,
          slug: "kaioken",
          name: "Kaioken",
          nameJa: null,
          nameRomaji: null,
          description: null,
          type: "Amplification",
          creatorId: null,
          creatorSlug: null,
          creatorName: "Kaïô du Nord",
          creatorImage: null,
          image: "/techniques/kaioken.webp",
          article: null,
          articleSources: null,
        },
      },
    ],
    versions: [],
    affiliates: [],
    battles: [],
    voiceActors: [
      {
        id: -9201,
        slug: "masako-nozawa",
        name: "Masako Nozawa",
        nameJa: "野沢 雅子",
        nationality: "ja",
        roleNotes: "Voix japonaise de Goku.",
        image:
          "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/%E9%87%8E%E6%B2%A2%E9%9B%85%E5%AD%90.png/330px-%E9%87%8E%E6%B2%A2%E9%9B%85%E5%AD%90.png",
      },
      {
        id: -9202,
        slug: "patrick-borg",
        name: "Patrick Borg",
        nameJa: null,
        nationality: "fr",
        roleNotes: "Voix française principale de Goku dans Dragon Ball Z.",
        image:
          "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Patrick_Borg_%2852747511372%29.jpg/330px-Patrick_Borg_%2852747511372%29.jpg",
      },
    ],
  };
  const character =
    preview && process.env.NODE_ENV === "development" && slug === "son-goku"
      ? localGokuPreview
      : await getChar(resolved.canonicalSlug ?? resolved.id ?? slug);

  if (!character) notFound();
  // Redirection permanente 301 post-migration : si l'URL est numérique ou un alias,
  // redirection vers le slug mondial officiel canonique.
  if (resolved.isLegacyNumericId || resolved.isAlias || slug !== character.slug) {
    permanentRedirect(`/wiki/characters/${character.slug}`);
  }

  // Versions saga par saga (bot.db_character_variants) — chargées après la
  // fiche parce qu'elles en dépendent, et lues même quand la liste est vide :
  // une requête indexée sur (character_id, sort_order) coûte moins qu'un
  // aller-retour conditionnel de plus dans le rendu.
  // `access` : la frise est un composant client et ne peut pas lire la
  // configuration de lancement ; on la résout ici et on la lui passe.
  const [
    loadedVariants,
    access,
    previewCharacterCards,
    continuities,
    techniqueUses,
    variantAppearances,
    variantStaffCredits,
    variantVoiceActors,
  ] = await Promise.all([
    preview ? Promise.resolve([]) : getShenronCharacterVariants(character.id),
    getLaunchConfig().catch(() => null),
    preview || normalizeVersionLabel(character.name) === "songoku"
      ? getShenronCharacterCards().catch(() => [])
      : Promise.resolve([]),
    preview ? Promise.resolve([]) : getShenronCharacterContinuities(character.id),
    preview ? Promise.resolve([]) : getShenronCharacterVariantTechniqueUses(character.id),
    preview ? Promise.resolve([]) : getShenronCharacterVariantAppearances(character.id),
    preview ? Promise.resolve([]) : getShenronCharacterVariantStaffCredits(character.id),
    preview ? Promise.resolve([]) : getShenronCharacterVariantVoiceActors(character.id),
  ]);
  const locale = await getLocale();
  const versionT = await getTranslations("wikiPublic.characterVersions");
  const t = await getTranslations("wiki.characterDetail");
  const tw = await getTranslations("wikiAdminUi");
  const isGokuMainCharacter = normalizeVersionLabel(character.name) === "songoku";
  const isKidBuu = isKidBuuCharacter(character);
  const isMajinBooMain = isMajinBooMainCharacter(character);
  const teamProfile = !isGokuMainCharacter ? getCharacterTeamProfile(character.id) : null;
  const enrichedLoadedVariants = isGokuMainCharacter
    ? enrichSonGokuVariants(loadedVariants)
    : teamProfile
      ? enrichCharacterTeamVariants(character.id, loadedVariants)
      : loadedVariants;
  const showcasePreview = shouldUseGokuShowcasePreview(preview);
  const requestedTimeline = Array.isArray(query.timeline) ? query.timeline[0] : query.timeline;
  const previewTimeline = resolveGokuPreviewTimeline(requestedTimeline);
  const previewChoices = isGokuMainCharacter
    ? getGokuPreviewTimelines(versionT, character.name)
    : [];
  const liveTimelineChoices = buildCharacterLiveVersionChoices({
    currentCharacter: { id: character.id, name: character.name, slug: character.slug },
    continuities,
    versions: character.versions,
    gokuLabels: {
      xenoGoku: versionT("xenoGoku"),
      gokuCc: versionT("gokuCc"),
      gokuFusion: versionT("gokuFusion"),
      gokuJumpForce: versionT("gokuJumpForce"),
    },
  });
  const versionChoices = isGokuMainCharacter
    ? [
        ...(showcasePreview ? [] : getGokuSeriesTimelineChoices((key) => versionT(key))),
        ...liveTimelineChoices,
      ]
    : teamProfile
      ? [...getCharacterTeamTimelineChoices(teamProfile), ...liveTimelineChoices]
      : liveTimelineChoices;
  const isSummaryVersion =
    isGokuMainCharacter && showcasePreview && previewTimeline === "goku-summary";
  const variants =
    showcasePreview && isGokuMainCharacter
      ? createGokuPreviewVariants(
          character.id,
          previewTimeline,
          character.transformations.map(({ id, name }) => ({ id, name })),
          character.techniques.map(({ technique: { id, name } }) => ({ technique: { id, name } })),
          versionT,
        )
      : enrichedLoadedVariants;
  const requestedSaga = Array.isArray(query.saga) ? query.saga[0] : query.saga;
  const sagaTimeline =
    requestedTimeline ??
    (isGokuMainCharacter ? "goku-db" : (teamProfile?.defaultTimeline ?? character.slug));
  const sagaVariants = isSummaryVersion
    ? []
    : isGokuMainCharacter && !showcasePreview
      ? filterGokuVariantsByTimeline(variants, sagaTimeline)
      : teamProfile
        ? filterCharacterTeamVariantsByTimeline(teamProfile, variants, sagaTimeline)
        : variants;
  const activeVariant =
    sagaVariants.find((variant) => variant.slug === requestedSaga) ?? sagaVariants[0] ?? null;
  const activeVariantStaffCredits = variantStaffCredits.filter(
    (credit) => credit.variantId === activeVariant?.id,
  );
  const activeVariantVoiceActors = variantVoiceActors.filter(
    (actor) => actor.variantId === activeVariant?.id,
  );
  const pageVoiceActors = activeVariantVoiceActors.length
    ? activeVariantVoiceActors.map((actor) => ({
        id: actor.id,
        slug: actor.slug,
        name: actor.name,
        nameJa: actor.nameJa,
        nationality: actor.nationality,
        roleNotes: actor.roleNotes,
        image: actor.image,
      }))
    : character.voiceActors;
  const activePortraitAppearances = variantAppearances.filter(
    (appearance) => appearance.variantId === activeVariant?.id,
  );
  const demoAppearances = Array.isArray(query.demoAppearances)
    ? query.demoAppearances[0]
    : query.demoAppearances;
  if (
    showcasePreview &&
    process.env.NODE_ENV === "development" &&
    demoAppearances === "1" &&
    activeVariant
  ) {
    activePortraitAppearances.push(
      {
        id: -9001,
        variantId: activeVariant.id,
        transformationId: null,
        transformationName: "Super Saiyan",
        image: "/dbz/transformations/goku-ssj.webp",
        altText: "Son Goku en Super Saiyan",
        sourceUrl: null,
        sortOrder: 1,
      },
      {
        id: -9002,
        variantId: activeVariant.id,
        transformationId: null,
        transformationName: "Super Saiyan 2",
        image: "/dbz/transformations/goku-ssj2.webp",
        altText: "Son Goku en Super Saiyan 2",
        sourceUrl: null,
        sortOrder: 2,
      },
    );
  }
  const activeVariantIndex = activeVariant
    ? Math.max(
        0,
        sagaVariants.findIndex((variant) => variant.id === activeVariant.id),
      )
    : -1;
  const earlierVariantIds = new Set(sagaVariants.slice(0, activeVariantIndex).map(({ id }) => id));
  const savedCurrentTechniqueUses = techniqueUses
    .filter((use) => use.variantId === activeVariant?.id)
    .toSorted((left, right) => left.sortOrder - right.sortOrder || left.id - right.id);
  const currentTechniqueUses =
    showcasePreview && activeVariant && savedCurrentTechniqueUses.length === 0
      ? (activeVariant.techniqueIds ?? []).slice(0, 3).map((techniqueId, index) => ({
          id: -9200 - index,
          variantId: activeVariant.id,
          techniqueId,
          sourceType: index === 1 ? "manga" : "anime",
          sourceLabel: `DBZ · #${index === 1 ? 507 : 280 + index * 3}`,
          sourceUrl: null,
          note: null,
          sortOrder: index + 1,
          sagaName: activeVariant.sagaName,
          sagaSeries: activeVariant.sagaSeries,
          variantSlug: activeVariant.slug,
        }))
      : savedCurrentTechniqueUses;
  const currentTechniqueIds = new Set([
    ...(activeVariant?.techniqueIds ?? []),
    ...currentTechniqueUses.map(({ techniqueId }) => techniqueId),
  ]);
  const earlierTechniqueIds = new Set(
    sagaVariants.slice(0, activeVariantIndex).flatMap((variant) => variant.techniqueIds ?? []),
  );
  const variantPositions = new Map(sagaVariants.map((variant, index) => [variant.id, index]));
  const earlierTechniqueUses = techniqueUses
    .filter((use) => earlierVariantIds.has(use.variantId))
    .toSorted(
      (a, b) =>
        (variantPositions.get(a.variantId) ?? -1) - (variantPositions.get(b.variantId) ?? -1) ||
        a.sortOrder - b.sortOrder ||
        a.id - b.id,
    );
  const lastUseByTechnique = new Map<number, (typeof earlierTechniqueUses)[number]>();
  for (const use of earlierTechniqueUses) lastUseByTechnique.set(use.techniqueId, use);
  const techniquesInArc = character.techniques
    .filter(({ technique }) => currentTechniqueIds.has(technique.id))
    .toSorted(
      (a, b) =>
        currentTechniqueUses.filter((use) => use.techniqueId === b.technique.id).length -
        currentTechniqueUses.filter((use) => use.techniqueId === a.technique.id).length,
    );
  const knownButUnusedTechniques = character.techniques.filter(
    ({ technique }) =>
      earlierTechniqueIds.has(technique.id) && !currentTechniqueIds.has(technique.id),
  );
  const summaryTimelines =
    isSummaryVersion && !showcasePreview
      ? (
          await Promise.all([
            ...getGokuSeriesTimelineChoices((key) => versionT(key)).map((timeline) =>
              Object.assign(timeline, {
                description: null,
                sagas: filterGokuVariantsByTimeline(enrichedLoadedVariants, timeline.seriesGroup!),
              }),
            ),
            // Fresh objects: these choices are also the version selector entries.
            ...liveTimelineChoices.map(async (continuity) => ({
              id: continuity.id,
              name: continuity.name,
              slug: continuity.slug,
              label: continuity.label,
              isMain: continuity.isMain,
              seriesGroup: continuity.seriesGroup,
              sagas: await getShenronCharacterVariants(continuity.id),
            })),
          ])
        ).filter((timeline) => timeline.sagas.length > 0)
      : [];
  const summaryArticle = isSummaryVersion
    ? showcasePreview
      ? getGokuPreviewSummaryArticle(versionT)
      : summaryTimelines.length > 0
        ? [
            `## ${versionT("sagaHistoryHeading")}`,
            versionT("summaryIntro"),
            ...summaryTimelines.map((timeline) => {
              const heading = `### ${timeline.label || timeline.name}`;
              const sagaRows = timeline.sagas.map((saga) => {
                const url = timeline.seriesGroup
                  ? `/wiki/characters/${character.slug}?timeline=${encodeURIComponent(timeline.seriesGroup)}&saga=${encodeURIComponent(saga.slug)}`
                  : `/wiki/characters/${timeline.slug}?saga=${encodeURIComponent(saga.slug)}`;
                const title = `${saga.sagaSeries && !timeline.seriesGroup ? `${saga.sagaSeries} · ` : ""}${saga.sagaName}`;
                return `- [${title}](${url})${saga.summary ? ` — ${saga.summary.replace(/\s+/g, " ").trim()}` : ""}`;
              });
              return [heading, `#### ${versionT("summarySagasHeading")}`, ...sagaRows]
                .filter(Boolean)
                .join("\n\n");
            }),
          ].join("\n\n")
        : null
    : null;
  const rawVariantBattles =
    isSummaryVersion && showcasePreview
      ? getGokuPreviewBattles("goku-summary")
      : activeVariant
        ? showcasePreview
          ? getGokuPreviewBattles(activeVariant.slug)
          : await getShenronCharacterVariantBattles(activeVariant.id)
        : (character.battles ?? []);
  const variantBattles =
    !showcasePreview && activeVariant && isGokuMainCharacter
      ? mergeGokuSagaBattles({
          characterSlug: character.slug,
          sagaSlug: activeVariant.sagaSlug,
          existingBattles: rawVariantBattles,
        })
      : rawVariantBattles;
  const activeSagaVariants = activeVariant ? [activeVariant] : [];
  const relationRows = showcasePreview
    ? []
    : await getShenronCharacterRelations(character.id, activeVariant?.id);
  const mergedRelationRows = mergeCharacterRelations(relationRows, activeVariant?.id);
  const sagaScopedRelationRows =
    isGokuMainCharacter && activeVariant
      ? filterGokuRelationsBySaga(mergedRelationRows, activeVariant.sagaSlug)
      : mergedRelationRows;
  const relations = isKidBuu
    ? (() => {
        const sanitizedBase = sagaScopedRelationRows.filter(
          (r) => r.category !== "friend" && !/satan/i.test(r.name),
        );
        const existingNames = new Set(sanitizedBase.map((r) => normalizeVersionLabel(r.name)));
        const extras: CharacterRelationItem[] = KID_BUU_SUPPLEMENTAL_RELATIONS.filter(
          (item) => !existingNames.has(normalizeVersionLabel(item.name)),
        ).map((item, idx) => ({
          ...item,
          id: -9500 - idx,
          characterId: character.id,
          variantId: null,
          relatedCharacterId: null,
        }));
        return [...sanitizedBase, ...extras];
      })()
    : sagaScopedRelationRows;
  // Use a saga portrait only when its editorial evidence explicitly covers the
  // image field; otherwise keep the character's approved portrait as fallback.
  const sagaImage = activeVariant
    ? showcasePreview
      ? activeVariant.image
      : verifiedCharacterVariantImage(activeVariant.image, activeVariant.evidence)
    : null;
  const curatedSagaVisual =
    !showcasePreview && activeVariant
      ? resolveCharacterSagaVisual(activeVariant.slug, character.id, activeVariant.sagaSlug)
      : null;
  if (activeVariant && curatedSagaVisual?.appearances?.length) {
    const normAppLabel = (s: string | null | undefined) =>
      (s ?? "")
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const existingLabels = new Set(
      activePortraitAppearances.flatMap((item) =>
        [normAppLabel(item.transformationName), normAppLabel(item.altText)].filter(Boolean),
      ),
    );
    curatedSagaVisual.appearances.forEach((appearance, index) => {
      const labelKey = normAppLabel(appearance.label);
      if (
        !activePortraitAppearances.some((item) => item.image === appearance.image) &&
        (!labelKey || !existingLabels.has(labelKey))
      ) {
        activePortraitAppearances.push({
          id: -9200 - index,
          variantId: activeVariant.id,
          transformationId: null,
          transformationName: appearance.label,
          image: appearance.image,
          altText: appearance.altText,
          sourceUrl: null,
          sortOrder: 100 + index,
        });
      }
    });
  }
  const isAdminUploadPath = (value: string | null | undefined) =>
    Boolean(
      value &&
      /^(?:\.?\/?assets\/wiki|\/api\/wiki-assets)\/[a-z0-9-]{1,32}\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:png|jpg|jpeg|webp|gif|avif)$/i.test(
        value.trim(),
      ),
    );
  const isDedicatedSagaPortrait = Boolean(
    sagaImage && /(?:\/assets\/manga\/|assets\/wiki\/|\/api\/wiki-assets\/)/.test(sagaImage),
  );
  const hasPersistedVariantUpload = Boolean(
    activeVariant && activeVariant.id > 0 && isAdminUploadPath(sagaImage),
  );
  const preferCharacterUploadedPortrait = Boolean(
    !requestedSaga && !hasPersistedVariantUpload && isAdminUploadPath(character.image),
  );
  const transformedSagaImage =
    activeVariant && !isDedicatedSagaPortrait && isTransformedCharacterForm(activeVariant.form)
      ? sagaImage
      : null;
  if (
    activeVariant?.form &&
    transformedSagaImage &&
    !activePortraitAppearances.some((appearance) => appearance.image === transformedSagaImage)
  ) {
    activePortraitAppearances.unshift({
      id: -9100,
      variantId: activeVariant.id,
      transformationId: null,
      transformationName: activeVariant.form,
      image: transformedSagaImage,
      altText: `${activeVariant.displayName ?? character.name} — ${activeVariant.form}`,
      sourceUrl: null,
      sortOrder: 0,
    });
  }
  const heroImage =
    (preferCharacterUploadedPortrait
      ? character.image
      : activeVariant &&
          (isDedicatedSagaPortrait || !isTransformedCharacterForm(activeVariant.form))
        ? sagaImage
        : null) ??
    character.image ??
    character.portraitXv2;
  const pageCharacterName = isSummaryVersion ? versionT("gokuSummary") : character.name;
  const pageCharacterNameJa = activeVariant?.nameJa ?? character.nameJa;
  const pageAffiliation = activeVariant ? activeVariant.affiliation : character.affiliation;

  const personSchema = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: pageCharacterName,
    url: `${SITE_URL}/wiki/characters/${character.slug}`,
    image: heroImage ? assetUrl(heroImage) : undefined,
    description: activeVariant?.summary
      ? plainText(activeVariant.summary)
      : character.description
        ? plainText(character.description)
        : undefined,
    alternateName: pageCharacterNameJa ?? undefined,
    homeLocation: character.originPlanet
      ? {
          "@type": "Place",
          name: character.originPlanet.name,
        }
      : undefined,
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: "Dragon Ball",
    },
  } as WithContext<Person>;

  // ── Catégories de la fiche ────────────────────────────────────────────────
  // Contenu = article long-format éclaté par titre `##` (Histoire, Personnalité,
  // Pouvoirs et techniques, Transformations, Anecdotes…) + surcharges/ajouts
  // éditoriaux du studio (db_wiki_sections, ex. PWS). Zéro fabrication : on ne
  // fait que structurer du contenu déjà présent, tout rendu côté serveur.
  let contentPanels: ContentPanel[];
  if (isSummaryVersion && !showcasePreview) {
    const [articlePanels, dbPanels] = await Promise.all([
      buildWikiContentPanels({
        entityType: "character",
        entityId: character.id,
        article: character.article,
        description: character.description,
        preferArticle: true,
        articleTarget: { table: "db_characters", rowId: character.id },
      }),
      buildWikiContentPanels({
        entityType: "character",
        entityId: character.id,
        article: null,
        description: null,
        preferArticle: false,
      }),
    ]);
    const existingKeys = new Set(articlePanels.map((panel) => panel.key));
    const supplementalDbPanels = dbPanels.filter(
      (panel) => panel.group === PWS_GROUP_NAME || !existingKeys.has(panel.key),
    );
    const summaryDirectoryBody = summaryArticle?.replace(/^##[ \t]+.+\n+/, "").trim() ?? "";
    const summaryDirectoryPanel: ContentPanel[] = summaryDirectoryBody
      ? [
          {
            key: "histoire-par-saga",
            label: versionT("sagaHistoryHeading"),
            accent: "orange",
            origine: "article",
            node: (
              <div className="space-y-4">
                {character.description?.trim() && (
                  <div className="dbz-panel border-dbz-orange/25 bg-dbz-orange/[0.04] p-4 text-sm leading-relaxed text-white/85 sm:p-5">
                    <WikiMarkdown body={character.description.trim()} />
                  </div>
                )}
                <WikiArticle
                  article={summaryDirectoryBody}
                  heading={versionT("sagaHistoryHeading")}
                  accent="orange"
                />
              </div>
            ),
          },
        ]
      : [];
    contentPanels = [...summaryDirectoryPanel, ...articlePanels, ...supplementalDbPanels];
  } else {
    contentPanels = await buildWikiContentPanels({
      entityType: "character",
      entityId: character.id,
      article: isSummaryVersion
        ? (summaryArticle ?? character.article)
        : activeVariant
          ? activeVariant.article?.trim() ||
            `## ${versionT("sagaHistoryHeading")}\n\n${versionT("sagaHistoryMissing")}`
          : character.article,
      description: isSummaryVersion
        ? null
        : activeVariant
          ? activeVariant.summary
          : character.description,
      preferArticle: isSummaryVersion || Boolean(activeVariant),
      articleTarget:
        !isSummaryVersion && activeVariant
          ? { table: "db_character_variants", rowId: activeVariant.id }
          : undefined,
    });
  }
  if (isKidBuu || isMajinBooMain) {
    const existingPanelKeys = new Set(contentPanels.map((panel) => panel.key));
    const extras = isKidBuu
      ? KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS
      : MAJIN_BOO_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS;
    for (const sec of extras) {
      if (existingPanelKeys.has(sec.key)) continue;
      const isPowerSection = /puissance|power/i.test(sec.key);
      contentPanels.push({
        key: sec.key,
        label: sec.label,
        accent: sec.accent,
        group: isPowerSection ? versionT("powersAndForms") : versionT("anecdotes"),
        origine: "article",
        node: <WikiArticle article={sec.body} heading={sec.label} accent={sec.accent} />,
      });
    }
  }

  // Galeries relationnelles (vignettes de transformations, fiches techniques).
  // `withHeading=false` quand on les fusionne dans une catégorie de l'article
  // qui porte déjà son titre (évite un double bandeau).
  const transformationCards = (transformations: typeof character.transformations, key?: string) => (
    <div
      key={key}
      className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3"
      aria-label={versionT("transformations")}
    >
      {transformations.map((transfo, index) => {
        const firstSaga = sagaVariants.find((variant) =>
          variant.transformationIds?.includes(transfo.id),
        );
        const japaneseName = TRANSFORMATION_NAMES_JA[transfo.slug] ?? transfo.name;
        return (
          <article
            key={transfo.id}
            className="group relative isolate flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-dbz-purple/25 bg-gradient-to-br from-dbz-purple/[0.12] via-dbz-card/80 to-black/35 p-3 transition-colors hover:border-dbz-purple/60 sm:gap-4 sm:p-4"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-12 -z-10 size-36 rounded-full bg-dbz-purple/10 blur-3xl transition-colors group-hover:bg-dbz-purple/20"
            />
            <div className="relative aspect-[3/4] w-[5.25rem] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/35 sm:w-24">
              <div aria-hidden="true" className="absolute inset-0 halftone opacity-10" />
              <WikiImg
                src={transfo.image}
                alt={transfo.name}
                loading="lazy"
                className="object-contain p-1 transition-transform duration-500 group-hover:scale-105"
                placeholderClassName="absolute inset-0 flex items-center justify-center rounded-xl"
              />
              <span className="absolute left-1.5 top-1.5 rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-white/65">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 py-1">
              <h3
                lang="ja"
                className="break-words font-display text-lg font-bold leading-snug text-white transition-colors group-hover:text-dbz-purple sm:text-xl"
              >
                {japaneseName}
              </h3>
              <p className="text-xs font-medium text-white/55">{transfo.name}</p>
              {firstSaga && (
                <p className="text-[10px] leading-relaxed text-white/45">
                  {versionT("firstObtainedIn", { saga: firstSaga.sagaName })}
                </p>
              )}
              {transfo.ki && (
                <span className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-dbz-purple/25 bg-black/25 px-2.5 py-1 font-mono text-[11px] text-white/70">
                  <span className="size-1.5 rounded-full bg-dbz-purple" aria-hidden="true" />
                  {t("kiValue", { ki: transfo.ki })}
                </span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );

  const transfoGrid = (withHeading: boolean): ReactNode => (
    <section className="space-y-8">
      {withHeading && (
        <div className="flex items-center gap-6">
          <h2 className="font-saiyan text-2xl sm:text-4xl md:text-5xl text-dbz-orange uppercase tracking-widest">
            {t("transformationsHeading")}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-dbz-orange/50 to-transparent" />
        </div>
      )}
      {transformationCards(character.transformations)}
    </section>
  );

  const techGrid = (withHeading: boolean): ReactNode => (
    <section className="space-y-8">
      {withHeading && (
        <div className="flex items-center gap-6">
          <h2 className="font-saiyan text-2xl sm:text-4xl md:text-5xl text-dbz-blue-light uppercase tracking-widest">
            {t("techniquesHeading")}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-dbz-blue-light/50 to-transparent" />
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {character.techniques.map(({ technique: tech }) => (
          <div
            key={tech.id}
            className="dbz-panel p-6 hover:border-dbz-blue-light transition-all group"
          >
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-xl font-bold text-white group-hover:text-dbz-blue-light transition-colors uppercase tracking-wider">
                {tech.name}
              </h3>
              <span className="scouter-text text-[10px] text-dbz-blue-light/60">
                {t("techId", { id: tech.id })}
              </span>
            </div>
            {tech.description && (
              <p className="text-sm text-gray-400 leading-relaxed line-clamp-3 font-sans">
                {tech.description}
              </p>
            )}
            <div className="mt-4 pt-4 border-t border-white/5 flex justify-end">
              <GatedWrap
                href={`/wiki/techniques/${tech.slug}`}
                className="text-[10px] font-bold text-dbz-blue-light hover:text-white uppercase tracking-widest transition-colors"
              >
                {t("techniqueDetails")}
              </GatedWrap>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  // Assemble les pilules : catégories de contenu, puis fusion/ajout des galeries
  // relationnelles, puis Versions et Personnages affiliés.
  const relationCardBySlug = new Map(previewCharacterCards.map((card) => [card.slug, card]));
  const previewRelationSlugs = getGokuPreviewRelationSlugs(activeVariant?.slug);
  const previewRelations = previewRelationSlugs
    ? GOKU_RELATION_PREVIEW.filter((item) => previewRelationSlugs.includes(item.slug))
    : GOKU_RELATION_PREVIEW;
  const relationItems: CharacterRelationItem[] = showcasePreview
    ? previewRelations.map((item, index) => {
        const card = relationCardBySlug.get(item.slug);
        return {
          id: -100 - index,
          characterId: character.id,
          variantId: null,
          relatedCharacterId: card?.id ?? null,
          category: item.category,
          relationType: item.relationType,
          name: item.name,
          nameJa: item.nameJa,
          image: card?.image ?? null,
          slug: item.slug,
          description: null,
          sortOrder: index,
        };
      })
    : relations.length > 0
      ? relations
      : character.affiliates.map((item, index) => ({
          id: item.id,
          characterId: character.id,
          variantId: null,
          relatedCharacterId: item.id,
          category: "friend" as const,
          relationType: null,
          name: item.name,
          nameJa: null,
          image: item.image,
          slug: item.slug,
          description: null,
          sortOrder: index,
        }));
  const familyContent = contentPanels.find((panel) => panel.key === "famille")?.node;

  const panels: ReaderPanel[] = contentPanels
    .filter((panel) => {
      if (panel.group === PWS_GROUP_NAME) return false;
      const panelIdentity = `${panel.key} ${panel.label}`.toLocaleLowerCase();
      if (
        relationItems.length > 0 &&
        /relation|famille|family|ennemi|enemy|ami|friend/.test(panelIdentity)
      )
        return false;
      if (
        sagaVariants.length > 0 &&
        (TRANSFO_SECTION_KEYS.has(panel.key) ||
          TECH_SECTION_KEYS.has(panel.key) ||
          /pouvoir|power|forme|form|technique|transformation|absorption/.test(panelIdentity))
      )
        return false;
      return true;
    })
    .map((panel) => {
      const key = panel.key.toLowerCase();
      if (
        showcasePreview &&
        activeVariant?.slug === "goku-preview-main-majin-buu" &&
        key.includes("histoire")
      ) {
        const battleArtwork = [
          {
            battle: variantBattles[0],
            image: "/dbz/characters/babidi.webp",
            accent: "from-amber-950/90",
          },
          {
            battle: variantBattles[1],
            image: "/dbz/transformations/vegeta-ssj2.webp",
            accent: "from-red-950/90",
          },
          {
            battle: variantBattles[2],
            image: "/dbz/transformations/majin-buu-pure.webp",
            accent: "from-fuchsia-950/90",
          },
        ].filter(
          (
            item,
          ): item is { battle: (typeof variantBattles)[number]; image: string; accent: string } =>
            Boolean(item.battle),
        );
        return Object.assign(panel, {
          node: (
            <div className="space-y-7">
              <p className="rounded-xl border border-dbz-orange/25 bg-dbz-orange/5 px-4 py-3 text-sm leading-relaxed text-white/65">
                {versionT("previewBuuDemoNotice")}
              </p>
              <WikiMarkdown body={versionT("previewBuuStoryBeforeYakon")} />
              {battleArtwork[0] && (
                <PreviewBattleCard
                  battle={battleArtwork[0].battle}
                  image={battleArtwork[0].image}
                  accent={battleArtwork[0].accent}
                  outcomeLabel={versionT("previewBattleOutcome")}
                  imageAlt={versionT("previewBattleImageAlt", {
                    title: battleArtwork[0].battle.title,
                  })}
                />
              )}
              <WikiMarkdown body={versionT("previewBuuStoryAfterYakon")} />
              {battleArtwork[1] && (
                <PreviewBattleCard
                  battle={battleArtwork[1].battle}
                  image={battleArtwork[1].image}
                  accent={battleArtwork[1].accent}
                  outcomeLabel={versionT("previewBattleOutcome")}
                  imageAlt={versionT("previewBattleImageAlt", {
                    title: battleArtwork[1].battle.title,
                  })}
                />
              )}
              <WikiMarkdown body={versionT("previewBuuStoryAfterVegeta")} />
              <WikiMarkdown body={versionT("previewBuuStoryBeforeKidBuu")} />
              {battleArtwork[2] && (
                <PreviewBattleCard
                  battle={battleArtwork[2].battle}
                  image={battleArtwork[2].image}
                  accent={battleArtwork[2].accent}
                  outcomeLabel={versionT("previewBattleOutcome")}
                  imageAlt={versionT("previewBattleImageAlt", {
                    title: battleArtwork[2].battle.title,
                  })}
                />
              )}
              <WikiMarkdown body={versionT("previewBuuStoryAfterKidBuu")} />
            </div>
          ),
        });
      }
      if (
        showcasePreview &&
        activeVariant?.slug === "goku-preview-main-majin-buu" &&
        key === "anecdotes"
      ) {
        return Object.assign(panel, {
          group: versionT("anecdotes"),
          node: (
            <div className="space-y-4">
              <p className="rounded-xl border border-dbz-orange/25 bg-dbz-orange/5 px-4 py-3 text-sm leading-relaxed text-white/65">
                {versionT("previewBuuDemoNotice")}
              </p>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  [versionT("previewBuuAnecdoteOneTitle"), versionT("previewBuuAnecdoteOne"), "01"],
                  [versionT("previewBuuAnecdoteTwoTitle"), versionT("previewBuuAnecdoteTwo"), "02"],
                  [
                    versionT("previewBuuAnecdoteThreeTitle"),
                    versionT("previewBuuAnecdoteThree"),
                    "03",
                  ],
                  [versionT("previewBuuNameOriginTitle"), versionT("previewBuuNameOrigin"), "04"],
                ].map(([title, body, number]) => (
                  <article key={number} className="dbz-panel border-white/10 p-5">
                    <p className="font-saiyan text-sm tracking-[0.2em] text-dbz-orange">{number}</p>
                    <h3 className="mt-2 text-lg font-bold text-white">{title}</h3>
                    <p className="mt-3 text-sm leading-7 text-white/70">{body}</p>
                  </article>
                ))}
              </div>
            </div>
          ),
        });
      }
      if (/anecdote|trivia|origine-du-nom|apparition|voix/.test(key)) {
        return Object.assign(panel, { group: versionT("anecdotes") });
      }
      if (TRANSFO_SECTION_KEYS.has(panel.key) || TECH_SECTION_KEYS.has(panel.key)) {
        return Object.assign(panel, { group: versionT("powersAndForms") });
      }
      return panel;
    });

  if (activeVariant) {
    const sagaFacts: Array<{ label: string; value: string }> = [];
    if (activeVariant.form) {
      sagaFacts.push({ label: versionT("form"), value: activeVariant.form });
    }
    if (activeVariant.age != null) {
      sagaFacts.push({
        label: versionT("age"),
        value: `${activeVariant.age} ${versionT("years")}`,
      });
    }
    if (activeVariant.affiliation) {
      sagaFacts.push({ label: versionT("affiliation"), value: activeVariant.affiliation });
    }
    if (activeVariant.firstVolume != null && activeVariant.lastVolume != null) {
      sagaFacts.push({
        label: versionT("manga"),
        value:
          activeVariant.firstVolume === activeVariant.lastVolume
            ? versionT("volumeSingle", { number: activeVariant.firstVolume })
            : versionT("volumesRange", {
                range: `${activeVariant.firstVolume}–${activeVariant.lastVolume}`,
              }),
      });
    }
    if (activeVariant.firstEpisode != null && activeVariant.lastEpisode != null) {
      sagaFacts.push({
        label: versionT("animatedSeries"),
        value: `${activeVariant.episodeSeries ?? ""} ${
          activeVariant.firstEpisode === activeVariant.lastEpisode
            ? versionT("episodeSingle", { number: activeVariant.firstEpisode })
            : versionT("episodesRange", {
                range: `${activeVariant.firstEpisode}–${activeVariant.lastEpisode}`,
              })
        }`.trim(),
      });
    }
    if (activeVariant.evidence?.planches) {
      sagaFacts.push({
        label: versionT("mangaPages"),
        value: String(activeVariant.evidence.planches),
      });
    }
    if (activeVariant.evidence?.synopsis) {
      sagaFacts.push({
        label: versionT("episodeSynopses"),
        value: String(activeVariant.evidence.synopsis),
      });
    }

    const variantHistoryNode = (
      <section className="relative isolate overflow-hidden rounded-3xl border border-dbz-orange/30 bg-gradient-to-br from-dbz-orange/[0.10] via-dbz-card/90 to-black/60 p-5 shadow-[0_24px_70px_-40px_rgba(255,128,0,0.45)] sm:p-7 space-y-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-dbz-orange/[0.12] blur-3xl"
        />
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {activeVariant.sagaSeries && (
                <span className="inline-flex items-center rounded-full border border-dbz-orange/40 bg-dbz-orange/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-orange">
                  {activeVariant.sagaSeries}
                </span>
              )}
              {activeVariant.role && (
                <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-white/75">
                  {activeVariant.role}
                </span>
              )}
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                label={tw("editVariant")}
                drawer={{
                  table: "db_character_variants",
                  id: activeVariant.id,
                  title: `Variante · ${activeVariant.sagaName}`,
                  fields: [
                    "label",
                    "displayName",
                    "nameJa",
                    "form",
                    "image",
                    "age",
                    "powerLevel",
                    "ki",
                    "maxKi",
                    "role",
                    "affiliation",
                    "summary",
                    "article",
                    "transformationIds",
                    "techniqueIds",
                    "firstVolume",
                    "lastVolume",
                  ],
                }}
              />
            </div>
            <h2 className="font-saiyan text-2xl uppercase tracking-wide text-white sm:text-3xl">
              {activeVariant.sagaName}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <GatedWrap
              href={`/wiki/sagas/${activeVariant.sagaSlug}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-dbz-orange/40 bg-dbz-orange/15 px-3.5 py-2 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
            >
              <span>{activeVariant.sagaName}</span>
              <span aria-hidden="true">→</span>
            </GatedWrap>
            {activeVariant.firstVolume != null && (
              <GatedWrap
                href="/wiki/manga"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-3 py-2 font-mono text-xs text-white/80 transition-colors hover:border-dbz-blue-light/50 hover:text-white"
              >
                <span>
                  {activeVariant.firstVolume === activeVariant.lastVolume
                    ? `Tome ${activeVariant.firstVolume}`
                    : `Tomes ${activeVariant.firstVolume}–${activeVariant.lastVolume}`}
                </span>
                <span aria-hidden="true">→</span>
              </GatedWrap>
            )}
          </div>
        </header>

        {activeVariant.summary?.trim() ? (
          <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-sm leading-relaxed text-white/90 sm:p-5">
            <div className="prose-invert max-w-none text-sm">
              <WikiMarkdown body={normalizeCharacterProfileBody(activeVariant.summary)} />
            </div>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-white/55">{versionT("noSummary")}</p>
        )}

        {sagaFacts.length > 0 && (
          <dl className="grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2 lg:grid-cols-3">
            {sagaFacts.map(({ label, value }) => (
              <div
                key={label}
                className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-3 transition-colors hover:border-dbz-orange/30"
              >
                <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-dbz-orange/80">
                  {label}
                </dt>
                <dd className="mt-1 break-words text-sm font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {activeVariant.keyEpisodes && activeVariant.keyEpisodes.length > 0 && (
          <div className="border-t border-white/10 pt-5">
            <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.18em] text-white/60">
              {versionT("episodesNamed")}
            </h3>
            <ul className="flex flex-wrap gap-2">
              {activeVariant.keyEpisodes.map((episode) => (
                <li key={episode.id}>
                  <GatedWrap
                    href={`/wiki/episodes/${episode.id}`}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dbz-border bg-black/30 px-3 py-1.5 text-xs text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white"
                  >
                    <span className="font-mono tabular-nums text-dbz-orange">#{episode.num}</span>
                    <span>{episode.title}</span>
                  </GatedWrap>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
    const historyIndex = panels.findIndex((panel) =>
      /histoire|history|歴史/i.test(`${panel.key} ${panel.label}`),
    );
    if (historyIndex >= 0) {
      const existingHistoryNode = panels[historyIndex]!.node;
      panels[historyIndex] = {
        ...panels[historyIndex]!,
        node: (
          <div className="space-y-6">
            {variantHistoryNode}
            {existingHistoryNode}
          </div>
        ),
      };
    } else {
      panels.unshift({
        key: "saga-history",
        label: versionT("sagaHistoryHeading"),
        accent: "orange",
        node: variantHistoryNode,
      });
    }
  }

  if (relationItems.length > 0) {
    panels.push({
      key: "relations",
      label: versionT("relationsTitle", { name: pageCharacterName }),
      accent: "cyan",
      node: (
        <CategorizedAffiliates
          relations={relationItems}
          characterName={pageCharacterName}
          access={preview ? null : access}
          familyContent={showcasePreview ? undefined : familyContent}
          labels={{
            title: versionT("relationsTitle", { name: "{name}" }),
            intro: versionT("relationsIntro"),
            family: versionT("family"),
            friends: versionT("friends"),
            enemies: versionT("enemies"),
            empty: versionT("emptyRelations"),
          }}
        />
      ),
    });
  }

  const mergeOrAppendGrid = (
    keys: Set<string>,
    has: boolean,
    render: (withHeading: boolean) => ReactNode,
    key: string,
    label: string,
    accent: SectionAccent,
  ) => {
    if (!has || sagaVariants.length > 0) return;
    const idx = panels.findIndex((p) => keys.has(p.key));
    if (idx >= 0) {
      panels[idx] = {
        ...panels[idx],
        node: (
          <div className="space-y-12">
            {panels[idx].node}
            {render(false)}
          </div>
        ),
      };
    } else {
      panels.push({ key, label, accent, node: render(true) });
    }
  };

  mergeOrAppendGrid(
    TRANSFO_SECTION_KEYS,
    character.transformations.length > 0,
    transfoGrid,
    "transformations",
    "Transformations",
    "purple",
  );
  mergeOrAppendGrid(
    TECH_SECTION_KEYS,
    character.techniques.length > 0,
    techGrid,
    "techniques",
    "Techniques",
    "blue",
  );

  for (const panel of panels) {
    if (panel.key === "transformations" || panel.key === "techniques") {
      panel.group = versionT("powersAndForms");
    }
  }

  if (sagaVariants.length > 0) {
    panels.push({
      key: "saga-variants",
      label: versionT("powersAndForms"),
      accent: "purple",
      node: (
        <div className="scroll-mt-24" id="versions-du-personnage">
          <CharacterSagaVariants
            key={activeVariant?.id ?? "character-variants"}
            variants={activeSagaVariants}
            characterName={pageCharacterName}
            activeVariantIndex={0}
            showPortrait={false}
            messages={{
              powersAndForms: versionT("powersAndForms"),
              abilitiesIntro: versionT("abilitiesIntro"),
              intro: versionT("intro", { count: activeSagaVariants.length }),
              overview: versionT("overview"),
              sagaHistoryHeading: versionT("sagaHistoryHeading"),
              form: versionT("form"),
              age: versionT("age"),
              years: versionT("years"),
              affiliation: versionT("affiliation"),
              manga: versionT("manga"),
              animatedSeries: versionT("animatedSeries"),
              mangaPages: versionT("mangaPages"),
              episodeSynopses: versionT("episodeSynopses"),
              imageReference: versionT("imageReference"),
              noImage: versionT("noImage"),
              noSummary: versionT("noSummary"),
              powerAria: versionT("powerAria", { name: "{name}", version: "{version}" }),
              powerHeading: versionT("powerHeading", { version: "{version}" }),
              powerLevel: versionT("powerLevel"),
              ki: versionT("ki"),
              maxKi: versionT("maxKi"),
              noPower: versionT("noPower"),
              transformationsAria: versionT("transformationsAria", {
                name: "{name}",
                version: "{version}",
              }),
              transformations: versionT("transformations"),
              noTransformations: versionT("noTransformations"),
              firstObtainedIn: versionT.raw("firstObtainedIn"),
              techniquesAria: versionT("techniquesAria", {
                name: "{name}",
                version: "{version}",
              }),
              techniques: versionT("techniques"),
              introducedThisSaga: versionT("introducedThisSaga"),
              knownFromEarlierSaga: versionT("knownFromEarlierSaga"),
              noTechniques: versionT("noTechniques"),
              episodesNamed: versionT("episodesNamed"),
              autoSynopsis: versionT("autoSynopsis"),
              autoManga: versionT("autoManga"),
              autoBoth: versionT("autoBoth"),
              volumesRange: versionT("volumesRange", { range: "{range}" }),
              volumeSingle: versionT("volumeSingle", { number: "{number}" }),
              episodesRange: versionT("episodesRange", { range: "{range}" }),
              episodeSingle: versionT("episodeSingle", { number: "{number}" }),
            }}
            powerScalingNodes={activeSagaVariants.map((variant) => {
              const hasSeparateFreezerSaga = enrichedLoadedVariants.some((item) => {
                const token = normalizeVersionLabel(`${item.sagaName} ${item.sagaSlug}`);
                return token.includes("freezer") || token.includes("frieza");
              });
              const readings = resolveCharacterSagaOfficialReadings({
                characterId: character.id,
                characterName: character.name,
                variantSagaName: variant.sagaName,
                variantSagaSlug: variant.sagaSlug,
                hasSeparateFreezerSaga,
                officialBps: DEFAULT_POWER_SCALING_CONFIG.officialBps,
              });
              if (readings.length === 0) return null;
              return (
                <div
                  key={`power-readings-${variant.id}`}
                  className="dbz-panel space-y-2 p-4 sm:col-span-3"
                >
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                    {versionT("officialReadings")}
                  </h4>
                  <ul className="space-y-2">
                    {readings.map((reading) => (
                      <li
                        key={`${reading.saga}-${reading.state}-${reading.bp}`}
                        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-white/10 pt-2 text-sm"
                      >
                        <span className="text-white/80">{reading.state}</span>
                        <span className="font-mono font-bold text-dbz-orange">
                          {reading.bp.toLocaleString(locale)} {versionT("bpUnit")}
                        </span>
                        <span className="w-full text-xs text-white/45">
                          {reading.source} ·{" "}
                          {reading.scouter
                            ? versionT("scouterSource")
                            : versionT("daizenshuuSource")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            transformationNodes={activeSagaVariants.map((variant) => {
              const normalizeAbilityKey = (value: string) =>
                value
                  .normalize("NFKD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "");
              const items = character.transformations.filter((item) =>
                variant.transformationIds?.includes(item.id),
              );
              const existingTransformKeys = new Set(
                items.map((item) => normalizeAbilityKey(item.name)),
              );
              const fallbackAbilities =
                isGokuMainCharacter ||
                character.slug === "son-goku-xeno" ||
                character.slug === "son-goku-cc" ||
                character.slug === "son-goku-god-fusion" ||
                character.slug === "son-goku-jump-force"
                  ? resolveSupplementalGokuSagaAbilities(character.slug, variant.sagaSlug)
                  : null;
              const extraTransformations = (fallbackAbilities?.transformations ?? []).filter(
                (tr) => !existingTransformKeys.has(normalizeAbilityKey(tr.name)),
              );
              if (items.length === 0 && extraTransformations.length === 0) {
                return (
                  <p key={`transformations-${variant.id}`} className="text-sm text-white/55">
                    {versionT("noTransformations")}
                  </p>
                );
              }
              return (
                <div key={`transformations-${variant.id}`} className="space-y-4">
                  {items.length > 0 &&
                    transformationCards(items, `transformations-db-${variant.id}`)}
                  {extraTransformations.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {extraTransformations.map((tr) => (
                        <article
                          key={tr.id}
                          className="dbz-panel space-y-2 border-dbz-purple/25 bg-dbz-purple/[0.06] p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h5 className="text-sm font-bold text-white">{tr.name}</h5>
                              <p lang="ja" className="font-jp text-xs text-white/50">
                                {tr.nameJa}
                              </p>
                            </div>
                            <GatedWrap
                              href={`/wiki/transformations/${tr.slug}`}
                              className="text-[11px] font-bold text-dbz-purple hover:text-white"
                            >
                              {t("sheetArrow")}
                            </GatedWrap>
                          </div>
                          <p className="text-xs leading-relaxed text-white/75">{tr.description}</p>
                          {tr.sourceUrl ? (
                            <GatedWrap
                              href={tr.sourceUrl}
                              className="inline-block font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                            >
                              {tr.sourceLabel} →
                            </GatedWrap>
                          ) : (
                            <p className="font-mono text-[11px] text-white/50">{tr.sourceLabel}</p>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            techniqueNodes={activeSagaVariants.map((variant) => {
              const sourceTypeLabel = (sourceType: string) => {
                switch (sourceType) {
                  case "manga":
                    return versionT("techniqueSourceManga");
                  case "anime":
                    return versionT("techniqueSourceAnime");
                  case "movie":
                    return versionT("techniqueSourceMovie");
                  case "game":
                    return versionT("techniqueSourceGame");
                  default:
                    return versionT("techniqueSourceOther");
                }
              };
              const normalizeTechKey = (value: string) =>
                value
                  .normalize("NFKD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "");
              const existingTechKeys = new Set(
                [...techniquesInArc, ...knownButUnusedTechniques].flatMap(({ technique }) => [
                  normalizeTechKey(technique.slug),
                  normalizeTechKey(technique.name),
                ]),
              );
              const candidateSupplementalTechniques = isKidBuu
                ? KID_BUU_SUPPLEMENTAL_TECHNIQUES
                : isMajinBooMain
                  ? MAJIN_BOO_SUPPLEMENTAL_TECHNIQUES
                  : isGokuMainCharacter ||
                      character.slug === "son-goku-xeno" ||
                      character.slug === "son-goku-cc" ||
                      character.slug === "son-goku-god-fusion" ||
                      character.slug === "son-goku-jump-force"
                    ? resolveSupplementalGokuSagaAbilities(character.slug, variant.sagaSlug)
                        .techniques
                    : [];
              const extraTechniques = candidateSupplementalTechniques.filter(
                (tech) =>
                  !existingTechKeys.has(normalizeTechKey(tech.slug)) &&
                  !existingTechKeys.has(normalizeTechKey(tech.name)),
              );
              return (
                <div key={`techniques-${variant.id}`} className="space-y-5">
                  {techniquesInArc.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                      {techniquesInArc.map(({ technique }) => {
                        const uses = currentTechniqueUses.filter(
                          (use) => use.techniqueId === technique.id,
                        );
                        return (
                          <details
                            key={technique.id}
                            className="group min-w-0 overflow-hidden rounded-2xl border border-dbz-blue-light/15 bg-black/20 transition-colors open:border-dbz-blue-light/35"
                          >
                            <summary className="relative block aspect-square cursor-pointer list-none overflow-hidden bg-dbz-blue-light/[0.08] marker:content-none [&::-webkit-details-marker]:hidden">
                              <WikiImg
                                src={
                                  technique.image ?? TECHNIQUE_PREVIEW_IMAGES[technique.slug] ?? ""
                                }
                                alt=""
                                loading="lazy"
                                className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                                placeholderClassName="absolute inset-0 flex items-center justify-center"
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/10"
                              />
                              <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-white/80 backdrop-blur-sm">
                                <ChevronDown
                                  className="size-4 transition-transform group-open:rotate-180"
                                  aria-hidden="true"
                                />
                              </span>
                              <h4 className="absolute inset-x-1.5 bottom-1.5 line-clamp-2 rounded-lg border border-white/15 bg-black/90 px-2 py-1.5 text-center text-xs font-extrabold leading-snug text-white shadow-[0_2px_12px_rgba(0,0,0,0.95)] sm:inset-x-2 sm:bottom-2 sm:px-2.5 sm:py-2 sm:text-sm">
                                {technique.name}
                              </h4>
                            </summary>
                            <div className="space-y-3 border-t border-white/10 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <GatedWrap
                                  href={`/wiki/techniques/${technique.slug}`}
                                  className="text-xs font-bold text-white hover:text-dbz-blue-light"
                                >
                                  {technique.name}
                                </GatedWrap>
                                <span className="rounded-full border border-dbz-blue-light/20 bg-dbz-blue-light/[0.08] px-2 py-1 text-[8px] font-bold uppercase leading-tight tracking-wide text-dbz-blue-light">
                                  {earlierTechniqueIds.has(technique.id)
                                    ? versionT("knownFromEarlierSaga")
                                    : versionT("introducedThisSaga")}
                                </span>
                              </div>
                              {uses.length > 0 ? (
                                <ol className="space-y-0 border-l border-dbz-blue-light/20">
                                  {uses.map((use, index) => {
                                    const href = techniqueSourceHref(use.sourceUrl);
                                    return (
                                      <li
                                        key={use.id}
                                        className="relative flex gap-2 pb-3 pl-3 text-xs leading-relaxed text-white/75 last:pb-0"
                                      >
                                        <span
                                          className="absolute -left-[5px] top-1.5 size-2 rounded-full border border-dbz-blue-light/50 bg-dbz-card"
                                          aria-hidden="true"
                                        />
                                        <span className="shrink-0 font-mono text-[9px] tabular-nums text-white/35">
                                          {String(index + 1).padStart(2, "0")}
                                        </span>
                                        <div>
                                          <span className="mr-1 rounded-md bg-white/[0.06] px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white/50">
                                            {sourceTypeLabel(use.sourceType)}
                                          </span>
                                          {href ? (
                                            <a
                                              href={href}
                                              target={href.startsWith("/") ? undefined : "_blank"}
                                              rel={href.startsWith("/") ? undefined : "noreferrer"}
                                              className="font-semibold text-white underline decoration-dbz-orange/40 underline-offset-4 hover:text-dbz-orange"
                                            >
                                              {use.sourceLabel}
                                            </a>
                                          ) : (
                                            <span className="font-semibold text-white">
                                              {use.sourceLabel}
                                            </span>
                                          )}
                                          {use.note && (
                                            <p className="mt-1 text-[10px] text-white/55">
                                              {use.note}
                                            </p>
                                          )}
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ol>
                              ) : (
                                <p className="text-[10px] leading-relaxed text-white/50">
                                  {versionT("techniqueUsesMissing")}
                                </p>
                              )}
                            </div>
                          </details>
                        );
                      })}
                    </div>
                  )}
                  {extraTechniques.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {extraTechniques.map((tech) => (
                        <article
                          key={tech.id}
                          className="dbz-panel space-y-2 border-dbz-blue-light/20 p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="text-sm font-bold text-white">{tech.name}</h5>
                            <span className="rounded-full border border-dbz-blue-light/25 bg-dbz-blue-light/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-dbz-blue-light">
                              {t("sourceBadge")}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-white/75">
                            {tech.description}
                          </p>
                          <p className="text-[11px] text-white/50">
                            {tech.sourceUrl ? (
                              <Link
                                href={tech.sourceUrl}
                                className="underline decoration-dbz-orange/40 underline-offset-2 hover:text-dbz-orange"
                              >
                                {tech.sourceLabel}
                              </Link>
                            ) : (
                              tech.sourceLabel
                            )}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                  {techniquesInArc.length === 0 && extraTechniques.length === 0 && (
                    <p className="text-sm text-white/55">{versionT("noTechniques")}</p>
                  )}
                  {knownButUnusedTechniques.length > 0 && (
                    <details className="group rounded-xl border border-white/10 bg-black/15">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-white/65 marker:content-none hover:text-white [&::-webkit-details-marker]:hidden">
                        {versionT("knownButUnusedTechniques")}
                        <ChevronDown
                          className="size-4 shrink-0 transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <ul className="grid gap-2 border-t border-white/10 p-3 sm:grid-cols-2">
                        {knownButUnusedTechniques.map(({ technique }) => {
                          const lastUse = lastUseByTechnique.get(technique.id);
                          const href = techniqueSourceHref(lastUse?.sourceUrl ?? null);
                          return (
                            <li
                              key={technique.id}
                              className="rounded-lg border border-white/10 bg-black/15 px-4 py-3"
                            >
                              <GatedWrap
                                href={`/wiki/techniques/${technique.slug}`}
                                className="font-semibold text-white/80 hover:text-dbz-orange"
                              >
                                {technique.name}
                              </GatedWrap>
                              <p className="mt-1 text-xs leading-relaxed text-white/50">
                                {lastUse ? (
                                  <>
                                    {versionT("lastTechniqueUse")} ·{" "}
                                    {sourceTypeLabel(lastUse.sourceType)}:{" "}
                                    {href ? (
                                      <a
                                        href={href}
                                        target={href.startsWith("/") ? undefined : "_blank"}
                                        rel={href.startsWith("/") ? undefined : "noreferrer"}
                                        className="underline underline-offset-2 hover:text-white"
                                      >
                                        {lastUse.sourceLabel}
                                      </a>
                                    ) : (
                                      lastUse.sourceLabel
                                    )}
                                  </>
                                ) : (
                                  versionT("lastTechniqueUseMissing")
                                )}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  )}
                </div>
              );
            })}
          />
        </div>
      ),
    });
  }

  if (pageVoiceActors.length) {
    panels.push({
      key: "voix",
      label: versionT("voiceActors"),
      group: versionT("anecdotes"),
      accent: "gold",
      node: (
        <section className="space-y-4">
          <h2 className="font-saiyan text-2xl text-white">{versionT("voiceActors")}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {pageVoiceActors.map((actor) => {
              const hasActorImage = Boolean(actor.image);
              const actorHref = actor.slug
                ? `/wiki/contributors/${actor.slug}`
                : "/wiki/staff?tier=voice";
              return (
                <li
                  key={actor.id}
                  className={`dbz-panel relative isolate overflow-hidden ${hasActorImage ? "min-h-32" : ""}`}
                >
                  {hasActorImage && actor.image && (
                    <div
                      className="absolute inset-y-0 left-0 w-[46%] overflow-hidden"
                      style={{
                        maskImage:
                          "linear-gradient(to right, black 0%, black 54%, transparent 100%)",
                        WebkitMaskImage:
                          "linear-gradient(to right, black 0%, black 54%, transparent 100%)",
                      }}
                    >
                      <WikiImg
                        src={actor.image}
                        alt={actor.name}
                        className="h-full w-full object-cover object-[center_28%] opacity-55"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <div className={`relative z-10 p-4 ${hasActorImage ? "ml-[39%] min-h-32" : ""}`}>
                    <p className="text-xs font-bold uppercase tracking-wider text-white/50">
                      {actor.nationality === "ja"
                        ? versionT("japaneseVoice")
                        : actor.nationality === "fr"
                          ? versionT("frenchVoice")
                          : versionT("voiceLabel", {
                              nationality: actor.nationality.toUpperCase(),
                            })}
                    </p>
                    <div className="mt-1 font-semibold text-dbz-orange">
                      <GatedWrap href={actorHref} className="hover:underline">
                        {actor.name}
                      </GatedWrap>
                      {actor.nameJa && (
                        <span lang="ja" className="ml-2 font-jp text-xs text-white/70">
                          {actor.nameJa}
                        </span>
                      )}
                    </div>
                    {actor.roleNotes && (
                      <p className="mt-1 text-xs leading-relaxed text-white/50">
                        {actor.roleNotes}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ),
    });
  }

  const isDemoBuuCredits = showcasePreview && activeVariant?.slug === "goku-preview-main-majin-buu";
  const demoAnimationCredits: CharacterVariantStaffCredit[] = isDemoBuuCredits
    ? [
        {
          id: -601,
          variantId: activeVariant.id,
          episodeNumber: "223",
          sceneTitle: versionT("previewCreditYakon"),
          animationSupervisor: "Masayuki Uchiyama",
          supervisorSlug: "masayuki-uchiyama",
          keyAnimators: "Last House · Tai’ichirō Ohara",
          image: "/dbz/characters/babidi.webp",
          altText: "Illustration de l’épisode 223",
          sourceUrl: "https://www.kanzenshuu.com/wiki/Dragon_Ball_Z_Episode_223",
          episodeUrl: "https://lineup.toei.co.jp/ja/tv/dragonz/episode/223/",
          sortOrder: 1,
        },
        {
          id: -602,
          variantId: activeVariant.id,
          episodeNumber: "229",
          sceneTitle: versionT("previewCreditVegeta"),
          animationSupervisor: "Shingo Ishikawa",
          supervisorSlug: "shingo-ishikawa",
          keyAnimators:
            "K-Production · Atsushi Matsumoto · Shigeki Satō · Miyako Jingū · Mizue Ogawa · Hiroyuki Yokota",
          image: "/dbz/transformations/vegeta-ssj2.webp",
          altText: "Illustration de l’épisode 229",
          sourceUrl: "https://www.kanzenshuu.com/wiki/Dragon_Ball_Z_Episode_229",
          episodeUrl: "https://lineup.toei.co.jp/ja/tv/dragonz/episode/229/",
          sortOrder: 2,
        },
        {
          id: -603,
          variantId: activeVariant.id,
          episodeNumber: "245",
          sceneTitle: versionT("previewCreditBuu"),
          animationSupervisor: "Ichio Hayashi",
          supervisorSlug: null,
          keyAnimators: "Kino Production · Yasunari Hayashi · Naoaki Hōjō · Takashi Inaba",
          image: "/dbz/transformations/goku-ssj3.webp",
          altText: "Illustration de l’épisode 245",
          sourceUrl: "https://www.kanzenshuu.com/wiki/Dragon_Ball_Z_Episode_245",
          episodeUrl: "https://lineup.toei.co.jp/ja/tv/dragonz/episode/245/",
          sortOrder: 3,
        },
        {
          id: -604,
          variantId: activeVariant.id,
          episodeNumber: "285",
          sceneTitle: versionT("previewCreditGenkiDama"),
          animationSupervisor: "Tadayoshi Yamamuro",
          supervisorSlug: "tadayoshi-yamamuro",
          keyAnimators:
            "Shindō Production · Noriko Shibata · Akemi Ueda · Kumiko Horikoshi · Kazue Kinoshita · Nobuyuki Harada",
          image: "/techniques/genkidama.webp",
          altText: "Illustration de l’épisode 285",
          sourceUrl: "https://www.kanzenshuu.com/wiki/Dragon_Ball_Z_Episode_285",
          episodeUrl: "https://lineup.toei.co.jp/ja/tv/dragonz/episode/285/",
          sortOrder: 4,
        },
        {
          id: -605,
          variantId: activeVariant.id,
          episodeNumber: "286",
          sceneTitle: versionT("previewCreditGenkiDama"),
          animationSupervisor: "Yūji Hakamada",
          supervisorSlug: null,
          keyAnimators:
            "Studio Carpenter · Shin’ichirō Fukushima · Takayuki Manaka · Toshiyuki Kan’no · Hitoshi Kamata · Takeo Ide · Shingo Ishikawa",
          image: "/techniques/genkidama.webp",
          altText: "Illustration de l’épisode 286",
          sourceUrl: "https://www.kanzenshuu.com/wiki/Dragon_Ball_Z_Episode_286",
          episodeUrl: "https://lineup.toei.co.jp/ja/tv/dragonz/episode/286/",
          sortOrder: 5,
        },
      ]
    : [];
  const animationCredits = isDemoBuuCredits ? demoAnimationCredits : activeVariantStaffCredits;
  if (animationCredits.length > 0) {
    panels.push({
      key: "equipe-animation",
      label: versionT("previewAnimationCredits"),
      group: versionT("anecdotes"),
      accent: "gold",
      node: (
        <section className="space-y-4">
          <header>
            <h2 className="font-saiyan text-2xl text-white">
              {versionT("previewAnimationCredits")}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/60">
              {versionT("previewCreditsScope")}
            </p>
          </header>
          <div className="grid gap-3 md:grid-cols-2">
            {animationCredits.map((credit) => {
              const episodeHref = techniqueSourceHref(credit.episodeUrl);
              const sourceHref = techniqueSourceHref(credit.sourceUrl);
              return (
                <article
                  key={credit.id}
                  className="dbz-panel relative isolate min-h-36 overflow-hidden border-white/10"
                >
                  {credit.image && (
                    <div
                      className="absolute inset-y-0 left-0 w-[46%] overflow-hidden"
                      style={{
                        maskImage:
                          "linear-gradient(to right, black 0%, black 54%, transparent 100%)",
                        WebkitMaskImage:
                          "linear-gradient(to right, black 0%, black 54%, transparent 100%)",
                      }}
                    >
                      <WikiImg
                        src={credit.image}
                        alt={
                          credit.altText ||
                          versionT("previewCreditArtAlt", { episode: credit.episodeNumber })
                        }
                        className="h-full w-full object-cover opacity-55"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <div className="relative z-10 ml-[39%] p-5">
                    <p className="text-[10px] font-bold uppercase tracking-[.18em] text-dbz-orange">
                      {versionT("previewEpisodeLabel")} {credit.episodeNumber}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">{credit.sceneTitle}</h3>
                    <p className="mt-2 text-sm text-white/75">
                      {versionT("previewAnimationSupervisor")}:{" "}
                      {credit.supervisorSlug ? (
                        <Link
                          className="font-semibold text-dbz-orange underline decoration-white/20 underline-offset-4 hover:decoration-dbz-orange"
                          href={`/wiki/contributors/${credit.supervisorSlug}`}
                        >
                          {credit.animationSupervisor}
                        </Link>
                      ) : (
                        <Link
                          className="font-semibold text-dbz-orange hover:underline"
                          href="/wiki/staff"
                        >
                          {credit.animationSupervisor}
                        </Link>
                      )}
                    </p>
                    {credit.keyAnimators && (
                      <p className="mt-2 text-xs leading-relaxed text-white/55">
                        {versionT("previewKeyAnimation")}:{" "}
                        <Link
                          href="/wiki/staff"
                          className="underline decoration-white/20 underline-offset-4 hover:text-white"
                        >
                          {credit.keyAnimators}
                        </Link>
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-3 text-xs">
                      {episodeHref && (
                        <a
                          className="text-white/65 underline underline-offset-4 hover:text-white"
                          href={episodeHref}
                          target={episodeHref.startsWith("/") ? undefined : "_blank"}
                          rel={episodeHref.startsWith("/") ? undefined : "noreferrer"}
                        >
                          {versionT("previewOfficialEpisodeSource")}
                        </a>
                      )}
                      {sourceHref && (
                        <a
                          className="text-white/65 underline underline-offset-4 hover:text-white"
                          href={sourceHref}
                          target={sourceHref.startsWith("/") ? undefined : "_blank"}
                          rel={sourceHref.startsWith("/") ? undefined : "noreferrer"}
                        >
                          {versionT("previewCreditsSource")}
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ),
    });
  }

  // PWS masqué temporairement sur les fiches publiques (à la demande du propriétaire).
  // `resolveCharacterPwsProfile` reste conservé dans `@/lib/character-pws` pour réactivation future.

  const characterCitations = resolveCharacterCitations({
    characterSlug: character.slug,
    characterName: character.name,
    variantSagaSlug: activeVariant?.sagaSlug,
    variantSeries: activeVariant?.sagaSeries,
  });

  const supplementalPanelKeys = new Set(["voix", "equipe-animation"]);
  const supplementalPanels = panels.filter(
    (panel) =>
      panel.group === versionT("anecdotes") ||
      supplementalPanelKeys.has(panel.key.toLocaleLowerCase()),
  );
  const baseCharacterSources = internalWikiSources(character.articleSources);
  const characterSources =
    isKidBuu || isMajinBooMain
      ? (() => {
          const extraSources = isKidBuu
            ? KID_BUU_SUPPLEMENTAL_SOURCES
            : MAJIN_BOO_SUPPLEMENTAL_SOURCES;
          const seenLabels = new Set(baseCharacterSources.map((s) => s.label));
          const merged = [...baseCharacterSources];
          for (const extra of extraSources) {
            if (seenLabels.has(extra.label)) continue;
            seenLabels.add(extra.label);
            merged.push({ ...extra, n: merged.length + 1 });
          }
          return merged;
        })()
      : baseCharacterSources;
  const hasInlineSourceReferences = contentPanels.some((panel) =>
    /source|référence|reference/i.test(`${panel.key} ${panel.label}`),
  );
  if (
    supplementalPanels.length > 0 ||
    (!hasInlineSourceReferences && characterSources.length > 0)
  ) {
    const supplementalKeys = new Set(supplementalPanels.map((panel) => panel.key));
    for (let index = panels.length - 1; index >= 0; index--) {
      if (supplementalKeys.has(panels[index]!.key)) panels.splice(index, 1);
    }
    panels.push({
      key: "informations-complementaires",
      label: versionT("additionalInformation"),
      accent: "gold",
      node: (
        <section className="relative isolate overflow-hidden rounded-2xl border border-dbz-orange/25 bg-gradient-to-br from-dbz-orange/[0.08] via-black/30 to-dbz-red/[0.06] p-4 shadow-[0_18px_60px_-35px_rgba(255,128,0,0.45)] sm:p-6">
          <div className="pointer-events-none absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-dbz-orange/10 blur-3xl" />
          <header className="mb-6 flex items-start gap-3 border-b border-white/10 pb-5">
            <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border border-dbz-orange/25 bg-dbz-orange/10 text-dbz-orange">
              <Sparkles aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h2 className="font-saiyan text-xl text-white sm:text-2xl">
                {versionT("additionalInformation")}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-white/60">
                {versionT("additionalInformationIntro")}
              </p>
            </div>
          </header>
          <div className="space-y-8">
            {!hasInlineSourceReferences && <WikiSources sources={characterSources} />}
            {supplementalPanels.map((panel) => (
              <div key={panel.key} className="min-w-0">
                {panel.node}
              </div>
            ))}
          </div>
        </section>
      ),
    });
  }

  // Cartes de combats : intégrées chronologiquement dans le fil Histoire ci-dessous.
  const useChronologicalTimeline = !(
    showcasePreview && activeVariant?.slug === "goku-preview-main-majin-buu"
  );
  const rawHistoryMarkdown = useChronologicalTimeline
    ? isSummaryVersion
      ? (summaryArticle ?? character.article ?? character.description ?? "")
      : activeVariant
        ? activeVariant.article?.trim() || activeVariant.summary?.trim() || character.article || ""
        : (character.article ?? character.description ?? "")
    : "";
  const chronologicalHistoryEntries = useChronologicalTimeline
    ? buildChronologicalHistory(
        splitHistoryIntoChapters(normalizeCharacterProfileBody(rawHistoryMarkdown)),
        variantBattles,
      )
    : [];

  if (variantBattles.length > 0 && !useChronologicalTimeline) {
    panels.push({
      key: "history-battles",
      label: versionT("sagaHistoryHeading"),
      accent: "red",
      node: (
        <div className="grid grid-cols-1 gap-4">
          {variantBattles.map((b) => (
            <GatedWrap
              key={b.id}
              href="/wiki/events"
              className={`dbz-panel group relative overflow-hidden transition-all hover:border-dbz-red/50 ${b.image ? "min-h-44" : "flex flex-col justify-between p-5"}`}
            >
              {b.image && (
                <div className="pointer-events-none absolute inset-y-0 left-0 w-[46%] sm:w-[42%]">
                  <WikiImg
                    src={b.image}
                    alt={b.imageAlt || b.title}
                    className="h-full w-full object-cover object-left opacity-75"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-dbz-bg/45 to-dbz-bg" />
                </div>
              )}
              <div
                className={`relative z-10 flex h-full flex-col justify-between ${b.image ? "min-h-44 py-4 pl-[38%] pr-4 sm:py-5 sm:pl-[34%] sm:pr-6" : ""}`}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-dbz-red">
                    <span>{b.series}</span>
                    {b.location && <span className="text-white/40">{b.location}</span>}
                  </div>
                  <h3 className="text-lg font-bold text-white transition-colors group-hover:text-dbz-red">
                    {b.title}
                  </h3>
                  {b.titleJa && (
                    <p lang="ja" className="font-jp text-xs text-white/40 mt-1">
                      {b.titleJa}
                    </p>
                  )}
                  {b.climaxSummary && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-gray-300">
                      {b.climaxSummary}
                    </p>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px]">
                  <span className="text-white/50">
                    {t("battleWinner")}{" "}
                    <strong className="text-white">
                      {b.winnerName || t("battleWinnerUnknown")}
                    </strong>
                  </span>
                  <span className="text-dbz-red font-bold group-hover:translate-x-1 transition-transform">
                    {t("battleDetails")}
                  </span>
                </div>
              </div>
            </GatedWrap>
          ))}
        </div>
      ),
    });
  }

  // Modèle public unique : les articles, relations, pouvoirs et combats restent
  // éditables dans leurs sources, mais ne créent que les quatre rubriques
  // validées. Les combats sont chronologiques dans le fil Histoire.
  const profileBuckets: Record<"history" | "relations" | "powers" | "additional", ReactNode[]> = {
    history: [],
    relations: [],
    powers: [],
    additional: [],
  };
  for (const panel of panels) {
    const bucket = classifyCharacterProfileBucket(panel.key, panel.label, panel.group, {
      isVariantArticle: !isSummaryVersion && Boolean(activeVariant),
    });
    profileBuckets[bucket].push(
      <div key={panel.key} className="min-w-0">
        {panel.node}
      </div>,
    );
  }
  for (const bucket of ["history", "relations", "powers", "additional"] as const) {
    if (bucket === "powers" && (isKidBuu || isMajinBooMain)) {
      profileBuckets[bucket].push(
        <div key="buu-forms-hierarchy" className="min-w-0">
          <BuuFormsHierarchyChart />
        </div>,
      );
    }
    const bucketCitations = characterCitations.filter((citation) => citation.bucket === bucket);
    if (bucketCitations.length === 0) continue;
    profileBuckets[bucket].push(
      <div key={`citations-${bucket}`} className="min-w-0">
        <WikiCitationsDossier id={`citations-${bucket}`} citations={bucketCitations} />
      </div>,
    );
  }
  const ficheRecord = getCharacterFicheRecord(character.id);
  if (ficheRecord && !activeVariant && !isSummaryVersion) {
    const characterTheme = resolveCharacterTheme({
      name: pageCharacterName,
      race: character.race,
      affiliation: pageAffiliation,
    });
    if (profileBuckets.history.length === 0) {
      if (ficheRecord.overviewSummary || ficheRecord.decisiveBattles.length > 0) {
        profileBuckets.history.push(
          <div key="fiche-overview" className="min-w-0">
            <CharacterOverviewPanel
              summary={ficheRecord.overviewSummary}
              battles={ficheRecord.decisiveBattles}
              theme={characterTheme}
              headings={{
                overview: versionT("overviewHeading"),
                decisiveBattles: versionT("decisiveBattlesHeading"),
              }}
            />
          </div>,
        );
      }
      if (ficheRecord.biographyArcs.length > 0) {
        profileBuckets.history.push(
          <div key="fiche-biography" className="min-w-0">
            <CharacterBiographyAccordion
              arcs={ficheRecord.biographyArcs}
              heading={versionT("detailedBiography")}
              theme={characterTheme}
            />
          </div>,
        );
      }
    }
    if (
      !isGokuMainCharacter &&
      !isKidBuu &&
      !isMajinBooMain &&
      (ficheRecord.techniques.length > 0 ||
        ficheRecord.transformations.length > 0 ||
        ficheRecord.equipment.length > 0 ||
        ficheRecord.traits.length > 0)
    ) {
      profileBuckets.powers.push(
        <div key="fiche-capabilities" className="min-w-0">
          <CharacterCapabilitiesPanel
            techniques={ficheRecord.techniques}
            transformations={ficheRecord.transformations}
            equipment={ficheRecord.equipment}
            traits={ficheRecord.traits}
            labels={{
              heading: versionT("capabilitiesSection"),
              techniques: versionT("techniques"),
              transformations: versionT("transformations"),
              equipment: versionT("equipment"),
              traits: versionT("traits"),
              nameFr: versionT("nameFr"),
              nameJa: versionT("nameJa"),
              description: versionT("descriptionLabel"),
            }}
          />
        </div>,
      );
    }
    if (ficheRecord.differencesAndGuides.length > 0) {
      profileBuckets.additional.unshift(
        <div key="fiche-differences-guides" className="min-w-0">
          <CharacterDifferencesGuidesPanel
            items={ficheRecord.differencesAndGuides}
            heading={versionT("differencesAndGuides")}
          />
        </div>,
      );
    }
  }
  const profileSections = [
    { key: "history", label: versionT("sagaHistoryHeading"), accent: "orange" },
    {
      key: "relations",
      label: versionT("relationsTitle", { name: pageCharacterName }),
      accent: "cyan",
    },
    { key: "powers", label: versionT("powersAndForms"), accent: "purple" },
    { key: "additional", label: versionT("additionalInformation"), accent: "gold" },
  ] as const;
  const profilePanels: ReaderPanel[] = profileSections.flatMap<ReaderPanel>(
    ({ key, label, accent }) => {
      const content = profileBuckets[key];
      if (!content.length) return [];
      if (key === "history") {
        const timelineNode =
          chronologicalHistoryEntries.length > 0 ? (
            <CharacterHistoryTimeline
              entries={chronologicalHistoryEntries}
              winnerLabel={t("battleWinner")}
              winnerUnknownLabel={t("battleWinnerUnknown")}
              detailsLabel={t("battleDetails")}
            />
          ) : null;
        const techCount = character.techniques?.length ?? 0;
        const identityChips = [
          character.race ? { label: "Espèce / Race", value: character.race } : null,
          character.affiliation ? { label: "Affiliation", value: character.affiliation } : null,
          techCount > 0 ? { label: "Techniques", value: `${techCount} répertoriées` } : null,
          variantBattles.length > 0
            ? { label: "Combats", value: `${variantBattles.length} affrontements` }
            : null,
        ].filter((item): item is { label: string; value: string } => Boolean(item));
        return [
          {
            key,
            label,
            accent,
            node: (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <AdminInlineEditButton
                    href={`/admin/wiki/studio/db_characters/${character.id}`}
                    label={tw("editHistory")}
                    drawer={{
                      table: "db_characters",
                      id: character.id,
                      title: `Histoire · ${pageCharacterName}`,
                      fields: ["description", "article"],
                    }}
                  />
                  {activeVariant && (
                    <>
                      <AdminInlineEditButton
                        href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                        label={tw("editThisSaga")}
                        drawer={{
                          table: "db_character_variants",
                          id: activeVariant.id,
                          title: `Récit Saga · ${activeVariant.sagaName}`,
                          fields: ["summary", "article", "highlights", "firstVolume", "lastVolume"],
                        }}
                      />
                      <AdminInlineEditButton
                        href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                        labelKey="wikiAdminUi.battles"
                        drawer={{
                          table: "db_character_variants",
                          id: activeVariant.id,
                          characterId: character.id,
                          title: `Combats · ${activeVariant.sagaName}`,
                          panel: "variant-battles",
                        }}
                      />
                      <AdminInlineEditButton
                        href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                        labelKey="wikiAdminUi.techniques"
                        drawer={{
                          table: "db_character_variants",
                          id: activeVariant.id,
                          characterId: character.id,
                          title: `Techniques · ${activeVariant.sagaName}`,
                          panel: "variant-techniques",
                        }}
                      />
                      <AdminInlineEditButton
                        href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                        labelKey="wikiAdminUi.voiceAndStaff"
                        drawer={{
                          table: "db_character_variants",
                          id: activeVariant.id,
                          characterId: character.id,
                          title: `Voix & Staff · ${activeVariant.sagaName}`,
                          panel: "variant-credits",
                        }}
                      />
                    </>
                  )}
                </div>
                {identityChips.length > 0 && (
                  <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-3">
                    {identityChips.map((chip) => (
                      <div key={chip.label} className="min-w-0">
                        <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-dbz-orange/85">
                          {chip.label}
                        </dt>
                        <dd className="mt-0.5 truncate text-sm font-semibold text-white">
                          {chip.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {activeVariant && !isSummaryVersion ? content[0] : null}
                {timelineNode ?? (
                  <div className="space-y-6">
                    {content.slice(activeVariant && !isSummaryVersion ? 1 : 0)}
                  </div>
                )}
              </div>
            ),
          },
        ];
      }
      const drawerConfig = {
        relations: {
          label: "Modifier les relations",
          panel: "relations" as const,
          title: `Relations · ${pageCharacterName}`,
        },
        powers: {
          label: "Modifier pouvoirs & stats",
          panel: "stats" as const,
          title: `Statistiques & Pouvoirs · ${pageCharacterName}`,
        },
        additional: {
          label: "Modifier rubriques & infos",
          panel: "sections" as const,
          title: `Rubriques éditoriales · ${pageCharacterName}`,
        },
      }[key];
      return [
        {
          key,
          label,
          accent,
          node: (
            <div className="space-y-8">
              <AdminEditModeOnly>
                <div className="flex flex-wrap justify-end gap-2">
                  <AdminInlineEditButton
                    href={`/admin/wiki/studio/db_characters/${character.id}`}
                    label={drawerConfig.label}
                    drawer={{
                      table: "db_characters",
                      id: character.id,
                      characterId: character.id,
                      title: drawerConfig.title,
                      panel: drawerConfig.panel,
                    }}
                  />
                  {key === "powers" && (
                    <AdminInlineEditButton
                      href={`/admin/wiki/studio/db_characters/${character.id}`}
                      label={tw("transformations")}
                      drawer={{
                        table: "db_characters",
                        id: character.id,
                        characterId: character.id,
                        title: `Transformations · ${pageCharacterName}`,
                        panel: "transformations",
                      }}
                    />
                  )}
                </div>
              </AdminEditModeOnly>
              {content}
            </div>
          ),
        },
      ];
    },
  );

  const resolvedRaceLabel =
    character.race?.trim() || resolveCharacterRaceBadge(character.race, character.name);
  const battleRecord = computeBattleRecord(
    character.name,
    variantBattles.length > 0 ? variantBattles : character.battles,
  );
  const tierlistStanding =
    character.id > 0 ? await getCharacterTierlistStanding(character.id).catch(() => null) : null;
  const resolvedGenderLabel = (() => {
    const g = (character.gender ?? "").trim().toLowerCase();
    if (!g) return null;
    if (g === "male" || g === "masculin" || g === "homme" || g === "m") return t("genderMale");
    if (g === "female" || g === "féminin" || g === "feminin" || g === "femme" || g === "f") {
      return t("genderFemale");
    }
    if (g === "none" || g === "genderless" || g === "asexué" || g === "asexue" || g === "aucun") {
      return t("genderNone");
    }
    return character.gender;
  })();
  const resolvedAffiliations = resolveAllCharacterAffiliations({
    name: character.name,
    race: character.race,
    affiliation: pageAffiliation,
    variantAffiliations: sagaVariants.map((v) => v.affiliation),
    sagas: sagaVariants.map((v) => v.sagaName),
  });
  const firstVolume = activeVariant?.firstVolume ?? null;
  const firstEpisode = activeVariant?.firstEpisode ?? null;
  const hasDebutInfo =
    character.debutChapterId != null ||
    character.debutEpisodeId != null ||
    firstVolume != null ||
    firstEpisode != null;

  const portraitAppearanceItems = activePortraitAppearances.map((appearance) => ({
    id: appearance.id,
    image: appearance.image,
    label: appearance.transformationName || appearance.altText.trim() || versionT("appearance"),
  }));
  const activeVariantSeedForEdit = activeVariant
    ? {
        characterId: character.id,
        slug: activeVariant.slug,
        sagaId: activeVariant.sagaId > 0 ? activeVariant.sagaId : null,
        sagaSlug: activeVariant.sagaSlug,
        sagaName: activeVariant.sagaName,
        sagaSeries: activeVariant.sagaSeries,
        label: activeVariant.label,
        displayName: activeVariant.displayName,
        nameJa: activeVariant.nameJa,
        form: activeVariant.form,
        image: activeVariant.image,
        age: activeVariant.age,
        powerLevel: activeVariant.powerLevel,
        ki: activeVariant.ki,
        maxKi: activeVariant.maxKi,
        role: activeVariant.role,
        affiliation: activeVariant.affiliation,
        summary: activeVariant.summary,
        article: activeVariant.article,
      }
    : {
        characterId: character.id,
        slug: `${character.slug}-base`,
        sagaId: character.debutSagaId ?? null,
        sagaSlug: null,
        sagaName: pageCharacterName,
        sagaSeries: null,
        label: pageCharacterName,
        displayName: pageCharacterName,
        nameJa: character.nameJa,
        form: "Base",
        image: heroImage ?? null,
        age: null,
        powerLevel: null,
        ki: character.ki,
        maxKi: character.maxKi,
        role: null,
        affiliation: character.affiliation,
        summary: character.description,
        article: null,
      };

  const infobox = (
    <div className="wiki-infobox">
      <AdminEditModeOnly>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/40 px-3 py-2">
          <AdminInlineEditButton
            href={`/admin/wiki/studio/db_characters/${character.id}`}
            label={tw("portraitAndInfo")}
            drawer={{
              table: "db_characters",
              id: character.id,
              title: `Portrait & identité · ${pageCharacterName}`,
              fields: [
                "image",
                "name",
                "nameJa",
                "nameRomaji",
                "race",
                "gender",
                "affiliation",
                "originPlanetId",
                "ki",
                "maxKi",
                "debutEpisodeId",
                "debutChapterId",
                "debutSagaId",
              ],
            }}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {activeVariant && (
              <>
                <AdminInlineEditButton
                  href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                  label={tw("variant")}
                  drawer={{
                    table: "db_character_variants",
                    id: activeVariant.id,
                    characterId: character.id,
                    variantSeed: activeVariantSeedForEdit,
                    title: `Variante · ${activeVariant.sagaName}`,
                    fields: [
                      "image",
                      "label",
                      "displayName",
                      "form",
                      "age",
                      "powerLevel",
                      "ki",
                      "maxKi",
                      "role",
                      "affiliation",
                      "summary",
                    ],
                  }}
                />
                <AdminInlineEditButton
                  href={`/admin/wiki/studio/db_character_variants/${activeVariant.id}`}
                  label={tw("appearances")}
                  drawer={{
                    table: "db_character_variants",
                    id: activeVariant.id,
                    characterId: character.id,
                    variantSeed: activeVariantSeedForEdit,
                    displayedAppearances: portraitAppearanceItems,
                    title: `Apparences · ${activeVariant.sagaName}`,
                    panel: "variant-appearances",
                  }}
                />
              </>
            )}
            <AdminInlineEditButton
              href={`/admin/wiki/studio/db_characters/${character.id}`}
              label={tw("arcs")}
              drawer={{
                table: "db_characters",
                id: character.id,
                characterId: character.id,
                title: `Arcs & Apparitions · ${pageCharacterName}`,
                panel: "arcs",
              }}
            />
            <AdminInlineEditButton
              href={`/admin/wiki/studio/db_characters/${character.id}`}
              label={tw("addSaga")}
              drawer={{
                table: "db_character_variants",
                id: "new",
                characterId: character.id,
                title: `Nouvelle version / saga · ${pageCharacterName}`,
                panel: "new-variant",
                fields: [
                  "characterId",
                  "sagaId",
                  "slug",
                  "label",
                  "displayName",
                  "form",
                  "image",
                  "role",
                  "summary",
                ],
              }}
            />
          </div>
        </div>
      </AdminEditModeOnly>
      {/* Portrait principal */}
      {/* Main character art with optional editor-added appearance thumbnails. */}
      <CharacterPortraitWithTransformations
        key={activeVariant?.id ?? character.id}
        src={heroImage}
        fallback={heroImage === character.image ? character.portraitXv2 : character.image}
        alt={pageCharacterName}
        appearances={portraitAppearanceItems}
        appearanceLabel={versionT("appearance")}
        officialLabel={versionT("officialData")}
        viewTransitionName={`character-img-${character.id}`}
        canonicalMeta={{
          race: resolvedRaceLabel,
          saga: activeVariant?.sagaName ?? null,
          officialPower: activeVariant?.powerLevel ?? null,
        }}
        editContext={{
          characterId: character.id,
          variantId: activeVariant?.id ?? -99000 - character.id,
          variantTitle: activeVariant?.sagaName ?? pageCharacterName,
          variantSeed: activeVariantSeedForEdit,
        }}
      />

      <CharacterPageSelectors
        character={{ id: character.id, name: character.name, slug: character.slug }}
        versions={versionChoices}
        previewChoices={previewChoices}
        variants={sagaVariants}
        selectedTimelineSlug={
          showcasePreview
            ? previewTimeline
            : (requestedTimeline ??
              (isGokuMainCharacter ? "goku-db" : (teamProfile?.defaultTimeline ?? character.slug)))
        }
        selectedSagaSlug={activeVariant?.slug ?? null}
        preview={preview}
        labels={{
          version: versionT("versionLabel"),
          saga: versionT("sagaLabel"),
          main: versionT("mainTimeline"),
          loading: versionT("loadingVersion"),
        }}
      />

      {/* Attributs structurés */}
      <div className="divide-y divide-white/[0.08]">
        <div className="wiki-infobox-row">
          <span className="wiki-infobox-label">{t("officialName")}</span>
          <span className="wiki-infobox-value">{pageCharacterName}</span>
        </div>
        {pageCharacterNameJa && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("japaneseName")}</span>
            <span lang="ja" className="wiki-infobox-value font-jp text-dbz-orange">
              {pageCharacterNameJa}
            </span>
          </div>
        )}
        {character.nameRomaji && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("romaji")}</span>
            <span className="wiki-infobox-value italic">{character.nameRomaji}</span>
          </div>
        )}
        <div className="wiki-infobox-row">
          <span className="wiki-infobox-label">{t("race")}</span>
          {character.race ? (
            <GatedWrap
              href={`/wiki/races/${slugDeRace(character.race, character.name)}`}
              className="wiki-infobox-value text-dbz-yellow underline decoration-dbz-yellow/30 underline-offset-4 hover:decoration-dbz-yellow"
            >
              {character.race}
            </GatedWrap>
          ) : (
            <span className="wiki-infobox-value text-dbz-yellow">{resolvedRaceLabel}</span>
          )}
        </div>
        {resolvedGenderLabel && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("gender")}</span>
            <span className="wiki-infobox-value">{resolvedGenderLabel}</span>
          </div>
        )}
        {resolvedAffiliations.length > 0 ? (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("affiliations")}</span>
            <span className="wiki-infobox-value flex flex-wrap justify-end gap-1">
              {resolvedAffiliations.map((aff) => (
                <span
                  key={aff}
                  className="rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-200"
                >
                  {aff}
                </span>
              ))}
            </span>
          </div>
        ) : (
          pageAffiliation && (
            <div className="wiki-infobox-row">
              <span className="wiki-infobox-label">{t("affiliation")}</span>
              <span className="wiki-infobox-value">{pageAffiliation}</span>
            </div>
          )
        )}
        {activeVariant?.role && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("role")}</span>
            <span className="wiki-infobox-value">{activeVariant.role}</span>
          </div>
        )}
        {activeVariant?.form && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("form")}</span>
            <span className="wiki-infobox-value text-dbz-amber">{activeVariant.form}</span>
          </div>
        )}
        {activeVariant?.powerLevel && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("powerLevel")}</span>
            <span className="wiki-infobox-value font-mono text-dbz-yellow">
              {activeVariant.powerLevel}
            </span>
          </div>
        )}
        {activeVariant?.age != null && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{versionT("age")}</span>
            <span className="wiki-infobox-value">
              {activeVariant.age} {versionT("years")}
            </span>
          </div>
        )}
        {hasDebutInfo && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("firstAppearance")}</span>
            <span className="wiki-infobox-value flex flex-col items-end gap-0.5 text-xs">
              {character.debutChapterId != null ? (
                <GatedWrap
                  href={`/wiki/manga`}
                  className="text-dbz-amber underline decoration-dbz-amber/35 underline-offset-2 hover:decoration-dbz-amber"
                >
                  {t("mangaChapter", { number: character.debutChapterId })}
                </GatedWrap>
              ) : (
                firstVolume != null && (
                  <span className="text-dbz-amber">
                    {t("mangaVolume", { number: firstVolume })}
                  </span>
                )
              )}
              {character.debutEpisodeId != null ? (
                <GatedWrap
                  href={`/wiki/episodes/${character.debutEpisodeId}`}
                  className="text-dbz-cyan underline decoration-dbz-cyan/35 underline-offset-2 hover:decoration-dbz-cyan"
                >
                  {t("animeEpisode", { number: character.debutEpisodeId })}
                </GatedWrap>
              ) : (
                firstEpisode != null && (
                  <span className="text-dbz-cyan">
                    {t("animeEpisode", { number: firstEpisode })}
                  </span>
                )
              )}
            </span>
          </div>
        )}
        {character.originPlanet && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("planet")}</span>
            <span className="wiki-infobox-value text-dbz-cyan">{character.originPlanet.name}</span>
          </div>
        )}
        {(activeVariant?.ki ?? character.ki) && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("baseKi")}</span>
            <span className="wiki-infobox-value font-mono text-dbz-orange">
              {activeVariant?.ki ?? character.ki}
            </span>
          </div>
        )}
        {(activeVariant?.maxKi ?? character.maxKi) && (
          <div className="wiki-infobox-row">
            <span className="wiki-infobox-label">{t("maxKi")}</span>
            <span className="wiki-infobox-value font-mono text-dbz-red">
              {activeVariant?.maxKi ?? character.maxKi}
            </span>
          </div>
        )}
        {(!activeVariant || isKidBuu || isMajinBooMain) &&
          (character.stats && character.stats.length > 0
            ? character.stats
            : isKidBuu
              ? KID_BUU_SUPPLEMENTAL_STATS
              : isMajinBooMain
                ? MAJIN_BOO_SUPPLEMENTAL_STATS
                : []
          ).map((st) => (
            <div key={st.label} className="wiki-infobox-row">
              <span className="wiki-infobox-label">{st.label}</span>
              <span className="wiki-infobox-value font-mono text-dbz-yellow">{st.value}</span>
            </div>
          ))}
      </div>

      {/* Palmarès martial (calculé depuis les combats sourcés de la fiche) */}
      {battleRecord.total > 0 && (
        <div className="border-t border-white/10 bg-black/25 p-4">
          <p className="font-scouter text-[10px] font-bold uppercase tracking-[0.18em] text-dbz-orange">
            {t("battleRecordTitle")}
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-emerald-400/25 bg-emerald-400/10 py-2">
              <p className="font-saiyan text-xl text-emerald-300">{battleRecord.wins}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                {t("battleWins")}
              </p>
            </div>
            <div className="rounded-lg border border-rose-400/25 bg-rose-400/10 py-2">
              <p className="font-saiyan text-xl text-rose-300">{battleRecord.losses}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                {t("battleLosses")}
              </p>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 py-2">
              <p className="font-saiyan text-xl text-white/85">{battleRecord.draws}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                {t("battleDraws")}
              </p>
            </div>
          </div>
          {battleRecord.winRatePct != null && (
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span>{t("battleWinRate")}</span>
                <strong className="font-mono text-dbz-amber">{battleRecord.winRatePct}%</strong>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-dbz-orange to-emerald-400"
                  style={{ width: `${battleRecord.winRatePct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Consensus Tierlists DBFR */}
      <div className="border-t border-white/10 bg-black/25 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-scouter text-[10px] font-bold uppercase tracking-[0.18em] text-dbz-amber">
            {t("tierlistConsensusTitle")}
          </p>
          {tierlistStanding && (
            <span
              className="rounded-md px-2 py-0.5 text-xs font-black text-black"
              style={{ background: tierlistStanding.tierColor }}
            >
              {t("tierBadge", { label: tierlistStanding.tierLabel })}
            </span>
          )}
        </div>
        {tierlistStanding ? (
          <div className="mt-2 space-y-2 text-xs text-white/70">
            <p>
              {t("tierlistConsensusStats", {
                votes: tierlistStanding.votes,
                sPercent: tierlistStanding.sPercent,
              })}
            </p>
            {tierlistStanding.featuredLists.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tierlistStanding.featuredLists.map((tl) => (
                  <Link
                    key={tl.slug}
                    href={`/tierlists/${tl.slug}`}
                    className="max-w-full truncate rounded-md border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] text-white/80 hover:border-dbz-amber/50 hover:text-dbz-amber"
                  >
                    {tl.title}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-1.5 text-xs text-white/55">{t("tierlistConsensusEmpty")}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            href="/tierlists/new?template=personnages"
            className="inline-flex min-h-9 items-center rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[11px] font-bold text-white/85 transition-colors hover:border-dbz-orange/60 hover:text-dbz-amber"
          >
            {t("rankInTierlist")}
          </Link>
          <CharacterCollectorCardButton
            name={pageCharacterName}
            nameJa={pageCharacterNameJa}
            slug={character.slug}
            race={resolvedRaceLabel}
            affiliations={resolvedAffiliations}
            planet={character.originPlanet?.name ?? null}
            ki={activeVariant?.ki ?? character.ki}
            maxKi={activeVariant?.maxKi ?? character.maxKi}
            image={heroImage}
            techniques={character.techniques.map((tech) => tech.technique.name)}
            battleWins={battleRecord.wins}
            battleTotal={battleRecord.total}
            consensusTier={tierlistStanding?.tierLabel ?? null}
            label={t("exportCollectorCard")}
            exportingLabel={t("exportingCollectorCard")}
          />
        </div>
        <CharacterAffinityButtons slug={character.slug} name={pageCharacterName} />
        <CharacterPwsBadge slug={character.slug} />
      </div>
    </div>
  );

  return (
    <WikiDetailPage
      entity={character.name}
      source="db_characters"
      jsonLd={personSchema}
      tracker={
        <TrackView
          entityType="character"
          entityId={character.id}
          entityName={pageCharacterName}
          image={heroImage}
        />
      }
      crumbs={[
        {
          label: "L'Univers",
          display: <T k="wiki.characterDetail.crumbUniverse" />,
          href: "/wiki/characters",
        },
        { label: pageCharacterName },
      ]}
      edit={{
        table: "db_characters",
        id: character.id,
        indexHref: "/wiki/characters",
        label: pageCharacterName,
      }}
      header={
        <WikiEntityHeader
          name={pageCharacterName}
          nameJa={pageCharacterNameJa}
          nameRomaji={character.nameRomaji}
          badges={
            <>
              {character.race && (
                <GatedWrap
                  href={`/wiki/races/${slugDeRace(character.race, character.name)}`}
                  className="toriyama-badge bg-dbz-orange px-3.5 py-1 text-xs font-black text-black hover:underline"
                >
                  <span>{character.race}</span>
                </GatedWrap>
              )}
              {pageAffiliation && (
                <span className="toriyama-badge bg-white px-3.5 py-1 text-xs font-black text-black">
                  <span>{pageAffiliation}</span>
                </span>
              )}
              {character.originPlanet && (
                <span className="toriyama-badge border-2 border-dbz-cyan bg-dbz-card px-3.5 py-1 text-xs font-black text-dbz-cyan">
                  <span>{character.originPlanet.name}</span>
                </span>
              )}
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_characters/${character.id}`}
                label={tw("editHeader")}
                drawer={{
                  table: "db_characters",
                  id: character.id,
                  title: `Identité · ${pageCharacterName}`,
                  fields: [
                    "name",
                    "nameJa",
                    "nameRomaji",
                    "race",
                    "gender",
                    "affiliation",
                    "originPlanetId",
                  ],
                }}
              />
            </>
          }
        />
      }
      aside={infobox}
      asidePosition="left"
    >
      <div className="space-y-10">
        <WikiSectionsReader panels={profilePanels} />
        <EntityParticipation
          kind="wiki"
          table="db_characters"
          id={character.id}
          path={`/wiki/characters/${slug}`}
          label={pageCharacterName}
        />
      </div>
    </WikiDetailPage>
  );
}
