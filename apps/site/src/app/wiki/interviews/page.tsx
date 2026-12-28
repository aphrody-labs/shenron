import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { SITE_URL } from "@/lib/config";
import { listToriyamaWords } from "@/lib/toriyama-words";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T, TNumber } from "@/components/T";
import { InterviewsExplorer } from "@/components/wiki/InterviewsExplorer";
import { InterviewsAtlas } from "@/components/wiki/InterviewsAtlas";
import { getAllInterviews } from "@/lib/interviews-catalog";
import { dbUniverse } from "@/lib/db-universe";
import { GatedLink } from "@/components/GatedLink";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { mergeInterviewGallery } from "@/lib/interview-gallery";
import { getReferenceTranslations } from "@/lib/i18n/reference";

const reference = getReferenceTranslations("interviewUi");

export const revalidate = 3600;

export const metadata: Metadata = {
  title: reference("pageTitle"),
  description: reference("pageLead"),
  keywords: mergeKeywords(
    [
      "interviews Dragon Ball",
      "interviews Akira Toriyama",
      "déclarations Akira Toriyama",
      "Toyotaro",
      "Shueisha",
      "Daizenshuu",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: `${reference("pageTitle")} — DBFR`,
    description: reference("pageLead"),
    canonical: "/wiki/interviews",
    type: "website",
  }),
};

export default async function InterviewsPage() {
  const [{ groups: authorGroups, total, translated }, catalogue, rag, access] = await Promise.all([
    listToriyamaWords("interviews"),
    dbUniverse.databooks({ kind: "interview" }),
    dbUniverse
      .rag("Akira Toriyama interview databook", 5, { lang: "fr", sourceId: "canon_references" })
      .catch(() => null),
    getLaunchConfig().catch(() => null),
  ]);
  const groups = mergeInterviewGallery(authorGroups, catalogue?.items ?? []);
  const interviews = getAllInterviews();

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: reference("pageTitle"),
    description: reference("pageLead"),
    url: `${SITE_URL}/wiki/interviews`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={<T k="wiki.interviews.eyebrow" />}
      title={<T k="interviewUi.pageTitle" />}
      lead={<T k="interviewUi.pageLead" />}
      crumbs={[{ label: reference("pageTitle"), display: <T k="interviewUi.pageTitle" /> }]}
      contributeKey="kit.contribute.what.interview"
    >
      <JsonLd data={collectionLd} />
      <InterviewsAtlas interviews={interviews} />

      <details className="mt-10 rounded-2xl border border-white/10 bg-black/30 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-white/80 hover:text-orange-400">
          <T k="wiki.interviews.archivesSummary" values={{ count: groups.length }} />
        </summary>
        <div className="mt-5">
          <InterviewsExplorer groups={groups} access={access} ragResults={rag?.results ?? []} />
        </div>
      </details>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          <T k="wiki.interviews.eyebrow" />
          {" · "}
          <T
            k="wiki.interviews.lead"
            values={{
              total: <TNumber value={total} />,
              translated: <TNumber value={translated} />,
            }}
          />
        </p>
      </div>
      <div className="mb-8 rounded-xl border border-dbz-orange/30 bg-dbz-orange/5 p-4 text-sm text-white/75">
        <T k="wiki.interviews.intro" />{" "}
        <Link className="font-bold text-dbz-orange hover:text-white" href="/wiki/canon">
          <T k="wiki.interviews.canon" />
        </Link>
      </div>
      <nav
        aria-labelledby="interview-editorial-navigation"
        className="flex flex-wrap gap-2 text-sm"
      >
        <span id="interview-editorial-navigation" className="sr-only">
          <T k="interviewUi.editorialNavigation" />
        </span>
        <Link
          className="rounded-lg border border-dbz-orange/40 bg-dbz-orange/10 px-3 py-2 text-dbz-orange"
          href="/wiki/interviews"
        >
          <T k="wiki.editorialNav.interviews" />
        </Link>
        <Link
          className="rounded-lg border border-white/10 px-3 py-2 text-white/70 hover:border-white/30 hover:text-white"
          href="/wiki/toriyama"
        >
          <T k="wiki.editorialNav.toriyama" />
        </Link>
        <GatedLink
          className="rounded-lg border border-white/10 px-3 py-2 text-white/70 hover:border-white/30 hover:text-white"
          href="/wiki/databooks"
        >
          <T k="wiki.editorialNav.catalogue" />
        </GatedLink>
      </nav>
    </WikiIndexPage>
  );
}
