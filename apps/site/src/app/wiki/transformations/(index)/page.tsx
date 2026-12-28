// Keep the index loader scoped to the catalogue, not streamed detail routes.
// SPDX-License-Identifier: Apache-2.0

import { getShenronCharacterCards } from "@/lib/shenron";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { formatTransformationSlug } from "@/lib/wiki-slugs";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import type { Metadata } from "next";
import type { CollectionPage, FAQPage, WithContext } from "schema-dts";

export const revalidate = 3600;

const TRANSFORMATIONS_TITLE = "Transformations Dragon Ball";
const TRANSFORMATIONS_DESCRIPTION =
  "Toutes les transformations de l'univers Dragon Ball : Super Saiyan, Super Saiyan God, Ultra Instinct, formes finales et leurs guerriers.";

export const metadata: Metadata = {
  title: TRANSFORMATIONS_TITLE,
  description: TRANSFORMATIONS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "transformations Dragon Ball",
      "Super Saiyan",
      "Super Saiyan God",
      "Super Saiyan Blue",
      "Ultra Instinct",
      "Ultra Ego",
      "Beast Gohan",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: "Transformations Dragon Ball — DBFR",
    description: TRANSFORMATIONS_DESCRIPTION,
    canonical: "/wiki/transformations",
    type: "website",
  }),
};

// Normalise un nom de transformation pour le regroupement (sans accents/casse).
function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

type Member = { id: number; slug: string; name: string; image: string | null };
type Group = {
  name: string;
  image: string | null;
  ki: string | null;
  members: Member[];
  /**
   * Identifiant et slug de la transformation qui porte un article, s'il y en a une.
   * La carte mène alors à SA fiche plutôt qu'à celle du premier personnage —
   * 23 articles rédigés n'étaient lisibles nulle part.
   */
  ficheId: number | null;
  ficheSlug: string | null;
};

import { TransformationTreesView } from "@/components/wiki/TransformationTreesView";
import { TransformationPowerCharts } from "@/components/wiki/TransformationPowerCharts";
import { TransformationsCatalogue } from "@/components/wiki/TransformationsCatalogue";
import { T } from "@/components/T";
import { getReferenceTranslations } from "@/lib/i18n/reference";

const reference = getReferenceTranslations("wikiNarrative");

export default async function TransformationsPage() {
  const [data, characters] = await Promise.all([
    dbUniverse.transformations(),
    getShenronCharacterCards(),
  ]);
  const transformations = data?.transformations ?? [];
  const charById = new Map(characters.map((c) => [c.id, c]));

  // Regroupe par nom de transformation (une carte = un TYPE de transformation,
  // pas une par personnage → évite « Super Saiyan » répété 30 fois).
  const groups = new Map<string, Group>();
  for (const t of transformations) {
    const key = norm(t.name);
    if (!key) continue;
    const char = charById.get(t.character_id);
    let g = groups.get(key);
    if (!g) {
      g = { name: t.name, image: t.image, ki: t.ki, members: [], ficheId: null, ficheSlug: null };
      groups.set(key, g);
    }
    if (!g.image && t.image) g.image = t.image;
    if (!g.ki && t.ki) g.ki = t.ki;
    // Le seuil est le même que celui de `generateStaticParams` de la fiche :
    // pointer une page qui n'a pas été générée donnerait un 404.
    if (!g.ficheId && t.a_article) {
      g.ficheId = t.id;
      g.ficheSlug = formatTransformationSlug(t);
    }
    if (char && !g.members.some((m) => m.id === char.id))
      g.members.push({ id: char.id, slug: char.slug, name: char.name, image: char.image });
  }

  const list = [...groups.values()].toSorted(
    (a, b) => b.members.length - a.members.length || a.name.localeCompare(b.name),
  );

  const artwork = list.find((group) => group.image);
  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: TRANSFORMATIONS_TITLE,
    description: TRANSFORMATIONS_DESCRIPTION,
    url: `${SITE_URL}/wiki/transformations`,
    inLanguage: "fr",
  };
  const faqLd: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: "fr",
    mainEntity: [
      {
        "@type": "Question",
        name: "Quelles sont les principales transformations Super Saiyan canoniques ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Dans le manga original d'Akira Toriyama et Dragon Ball Super, on trouve le Super Saiyan (et ses grades 2, 3 et Full Power), le Super Saiyan 2, le Super Saiyan 3, le Super Saiyan God, le Super Saiyan Blue (Super Saiyan God Super Saiyan) et leurs évolutions (Super Saiyan Rosé, Super Saiyan Blue Évolué).",
        },
      },
      {
        "@type": "Question",
        name: "Quelle est la différence entre Ultra Instinct et Ultra Ego ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "L'Ultra Instinct est une technique divine maîtrisée par Son Goku permettant à son corps de réagir sans pensée consciente. L'Ultra Ego est son pendant enseigné à Vegeta par Beerus, qui convertit l'esprit de destruction et les dégâts reçus en puissance accrue dans le manga Dragon Ball Super.",
        },
      },
      {
        "@type": "Question",
        name: "Quelle est la différence entre Super Saiyan 2 et Super Saiyan 3 ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Le Super Saiyan 2 (introduit par Son Gohan contre Cell) se distingue par des éclairs électriques autour de l'aura et une chevelure plus dressée. Le Super Saiyan 3 (introduit par Son Goku contre Majin Boo) allonge la chevelure jusqu'à la taille, supprime les sourcils et consomme énormément d'endurance.",
        },
      },
    ],
  };
  return (
    <WikiIndexPage
      eyebrow={<T k="wikiExplorer.home" />}
      title={<T k="wikiNarrative.formsTitle" />}
      lead={<T k="wikiNarrative.formsLead" values={{ count: list.length }} />}
      image={artwork?.image ?? undefined}
      imageAlt={artwork?.name}
      crumbs={[{ label: reference("formsTitle"), display: <T k="wikiNarrative.formsTitle" /> }]}
      category="transformations"
      contributeKey="kit.contribute.what.transformation"
    >
      <JsonLd data={collectionLd} />
      <JsonLd data={faqLd} />
      <TransformationPowerCharts groups={list} />
      <TransformationsCatalogue groups={list} />
      <TransformationTreesView />
    </WikiIndexPage>
  );
}
