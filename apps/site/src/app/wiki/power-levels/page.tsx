// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { T } from "@/components/T";
import { KiEncyclopediaSection } from "@/components/wiki/KiEncyclopediaSection";
import { PowerLevelsTable } from "@/components/wiki/PowerLevelsTable";
import {
  WikiCanonicalFooter,
  type CanonicalFactEntry,
} from "@/components/wiki/WikiCanonicalFooter";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { assetUrl, dbUniverse, type PowerLevel } from "@/lib/db-universe";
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
  broly: "assets/wiki/characters/c252.png",
  "super c-17": "./assets/dbz/xv2-portraits/S17.png",
  nappa: "./assets/dbz/xv2-portraits/NAP.png",
  dabra: "./assets/dbz/xv2-portraits/DBR.png",
  "tao pai pai": "./assets/wiki/characters/2dd51cbe-c55f-4a3e-a3df-0181efecdbf3.png",
  "super buu": "./assets/dbz/xv2-portraits/BUM.png",
  "kid buu": "./dbz/transformations/majin-buu-pure.webp",
};

const KAIOKEN_IMAGE_URL =
  "https://cdn.dragonballfr.com/media/techniques/kaioken/7c35a32cdc575e2f2e0d4db0b6902e50d59035f21b07d99700290b04df3c2c69.webp";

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
    if (norm.includes("baby")) return assetUrl(CHARACTER_IMAGE_PATHS["baby vegeta"]);
    if (norm.includes("freeza") || norm.includes("freezer")) {
      return assetUrl(CHARACTER_IMAGE_PATHS.freezer);
    }
    if (norm.includes("kid buu") || norm.includes("majin buu pur")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["kid buu"]);
    }
    if (norm.includes("super buu") || norm.includes("majin buu")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["super buu"]);
    }
    if (norm.includes("piccolo daimao")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["piccolo daimao"]);
    }
    if (norm.includes("super c-17")) return assetUrl(CHARACTER_IMAGE_PATHS["super c-17"]);
    if (norm.includes("tao pai pai")) return assetUrl(CHARACTER_IMAGE_PATHS["tao pai pai"]);
    if (norm.includes("ginyu")) return assetUrl(CHARACTER_IMAGE_PATHS.ginyu);
    if (norm.includes("kame sennin") || norm.includes("tortue geniale")) {
      return assetUrl(CHARACTER_IMAGE_PATHS["tortue geniale"]);
    }
    if (norm.includes("vegetto")) return assetUrl(CHARACTER_IMAGE_PATHS.vegetto);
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
        <KiEncyclopediaSection />

        <div className="space-y-4">
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs leading-relaxed text-amber-200/80">
            <strong>
              <T k="wiki.kiEncyclopedia.page.doctrineTitle" />
            </strong>{" "}
            <T k="wiki.kiEncyclopedia.page.doctrineBody" />
          </div>

          <PowerLevelsTable powers={powers} access={access} />
        </div>

        <WikiCanonicalFooter facts={canonicalFacts} sources={POWER_LEVELS_SOURCES} />
      </div>
    </WikiIndexPage>
  );
}
