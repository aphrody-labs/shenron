// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { getShenronRaces, getShenronCharacterCards } from "@/lib/shenron";
import { slugDeRace } from "@aphrody/shenron-config/races-alias";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { assetUrl } from "@/lib/db-universe";
import type { Metadata } from "next";
import {
  RacesCatalogueClient,
  type RaceCatalogueCardItem,
} from "@/components/wiki/RacesCatalogueClient";
import { getRaceLoreMeta } from "@/lib/races-lore";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Races Dragon Ball",
  description:
    "Les races de l'univers Dragon Ball : Saiyans, Nameks, Humains, Cyborgs, Démons du Froid et bien plus.",
  alternates: { canonical: "/wiki/races" },
};

/**
 * `glow` porte DÉJÀ la variante `hover:` dans sa chaîne. Le gabarit écrivait
 * `hover:${theme.glow}` : la classe complète n'apparaissait alors nulle part
 * littéralement dans le source, donc Tailwind (qui scanne le fichier) ne
 * générait jamais la règle — le halo au survol ne s'est jamais affiché. Toute
 * classe composée à l'exécution doit être écrite en entier ici.
 */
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
  const [races, characters] = await Promise.all([getShenronRaces(), getShenronCharacterCards()]);
  const heroImage = await pageHero("races");

  // Rattachement par `slugDeRace` et non par égalité de chaîne : la colonne
  // `race` des personnages est un texte libre issu de plusieurs imports
  // (`Terrien`, `Human`, `Namek`, `Android`…) qui ne reprend jamais le nom
  // canonique de la race. Comparer les deux à l'identique laissait 13 des 18
  // races sur « Aucun membre répertorié » alors que la base en peuple 13.
  //
  // Un seul passage sur les personnages, ici : le rattachement se faisait dans
  // la boucle de rendu, donc `slugDeRace` était appelé une fois par couple
  // (race, personnage) — 18 × ~1 300 appels, tous refaits à chaque rendu de la
  // page, pour un regroupement que l'on peut construire en une passe.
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
      categoryLabel: lore.categoryLabel,
      traits: lore.traits,
      memberCount: raceChars.length,
      avatars: raceChars
        .filter((c) => !!c.image)
        .slice(0, 4)
        .map((c) => ({ id: c.id, name: c.name, imageUrl: assetUrl(c.image) })),
      theme,
    };
  });

  return (
    <WikiIndexPage
      eyebrow="Encyclopédie"
      title="Races & Peuples"
      lead={`${races.length} races répertoriées dans l'univers Dragon Ball. Découvrez leurs planètes d'origine, leurs traits biologiques et leurs principaux représentants.`}
      image={heroImage}
      imageAlt="Races Dragon Ball"
      crumbs={[{ label: "Races & peuples" }]}
      category="races"
      contributeKey="kit.contribute.what.race"
    >
      <RacesCatalogueClient races={cards} heroImage={heroImage} />
    </WikiIndexPage>
  );
}
