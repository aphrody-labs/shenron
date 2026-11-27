// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { T } from "@/components/T";
import { PowerLevelsHubClient } from "@/components/wiki/PowerLevelsHubClient";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { mergePowerLevels } from "@/lib/power-levels-enrichment";
import type { WikiSource } from "@/lib/shenron";
import { getLaunchConfig } from "@/lib/wiki-launch-config";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("wiki.kiEncyclopedia.page");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    ...ogMeta({
      title: t("ogTitle"),
      description: t("ogDescription"),
      canonical: "/wiki/power-levels",
      type: "website",
    }),
  };
}

const POWER_LEVELS_SOURCES: readonly WikiSource[] = [
  {
    n: 1,
    kind: "databook",
    label:
      "Super Exciting Guide : Story Volume, planche 92 — Entretien d'Akira Toriyama sur la triade du Ki (Genki, Yūki, Shōki)",
    url: "/wiki/databooks/9?page=92",
  },
  {
    n: 2,
    kind: "databook",
    label:
      "Super Exciting Guide : Story Volume, planche 58 — Entraînement mental (Image Training) élevant le plafond maximal du Ki",
    url: "/wiki/databooks/9?page=58",
  },
  {
    n: 3,
    kind: "databook",
    label:
      "Super Exciting Guide : Character Volume, planche 74 — Amplification focale du Ki de tout le corps au creux des paumes",
    url: "/wiki/databooks/6?page=74",
  },
  {
    n: 4,
    kind: "databook",
    label:
      "Chōzenshū 1 : Story & World Guide, planche 31 — Franchir les limites physiques du corps par l'augmentation et le contrôle du Ki",
    url: "/wiki/databooks/16?page=31",
  },
  {
    n: 5,
    kind: "databook",
    label:
      "Chōzenshū 4 : Super Encyclopedia, planche 49 — Entrée encyclopédique « Ki » et nature imperceptible du Ki Divin",
    url: "/wiki/databooks/19?page=49",
  },
  {
    n: 6,
    kind: "databook",
    label:
      "Daizenshuu 7 : Daijiten, planches 74, 124, 135–136 et 151–152 — Réacteurs infinis, Bio-Extrait, Genki Dama, Ondes Blutz (17 millions de Zenos) et Barrière",
    url: "/wiki/databooks/4?page=151",
  },
  {
    n: 7,
    kind: "databook",
    label:
      "Chōzenshū 4 : Super Encyclopedia, planches 165–166 — Barrière de Ki (émission au moins double de celle de l'adversaire) et Power Ball",
    url: "/wiki/databooks/19?page=166",
  },
  {
    n: 8,
    kind: "episode",
    label:
      "Anime Dragon Ball, épisode 129 « Voyage » (transcription VO 00:13:49 & 00:14:47 : enseignement originel de Maître Mutaito sur le Ki et la concentration)",
    url: "/wiki/episodes/129",
  },
  {
    n: 9,
    kind: "episode",
    label:
      "Anime Dragon Ball Z, épisode 207 « Comment taquiner les oiseaux ? » (transcription VO 00:03:36–00:03:50 : cours de Gohan à Videl et Goten sur le Ki)",
    url: "/wiki/episodes/360",
  },
  {
    n: 10,
    kind: "manga_chapter",
    label:
      "Manga Dragon Ball, chapitre 515 « Pas assez d'énergie pour le Genki Dama » (collecte volontaire du Genki universel, incluant C-17)",
    url: "/wiki/manga/20515",
  },
  {
    n: 11,
    kind: "manga_chapter",
    label:
      "Manga Dragon Ball Super, chapitres 52–61 (contrôle de l'Esprit / Spirit Control sur la Planète Yardrat et Fission Forcée)",
    url: "/wiki/manga/1366",
  },
  {
    n: 12,
    kind: "episode",
    label:
      "Anime Dragon Ball GT, épisode 48 « L'imposteur » (transcription VO 00:09:21–00:10:20 : Énergie Plus et Énergie Moins des Dragon Balls)",
    url: "/wiki/episodes/605",
  },
  {
    n: 13,
    kind: "episode",
    label:
      "Anime Dragon Ball Daima, épisode 1 « Complot » (transcription VO 00:04:30 & 00:13:49 : Magie du Dai Makai, magie blanche et magie noire)",
    url: "/wiki/episodes/545",
  },
  {
    n: 14,
    kind: "movie",
    label:
      "Film Dragon Ball Z : Fusions / Fusion Reborn (transcription VO 00:04:40 & 00:07:30 : cristallisation du Jaki maléfique en Janemba)",
    url: "/wiki/movies/fusion-reborn",
  },
  {
    n: 15,
    kind: "movie",
    label:
      "Film Dragon Ball Super : Super Hero (transcription VO 00:29:47–00:30:20 : méditation de Vegeta sur l'économie et l'explosion instantanée du Ki chez Jiren)",
    url: "/wiki/movies/dragon-ball-super-super-hero",
  },
  {
    n: 16,
    kind: "episode",
    label:
      "Anime Dragon Ball Super, épisode 110 (transcription VO 00:09:53 & 00:18:00 : éveil de l'Ultra Instinct et ébranlement du Monde du Vide)",
    url: "/wiki/episodes/631",
  },
];

function sourceKindBadgeKey(kind: string): string {
  switch (kind) {
    case "databook":
    case "databooks":
      return "wiki.canonicalFooter.kindDatabook";
    case "manga_chapter":
    case "manga_volume":
    case "manga":
      return "wiki.canonicalFooter.kindManga";
    case "episode":
      return "wiki.canonicalFooter.kindEpisode";
    case "movie":
      return "wiki.canonicalFooter.kindMovie";
    default:
      return "wiki.canonicalFooter.kindInternal";
  }
}

export default async function PuissancesPage() {
  const [powersData, launch, t] = await Promise.all([
    dbUniverse.powerLevels(),
    getLaunchConfig().catch(() => null),
    getTranslations("wiki.kiEncyclopedia.page"),
  ]);
  const powers = mergePowerLevels(powersData ?? []);
  const access = launch ? { openKeys: launch.openKeys, access: launch.access } : null;

  const canonicalFacts = [
    {
      key: "spiritual-triad",
      label: <T k="wiki.kiEncyclopedia.facts.triadLabel" />,
      value: <T k="wiki.kiEncyclopedia.facts.triadValue" />,
      href: "/wiki/databooks/9?page=92",
    },
    {
      key: "scouter-archive",
      label: <T k="wiki.kiEncyclopedia.facts.scouterLabel" />,
      value: t("scouterCount", { count: powers.length }),
      href: "/wiki/databooks/4?page=49",
    },
    {
      key: "divine-paths",
      label: <T k="wiki.kiEncyclopedia.facts.divineLabel" />,
      value: <T k="wiki.kiEncyclopedia.facts.divineValue" />,
      href: "/wiki/databooks/19?page=49",
    },
  ];

  return (
    <WikiIndexPage
      eyebrow={t("eyebrow")}
      title={t("title")}
      lead={t("lead", { count: powers.length })}
      image={await pageHero("puissances")}
      imageAlt={t("imageAlt")}
      crumbs={[{ label: t("crumb") }]}
      category="power-levels"
      contributeKey="kit.contribute.what.power"
    >
      <div className="space-y-10">
        <PowerLevelsHubClient powers={powers} access={access} />

        {/* Repères & Sources vérifiées (bloc dépliant compact) */}
        <section id="sources-canoniques">
          <details className="group dbz-panel border-t-2 border-t-dbz-blue/50">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-white/[0.03] sm:px-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-scouter text-[10px] uppercase tracking-[0.22em] text-dbz-blue-light">
                  <T k="wiki.canonicalFooter.kicker" />
                </span>
                <h2 className="font-sans text-base font-extrabold uppercase tracking-wider text-white sm:text-lg">
                  <T k="wiki.canonicalFooter.heading" />
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="rounded-full border border-dbz-blue/35 bg-dbz-blue/10 px-3 py-1 font-mono text-xs tabular-nums text-dbz-blue-light">
                  <T
                    k="wiki.canonicalFooter.sourcesCount"
                    values={{ count: POWER_LEVELS_SOURCES.length }}
                  />
                </span>
                <span
                  aria-hidden
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/40 font-mono text-xs text-white/75 transition-transform group-open:rotate-180"
                >
                  ▼
                </span>
              </div>
            </summary>

            <div className="space-y-6 border-t border-white/10 p-5 sm:p-7">
              <div className="grid gap-3 sm:grid-cols-3">
                {canonicalFacts.map((fact) => (
                  <Link
                    key={fact.key}
                    href={fact.href}
                    className="rounded-xl border border-white/10 bg-white/[0.025] p-4 transition-colors hover:border-dbz-orange/50"
                  >
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
                      {fact.label}
                    </div>
                    <div className="mt-1 text-sm font-bold text-white">{fact.value}</div>
                  </Link>
                ))}
              </div>

              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white/70">
                    <T k="wiki.canonicalFooter.bibliographyHeading" />
                  </h3>
                  <span className="text-[11px] text-white/45">
                    <T k="wiki.canonicalFooter.verifiedInternalNote" />
                  </span>
                </div>
                <ol className="grid gap-2 md:grid-cols-2">
                  {POWER_LEVELS_SOURCES.map((src) => (
                    <li
                      key={src.n}
                      className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-black/35 p-3 text-xs"
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-[10px] font-bold text-dbz-orange">
                        [{src.n}]
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="inline-block rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] uppercase text-white/60">
                          <T k={sourceKindBadgeKey(src.kind)} />
                        </span>
                        <div>
                          {src.url ? (
                            <Link
                              href={src.url}
                              className="text-white/80 transition-colors hover:text-dbz-orange hover:underline"
                            >
                              {src.label}
                            </Link>
                          ) : (
                            <span className="text-white/80">{src.label}</span>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </details>
        </section>
      </div>
    </WikiIndexPage>
  );
}
