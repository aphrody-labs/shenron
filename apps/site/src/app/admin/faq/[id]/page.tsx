import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { faqPosts, type PostContentDoc } from "@/db/schema";
import { SITE_URL } from "@/lib/config";
import { requireAdmin } from "@/lib/session";
import { FaqEditor, type FaqQuestionContext } from "../FaqEditor";

export const dynamic = "force-dynamic";

export const metadata = { title: "Modifier le post FAQ" };

function stripTags(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function htmlToTiptapDoc(html: string | null | undefined): PostContentDoc | null {
  if (!html?.trim()) return null;
  const nodes: Array<Record<string, unknown>> = [];
  const blockRe =
    /<(h[2-4]|p|blockquote|ul|ol|figure)\b[^>]*>([\s\S]*?)<\/\1>|<img\b([^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRe.exec(html)) !== null) {
    const tag = match[1]?.toLowerCase();
    const inner = match[2] ?? "";
    const imgAttrs = match[3];

    if (imgAttrs !== undefined) {
      const src = /\bsrc=["']([^"']+)["']/i.exec(imgAttrs)?.[1];
      const alt = /\balt=["']([^"']*)["']/i.exec(imgAttrs)?.[1] ?? "";
      if (src) nodes.push({ type: "image", attrs: { src, alt } });
      continue;
    }

    if (tag === "figure") {
      const src = /\bsrc=["']([^"']+)["']/i.exec(inner)?.[1];
      const alt = /\balt=["']([^"']*)["']/i.exec(inner)?.[1] ?? "";
      const caption = stripTags(
        /<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i.exec(inner)?.[1] ?? "",
      );
      if (src) nodes.push({ type: "image", attrs: { src, alt: caption || alt } });
      continue;
    }

    if (tag === "h2" || tag === "h3" || tag === "h4") {
      const text = stripTags(inner);
      if (text) {
        nodes.push({
          type: "heading",
          attrs: { level: Number(tag[1]) },
          content: [{ type: "text", text }],
        });
      }
      continue;
    }

    if (tag === "p") {
      const imgMatch = /<img\b([^>]*?)\/?>/i.exec(inner);
      if (imgMatch) {
        const src = /\bsrc=["']([^"']+)["']/i.exec(imgMatch[1])?.[1];
        const alt = /\balt=["']([^"']*)["']/i.exec(imgMatch[1])?.[1] ?? "";
        if (src) nodes.push({ type: "image", attrs: { src, alt } });
      }
      const text = stripTags(inner);
      if (text) nodes.push({ type: "paragraph", content: [{ type: "text", text }] });
      continue;
    }

    if (tag === "blockquote") {
      const text = stripTags(inner);
      if (text) {
        nodes.push({
          type: "blockquote",
          content: [{ type: "paragraph", content: [{ type: "text", text }] }],
        });
      }
      continue;
    }

    if (tag === "ul" || tag === "ol") {
      const items: Array<Record<string, unknown>> = [];
      const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRe.exec(inner)) !== null) {
        const text = stripTags(liMatch[1]);
        if (text) {
          items.push({
            type: "listItem",
            content: [{ type: "paragraph", content: [{ type: "text", text }] }],
          });
        }
      }
      if (items.length > 0) {
        nodes.push({
          type: tag === "ol" ? "orderedList" : "bulletList",
          content: items,
        });
      }
    }
  }

  return nodes.length > 0 ? ({ type: "doc", content: nodes } as PostContentDoc) : null;
}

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
        doc: post.contentJson ?? htmlToTiptapDoc(post.contentHtml),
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
