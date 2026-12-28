// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { T } from "@/components/T";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import type { Metadata } from "next";
import { dbUniverse } from "@/lib/db-universe";
import { DatabookGrid, type DatabookArchiveStats } from "@/components/databooks/DatabookGrid";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { ContinueRail } from "@/components/history/ContinueRail";
import { progressionTranscription } from "@/lib/databooks-transcription";
import { DomainBar, ContributeRail } from "@/components/kit";
import { getLocale } from "next-intl/server";

import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { mediaCanonicalUrl } from "@/lib/tv";
import { JsonLd } from "@/components/JsonLd";
import { LibraryNav } from "@/components/library/LibraryNav";
import { databookVariantUrl } from "@/lib/databook-media";
import { isToriyamaInterviewBook } from "@/lib/toriyama-words";
import type { CollectionPage, WithContext } from "schema-dts";

/** Part arrondie à l'entier, « — » quand le dénominateur est nul. */
const pourcentage = (part: number, total: number): string =>
  total > 0 ? `${Math.round((part / total) * 100)} %` : "—";

export const revalidate = 3600;

const title = "Databooks Dragon Ball";
const description =
  "Guides officiels, artbooks et daizenshuu Dragon Ball, séparés des interviews et des paroles d'Akira Toriyama.";

export const metadata: Metadata = {
  title,
  description,
  keywords: mergeKeywords(
    [
      "Daizenshuu",
      "Chozenshu",
      "Super Exciting Guide",
      "databooks Dragon Ball",
      "guides officiels Akira Toriyama",
      "artbooks Dragon Ball",
      "Dragon Ball Landmark",
      "Dragon Ball Forever",
    ],
    DRAGON_BALL_MEDIA_KEYWORDS,
  ),
  ...ogMeta({
    title: "Databooks Dragon Ball — DBFR",
    description,
    type: "website",
    canonical: mediaCanonicalUrl("/databooks"),
  }),
};

export default async function DatabooksIndexPage() {
  // Sequential Hyperdrive reads: avoid concurrent pg.Client contention on Cloudflare Workers.
  const locale = await getLocale();
  let data = await dbUniverse.databookSummaries({ order: "desc" });
  if (data === null) {
    data = await dbUniverse.databookSummaries({ order: "desc" });
  }
  if (data === null) {
    throw new Error("Databooks catalogue temporarily unavailable");
  }
  const access = await getLaunchConfig().catch(() => null);
  const progression = await progressionTranscription().catch(() => null);
  const items = data.items
    .filter((d) => {
      if (d.kind === "interview") return false;
      if (d.category === "Interview") return false;
      if (isToriyamaInterviewBook(d)) return false;
      return true;
    })
    .map((d) => ({
      id: d.id,
      kind: d.kind,
      category: d.category ?? null,
      title: d.title,
      titleJa: d.title_ja,
      author: d.author,
      publishedAt: d.published_at,
      // Serve edge-resized 360px AVIF/WebP thumbnails directly; omit description text to keep RSC payload lean.
      cover: databookVariantUrl(d.cover, 360),
      pageCount: d.page_count,
      hasDescription: Boolean(d.description?.trim()),
    }));

  const number = new Intl.NumberFormat(locale);
  const stats: DatabookArchiveStats | null = progression
    ? {
        works: number.format(items.length || progression.total.fiches),
        plates: number.format(progression.total.planches),
        transcribedPct: pourcentage(progression.total.transcrites, progression.total.planches),
        translatedPct: pourcentage(progression.total.traduites, progression.total.planches),
      }
    : null;

  const collectionJsonLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: mediaCanonicalUrl("/databooks"),
    inLanguage: "fr",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.slice(0, 50).map((item, idx) => ({
        "@type": "ListItem" as const,
        position: idx + 1,
        name: item.title,
        url: mediaCanonicalUrl(`/databooks/${item.id}`),
      })),
    },
  };

  return (
    <PageShell rhythm="tight">
      <JsonLd data={collectionJsonLd} />
      <DomainBar
        domain="databooks"
        className="mb-2"
        actions={[
          { href: "/workshop/transcription", label: "Transcription & arbitrage" },
          { href: "/workshop/translation", label: "Traduction & campagnes" },
        ]}
      />
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Breadcrumbs
          items={[{ label: "Databooks", display: <T k="wiki.databooks.breadcrumb" /> }]}
        />
        <LibraryNav className="mb-0" />
      </div>

      <ContinueRail
        kinds={["databook"]}
        titleKey="history.resumeBook"
        flush
        collapsible
        className="mb-2.5"
      />
      <DatabookGrid items={items} access={access} stats={stats} />
      <ContributeRail className="mt-12" quoiKey="kit.contribute.what.databookPlate" />
    </PageShell>
  );
}
