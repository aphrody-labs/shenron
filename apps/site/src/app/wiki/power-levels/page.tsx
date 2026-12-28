// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { Dataset, WithContext } from "schema-dts";
import { getTranslations } from "next-intl/server";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { JsonLd } from "@/components/JsonLd";
import { T } from "@/components/T";
import { PowerLevelsHubClient } from "@/components/wiki/PowerLevelsHubClient";
import type { CanonicalFactEntry } from "@/components/wiki/WikiCanonicalFooter";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { SITE_URL } from "@/lib/config";
import { assetUrl, dbUniverse, type PowerLevel } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { mergePowerLevels } from "@/lib/power-levels-enrichment";
import type { WikiSource } from "@/lib/shenron";
import { getLaunchConfig } from "@/lib/wiki-launch-config";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("wiki.kiEncyclopedia.page");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    keywords: mergeKeywords(
      [
        "puissances Dragon Ball",
        "force de combat Dragon Ball",
        "unités Scouter",
        "Ki Dragon Ball",
        "power levels Dragon Ball",
      ],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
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
      "Daizenshuu 7 : Daijiten, planches 124 et 151–152 — Ondes Blutz (17 millions de Zenos), Power Ball et règle du double de Ki de la Barrière",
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
      "Manga Dragon Ball Super, chapitre 52 (contrôle de l'Esprit / Spirit Control sur la Planète Yardrat)",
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

function normalizeLookup(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const CHARACTER_IMAGE_PATHS: Record<string, string> = {
  "son goku": "./assets/wiki/characters/068c1dc8-22cc-4ee4-9423-17dc101e0705.jpg",
  vegeta: "./assets/dbz/characters/vegeta_normal.webp",
  "baby vegeta": "assets/wiki/characters/c180.png",
  "super baby 2": "./assets/dbz/xv2-portraits/SB2.png",
  piccolo: "./assets/dbz/characters/picolo_normal.webp",
  "piccolo daimao": "./assets/wiki/characters/39fa1cb4-898b-4e71-9895-41c51ed5e34d.png",
  freezer: "./assets/dbz/characters/Freezer.webp",
  ginyu: "./assets/dbz/characters/ginyu.webp",
  cell: "./assets/dbz/characters/celula.webp",
  "son gohan": "./assets/dbz/characters/gohan.webp",
  krilin: "./assets/wiki/characters/7da87cca-3bd9-4b99-8d2f-2de1b0bc2eb4.png",
  tenshinhan: "./assets/dbz/characters/Tenshinhan_Universo7.webp",
  yamcha: "./assets/wiki/characters/59ddc2b9-76d1-4f8a-bc52-018dc01ad618.png",
  trunks: "./assets/dbz/characters/Trunks_Buu_Artwork.webp",
  "trunks du futur": "./assets/dbz/xv2-portraits/TRF.png",
  "tortue geniale": "./assets/dbz/characters/roshi.webp",
  bardock: "./assets/dbz/characters/Bardock_Artwork.webp",
  raditz: "./assets/dbz/characters/Raditz_artwork_Dokkan.webp",
  vegetto: "./assets/dbz/characters/Vegetto.webp",
  gogeta: "./assets/dbz/xv2-portraits/GGT.png",
  broly: "assets/wiki/characters/c252.png",
  "super c-17": "./assets/dbz/xv2-portraits/S17.png",
  "c-16": "./assets/dbz/xv2-portraits/G16.png",
  "c-17": "./assets/dbz/xv2-portraits/G17.png",
  "c-18": "./assets/dbz/xv2-portraits/G18.png",
  "c-13": "./assets/dbz/xv2-portraits/G13.png",
  nappa: "./assets/dbz/xv2-portraits/NAP.png",
  dabra: "./assets/dbz/xv2-portraits/DBR.png",
  "tao pai pai": "./assets/wiki/characters/2dd51cbe-c55f-4a3e-a3df-0181efecdbf3.png",
  "super buu": "./assets/dbz/xv2-portraits/BUM.png",
  "majin buu": "./assets/dbz/xv2-portraits/BUU.png",
  "kid buu": "./dbz/transformations/majin-buu-pure.webp",
  "super li shenron": "./assets/dbz/xv2-portraits/SD1.png",
  coola: "./assets/dbz/xv2-portraits/COL.png",
  "coola final": "./assets/dbz/xv2-portraits/CO2.png",
  nail: "./assets/dbz/xv2-portraits/NIL.png",
  saibaiman: "./assets/dbz/xv2-portraits/SBM.png",
  dodoria: "./assets/dbz/xv2-portraits/DDR.png",
  zarbon: "./assets/dbz/xv2-portraits/ZBN.png",
  recoome: "./assets/dbz/xv2-portraits/RCM.png",
  burter: "./assets/dbz/xv2-portraits/BAT.png",
  jeice: "./assets/dbz/xv2-portraits/JES.png",
  guldo: "./assets/dbz/xv2-portraits/GRD.png",
  thales: "./assets/dbz/xv2-portraits/TLS.png",
  slug: "./assets/dbz/xv2-portraits/SLG.png",
  janemba: "./assets/dbz/xv2-portraits/JNB.png",
  bojack: "./assets/dbz/xv2-portraits/BJK.png",
  "mr. satan": "./assets/dbz/xv2-portraits/STN.png",
  videl: "./assets/dbz/xv2-portraits/VDL.png",
};

const KAIOKEN_IMAGE_URL =
  "https://cdn.dbmedia.fun/media/techniques/kaioken/7c35a32cdc575e2f2e0d4db0b6902e50d59035f21b07d99700290b04df3c2c69.webp";

export default async function PuissancesPage() {
  const [powersData, transformationsData, launch, t] = await Promise.all([
    dbUniverse.powerLevels(),
    dbUniverse.transformations().catch(() => null),
    getLaunchConfig().catch(() => null),
    getTranslations("wiki.kiEncyclopedia.page"),
  ]);

  const transByName = new Map<string, string>();
  for (const tr of transformationsData?.transformations ?? []) {
    const img = assetUrl(tr.image);
    if (!img) continue;
    transByName.set(normalizeLookup(tr.name), img);
  }

  const findTransExact = (exactName: string): string | null =>
    transByName.get(normalizeLookup(exactName)) ?? null;

  const findCharImg = (name: string): string | null => {
    const norm = normalizeLookup(name);
    if (CHARACTER_IMAGE_PATHS[norm]) return assetUrl(CHARACTER_IMAGE_PATHS[norm]);
    if (norm.includes("trunks du futur") || norm.includes("future trunks")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["trunks du futur"]);
    }
    if (norm.includes("trunks")) return assetUrl(CHARACTER_IMAGE_PATHS.trunks);
    if (norm.includes("super baby 2")) return assetUrl(CHARACTER_IMAGE_PATHS["super baby 2"]);
    if (norm.includes("baby")) return assetUrl(CHARACTER_IMAGE_PATHS["baby vegeta"]);
    if (norm.includes("li shenron") || norm.includes("omega shenron")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["super li shenron"]);
    }
    if (norm.includes("coola") || norm.includes("cooler")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.coola);
    }
    if (norm.includes("freeza") || norm.includes("freezer")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.freezer);
    }
    if (norm.includes("kid buu") || norm.includes("majin buu pur")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["kid buu"]);
    }
    if (norm.includes("super buu")) return assetUrl(CHARACTER_IMAGE_PATHS["super buu"]);
    if (norm.includes("majin buu") || norm.includes("majin boo")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["majin buu"]);
    }
    if (norm.includes("piccolo daimao")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["piccolo daimao"]);
    }
    if (norm.includes("super c-17")) return assetUrl(CHARACTER_IMAGE_PATHS["super c-17"]);
    if (norm.includes("c-16") || norm.includes("android 16")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["c-16"]);
    }
    if (norm.includes("c-17") || norm.includes("android 17")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["c-17"]);
    }
    if (norm.includes("c-18") || norm.includes("android 18")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["c-18"]);
    }
    if (norm.includes("c-13") || norm.includes("android 13")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["c-13"]);
    }
    if (norm.includes("tao pai pai")) return assetUrl(CHARACTER_IMAGE_PATHS["tao pai pai"]);
    if (norm.includes("ginyu")) return assetUrl(CHARACTER_IMAGE_PATHS.ginyu);
    if (norm.includes("nail")) return assetUrl(CHARACTER_IMAGE_PATHS.nail);
    if (norm.includes("saibaiman") || norm.includes("saibamen")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.saibaiman);
    }
    if (norm.includes("dodoria") || norm.includes("doria")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.dodoria);
    }
    if (norm.includes("zarbon")) return assetUrl(CHARACTER_IMAGE_PATHS.zarbon);
    if (norm.includes("recoome") || norm.includes("reacum")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.recoome);
    }
    if (norm.includes("burter") || norm.includes("barta")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.burter);
    }
    if (norm.includes("jeice") || norm.includes("jeece")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.jeice);
    }
    if (norm.includes("guldo") || norm.includes("gourdo")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.guldo);
    }
    if (norm.includes("thales") || norm.includes("turles")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.thales);
    }
    if (norm.includes("slug")) return assetUrl(CHARACTER_IMAGE_PATHS.slug);
    if (norm.includes("janemba")) return assetUrl(CHARACTER_IMAGE_PATHS.janemba);
    if (norm.includes("bojack")) return assetUrl(CHARACTER_IMAGE_PATHS.bojack);
    if (norm.includes("satan")) return assetUrl(CHARACTER_IMAGE_PATHS["mr. satan"]);
    if (norm.includes("videl")) return assetUrl(CHARACTER_IMAGE_PATHS.videl);
    if (norm.includes("kame sennin") || norm.includes("tortue geniale")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["tortue geniale"]);
    }
    if (norm.includes("vegetto") || norm.includes("vegito")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.vegetto);
    }
    if (norm.includes("gogeta")) return assetUrl(CHARACTER_IMAGE_PATHS.gogeta);
    if (norm.includes("broly")) return assetUrl(CHARACTER_IMAGE_PATHS.broly);
    if (norm.includes("goku")) return assetUrl(CHARACTER_IMAGE_PATHS["son goku"]);
    if (norm.includes("gohan")) return assetUrl(CHARACTER_IMAGE_PATHS["son gohan"]);
    if (norm.includes("vegeta")) return assetUrl(CHARACTER_IMAGE_PATHS.vegeta);
    if (norm.includes("piccolo") || norm.includes("ma junior")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.piccolo);
    }
    if (norm.includes("cell")) return assetUrl(CHARACTER_IMAGE_PATHS.cell);
    return null;
  };

  const resolveImage = (p: PowerLevel): string | null => {
    const form = normalizeLookup(p.form ?? "");
    const char = normalizeLookup(p.character_name);
    if (char.includes("goku") && (form.includes("kaioken") || form.includes("kaio-ken"))) {
      return KAIOKEN_IMAGE_URL;
    }
    if (
      (char.includes("goku") || char.includes("vegeta")) &&
      (form.includes("ozaru") || form.includes("singe geant"))
    ) {
      return findTransExact("Ōzaru (Grand Singe)") ?? findCharImg(p.character_name);
    }
    if (char.includes("goku") && (form.includes("ssj3") || form.includes("super saiyan 3"))) {
      return findTransExact("Super Saiyan 3") ?? findCharImg(p.character_name);
    }
    if (char.includes("goku") && (form.includes("ssj2") || form.includes("super saiyan 2"))) {
      return findTransExact("Super Saiyan 2") ?? findCharImg(p.character_name);
    }
    if (char.includes("goku") && (form.includes("ssj") || form.includes("super saiyan"))) {
      return findTransExact("Super Saiyan") ?? findCharImg(p.character_name);
    }
    if (
      (char.includes("freezer") || char.includes("freeza")) &&
      (form.includes("100 %") || form.includes("100%") || form.includes("full power"))
    ) {
      return findTransExact("Forme 100 % (Full Power)") ?? findCharImg(p.character_name);
    }
    if ((char.includes("coola") || char.includes("cooler")) && form.includes("finale")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["coola final"]);
    }
    if ((char.includes("freezer") || char.includes("freeza")) && form.includes("forme finale")) {
      return findTransExact("Forme Finale / Supérieure") ?? findCharImg(p.character_name);
    }
    return findCharImg(p.character_name);
  };

  const powers = mergePowerLevels(powersData ?? []).map((p) => ({
    ...p,
    image: resolveImage(p),
  }));
  const access = launch ? { openKeys: launch.openKeys, access: launch.access } : null;

  const canonicalFacts: CanonicalFactEntry[] = [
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

  const sourceKindBadgeKey = (kind: string): string => {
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
  };

  const datasetLd: WithContext<Dataset> = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: t("metaTitle"),
    description: t("metaDescription"),
    url: `${SITE_URL}/wiki/power-levels`,
    inLanguage: "fr",
    keywords: mergeKeywords(
      ["puissances Dragon Ball", "Ki Dragon Ball", "unités Scouter"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
  };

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
      <JsonLd data={datasetLd} />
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
                {canonicalFacts.map((fact) =>
                  fact.href ? (
                    <ClientGatedWrap
                      access={access}
                      key={fact.key}
                      href={fact.href}
                      className="rounded-xl border border-white/10 bg-white/[0.025] p-4 transition-colors hover:border-dbz-orange/50"
                    >
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
                        {fact.label}
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">{fact.value}</div>
                    </ClientGatedWrap>
                  ) : (
                    <div
                      key={fact.key}
                      className="rounded-xl border border-white/10 bg-white/[0.025] p-4"
                    >
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
                        {fact.label}
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">{fact.value}</div>
                    </div>
                  ),
                )}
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
                            <ClientGatedWrap
                              access={access}
                              href={src.url}
                              className="text-white/80 transition-colors hover:text-dbz-orange hover:underline"
                            >
                              {src.label}
                            </ClientGatedWrap>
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
