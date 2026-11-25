import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { faqPosts } from "@/db/schema";
import { SITE_URL } from "@/lib/config";
import { requireAdmin } from "@/lib/session";
import { FaqEditor, type FaqQuestionContext } from "../FaqEditor";

export const dynamic = "force-dynamic";

export const metadata = { title: "Modifier le post FAQ" };

export default async function EditFaqPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;

  const post = await db.query.faqPosts.findFirst({
    where: eq(faqPosts.id, id),
    with: {
      question: {
        with: { author: { columns: { username: true } } },
      },
    },
  });

  if (!post) notFound();

  const question: FaqQuestionContext | null = post.question
    ? {
        id: post.question.id,
        title: post.question.title,
        body: post.question.body,
        category: post.question.category,
        authorName: post.question.authorName ?? post.question.author?.username ?? null,
        isAnonymous: post.question.isAnonymous,
      }
    : null;

  return (
    <FaqEditor
      siteUrl={SITE_URL}
      question={question}
      initial={{
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        doc: post.contentJson ?? null,
        cover: post.cover,
        coverAlt: post.coverAlt,
        coverCaption: post.coverCaption,
        tags: post.tags ?? [],
        status: post.status,
        publishedAt: post.publishedAt?.toISOString() ?? null,
        featured: post.featured,
        pinned: post.pinned,
        questionId: post.questionId,
        showAskerAnonymous: post.showAskerAnonymous,
        seoTitle: post.seoTitle,
        seoDescription: post.seoDescription,
        ogImage: post.ogImage,
        noindex: post.noindex,
      }}
    />
  );
}
