/**
 * /wiki/toriyama — Akira Toriyama, the author page.
 *
 * One page for the author and his words. The facts (dates, works, roles) are
 * verified against official archives; everything he said is quoted verbatim
 * from the corpus (`lib/toriyama-words`), never paraphrased.
 *
 * Multilingual parity: French reference, native Japanese, and English via <T />.
 */
import type { Metadata } from "next";
import type { Person, WithContext } from "schema-dts";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { AdUnit } from "@/components/ads/AdUnit";
import { SITE_URL } from "@/lib/config";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import {
  Chip,
  ChipRow,
  ContributeRail,
  EmptyState,
  PageShell,
  SectionHeading,
  StatTiles,
  Stack,
} from "@/components/kit";
import {
  listToriyamaWords,
  pickThemes,
  prettyDocument,
  type ToriyamaWord,
} from "@/lib/toriyama-words";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { GatedLink } from "@/components/GatedLink";
import { isPathPublic } from "@aphrody/shenron-config/wiki-launch";
import { ogMeta } from "@/lib/og";
import { T } from "@/components/T";
import { QuoteSourceChip } from "./_localized";
import researchStyles from "@/components/wiki/wiki-research.module.css";
import { assetUrl } from "@/lib/assets";
import { ToriyamaEmblem, KintoUnCloud, DragonBallSphere } from "@aphrody/shenron-ui/toriyama";
import {
  ToriyamaMemorialGallery,
  ToriyamaMemorialHero,
  ToriyamaMemorialTimeline,
} from "@/components/wiki/ToriyamaMemorialShowcase";
import "./toriyama-memorial.css";

export const revalidate = 3600;

const TORIYAMA_TITLE = "Akira Toriyama (鳥山明) : l'auteur de Dragon Ball et ses mots";
const TORIYAMA_DESCRIPTION =
  "Akira Toriyama, 1955-2024 : Dr. Slump, Dragon Ball, Dragon Quest. Repères, œuvres, et toutes ses déclarations citées avec leur source et leur traduction.";

export const metadata: Metadata = {
  title: TORIYAMA_TITLE,
  description: TORIYAMA_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "Akira Toriyama",
      "鳥山明",
      "Bird Studio",
      "Dr. Slump",
      "Dragon Quest",
      "Chrono Trigger",
      "Sand Land",
      "Jaco",
      "interviews Akira Toriyama",
      "créateur Dragon Ball",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: TORIYAMA_TITLE,
    description: TORIYAMA_DESCRIPTION,
    canonical: "/wiki/toriyama",
    type: "website",
  }),
};

/** Reference facts. Anything not printed in an official source stays out. */
interface Repere {
  key: string;
  fallbackValue: string;
}

const REPERES: ReadonlyArray<Repere> = [
  { key: "factName", fallbackValue: "Akira Toriyama · 鳥山明 · Toriyama Akira" },
  { key: "factBirth", fallbackValue: "5 avril 1955, Nagoya (préfecture d'Aichi)" },
  { key: "factDeath", fallbackValue: "1er mars 2024, à 68 ans" },
  { key: "factStudio", fallbackValue: "Bird Studio, fondé en 1983" },
  { key: "factMagazine", fallbackValue: "Weekly Shōnen Jump (Shūeisha)" },
  { key: "factEditor", fallbackValue: "Kazuhiko Torishima" },
];

/** Works, in publication order. Roles are the credited ones. */
interface OeuvreItem {
  key: string;
  years: string;
  fallbackTitle: string;
  fallbackRole: string;
  coverUrl: string;
  badge: string;
  accentClass: string;
  href?: string;
}

const OEUVRES: ReadonlyArray<OeuvreItem> = [
  {
    key: "drSlump",
    years: "1980-1984",
    fallbackTitle: "Dr. Slump",
    fallbackRole: "Manga, 18 tomes. Prix Shōgakukan 1981.",
    coverUrl:
      "https://dosbg3xlm0x1t.cloudfront.net/images/items/9784088511818/1200/9784088511818.jpg",
    badge: "Dr. Slump · Manga",
    accentClass:
      "border-pink-400/25 hover:border-pink-400/65 bg-gradient-to-br from-pink-500/[0.07] via-dbz-card/85 to-sky-500/[0.06]",
  },
  {
    key: "dragonBall",
    years: "1984-1995",
    fallbackTitle: "Dragon Ball",
    fallbackRole:
      "Manga, 519 chapitres en 42 tomes, du n°51 de 1984 au n°25 de 1995 du Weekly Shōnen Jump.",
    coverUrl:
      "https://dosbg3xlm0x1t.cloudfront.net/images/items/9784088518312/1200/9784088518312.jpg",
    badge: "Dragon Ball · Manga",
    accentClass:
      "border-dbz-orange/35 hover:border-dbz-gold/75 bg-gradient-to-br from-dbz-orange/[0.11] via-dbz-card/85 to-dbz-gold/[0.05]",
    href: "/wiki/manga",
  },
  {
    key: "dragonQuest",
    years: "1986-",
    fallbackTitle: "Dragon Quest",
    fallbackRole: "Design des personnages et des monstres de la série de jeux.",
    coverUrl: "https://cache-www.dragonquest.jp/img/common/ogp2019.png",
    badge: "Jeux vidéo",
    accentClass:
      "border-sky-400/20 hover:border-sky-400/60 bg-gradient-to-br from-sky-500/[0.07] via-dbz-card/85 to-blue-600/[0.05]",
  },
  {
    key: "chronoTrigger",
    years: "1995",
    fallbackTitle: "Chrono Trigger",
    fallbackRole: "Design des personnages.",
    coverUrl: "https://www.jp.square-enix.com/chronotrigger/twitter_card.jpg",
    badge: "Jeux vidéo",
    accentClass:
      "border-emerald-400/20 hover:border-emerald-400/60 bg-gradient-to-br from-emerald-500/[0.07] via-dbz-card/85 to-sky-500/[0.05]",
  },
  {
    key: "sandLand",
    years: "2000",
    fallbackTitle: "Sand Land",
    fallbackRole: "Manga en un tome.",
    coverUrl:
      "https://dosbg3xlm0x1t.cloudfront.net/images/items/9784087926071/1200/9784087926071.jpg",
    badge: "Manga",
    accentClass:
      "border-amber-400/25 hover:border-amber-400/65 bg-gradient-to-br from-amber-500/[0.08] via-dbz-card/85 to-orange-500/[0.05]",
  },
  {
    key: "jaco",
    years: "2013",
    fallbackTitle: "Jaco the Galactic Patrolman",
    fallbackRole: "Manga en un tome, suivi de Dragon Ball Minus.",
    // ISBN 978-4-08-870892-8 (Jump Comics, 4 avril 2014), vérifié au catalogue Shūeisha.
    // L'ancien 978-4-08-870873-7 n'y existe pas : le CDN répondait 403 (clé absente).
    coverUrl:
      "https://dosbg3xlm0x1t.cloudfront.net/images/items/9784088708928/1200/9784088708928.jpg",
    badge: "Manga",
    accentClass:
      "border-cyan-400/20 hover:border-cyan-400/60 bg-gradient-to-br from-cyan-500/[0.07] via-dbz-card/85 to-indigo-500/[0.05]",
  },
  {
    key: "modernFilms",
    years: "2013-2022",
    fallbackTitle: "Battle of Gods, La Résurrection de F, Broly, Super Hero",
    fallbackRole: "Scénario et design des films.",
    coverUrl: "./assets/wiki/databooks/2c152758-a95f-4b6a-89c4-493f58f57ae6.jpg",
    badge: "Films",
    accentClass:
      "border-dbz-gold/25 hover:border-dbz-gold/65 bg-gradient-to-br from-dbz-gold/[0.08] via-dbz-card/85 to-dbz-orange/[0.05]",
    href: "/wiki/movies",
  },
  {
    key: "dragonBallSuper",
    years: "2015-",
    fallbackTitle: "Dragon Ball Super",
    fallbackRole: "Histoire originale ; manga dessiné par Toyotarō.",
    coverUrl: "./assets/wiki/databooks/52146a88-ad14-4375-8f32-182f3b610ba2.jpg",
    badge: "Manga & Anime",
    accentClass:
      "border-blue-400/25 hover:border-blue-400/65 bg-gradient-to-br from-blue-500/[0.08] via-dbz-card/85 to-dbz-gold/[0.05]",
    href: "/wiki/sagas",
  },
  {
    key: "dragonBallDaima",
    years: "2024",
    fallbackTitle: "Dragon Ball Daima",
    fallbackRole: "Histoire et design des personnages.",
    coverUrl: "https://dragonballdaima.com/assets/img/kv1.png",
    badge: "Ultime œuvre · Anime",
    accentClass:
      "border-purple-400/30 hover:border-amber-300/70 bg-gradient-to-br from-purple-500/[0.1] via-dbz-card/85 to-amber-400/[0.08]",
  },
];

const THEME_EMBLEMS: Record<
  string,
  "go" | "vegeta_royal" | "demon" | "kame" | "kai" | "capsule_corp"
> = {
  goku: "go",
  vegeta: "vegeta_royal",
  piccolo: "demon",
  gohan: "kame",
  ennemis: "demon",
  "super-saiyan": "kai",
  atelier: "capsule_corp",
};

export default async function ToriyamaPage() {
  const [{ groups, total, documents, translated }, access] = await Promise.all([
    listToriyamaWords("profile"),
    getLaunchConfig().catch(() => null),
  ]);
  const databooksOuverts = access ? isPathPublic("/wiki/databooks", access) : true;
  const themes = pickThemes(groups.flatMap((g) => g.words));

  const personLd: WithContext<Person> = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Akira Toriyama",
    alternateName: ["鳥山明", "Toriyama Akira"],
    description: TORIYAMA_DESCRIPTION,
    birthDate: "1955-04-05",
    deathDate: "2024-03-01",
    birthPlace: { "@type": "Place", name: "Nagoya, Aichi, Japon" },
    jobTitle: "Mangaka",
    knowsAbout: [
      "Dragon Ball",
      "Dr. Slump",
      "Dragon Quest",
      "Chrono Trigger",
      "Sand Land",
      "Manga",
    ],
    sameAs: [
      "https://fr.wikipedia.org/wiki/Akira_Toriyama",
      "https://en.wikipedia.org/wiki/Akira_Toriyama",
      "https://www.wikidata.org/wiki/Q208582",
    ],
    url: `${SITE_URL}/wiki/toriyama`,
  };

  return (
    <PageShell rhythm="loose" className={researchStyles.archive}>
      <JsonLd data={personLd} />
      <Breadcrumbs
        items={[
          { label: "Wiki", display: <T k="wiki.breadcrumb" />, href: "/wiki" },
          { label: "Akira Toriyama", display: <T k="wiki.toriyama.breadcrumb" /> },
        ]}
      />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-sm text-[var(--wiki-muted)]">
        <span>
          <T k="wikiResearch.sourceNote" />
        </span>
        <Link
          href="/sources/dragon-ball"
          className="font-semibold text-emerald-200 hover:text-white"
        >
          <T k="wikiResearch.sourceDossier" />
        </Link>
      </div>
      <nav
        aria-labelledby="toriyama-editorial-navigation"
        className="mb-8 flex flex-wrap gap-2 text-sm"
      >
        <span id="toriyama-editorial-navigation" className="sr-only">
          <T k="wiki.editorialNav.label" />
        </span>
        <Link
          className="rounded-lg border border-dbz-orange/40 bg-dbz-orange/10 px-3 py-2 text-dbz-orange"
          href="/wiki/toriyama"
        >
          <T k="wiki.editorialNav.toriyama" />
        </Link>
        <Link
          className="rounded-lg border border-white/10 px-3 py-2 text-[var(--wiki-muted)] hover:border-white/30 hover:text-white"
          href="/wiki/interviews"
        >
          <T k="wiki.editorialNav.interviews" />
        </Link>
        <GatedLink
          className="rounded-lg border border-white/10 px-3 py-2 text-[var(--wiki-muted)] hover:border-white/30 hover:text-white"
          href="/wiki/databooks"
        >
          <T k="wiki.editorialNav.catalogue" />
        </GatedLink>
      </nav>

      {/* ——— Hero Mémorial ——— */}
      <ToriyamaMemorialHero
        totalQuotes={total}
        documentsCount={documents}
        standfirst={<T k="wiki.toriyama.standfirst" />}
      />

      {total > 0 && (
        <StatTiles
          className="mt-8"
          items={[
            { label: <T k="wiki.toriyama.statQuotes" />, value: total, href: "#corpus" },
            { label: <T k="wiki.toriyama.statWorks" />, value: documents, href: "#oeuvres" },
            {
              label: <T k="wiki.toriyama.statTranslated" />,
              value: translated,
              hint:
                translated < total ? (
                  <T k="wiki.toriyama.statToTranslate" values={{ count: total - translated }} />
                ) : (
                  <T k="wiki.toriyama.statComplete" />
                ),
            },
          ]}
        />
      )}

      <Stack className="mt-12">
        {/* ——— Galerie Mémoriale ——— */}
        <ToriyamaMemorialGallery />

        {/* ——— Frise de sa vie (1955–2024) ——— */}
        <ToriyamaMemorialTimeline />

        {/* ——— Repères ——— */}
        <section aria-labelledby="reperes">
          <SectionHeading
            id="reperes"
            level={2}
            kicker={<T k="wiki.toriyama.factsKicker" />}
            title={<T k="wiki.toriyama.factsTitle" />}
          />
          <dl className="mt-6 grid gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
            {REPERES.map((r) => (
              <div
                key={r.key}
                className="bg-dbz-card/90 px-5 py-4 transition-colors hover:bg-dbz-card"
              >
                <dt className="text-[0.6875rem] uppercase tracking-[0.14em] text-white/45">
                  <T k={`wiki.toriyama.${r.key}`} />
                </dt>
                <dd className="mt-1 text-[0.9375rem] font-medium text-white/95">
                  <T k={`wiki.toriyama.${r.key}Val`} />
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ——— Œuvres ——— */}
        <section aria-labelledby="oeuvres">
          <SectionHeading
            id="oeuvres"
            level={2}
            kicker={<T k="wiki.toriyama.worksKicker" />}
            title={<T k="wiki.toriyama.worksTitle" />}
          />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {OEUVRES.map((o) => (
              <article
                key={o.key}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-18px_rgba(255,180,0,0.3)] ${o.accentClass}`}
              >
                <div className="flex gap-4">
                  {/* Book / Work visual thumbnail */}
                  <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-white/[0.12] bg-black/40 shadow-md">
                    <img
                      src={assetUrl(o.coverUrl)}
                      alt={o.fallbackTitle}
                      width={80}
                      height={112}
                      decoding="async"
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[0.8125rem] font-semibold text-dbz-gold">
                          {o.years}
                        </span>
                        <span className="rounded-full border border-white/10 bg-black/35 px-2 py-0.5 text-[0.65rem] font-semibold text-white/75">
                          {o.badge}
                        </span>
                      </div>

                      <h3 className="mt-1.5 font-title text-[1.125rem] text-white">
                        {o.href ? (
                          <Link href={o.href} className="underline-offset-4 hover:underline">
                            <T k={`wiki.toriyama.work.${o.key}.title`} />
                          </Link>
                        ) : (
                          <T k={`wiki.toriyama.work.${o.key}.title`} />
                        )}
                      </h3>
                    </div>

                    {o.key === "dragonBall" && (
                      <div className="mt-1 inline-flex items-center gap-1.5">
                        <KintoUnCloud width={40} height={24} decorative />
                      </div>
                    )}
                    {o.key === "drSlump" && (
                      <div className="toriyama-slump-accent mt-1 h-1.5 w-16 rounded-full" />
                    )}
                  </div>
                </div>

                <p className="mt-3 text-[0.875rem] leading-relaxed text-[var(--wiki-muted)]">
                  <T k={`wiki.toriyama.work.${o.key}.role`} />
                </p>

                {o.href && (
                  <div className="mt-3 pt-3 border-t border-white/[0.08]">
                    <Link
                      href={o.href}
                      className="inline-flex items-center gap-1 text-[0.75rem] font-semibold text-dbz-orange underline-offset-4 hover:underline"
                    >
                      <span>
                        <T k="wiki.toriyama.readWork" />
                      </span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        <AdUnit placement="article" className="my-12" />

        {/* ——— By subject ——— */}
        {themes.length > 0 && (
          <section aria-labelledby="sujets">
            <SectionHeading
              id="sujets"
              level={2}
              kicker={<T k="wiki.toriyama.themesKicker" />}
              title={<T k="wiki.toriyama.themesTitle" />}
              standfirst={<T k="wiki.toriyama.themesStandfirst" />}
            />
            <div className="mt-8 space-y-12">
              {themes.map((theme) => {
                const emblemSymbol = THEME_EMBLEMS[theme.id] ?? "go";
                return (
                  <div
                    key={theme.id}
                    id={`sujet-${theme.id}`}
                    className="rounded-xl border border-white/[0.06] bg-dbz-card/40 p-6"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.04]">
                        <ToriyamaEmblem name={emblemSymbol} size={24} />
                      </div>
                      <div>
                        <h3 className="font-title text-[1.25rem] text-white">
                          <T k={`wiki.toriyama.theme.${theme.id}.title`} />
                        </h3>
                        <p className="text-[0.875rem] text-white/55">
                          <T k={`wiki.toriyama.theme.${theme.id}.lede`} />
                        </p>
                      </div>
                    </div>

                    <ul className="mt-6 grid gap-4 lg:grid-cols-3">
                      {theme.words.map((word) => (
                        <WordCard
                          key={word.id}
                          word={word}
                          databooksOuverts={databooksOuverts}
                          compact
                        />
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ——— Corpus, by work ——— */}
        <section aria-labelledby="corpus">
          <SectionHeading
            id="corpus"
            level={2}
            kicker={<T k="wiki.toriyama.corpusKicker" />}
            title={<T k="wiki.toriyama.corpusTitle" />}
            standfirst={<T k="wiki.toriyama.corpusStandfirst" />}
          />
          {groups.length > 0 && (
            <ChipRow className="mt-6">
              {groups.map((group) => (
                <Chip
                  key={group.documentKey}
                  href={`#src-${slugifyAnchor(group.documentKey)}`}
                  tone="neutral"
                >
                  {group.year ? `${group.year} · ` : ""}
                  {group.document}
                  {group.words.length > 0 ? ` (${group.words.length})` : ""}
                </Chip>
              ))}
            </ChipRow>
          )}

          {groups.length === 0 ? (
            <EmptyState
              title={<T k="wiki.toriyama.emptyTitle" />}
              description={<T k="wiki.toriyama.emptyDescription" />}
              actions={[
                ...(databooksOuverts
                  ? [
                      {
                        href: "/wiki/databooks",
                        label: <T k="wiki.toriyama.openDatabooks" />,
                      },
                    ]
                  : []),
                { href: "/wiki/canon", label: <T k="wiki.toriyama.canon" /> },
              ]}
            />
          ) : (
            <div className="mt-10 space-y-14">
              {groups.map((group) => (
                <section
                  key={group.documentKey}
                  aria-labelledby={`src-${slugifyAnchor(group.documentKey)}`}
                  className="[contain-intrinsic-size:auto_900px] [content-visibility:auto] rounded-xl border border-white/[0.08] bg-dbz-card/60 p-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {group.cover && (
                        <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded border border-white/[0.12] bg-black/40">
                          <img
                            src={assetUrl(group.cover)}
                            alt={group.document}
                            width={48}
                            height={64}
                            decoding="async"
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div>
                        {group.year && (
                          <span className="font-mono text-[0.75rem] font-medium text-dbz-orange">
                            {group.year}
                          </span>
                        )}
                        <h3
                          id={`src-${slugifyAnchor(group.documentKey)}`}
                          className="font-title text-[1.25rem] text-white"
                        >
                          {group.document}
                        </h3>
                      </div>
                    </div>

                    {group.databookId && databooksOuverts && (
                      <Link
                        href={`/wiki/databooks/${group.databookId}`}
                        className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-dbz-orange underline-offset-4 hover:underline"
                      >
                        <span>
                          <T k="wiki.toriyama.readWork" />
                        </span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </div>

                  {group.words.length === 0 ? (
                    <p className="mt-4 text-[0.9375rem] text-white/55">
                      <T k="wiki.toriyama.noQuote" />
                    </p>
                  ) : (
                    <ul className="mt-6 space-y-5">
                      {group.words.map((word) => (
                        <WordCard key={word.id} word={word} databooksOuverts={databooksOuverts} />
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          )}
        </section>

        {/* ——— Épilogue Mémoriel ——— */}
        <section
          aria-labelledby="toriyama-epilogue-title"
          className="toriyama-halftone relative overflow-hidden rounded-3xl border border-dbz-gold/30 bg-gradient-to-br from-[#19130a] via-[#121016] to-[#0b0d12] px-6 py-10 text-center sm:px-12"
        >
          <div className="toriyama-cloud-drift mx-auto mb-4 flex justify-center">
            <KintoUnCloud width={92} height={52} decorative />
          </div>
          <p className="font-jp text-lg tracking-[0.28em] text-dbz-gold sm:text-xl">
            <T k="wiki.toriyama.epilogueArigato" />
          </p>
          <h2
            id="toriyama-epilogue-title"
            className="mt-2 font-title text-2xl text-white sm:text-3xl"
          >
            <T k="wiki.toriyama.epilogueTitle" />
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
            <T k="wiki.toriyama.epilogueBody" />
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <DragonBallSphere stars={4} size={24} />
            <img
              src="/images/toriyama/signature-akira-toriyama.svg"
              alt=""
              aria-hidden="true"
              className="h-8 w-auto brightness-0 invert opacity-80"
            />
            <DragonBallSphere stars={4} size={24} />
          </div>
        </section>

        <AdUnit placement="multiplex" className="mt-14" label={null} />

        <ContributeRail quoiKey="kit.contribute.what.interview" contributeHref="/wiki/contribute" />
      </Stack>
    </PageShell>
  );
}

/**
 * Quote body. The corpus is markdown: 366 references carried over from
 * databook transcriptions are bullet lists with `**label**` emphasis and line
 * breaks. Printed as a text node, the asterisks showed and the lines collapsed
 * into one run. Rendered without `rehype-raw`, so any raw HTML stays escaped.
 */
function QuoteText({ text, className }: { text: string; className: string }) {
  return (
    <div className={`${className} space-y-2`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        disallowedElements={["img"]}
        unwrapDisallowed
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/** One quote: subject, source text (Japanese original + French translation), reference. */
function WordCard({
  word,
  databooksOuverts,
  compact = false,
}: {
  word: ToriyamaWord;
  databooksOuverts: boolean;
  compact?: boolean;
}) {
  return (
    <li className="rounded-xl border border-white/[0.08] bg-dbz-card/80 p-5 transition-colors hover:border-dbz-gold/60">
      {word.subject && <h4 className="font-title text-[1.0625rem] text-white">{word.subject}</h4>}

      {word.lang === "ja" ? (
        <div className="mt-3 space-y-3">
          {(!compact || !word.textFr) && (
            <div>
              <div className="inline-flex items-center gap-1.5 rounded bg-white/[0.06] px-2 py-0.5 text-[0.6875rem] font-medium text-dbz-gold">
                <T k="wiki.toriyama.originalJa" />
              </div>
              <QuoteText
                text={word.text}
                className="mt-1.5 font-jp text-[1rem] leading-relaxed text-[var(--wiki-muted)]"
              />
            </div>
          )}
          {word.textFr && (
            <div className="border-l-2 border-dbz-orange/60 pl-3.5">
              <div className="inline-flex items-center gap-1.5 text-[0.6875rem] font-medium text-dbz-orange/90">
                <T k="wiki.toriyama.translationFr" />
              </div>
              <QuoteText
                text={word.textFr}
                className="mt-1 text-[0.9375rem] leading-relaxed text-[var(--wiki-muted)]"
              />
            </div>
          )}
        </div>
      ) : (
        <QuoteText
          text={word.textFr ?? word.text}
          className="mt-3 text-[0.9375rem] leading-relaxed text-[var(--wiki-muted)]"
        />
      )}

      <ChipRow className="mt-4">
        <QuoteSourceChip>{word.source}</QuoteSourceChip>
        {compact && (
          <Chip href={`#src-${slugifyAnchor(word.document)}`} tone="quiet">
            {prettyDocument(word.document)}
          </Chip>
        )}
        {word.href && databooksOuverts && (
          <Chip href={word.href} tone="neutral">
            <T k="wiki.toriyama.seePlate" />
          </Chip>
        )}
      </ChipRow>
    </li>
  );
}

/** Stable anchor for a work title (deep links from the summary). */
function slugifyAnchor(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
