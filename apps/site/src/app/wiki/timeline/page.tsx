import { DomainBar, PageShell } from "@/components/kit";
import { WikiPageShell } from "@/components/wiki/WikiPageShell";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getChronologyConfig,
  getTimelineItems,
  getTimelineEvents,
  getTimelineAtlas,
} from "@/lib/chronology-config";
import { applyChronology } from "@aphrody/shenron-config/chronology";
import { ChronologieTabs } from "@/components/wiki/ChronologieTabs";
import { ChronologySagasSection } from "@/components/wiki/ChronologySagasSection";
import { dbUniverse } from "@/lib/db-universe";
import { mergeEnrichedBattles, mergeEnrichedTournaments } from "@/lib/sagas-battles-enrichment";
import type { ArcLite } from "@/components/wiki/SagasEventsHub";
import { ogMeta } from "@/lib/og";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import type { ItemList, WithContext } from "schema-dts";

// ISR et non `force-dynamic`. Le rendu dynamique coûtait 3 requêtes PG (~750
// lignes) + le rendu de toute la frise À CHAQUE VISITE : ~575 ms de TTFB, zéro
// cache CDN, sur une page publique et immuable entre deux éditions admin.
//
// Les deux raisons qui avaient motivé `force-dynamic` sont traitées autrement :
//   1. fraîcheur de la curation → `/api/timeline-config` (PUT) appelle déjà
//      `revalidatePath("/wiki/timeline")` : la purge est immédiate à
//      l'enregistrement, la revalidation périodique n'est qu'un filet ;
//   2. 404 figé par un build lancé pendant une indispo DB → on ne renvoie PLUS
//      `notFound()` sur dataset vide/injoignable. On rend un état dégradé
//      `noindex` qui se répare tout seul à la revalidation suivante (cf. plus bas).
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Chronologie universelle",
  description:
    "La chronologie officielle de Dragon Ball : TOUS les épisodes, TOUS les films et les tomes du manga — Dragon Ball, Z, GT, Super, Daima — réunis sur une seule frise, dans l'ordre validé par l'équipe. Filtre par ère, recherche et exporte.",
  ...ogMeta({
    title: "Chronologie universelle Dragon Ball — épisodes, films & manga",
    description:
      "Tous les épisodes, films et tomes du manga (DB, DBZ, GT, Super, Daima) sur une frise unique et officielle. Filtre par ère, recherche et exporte.",
    type: "website",
    canonical: "/wiki/timeline",
  }),
};

export default async function ChronologiePage() {
  const [raw, config, ageEvents, atlas, sagasData, arcsData, rawBattles, tournaments] =
    await Promise.all([
      getTimelineItems().catch(() => []),
      getChronologyConfig(),
      getTimelineEvents().catch(() => []),
      getTimelineAtlas().catch(() => ({ sagas: [], arcs: [], databooks: [] })),
      dbUniverse.sagas().catch(() => null),
      dbUniverse.arcs().catch(() => null),
      dbUniverse.battles().catch(() => []),
      dbUniverse.tournaments().catch(() => []),
    ]);

  const fullSagas = sagasData?.sagas ?? [];
  const fullArcs = (arcsData?.arcs ?? []) as ArcLite[];
  const enrichedBattles = mergeEnrichedBattles(rawBattles ?? [], fullSagas, fullArcs);
  const enrichedTournaments = mergeEnrichedTournaments(tournaments ?? []);

  // Frise FIXE : la curation admin (ordre, ère, date, masquage, notes) est
  // appliquée côté serveur → le public reçoit la chronologie officielle résolue.
  const items = raw && raw.length > 0 ? applyChronology(raw, config) : [];
  if (items.length === 0) return <ChronologieUnavailable />;

  const episodes = items.filter((i) => i.kind === "episode").length;
  const movies = items.filter((i) => i.kind === "movie").length;

  // Balisage `ItemList` de la frise : sans lui, la chronologie n'était pour un
  // moteur (ou un agent) qu'une longue page de liens sans ordre déclaré — alors
  // que L'ORDRE est précisément ce que la page apporte. On borne à 200 entrées :
  // au-delà, le JSON-LD pèse plus que le HTML et Google ne lit pas la queue.
  const jsonLd: WithContext<ItemList> = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Chronologie universelle Dragon Ball",
    description: "Ordre officiel de lecture et de visionnage : épisodes, films et tomes du manga.",
    numberOfItems: items.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: items.slice(0, 200).map((it, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      name: it.title,
      url: `${SITE_URL}${it.href}`,
    })),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div id="frise" className="scroll-mt-24">
        <WikiPageShell
          title="Chronologie Dragon Ball"
          lead={`Frise horizontale condensée (Chōzenshū 4 & Daizenshuu 7) · ${episodes} épisodes · ${movies} films · ${atlas.sagas.length} sagas · ${atlas.arcs.length} arcs`}
          crumbs={[{ label: "Chronologie" }]}
          width="full"
        >
          <DomainBar domain="timeline" />
          <ChronologieTabs
            mediaItems={items}
            ageEvents={ageEvents ?? []}
            sagas={atlas.sagas}
            arcs={atlas.arcs}
          />
          {fullSagas.length > 0 && (
            <ChronologySagasSection
              sagas={fullSagas}
              arcs={fullArcs}
              battles={enrichedBattles}
              tournaments={enrichedTournaments}
            />
          )}
        </WikiPageShell>
      </div>
    </>
  );
}

/**
 * État dégradé : dataset vide ou base injoignable au moment du (pré)rendu.
 *
 * Volontairement un 200 `noindex` et non un `notFound()` : sous ISR, un 404 rendu
 * pendant une panne PG resterait servi jusqu'à expiration du cache, alors que la
 * frise, elle, est revenue. Ici la page se répare d'elle-même à la revalidation
 * suivante, et `noindex` empêche Google de mémoriser la version vide entre-temps.
 * (React 19 remonte `<meta>` dans le `<head>` où qu'il soit rendu.)
 */
function ChronologieUnavailable() {
  return (
    <PageShell width="prose" rhythm="loose" className="text-center">
      <meta name="robots" content="noindex, follow" />
      <h1 className="font-display text-3xl font-bold text-white">Chronologie universelle</h1>
      <p className="mt-4 text-white/60">
        La frise est momentanément indisponible. Elle revient d'elle-même d'ici quelques minutes.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/wiki/episodes" className="dbz-button !text-xs">
          Les épisodes
        </Link>
        <Link href="/wiki/movies" className="dbz-button-ghost !text-xs">
          Les films
        </Link>
      </div>
    </PageShell>
  );
}
