// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { ContributeRail } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import { T } from "@/components/T";
import { getShenronTechniques } from "@/lib/shenron";
import { WikiPageShell } from "@/components/wiki/WikiPageShell";
import { TechniqueCatalogueHeading } from "@/components/wiki/TechniqueCatalogueHeading";
import { resolveTechniqueArtwork } from "@/lib/technique-artwork";
import { resolveTechniqueDossierProfile } from "@/lib/technique-citations";
import { TechniqueGrid } from "@/components/wiki/TechniqueGrid";
import { SITE_URL } from "@/lib/config";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { LIBELLES_TYPE } from "@aphrody/shenron-config/techniques-types";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";

export const revalidate = 3600;

const TECHNIQUES_TITLE = "Techniques Dragon Ball";
const TECHNIQUES_DESCRIPTION =
  "Catalogue des techniques et capacités de l'univers Dragon Ball : Kamehameha, Genkidama, Final Flash et plus.";

export const metadata: Metadata = {
  title: TECHNIQUES_TITLE,
  description: TECHNIQUES_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "techniques Dragon Ball",
      "Kamehameha",
      "Genkidama",
      "Final Flash",
      "Makankosappo",
      "Kaioken",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: "Techniques Dragon Ball — DBFR",
    description: TECHNIQUES_DESCRIPTION,
    canonical: "/wiki/techniques",
    type: "website",
  }),
};

export default async function TechniquesPage() {
  const [techniques, access] = await Promise.all([getShenronTechniques(), getLaunchConfig()]);

  // Charge allégée : on n'envoie au client que ce que la carte affiche, et la
  // description tronquée à ce qui tient dans deux lignes. La page rendait les
  // 825 fiches entières — 2,4 Mo de HTML mesurés en production, pour 60 cartes
  // visibles. Le reste voyageait pour rien, deux fois (DOM + charge RSC).
  const cartes = techniques.map((t) => {
    const artwork = resolveTechniqueArtwork(t);
    const profile = resolveTechniqueDossierProfile(t);
    return {
      id: t.id,
      slug: t.slug,
      name: t.name,
      nameJa: t.nameJa,
      type: t.type,
      image: artwork?.image ?? null,
      icon: artwork?.icon ?? null,
      source: artwork?.source ?? null,
      creatorName: t.creatorName,
      description: t.description ? tronquer(t.description, 160) : null,
      segCategory: profile?.segCategory ?? null,
      hasCuratedDossier: Boolean(profile),
    };
  });

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: TECHNIQUES_TITLE,
    description: TECHNIQUES_DESCRIPTION,
    url: `${SITE_URL}/wiki/techniques`,
    inLanguage: "fr",
  };

  return (
    <WikiPageShell
      adminBar
      category="techniques"
      crumbs={[
        { label: "Wiki", display: <T k="wiki.breadcrumb" />, href: "/wiki" },
        { label: "Techniques", display: <T k="wiki.techniqueDetail.crumbTechniques" /> },
      ]}
    >
      <JsonLd data={collectionLd} />
      <TechniqueCatalogueHeading count={techniques.length} />
      <TechniqueGrid techniques={cartes} libelles={LIBELLES_TYPE} access={access} />
      <ContributeRail quoiKey="kit.contribute.what.technique" />
    </WikiPageShell>
  );
}

/** Coupe sur un mot entier — une phrase tranchée en plein milieu se remarque. */
function tronquer(texte: string, max: number): string {
  const t = texte.trim();
  if (t.length <= max) return t;
  const coupe = t.slice(0, max);
  const espace = coupe.lastIndexOf(" ");
  return `${(espace > max * 0.6 ? coupe.slice(0, espace) : coupe).trimEnd()}…`;
}
