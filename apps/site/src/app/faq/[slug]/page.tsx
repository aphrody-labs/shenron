import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, EyeOff, HelpCircle } from "lucide-react";
import type { Article, FAQPage, WithContext } from "schema-dts";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { AdUnit } from "@/components/ads/AdUnit";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { ShareButton } from "@/components/ShareButton";
import { CommentThread } from "@/components/social/CommentThread";
import { LikeButton } from "@/components/social/LikeButton";
import { T, TDate, TUnit } from "@/components/T";
import { NewsDomainBar } from "@/app/news/NewsClientParts";
import { FaqAdminEditButton } from "@/components/faq/FaqAdminEditButton";
import { FaqArticleContent } from "@/components/faq/FaqArticleContent";
import { ArticleTocDisclosure, ArticleTocRail } from "@/app/news/[slug]/ArticleToc";
import { ReadingProgress } from "@/app/news/[slug]/ReadingProgress";
import { assetUrl } from "@/lib/assets";
import { SITE_URL } from "@/lib/config";
import { getPublicFaqPost, publicFaqFilter } from "@/lib/faq";
import { headingsFromHtml } from "@/lib/posts";
import { hasEditorialDatabase } from "@/lib/prerender";
import { listComments, reactionState } from "@/lib/social";
import { db } from "@/lib/db";
import { faqPosts } from "@/db/schema";
import { and, desc, ne } from "drizzle-orm";

export const revalidate = 120;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere";

const PROSE =
  "ed-prose text-base! leading-[1.55]! lg:text-[1.0625rem]! [&_blockquote]:border-s-dbz-green! [&_blockquote]:font-serif!";

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  const rows = await db
    .select({ slug: faqPosts.slug })
    .from(faqPosts)
    .where(publicFaqFilter())
    .catch(() => []);
  return rows.map((r) => ({ slug: r.slug }));
}

const getPost = cache(async (slug: string) => getPublicFaqPost(slug));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Réponse FAQ introuvable" };

  const absolute = (u: string | null) => {
    const url = assetUrl(u);
    return url ? (url.startsWith("http") ? url : new URL(url, SITE_URL).toString()) : undefined;
  };
  const social = absolute(post.ogImage ?? post.cover) ?? `${SITE_URL}/opengraph-image`;
  const description = post.seoDescription ?? post.excerpt;

  return {
    title: post.seoTitle ?? post.title,
    description,
    keywords: mergeKeywords(
      post.tags,
      ["FAQ Dragon Ball", "questions Dragon Ball"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    alternates: { canonical: `/faq/${post.slug}` },
    robots: post.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "article",
      title: post.seoTitle ?? post.title,
      description,
      url: `/faq/${post.slug}`,
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      tags: post.tags ?? undefined,
      images: [{ url: social, alt: post.coverAlt ?? post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.seoTitle ?? post.title,
      description,
      images: [social],
    },
  };
}

export default async function FaqPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const headings = post.contentHtml ? headingsFromHtml(post.contentHtml) : [];
  const hasToc = headings.length > 1;
  const url = `${SITE_URL}/faq/${post.slug}`;

  const [thread, reactions, related] = await Promise.all([
    listComments({ kind: "faq", id: post.id }, { page: 1, sort: "recent" }).catch(() => ({
      target: `faq:${post.id}`,
      sort: "recent" as const,
      page: 1,
      pages: 1,
      total: 0,
      comments: [],
    })),
    reactionState({ kind: "faq", id: post.id }, null).catch(() => ({ likes: 0, liked: false })),
    db.query.faqPosts
      .findMany({
        where: and(publicFaqFilter(), ne(faqPosts.id, post.id)),
        orderBy: [desc(faqPosts.publishedAt)],
        limit: 3,
        columns: {
          id: true,
          slug: true,
          title: true,
          cover: true,
          coverAlt: true,
          publishedAt: true,
          readingMinutes: true,
        },
      })
      .catch(() => []),
  ]);

  const coverUrl = assetUrl(post.cover);
  const faqKeywords = mergeKeywords(
    post.tags,
    ["FAQ Dragon Ball", "questions Dragon Ball"],
    DRAGON_BALL_WIKI_KEYWORDS,
  );
  const articleSchema: WithContext<Article> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.seoDescription ?? post.excerpt,
    image: coverUrl
      ? [coverUrl.startsWith("http") ? coverUrl : `${SITE_URL}${coverUrl}`]
      : undefined,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    wordCount: post.wordCount || undefined,
    keywords: faqKeywords.join(", "),
    inLanguage: "fr",
    author: post.author?.username
      ? { "@type": "Person", name: post.author.username }
      : { "@type": "Organization", name: "Dragon Ball France" },
    publisher: {
      "@type": "Organization",
      name: "Dragon Ball France",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon-96.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
  const faqSchema: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: post.title,
    url,
    inLanguage: "fr",
    mainEntity: [
      {
        "@type": "Question",
        name: post.question?.title ?? post.title,
        acceptedAnswer: {
          "@type": "Answer",
          text: post.seoDescription ?? post.excerpt,
          url,
        },
      },
    ],
  };

  return (
    <>
      <JsonLd data={articleSchema} />
      <JsonLd data={faqSchema} />
      <ReadingProgress />

      <PageShell rhythm="tight" className="font-sans">
        <NewsDomainBar
          domain="news"
          className="ed-no-print mb-6"
          href={`/admin/faq/${post.id}`}
          action="editFaq"
        />

        <Breadcrumbs
          className="ed-no-print mb-8"
          items={[
            { label: "FAQ publique", display: <T k="faq.breadcrumb" />, href: "/faq" },
            { label: post.title },
          ]}
        />

        <div
          className={
            hasToc
              ? "lg:grid lg:grid-cols-[minmax(0,38rem)_15rem] lg:justify-center lg:gap-x-16"
              : ""
          }
        >
          <div className="mx-auto min-w-0 max-w-[38rem] lg:mx-0">
            <header>
              <h1 className="text-[clamp(2rem,1.3rem+3.2vw,3.25rem)] font-[850] leading-[1.06] tracking-[-0.02em] text-balance text-[color:var(--ed-ink)]">
                {post.title}
              </h1>

              {post.excerpt && (
                <p className="mt-5 text-[1.125rem] leading-[1.55] text-pretty text-[color:var(--ed-ink-soft)] lg:text-[1.25rem]">
                  {post.excerpt}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[color:var(--ed-rule)] py-3 text-[0.875rem] tabular-nums text-[color:var(--ed-ink-muted)]">
                <span>
                  <T k="common.byAuthor" values={{ name: post.author?.username ?? "Shenron" }} />
                </span>
                {post.publishedAt && (
                  <time dateTime={post.publishedAt.toISOString()}>
                    <TDate value={post.publishedAt.toISOString()} format="long" />
                  </time>
                )}
                <span>
                  <T k="common.readingTime" values={{ minutes: post.readingMinutes }} />
                </span>
                <div className="ml-auto flex items-center gap-2">
                  <FaqAdminEditButton postId={post.id} />
                  <LikeButton target={`faq:${post.id}`} initialLikes={reactions.likes} />
                  <ShareButton title={post.title} path={`/faq/${post.slug}`} />
                </div>
              </div>

              {post.tags && post.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <Link
                      key={tag}
                      href="/faq"
                      className={`inline-flex min-h-11 items-center rounded-full border border-dbz-border bg-dbz-card px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:border-dbz-orange hover:text-foreground ${FOCUS}`}
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}
            </header>

            {/* Encadré de la question communautaire d'origine */}
            {post.question && (
              <aside className="toriyama-panel mt-7 rounded-2xl border border-dbz-orange/45 bg-dbz-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-dbz-orange">
                  <span className="inline-flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    <T k="faq.communityQuestion" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    {post.question.anonymous ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <T k="faq.anonymousMember" />
                      </>
                    ) : post.question.askerName != null ? (
                      <T k="faq.askedBy" values={{ name: post.question.askerName }} />
                    ) : (
                      <T k="faq.askedByMember" />
                    )}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-foreground">{post.question.title}</h2>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                  {post.question.body}
                </p>
              </aside>
            )}

            {coverUrl && (
              <figure className="mt-8 overflow-hidden rounded-2xl border border-dbz-border bg-dbz-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverUrl}
                  alt={post.coverAlt ?? post.title}
                  className="w-full object-cover"
                />
                {post.coverCaption && (
                  <figcaption className="border-t border-dbz-border px-4 py-2 text-xs text-muted-foreground">
                    {post.coverCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {hasToc && (
              <div className="mt-8 lg:hidden">
                <ArticleTocDisclosure headings={headings} />
              </div>
            )}

            <article className={`mt-8 ${PROSE}`}>
              {post.contentHtml ? (
                <FaqArticleContent html={post.contentHtml} />
              ) : (
                <p className="whitespace-pre-wrap">{post.body}</p>
              )}
            </article>

            <AdUnit placement="article" className="mt-12" />

            {/* Pied d'article : likes + partage + retour */}
            <div className="ed-no-print mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[color:var(--ed-rule)] pt-6">
              <div className="flex flex-wrap items-center gap-3">
                <LikeButton target={`faq:${post.id}`} initialLikes={reactions.likes} />
                <ShareButton title={post.title} path={`/faq/${post.slug}`} />
                <FaqAdminEditButton postId={post.id} />
              </div>
              <Link
                href="/faq"
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-dbz-border bg-dbz-card px-4 text-sm font-medium text-foreground/85 transition-colors hover:border-dbz-orange hover:text-dbz-orange ${FOCUS}`}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <T k="faq.allFaq" />
              </Link>
            </div>

            {/* Commentaires & modération */}
            <section className="ed-no-print mt-10">
              <CommentThread target={`faq:${post.id}`} initial={thread} />
            </section>

            {/* Autres réponses FAQ */}
            {related.length > 0 && (
              <section className="ed-no-print mt-14 border-t border-[color:var(--ed-rule)] pt-8">
                <h2 className="text-lg font-bold text-foreground">
                  <T k="faq.readAlso" />
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  {related.map((r) => {
                    const thumb = assetUrl(r.cover);
                    return (
                      <Link
                        key={r.id}
                        href={`/faq/${r.slug}`}
                        className={`toriyama-card group flex flex-col overflow-hidden ${FOCUS}`}
                      >
                        {thumb && (
                          <div className="aspect-[16/9] w-full overflow-hidden border-b border-dbz-border bg-dbz-bg">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={thumb}
                              alt={r.coverAlt ?? r.title}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          </div>
                        )}
                        <div className="p-3.5">
                          <p className="line-clamp-2 text-sm font-semibold text-foreground transition-colors group-hover:text-dbz-orange">
                            {r.title}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
                            {r.publishedAt ? (
                              <TDate value={r.publishedAt.toISOString()} format="short" />
                            ) : null}
                            <TUnit value={r.readingMinutes} unit="minute" />
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {hasToc && (
            <div className="ed-no-print hidden lg:block">
              <div className="sticky top-24">
                <ArticleTocRail headings={headings} />
                <div className="hidden lg:block mt-6">
                  <AdUnit placement="sidebar" />
                </div>
              </div>
            </div>
          )}
        </div>

        <AdUnit placement="multiplex" className="mt-16" label={null} />
      </PageShell>
    </>
  );
}
