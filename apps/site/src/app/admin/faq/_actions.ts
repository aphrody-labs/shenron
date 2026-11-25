"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { faqPosts, faqQuestions, type FaqQuestionStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import {
  isFaqSlugAvailable,
  moderateFaqQuestion,
  revalidateFaqRoutes,
  saveFaqPostRecord,
  type FaqPostInput,
  type FaqSaveResult,
} from "@/lib/faq";

export type { FaqPostInput, FaqSaveResult };

export async function saveFaqPost(input: FaqPostInput): Promise<FaqSaveResult> {
  const me = await requireAdmin();
  return saveFaqPostRecord(input, { userId: me.user.id });
}

export async function deleteFaqPost(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  const post = await db.query.faqPosts.findFirst({
    where: eq(faqPosts.id, id),
    columns: { slug: true },
  });
  await db.delete(faqPosts).where(eq(faqPosts.id, id));
  revalidateFaqRoutes(post?.slug);
  redirect("/admin/faq");
}

export async function toggleFaqPublish(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  const post = await db.query.faqPosts.findFirst({
    where: eq(faqPosts.id, id),
    columns: { id: true, slug: true, published: true, publishedAt: true },
  });
  if (!post) return;
  const nextPublished = !post.published;
  await db
    .update(faqPosts)
    .set({
      published: nextPublished,
      status: nextPublished ? "published" : "draft",
      publishedAt: nextPublished ? (post.publishedAt ?? new Date()) : null,
      updatedAt: new Date(),
    })
    .where(eq(faqPosts.id, id));
  revalidateFaqRoutes(post.slug);
}

export async function checkFaqSlug(
  slug: string,
  currentId?: string,
): Promise<{ available: boolean; normalized: string }> {
  await requireAdmin();
  return isFaqSlugAvailable(slug, currentId);
}

export async function moderateQuestionAction(formData: FormData): Promise<void> {
  const me = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const action = String(formData.get("action") ?? "").trim();
  if (!id) return;
  if (action === "delete") {
    await db.delete(faqQuestions).where(eq(faqQuestions.id, id));
    return;
  }
  if (action === "pending" || action === "answered" || action === "archived") {
    await moderateFaqQuestion(id, action as FaqQuestionStatus, me.user.id);
  }
}
