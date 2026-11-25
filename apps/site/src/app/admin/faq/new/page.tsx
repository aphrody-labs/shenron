import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { faqQuestions } from "@/db/schema";
import { SITE_URL } from "@/lib/config";
import { requireAdmin } from "@/lib/session";
import { FaqEditor, type FaqQuestionContext } from "../FaqEditor";

export const dynamic = "force-dynamic";

export const metadata = { title: "Nouveau post FAQ" };

export default async function NewFaqPostPage({
  searchParams,
}: {
  searchParams: Promise<{ questionId?: string }>;
}) {
  await requireAdmin();
  const { questionId } = await searchParams;

  let question: FaqQuestionContext | null = null;
  if (questionId) {
    const q = await db.query.faqQuestions.findFirst({
      where: eq(faqQuestions.id, questionId),
      with: { author: { columns: { username: true } } },
    });
    if (q) {
      question = {
        id: q.id,
        title: q.title,
        body: q.body,
        category: q.category,
        authorName: q.authorName ?? q.author?.username ?? null,
        isAnonymous: q.isAnonymous,
      };
    }
  }

  return (
    <FaqEditor
      siteUrl={SITE_URL}
      question={question}
      initial={{
        title: question ? question.title : "",
        slug: "",
        excerpt: "",
        doc: null,
        cover: null,
        coverAlt: null,
        coverCaption: null,
        tags: question?.category ? [question.category.toLowerCase()] : [],
        status: "draft",
        publishedAt: null,
        featured: false,
        pinned: false,
        questionId: question?.id ?? null,
        showAskerAnonymous: question?.isAnonymous ?? false,
        seoTitle: null,
        seoDescription: null,
        ogImage: null,
        noindex: false,
      }}
    />
  );
}
