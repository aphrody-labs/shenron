// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import { T, TNumber } from "@/components/T";
import { PublicOpenDataPanel } from "@/components/wiki/PublicOpenDataPanel";
import { readCdnPage } from "@/lib/cdn-catalog";
import { SITE_URL } from "@/lib/config";
import { getDictionary } from "@/lib/i18n";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { clampTitle } from "@/lib/seo-title";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";

export const dynamic = "force-dynamic";

const frAssets = getDictionary("fr").assetsPage;
const assetsTitle = frAssets.title.toLowerCase().includes("dragon ball")
  ? clampTitle(frAssets.title)
  : clampTitle(frAssets.title, " — Dragon Ball");

export const metadata: Metadata = {
  title: assetsTitle,
  description: frAssets.subtitle,
  keywords: mergeKeywords(
    ["assets Dragon Ball", "open data Dragon Ball", "API Dragon Ball", "CDN Dragon Ball"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: assetsTitle,
    description: frAssets.subtitle,
    type: "website",
    canonical: "/assets",
  }),
};

type AssetDescKey =
  | "assetsPage.contextDesc"
  | "assetsPage.composeDesc"
  | "assetsPage.svgDesc"
  | "assetsPage.galleryDesc";

export default async function AssetsHubPage() {
  const [cdn, catalog] = await Promise.all([
    readCdnPage({ path: "/", page: 1, all: false }).catch(() => null),
    getPublicDbCatalog(),
  ]);

  const assetApis: Array<{
    path: string;
    href: string;
    descKey: AssetDescKey;
  }> = [
    {
      path: "/api/assets/context",
      href: "/api/assets/context?type=character&slug=son-goku",
      descKey: "assetsPage.contextDesc",
    },
    {
      path: "/api/assets/compose",
      href: "/api/assets/compose?type=character&slug=son-goku",
      descKey: "assetsPage.composeDesc",
    },
    {
      path: "/api/assets/toriyama-svg",
      href: "/api/assets/toriyama-svg",
      descKey: "assetsPage.svgDesc",
    },
    {
      path: "/api/gallery",
      href: "/api/gallery",
      descKey: "assetsPage.galleryDesc",
    },
  ];

  const rootFolders =
    cdn?.page.entries.filter((entry) => entry.mime === "inode/directory").slice(0, 18) ?? [];

  const assetsCanonical = `${SITE_URL}/assets`;
  const collectionSchema = {
    "@context": "https://schema.org" as const,
    "@type": "CollectionPage" as const,
    name: assetsTitle,
    description: frAssets.subtitle,
    url: assetsCanonical,
    inLanguage: "fr",
    isPartOf: { "@type": "WebSite" as const, name: "Dragon Ball France", url: SITE_URL },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org" as const,
    "@type": "BreadcrumbList" as const,
    itemListElement: [
      { "@type": "ListItem" as const, position: 1, name: "Dragon Ball France", item: SITE_URL },
      { "@type": "ListItem" as const, position: 2, name: frAssets.title, item: assetsCanonical },
    ],
  };

  return (
    <PageShell rhythm="loose" className="space-y-12">
      <JsonLd data={collectionSchema} />
      <JsonLd data={breadcrumbSchema} />
      <PageHeader
        eyebrow={<T k="assetsPage.eyebrow" />}
        title={<T k="assetsPage.title" />}
        subtitle={<T k="assetsPage.subtitle" />}
      />

      <section className="flex flex-wrap items-center gap-3">
        <Link
          href="/catalog/assets"
          className="inline-flex items-center rounded-xl bg-dbz-orange px-5 py-2.5 text-sm font-display font-bold uppercase tracking-wider text-black transition hover:brightness-110"
        >
          <T k="assetsPage.browseCdn" />
        </Link>
        <a
          href={catalog.endpoints.cdn}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-display font-semibold uppercase tracking-wider text-white transition hover:border-dbz-gold/60 hover:text-dbz-gold"
        >
          <T k="assetsPage.openCdnRoot" />
        </a>
        {cdn ? (
          <span className="ml-auto font-mono text-sm text-dbz-gold">
            <T
              k="assetsPage.cdnFiles"
              values={{ count: <TNumber value={cdn.index.totalFiles} /> }}
            />
          </span>
        ) : (
          <span className="ml-auto text-sm text-white/55">
            <T k="assetsPage.unavailable" />
          </span>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-white">
          <T k="assetsPage.endpointsTitle" />
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {assetApis.map((api) => (
            <Link
              key={api.path}
              href={api.href}
              prefetch={false}
              className="group rounded-2xl border border-white/10 bg-dbz-card/40 p-5 transition hover:border-dbz-orange/50"
            >
              <code className="block font-mono text-sm font-semibold text-dbz-gold group-hover:text-dbz-orange">
                {api.path}
              </code>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                <T k={api.descKey} />
              </p>
            </Link>
          ))}
        </div>
      </section>

      {rootFolders.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-white">
            <T k="assetsPage.rootFolders" />
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {rootFolders.map((folder) => (
              <li key={folder.path}>
                <Link
                  href={`/catalog/assets?${new URLSearchParams({ path: folder.path })}`}
                  prefetch={false}
                  className="block truncate rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 font-mono text-sm text-dbz-gold transition hover:border-dbz-gold/60 hover:bg-white/[0.08]"
                >
                  {folder.path}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PublicOpenDataPanel catalog={catalog} showTables />
    </PageShell>
  );
}
