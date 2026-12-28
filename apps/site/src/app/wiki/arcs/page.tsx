// SPDX-License-Identifier: Apache-2.0
import { GatedLink } from "@/components/GatedLink";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { WikiDiscoveryCard } from "@/components/wiki/WikiDiscoveryCard";
import { T } from "@/components/T";
import { markdownToPlainText } from "@/lib/markdown-plain";
import { getReferenceTranslations } from "@/lib/i18n/reference";
import styles from "@/components/wiki/wiki-editorial.module.css";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";

const reference = getReferenceTranslations("wikiNarrative");

export const revalidate = 3600;

const ARCS_TITLE = "Arcs narratifs Dragon Ball";
const ARCS_DESCRIPTION =
  "Tous les arcs narratifs de Dragon Ball, regroupés par saga : de la quête des Dragon Balls aux combats contre Freezer, Cell, Majin Boo et au-delà.";

export const metadata: Metadata = {
  title: ARCS_TITLE,
  description: ARCS_DESCRIPTION,
  keywords: mergeKeywords(
    ["arcs Dragon Ball", "sagas Dragon Ball", "chronologie Dragon Ball"],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: ARCS_TITLE,
    description: ARCS_DESCRIPTION,
    canonical: "/wiki/arcs",
    type: "website",
  }),
};

export default async function ArcsPage() {
  const data = await dbUniverse.arcs();
  const arcs = data?.arcs ?? [];
  const heroImage = await pageHero("arcs");

  // Regroupe par saga en conservant l'ordre (les arcs arrivent déjà triés
  // saga.orderIdx → arc.orderIdx).
  const sagas: {
    slug: string | null;
    name: string;
    series: string | null;
    arcs: typeof arcs;
  }[] = [];
  for (const a of arcs) {
    let g = sagas[sagas.length - 1];
    if (!g || g.slug !== a.saga_slug) {
      g = {
        slug: a.saga_slug,
        name: a.saga_name ?? reference("otherArcs"),
        series: a.saga_series,
        arcs: [],
      };
      sagas.push(g);
    }
    g.arcs.push(a);
  }

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: ARCS_TITLE,
    description: ARCS_DESCRIPTION,
    url: `${SITE_URL}/wiki/arcs`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={<T k="wikiExplorer.home" />}
      title={<T k="wikiNarrative.arcsTitle" />}
      lead={<T k="wikiNarrative.arcsLead" values={{ count: arcs.length }} />}
      image={heroImage}
      imageAlt=""
      crumbs={[{ label: reference("arcsTitle"), display: <T k="wikiNarrative.arcsTitle" /> }]}
      category="arcs"
      contributeKey="kit.contribute.what.arc"
    >
      <JsonLd data={collectionLd} />
      {sagas.length === 0 ? (
        <p className={styles.catalogueEmpty}>
          <T k="wikiNarrative.noArcs" />
        </p>
      ) : (
        <div className="space-y-10">
          {sagas.map((saga) => (
            <section key={saga.slug ?? saga.name} className="space-y-5">
              <h2 className={styles.sectionTitle}>
                {saga.slug ? (
                  <GatedLink href={"/wiki/sagas/" + saga.slug}>{saga.name}</GatedLink>
                ) : (
                  <T k="wikiNarrative.otherArcs" />
                )}
              </h2>
              {saga.series && <p className={styles.discoveryMeta}>{saga.series}</p>}
              <div className={styles.topicGrid}>
                {saga.arcs.map((arc) => (
                  <WikiDiscoveryCard
                    key={arc.id}
                    href={"/wiki/arcs/" + arc.slug}
                    title={arc.name}
                    subtitle={arc.name_ja}
                    description={markdownToPlainText(arc.description ?? "")}
                    meta={String(arc.order_idx).padStart(2, "0")}
                    category="arcs"
                    layout="grid"
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </WikiIndexPage>
  );
}
