// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { EditorialTabs } from "@/components/databooks/EditorialTabs";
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
import { LibraryNav } from "@/components/library/LibraryNav";
import { publicDatabookImage } from "@/lib/databook-media";
import { isToriyamaInterviewBook } from "@/lib/toriyama-words";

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
  ...ogMeta({
    title: "Databooks Dragon Ball — DBFR",
    description,
    type: "website",
    canonical: "/wiki/databooks",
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
      cover: publicDatabookImage(d.cover),
      pageCount: d.page_count,
      hasDescription: Boolean(d.description?.trim()),
      description: d.description?.trim() ? d.description.trim().slice(0, 280) : null,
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

  return (
    <PageShell rhythm="tight">
      <DomainBar
        domain="databooks"
        className="mb-3"
        actions={[
          { href: "/workshop/transcription", label: "Transcription & arbitrage" },
          { href: "/workshop/translation", label: "Traduction & campagnes" },
        ]}
      />
      <Breadcrumbs
        className="mb-2"
        items={[{ label: "Databooks", display: <T k="wiki.databooks.breadcrumb" /> }]}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <LibraryNav />
        <EditorialTabs active="/wiki/databooks" />
      </div>

      <DatabookGrid items={items} access={access} stats={stats} />
      <div className="mt-10">
        <ContinueRail kinds={["databook"]} titleKey="history.resumeBook" />
      </div>
      <ContributeRail className="mt-12" quoiKey="kit.contribute.what.databookPlate" />
    </PageShell>
  );
}
