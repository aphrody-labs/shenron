/**
 * /site-map — la carte complète du site, parcours par parcours.
 *
 * Pourquoi cette page existe : avec treize rubriques wiki, un journal, des
 * classements, des tier lists, des mini-jeux et un espace membre, le site n'avait
 * aucun endroit qui dise « voilà tout ce qu'il y a ». Le pied de page en listait
 * une partie, le méga-menu une autre, et plusieurs sections n'avaient qu'un seul
 * lien entrant sur tout le site.
 *
 * Elle est dérivée de `lib/site-map.ts` (lui-même dérivé du registre d'accès) :
 * ouvrir une rubrique depuis `/admin/launch` la fait apparaître ici à la
 * revalidation suivante, sans toucher à ce fichier. Et une rubrique refermée en
 * disparaît — une carte du site qui mène à des redirections serait pire que pas
 * de carte.
 */
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import Link from "next/link";
import { PageShell, SectionHeading, Stack } from "@/components/kit";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { T } from "@/components/T";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS } from "@/lib/seo-keywords";
import { buildSiteMap } from "@/lib/site-map";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { isPathPublic, type AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

export const revalidate = 3600;

const SITEMAP_TITLE = "Plan du site — toutes les rubriques Dragon Ball";
const SITEMAP_DESCRIPTION =
  "La carte complète de dragonballfr.com : encyclopédie, épisodes, films, manga, databooks, canon, actualités, classements et participation.";

export const metadata: Metadata = {
  title: SITEMAP_TITLE,
  description: SITEMAP_DESCRIPTION,
  keywords: [...DRAGON_BALL_CORE_KEYWORDS],
  ...ogMeta({
    title: SITEMAP_TITLE,
    description: SITEMAP_DESCRIPTION,
    canonical: "/site-map",
    type: "website",
  }),
};

export default async function PlanDuSitePage() {
  const cfg = await getLaunchConfig().catch(() => null);
  const snapshot: AccessSnapshot = cfg ?? { openKeys: [], access: {} };

  // `includeMember` : l'espace membre est listé pour que le parcours soit
  // complet et compréhensible, mais ses pages restent hors sitemap XML
  // (priorité 0) — elles n'ont rien à offrir à un moteur de recherche.
  const groups = buildSiteMap({
    isOpen: (href) => isPathPublic(href, snapshot),
    includeMember: true,
    includeStaff: false,
  });

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: SITEMAP_TITLE,
    description: SITEMAP_DESCRIPTION,
    url: `${SITE_URL}/site-map`,
    inLanguage: "fr",
  };

  return (
    <PageShell rhythm="loose">
      <JsonLd data={collectionLd} />
      <Breadcrumbs
        className="mb-8"
        items={[{ label: "Plan du site", display: <T k="siteMap.title" /> }]}
      />

      <SectionHeading
        level={1}
        kicker="Dragon Ball France"
        title={<T k="siteMap.title" />}
        standfirst={<T k="siteMap.standfirst" />}
      />

      <Stack className="mt-12">
        {groups.map(({ journey, items }) => (
          <section key={journey.key} aria-labelledby={`parcours-${journey.key}`}>
            <SectionHeading
              id={`parcours-${journey.key}`}
              title={journey.label}
              standfirst={journey.blurb}
              rule
            />
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col rounded-xl border border-white/[0.08] bg-dbz-card/80 p-4 transition-transform duration-150 hover:-translate-y-0.5 hover:border-dbz-orange"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-[1rem] font-bold tracking-[-0.01em] text-white group-hover:text-dbz-orange">
                        {item.label}
                      </span>
                      {item.audience === "member" && (
                        <span className="font-display text-[0.625rem] uppercase tracking-[0.1em] text-white/35">
                          <T k="siteMap.memberBadge" />
                        </span>
                      )}
                    </span>
                    {item.blurb && (
                      <span className="mt-1.5 text-[0.875rem] leading-relaxed text-white/55">
                        {item.blurb}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Stack>
    </PageShell>
  );
}
