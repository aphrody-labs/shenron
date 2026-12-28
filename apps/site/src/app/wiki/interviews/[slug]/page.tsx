// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { Article, WithContext } from "schema-dts";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { InterviewDetailView } from "@/components/wiki/InterviewDetailView";
import { getAllInterviews, getInterviewBySlug } from "@/lib/interviews-catalog";
import { assetUrl } from "@/lib/assets";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";
import migratedInterviewSlugs from "@/data/news/migrated-interview-slugs.json";

const MIGRATED_INTERVIEW_SLUGS = new Set<string>(migratedInterviewSlugs);

export const revalidate = 3600;

interface InterviewDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  return getAllInterviews().map((it) => ({ slug: it.slug }));
}

export async function generateMetadata({ params }: InterviewDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const interview = getInterviewBySlug(slug);
  if (!interview) return {};
  const title = interview.titleFr || interview.titleEn;
  const description =
    interview.summaryFr ||
    interview.summaryEn ||
    `${title} — Interview Dragon Ball (${interview.publication})`;
  const image = interview.image
    ? interview.image.startsWith("http")
      ? interview.image
      : assetUrl(interview.image)
    : undefined;
  return {
    title: `${title} — Interview Dragon Ball`,
    description,
    keywords: mergeKeywords(
      [
        title,
        interview.publication,
        ...interview.topics,
        ...interview.participants.map((p) => p.name),
        "interview Dragon Ball",
      ],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    ...ogMeta({
      title: `${title} — Archive Interviews DBFR`,
      description,
      image,
      canonical: `/wiki/interviews/${slug}`,
      type: "article",
    }),
  };
}

export default async function InterviewDetailPage({ params }: InterviewDetailPageProps) {
  const { slug } = await params;
  if (MIGRATED_INTERVIEW_SLUGS.has(slug)) {
    permanentRedirect(`/news/${slug}`);
  }
  const interview = getInterviewBySlug(slug);
  if (!interview) notFound();

  const all = getAllInterviews();
  const related = all
    .filter(
      (other) =>
        other.slug !== interview.slug &&
        (other.primaryRole === interview.primaryRole || other.decade === interview.decade),
    )
    .slice(0, 4);

  const displayTitle = interview.titleFr || interview.titleEn;
  const interviewDescription =
    interview.summaryFr ||
    interview.summaryEn ||
    `${displayTitle} — Interview Dragon Ball (${interview.publication})`;
  const interviewImage = interview.image
    ? interview.image.startsWith("http")
      ? interview.image
      : assetUrl(interview.image)
    : undefined;
  const interviewUrl = `${SITE_URL}/wiki/interviews/${slug}`;
  const articleLd: WithContext<Article> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: displayTitle,
    description: interviewDescription,
    image: interviewImage ? [interviewImage] : undefined,
    datePublished: interview.date || (interview.year ? String(interview.year) : undefined),
    inLanguage: "fr",
    author:
      interview.participants.length > 0
        ? interview.participants.map((p) => ({ "@type": "Person" as const, name: p.name }))
        : { "@type": "Organization", name: interview.publication || "Dragon Ball France" },
    publisher: {
      "@type": "Organization",
      name: "Dragon Ball France",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon-96.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": interviewUrl },
  };

  return (
    <WikiDetailPage
      entity={displayTitle}
      source="interviews_catalog"
      jsonLd={articleLd}
      crumbs={[
        {
          label: "Interviews",
          display: <T k="wiki.editorialNav.interviews" />,
          href: "/wiki/interviews",
        },
        { label: displayTitle },
      ]}
      header={
        <WikiEntityHeader
          name={displayTitle}
          nameJa={interview.titleJa}
          nameRomaji={interview.titleEn !== displayTitle ? interview.titleEn : null}
          chips={
            <span className="font-saiyan text-xs tracking-[0.2em] uppercase text-dbz-orange">
              {interview.year ? (
                <T
                  k="wiki.interviewDetail.chipWithYear"
                  values={{ publication: interview.publication, year: interview.year }}
                />
              ) : (
                <T k="wiki.interviewDetail.chip" values={{ publication: interview.publication }} />
              )}
            </span>
          }
        />
      }
      aside={
        <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          {interview.image && (
            <div className="overflow-hidden rounded-lg border border-white/10 bg-black/30">
              <img
                src={
                  interview.image.startsWith("http") ? interview.image : assetUrl(interview.image)
                }
                alt={displayTitle}
                className="aspect-[3/4] w-full object-cover"
              />
            </div>
          )}

          <h3 className="text-xs font-bold uppercase tracking-wider text-white/50">
            <T k="wiki.interviewDetail.factSheet" />
          </h3>

          <div>
            <div className="text-xs text-white/60">
              <T k="wiki.interviewDetail.publication" />
            </div>
            <div className="text-sm font-semibold text-white">{interview.publication}</div>
          </div>

          {interview.date && (
            <div>
              <div className="text-xs text-white/60">
                <T k="wiki.interviewDetail.date" />
              </div>
              <div className="text-sm text-white/90">{interview.date}</div>
            </div>
          )}

          <div>
            <div className="text-xs text-white/60">
              <T k="wiki.interviewDetail.format" />
            </div>
            <div className="text-sm text-orange-300">{interview.publicationType}</div>
          </div>

          {interview.participants.length > 0 && (
            <div>
              <div className="text-xs text-white/60 mb-1">
                <T k="wiki.interviewDetail.participants" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {interview.participants.map((p) => (
                  <span
                    key={p.name}
                    className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-white/90"
                  >
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {interview.topics.length > 0 && (
            <div>
              <div className="text-xs text-white/60 mb-1">
                <T k="wiki.interviewDetail.topics" />
              </div>
              <div className="flex flex-wrap gap-1">
                {interview.topics.map((t) => (
                  <span
                    key={t}
                    className="rounded bg-white/[0.04] px-2 py-0.5 text-[11px] text-white/70"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-xs text-white/60 mb-1">
              <T k="wiki.interviewDetail.languages" />
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              {interview.hasJa && (
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300 border border-amber-500/30">
                  🇯🇵 <T k="wiki.interviewDetail.languageJa" />
                </span>
              )}
              {interview.hasEn && (
                <span className="rounded bg-sky-500/20 px-2 py-0.5 text-sky-300 border border-sky-500/30">
                  🇬🇧 <T k="wiki.interviewDetail.languageEn" />
                </span>
              )}
              {interview.hasFr && (
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300 border border-emerald-500/30">
                  🇫🇷 <T k="wiki.interviewDetail.languageFr" />
                </span>
              )}
            </div>
          </div>

          {interview.sources.length > 0 && (
            <div className="border-t border-white/10 pt-3">
              <div className="text-xs font-bold uppercase tracking-wider text-white/60 mb-2">
                <T k="wiki.interviewDetail.originalSources" />
              </div>
              <ul className="space-y-2 text-xs">
                {interview.sources.map((src) => (
                  <li key={`${src.kind}-${src.label}-${src.url ?? ""}`} className="leading-snug">
                    {src.url ? (
                      src.url.startsWith("/") ? (
                        <Link
                          href={src.url}
                          className="text-orange-400 hover:text-orange-300 underline underline-offset-2 break-all"
                        >
                          {src.label}
                        </Link>
                      ) : (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-orange-400 hover:text-orange-300 underline underline-offset-2 break-all"
                        >
                          {src.label} ↗
                        </a>
                      )
                    ) : (
                      <span className="text-white/75">{src.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      }
    >
      <InterviewDetailView interview={interview} />

      {related.length > 0 && (
        <div className="space-y-4 pt-4 border-t border-white/10">
          <h2 className="text-base font-bold uppercase tracking-wider text-orange-400">
            <T k="wiki.interviewDetail.related" />
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {related.map((peer) => (
              <Link
                key={peer.slug}
                href={`/wiki/interviews/${peer.slug}`}
                className="group min-h-11 min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-orange-500/40 hover:bg-white/[0.06]"
              >
                <div className="text-xs font-bold text-white group-hover:text-orange-400 transition-colors line-clamp-1">
                  {peer.titleFr || peer.titleEn}
                </div>
                <div className="mt-1 text-[11px] text-white/50">
                  {peer.publication}
                  {peer.year ? ` (${peer.year})` : ""}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </WikiDetailPage>
  );
}
