"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { faqPosts, faqQuestions, type FaqQuestionStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import {
  isFaqSlugAvailable,
  moderateFaqQuestion,
  revalidateFaqRoutes,
  saveFaqPostRecord,
  type FaqPostInput,
} from "@/lib/faq";

export type { FaqPostInput };

/** Save outcome for FaqEditor: a failure carries its message in the reader's language. */
export type FaqSaveActionResult =
  | { ok: true; id: string; slug: string }
  | { ok: false; error: string };

export async function saveFaqPost(input: FaqPostInput): Promise<FaqSaveActionResult> {
  const me = await requireAdmin();
  const res = await saveFaqPostRecord(input, { userId: me.user.id });
  if (res.ok) return res;
  const t = await getTranslations("admin.faq.saveErrors");
  return { ok: false, error: t(res.error, { slug: res.slug ?? "" }) };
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
