// SPDX-License-Identifier: Apache-2.0
// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { getShenronRaces, getShenronCharacterCards } from "@/lib/shenron";
import { slugDeRace } from "@aphrody/shenron-config/races-alias";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { assetUrl } from "@/lib/assets";
import {
  RacesCatalogueClient,
  type RaceCatalogueCardItem,
} from "@/components/wiki/RacesCatalogueClient";
import { getRaceLoreMeta } from "@/lib/races-lore";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { T } from "@/components/T";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";

export const revalidate = 3600;

const RACES_TITLE = "Races Dragon Ball";
const RACES_DESCRIPTION =
  "Les races de l'univers Dragon Ball : Saiyans, Nameks, Humains, Cyborgs, Démons du Froid et bien plus.";

export const metadata: Metadata = {
  title: RACES_TITLE,
  description: RACES_DESCRIPTION,
  keywords: mergeKeywords(
    ["races Dragon Ball", "Saiyans", "Nameks", "Démons du Froid", "Cyborgs", "Anges", "Kaioshin"],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: RACES_TITLE,
    description: RACES_DESCRIPTION,
    canonical: "/wiki/races",
    type: "website",
  }),
};

const defaultTheme = {
  glow: "hover:shadow-[0_0_30px_rgba(245,158,11,0.1)]",
  border: "border-amber-500/20",
  hoverBorder: "group-hover:border-amber-400/80",
  text: "text-amber-400",
  bgGrad: "from-amber-500/5 to-transparent",
  badge: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

const colorThemes: Record<string, typeof defaultTheme> = {
  saiyan: {
    glow: "hover:shadow-[0_0_30px_rgba(255,178,0,0.15)]",
    border: "border-dbz-orange/30",
    hoverBorder: "group-hover:border-dbz-orange/80",
    text: "text-dbz-orange",
    bgGrad: "from-dbz-orange/5 to-transparent",
    badge: "bg-dbz-orange/10 text-dbz-orange border-dbz-orange/20",
  },
  human: {
    glow: "hover:shadow-[0_0_30px_rgba(250,250,250,0.1)]",
    border: "border-zinc-500/20",
    hoverBorder: "group-hover:border-zinc-400/80",
    text: "text-zinc-300",
    bgGrad: "from-zinc-500/5 to-transparent",
    badge: "bg-zinc-500/10 text-zinc-300 border-zinc-500/20",
  },
  namekian: {
    glow: "hover:shadow-[0_0_30px_rgba(16,185,129,0.15)]",
    border: "border-emerald-500/30",
    hoverBorder: "group-hover:border-emerald-400/80",
    text: "text-emerald-400",
    bgGrad: "from-emerald-500/5 to-transparent",
    badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  "frieza-race": {
    glow: "hover:shadow-[0_0_30px_rgba(168,85,247,0.15)]",
    border: "border-purple-500/30",
    hoverBorder: "group-hover:border-purple-400/80",
    text: "text-purple-400",
    bgGrad: "from-purple-500/5 to-transparent",
    badge: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
  android: {
    glow: "hover:shadow-[0_0_30px_rgba(6,182,212,0.15)]",
    border: "border-cyan-500/30",
    hoverBorder: "group-hover:border-cyan-400/80",
    text: "text-cyan-400",
    bgGrad: "from-cyan-500/5 to-transparent",
    badge: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  },
  majin: {
    glow: "hover:shadow-[0_0_30px_rgba(244,63,94,0.15)]",
    border: "border-pink-500/30",
    hoverBorder: "group-hover:border-pink-400/80",
    text: "text-pink-400",
    bgGrad: "from-pink-500/5 to-transparent",
    badge: "bg-pink-500/10 text-pink-400 border-pink-500/20",
  },
  "god-of-destruction": {
    glow: "hover:shadow-[0_0_30px_rgba(139,92,246,0.15)]",
    border: "border-violet-600/30",
    hoverBorder: "group-hover:border-violet-500/80",
    text: "text-violet-400",
    bgGrad: "from-violet-600/5 to-transparent",
    badge: "bg-violet-600/10 text-violet-400 border-violet-600/20",
  },
  angel: {
    glow: "hover:shadow-[0_0_30px_rgba(125,211,252,0.15)]",
    border: "border-sky-300/30",
    hoverBorder: "group-hover:border-sky-200/80",
    text: "text-sky-300",
    bgGrad: "from-sky-300/5 to-transparent",
    badge: "bg-sky-300/10 text-sky-300 border-sky-300/20",
  },
  kaioshin: {
    glow: "hover:shadow-[0_0_30px_rgba(129,140,248,0.15)]",
    border: "border-indigo-400/30",
    hoverBorder: "group-hover:border-indigo-300/80",
    text: "text-indigo-300",
    bgGrad: "from-indigo-400/5 to-transparent",
    badge: "bg-indigo-400/10 text-indigo-300 border-indigo-400/20",
  },
  demon: {
    glow: "hover:shadow-[0_0_30px_rgba(239,68,68,0.15)]",
    border: "border-red-600/30",
    hoverBorder: "group-hover:border-red-500/80",
    text: "text-red-500",
    bgGrad: "from-red-600/5 to-transparent",
    badge: "bg-red-600/10 text-red-500 border-red-600/20",
  },
};

export default async function RacesPage() {
  const [races, characters, heroImage] = await Promise.all([
    getShenronRaces(),
    getShenronCharacterCards(),
    pageHero("races"),
  ]);

  const parRace = new Map<string, typeof characters>();
  for (const c of characters) {
    const slug = slugDeRace(c.race, c.name);
    if (!slug) continue;
    const liste = parRace.get(slug);
    if (liste) liste.push(c);
    else parRace.set(slug, [c]);
  }

  const cards: RaceCatalogueCardItem[] = races.map((race) => {
    const theme = colorThemes[race.slug] || defaultTheme;
    const raceChars = parRace.get(race.slug) ?? [];
    const lore = getRaceLoreMeta(race.slug);
    return {
      id: race.id,
      slug: race.slug,
      name: race.name,
      nameJa: race.nameJa ?? null,
      description: race.description ?? null,
      category: lore.category,
      traits: lore.traits,
      memberCount: raceChars.length,
      avatars: raceChars
        .filter((c) => !!c.image)
        .slice(0, 4)
        .map((c) => ({ id: c.id, name: c.name, imageUrl: assetUrl(c.image) })),
      theme,
    };
  });

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: RACES_TITLE,
    description: RACES_DESCRIPTION,
    url: `${SITE_URL}/wiki/races`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={<T k="wikiExplorer.home" />}
      title={<T k="wiki.racesHub.title" />}
      lead={<T k="wiki.racesHub.lead" values={{ count: races.length }} />}
      image={heroImage}
      imageAltKey="wiki.racesHub.heroAlt"
      crumbs={[{ label: "Races & peuples", display: <T k="wiki.racesHub.crumb" /> }]}
      category="races"
      contributeKey="kit.contribute.what.race"
    >
      <JsonLd data={collectionLd} />
      <RacesCatalogueClient races={cards} heroImage={heroImage} />
    </WikiIndexPage>
  );
}
