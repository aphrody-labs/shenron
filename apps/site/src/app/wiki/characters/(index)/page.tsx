// Keep the index loader scoped to the catalogue, not streamed detail routes.
// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { GatedLink } from "@/components/GatedLink";
import { T } from "@/components/T";
import { SectionHeading } from "@aphrody/shenron-ui/layout/SectionHeading";
import { Shenron } from "@aphrody/shenron-ui/icones";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { WikiImg } from "@/components/wiki/WikiImg";
import { CharacterGrid } from "@/components/wiki/CharacterGrid";
import { countVariantCards, getShenronCharacterCards } from "@/lib/shenron";
import { dbUniverse } from "@/lib/db-universe";
import { SectionUnavailable } from "@/components/wiki/SectionUnavailable";
import { pageHero } from "@/lib/banner-config";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import {
  comparerRichesse,
  computeFicheCompletenessPct,
  scoreRichesse,
  type SignauxRichesse,
} from "@/lib/character-richesse";
import { resolveAllCharacterAffiliations, resolveCharacterRaceBadge } from "@/lib/tierlist-filter";

import { ogMeta } from "@/lib/og";

export const revalidate = 3600;

/**
 * Note de richesse d'une fiche, ou 0 si la mesure n'a pas répondu.
 *
 * `characterRichesse()` passe par `safe()` : elle rend `null` plutôt que de
 * faire tomber la page si la requête échoue. Dans ce cas la grille se range par
 * ordre alphabétique (le départage de `comparerRichesse`) — dégradé, mais jamais
 * cassé, et jamais l'ordre d'insertion de l'ingest.
 */
function noteDe(signaux: Map<number, SignauxRichesse> | null, id: number): number {
  const s = signaux?.get(id);
  return s ? Math.round(scoreRichesse(s) * 10) / 10 : 0;
}

const CHARACTERS_TITLE = "Personnages Dragon Ball";
const CHARACTERS_DESCRIPTION =
  "Tous les personnages canon de l'univers Dragon Ball. Fiches descriptives, ki, noms japonais, races, statuts et caractéristiques.";

export const metadata: Metadata = {
  title: CHARACTERS_TITLE,
  description: CHARACTERS_DESCRIPTION,
  keywords: mergeKeywords(
    ["personnages Dragon Ball", "fiches personnages Dragon Ball", "Saiyans", "Guerriers Z"],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: "Personnages Dragon Ball — DBFR",
    description: CHARACTERS_DESCRIPTION,
    canonical: "/wiki/characters",
    type: "website",
  }),
};

export default async function PersonnagesPage() {
  // `access` : instantané de la configuration de lancement, résolu ICI (serveur)
  // et passé aux grilles client, qui ne peuvent pas le lire elles-mêmes. Sans lui,
  // chaque vignette liait une fiche fermée → 307 vers `/coming-soon`.
  let characters: Awaited<ReturnType<typeof getShenronCharacterCards>>;
  let facets: Awaited<ReturnType<typeof dbUniverse.characterFacets>>;
  let access: Awaited<ReturnType<typeof getLaunchConfig>> | null;
  let variants: Awaited<ReturnType<typeof countVariantCards>>;
  let richesse: Awaited<ReturnType<typeof dbUniverse.characterRichesse>>;
  let dragons: Awaited<ReturnType<typeof dbUniverse.dragons>>;
  try {
    [characters, facets, access, variants, richesse, dragons] = await Promise.all([
      getShenronCharacterCards(),
      dbUniverse.characterFacets(),
      getLaunchConfig().catch(() => null),
      countVariantCards(),
      dbUniverse.characterRichesse(),
      dbUniverse.dragons(),
    ]);
  } catch (error) {
    console.error("[wiki/characters] data unavailable", error);
    return <SectionUnavailable title={<T k="wiki.charactersHub.unavailableTitle" />} />;
  }

  // Classement « les mieux documentés d'abord ». Sans lui, la grille servait les
  // fiches dans l'ordre d'insertion de l'ingest : le visiteur tombait sur des
  // figures d'un seul chapitre avant Goku. La note est mesurée
  // (cf. `@/lib/character-richesse`), pas saisie à la main.
  const cartes = characters
    .map((c) => {
      const affiliations = resolveAllCharacterAffiliations({
        name: c.name,
        race: c.race,
        affiliation: c.affiliation,
      });
      const raceBadge = resolveCharacterRaceBadge(c.race, c.name);
      const signaux = richesse?.get(c.id);
      return {
        id: c.id,
        slug: c.slug,
        name: c.name,
        nameJa: c.nameJa,
        race: c.race,
        raceBadge,
        affiliations: affiliations.length > 0 ? affiliations : undefined,
        // `ki` retiré de la charge : déclaré dans le type de la grille mais
        // jamais rendu — évite de traverser le réseau pour rien.
        image: c.image,
        portraitXv2: c.portraitXv2,
        // Arrondi au dixième : la note sert à trier ; `completudePct` pilote la jauge.
        richesse: noteDe(richesse, c.id),
        completudePct: computeFicheCompletenessPct(signaux, {
          hasCanonicalRace: raceBadge !== "Non établie",
          hasAffiliation: affiliations.length > 0,
          hasImage: Boolean(c.image || c.portraitXv2),
          hasNameJa: Boolean(c.nameJa?.trim()),
        }),
      };
    })
    .toSorted(comparerRichesse);
  const dragonsShown = dragons ?? [];
  const heroImage = await pageHero("personnages");

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: CHARACTERS_TITLE,
    description: CHARACTERS_DESCRIPTION,
    url: `${SITE_URL}/wiki/characters`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={<T k="wiki.charactersHub.eyebrow" />}
      title={<T k="wiki.charactersHub.title" />}
      lead={<T k="wiki.charactersHub.lead" values={{ count: characters.length }} />}
      image={heroImage}
      imageAltKey="wiki.charactersHub.heroAlt"
      crumbs={[{ label: "Personnages", display: <T k="wiki.charactersHub.title" /> }]}
      category="characters"
      contributeKey="kit.contribute.what.character"
      actions={
        <Link
          href="/tierlists/new?template=personnages"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dbz-amber/40 bg-dbz-amber/10 px-4 py-2 text-xs font-bold uppercase tracking-wide text-dbz-amber transition-colors hover:bg-dbz-amber/20"
        >
          <T k="wiki.characterGrid.createTierlistCta" />
        </Link>
      }
    >
      <JsonLd data={collectionLd} />
      <CharacterGrid
        access={access}
        characters={cartes}
        nbVariants={variants}
        facets={facets ?? undefined}
      />
      {dragonsShown.length > 0 && (
        <section aria-labelledby="dragons-personnages" className="space-y-6">
          <SectionHeading
            id="dragons-personnages"
            title={<T k="wiki.charactersHub.dragonsTitle" />}
            standfirst={<T k="wiki.charactersHub.dragonsStandfirst" />}
            actions={
              <GatedLink
                href="/wiki/dragons"
                className="inline-flex min-h-11 items-center rounded-xl border border-white/[0.12] px-4 text-[13px] font-semibold text-white/80 transition-colors hover:border-dbz-orange/60 hover:text-white"
              >
                <T k="wiki.charactersHub.dragonsLink" />
              </GatedLink>
            }
          />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dragonsShown.map((dragon) => (
              <li
                key={dragon.id}
                id={dragon.slug ? `dragon-${dragon.slug}` : undefined}
                className="scroll-mt-24 flex items-center gap-4 rounded-xl border border-white/[0.08] bg-dbz-card/70 p-4"
              >
                {/* `image` est un chemin d'asset brut de la base (`./assets/wiki/…`) :
                    `WikiImg` le résout vers l'hôte d'assets et retombe sur un repère
                    neutre si le fichier manque. */}
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-dbz-orange/10">
                  {dragon.image ? (
                    <WikiImg src={dragon.image} alt="" sizes="64px" className="object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-dbz-orange/80">
                      <Shenron size={32} />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-semibold text-white">{dragon.name}</h3>
                  {dragon.name_ja && (
                    <p lang="ja" className="font-jp text-xs text-dbz-orange/90">
                      {dragon.name_ja}
                    </p>
                  )}
                  {dragon.creator && (
                    <p className="mt-1 text-xs text-white/60">
                      <T k="wiki.charactersHub.createdBy" values={{ creator: dragon.creator }} />
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </WikiIndexPage>
  );
}
