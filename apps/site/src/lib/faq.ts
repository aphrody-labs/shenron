import "server-only";

import { and, desc, eq, ilike, isNotNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  FAQ_QUESTION_STATUSES,
  POST_STATUSES,
  faqPosts,
  faqQuestions,
  type FaqQuestionStatus,
  type PostContentDoc,
} from "@/db/schema";
import { autoExcerpt, renderPostDoc } from "@/lib/posts";
import { countCommentsBatch, reactionCounts } from "@/lib/social";
import { isValidSlug, slugify, uniqueSlug } from "@aphrody/shenron-config/slug";

export type FaqSort = "recent" | "popular" | "discussed";

export function publicFaqFilter(): SQL | undefined {
  return and(
    eq(faqPosts.published, true),
    isNotNull(faqPosts.publishedAt),
    lte(faqPosts.publishedAt, new Date()),
  );
}

export interface PublicFaqSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover: string | null;
  coverAlt: string | null;
  tags: string[];
  publishedAt: string | null;
  readingMinutes: number;
  featured: boolean;
  pinned: boolean;
  likes: number;
  comments: number;
  author: { username: string; avatar: string | null };
  question: {
    id: string;
    title: string;
    category: string | null;
    askerName: string | null;
    anonymous: boolean;
  } | null;
}

export async function listPublicFaqPosts(
  opts: {
    q?: string;
    tag?: string;
    sort?: FaqSort;
    limit?: number;
    offset?: number;
  } = {},
): Promise<{ items: PublicFaqSummary[]; total: number; tags: { tag: string; count: number }[] }> {
  const q = opts.q?.trim() ?? "";
  const tag = opts.tag?.trim().toLowerCase() ?? "";
  const sort: FaqSort = opts.sort ?? "recent";
  const limit = Math.min(Math.max(opts.limit ?? 24, 1), 100);
  const offset = Math.max(opts.offset ?? 0, 0);

  const visible = publicFaqFilter();
  const conditions: (SQL | undefined)[] = [visible];

  if (q) {
    const pattern = `%${q.replace(/[%_]/g, "\\$&")}%`;
    conditions.push(
      or(
        ilike(faqPosts.title, pattern),
        ilike(faqPosts.excerpt, pattern),
        ilike(faqPosts.body, pattern),
      ),
    );
  }

  if (tag) {
    conditions.push(sql`${faqPosts.tags} @> ${JSON.stringify([tag])}::jsonb`);
  }

  const where = and(...conditions);

  const [rows, allTagRows] = await Promise.all([
    db.query.faqPosts.findMany({
      where,
      orderBy: [desc(faqPosts.pinned), desc(faqPosts.publishedAt), desc(faqPosts.id)],
      columns: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        cover: true,
        coverAlt: true,
        tags: true,
        publishedAt: true,
        readingMinutes: true,
        featured: true,
        pinned: true,
        questionId: true,
        showAskerAnonymous: true,
      },
      with: {
        author: { columns: { username: true, avatar: true } },
        question: {
          columns: {
            id: true,
            title: true,
            category: true,
            authorName: true,
            isAnonymous: true,
          },
          with: { author: { columns: { username: true } } },
        },
      },
    }),
    db.select({ tags: faqPosts.tags }).from(faqPosts).where(visible).limit(500),
  ]);

  const ids = rows.map((r) => r.id);
  const [likesMap, commentsMap] = await Promise.all([
    ids.length
      ? reactionCounts("faq", ids).catch(() => new Map<string, number>())
      : new Map<string, number>(),
    ids.length
      ? countCommentsBatch("faq", ids).catch(() => new Map<string, number>())
      : new Map<string, number>(),
  ]);

  const mapped: PublicFaqSummary[] = rows.map((r) => {
    const isAnon = Boolean(r.showAskerAnonymous || r.question?.isAnonymous);
    const askerName = isAnon
      ? null
      : (r.question?.authorName ?? r.question?.author?.username ?? null);
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      excerpt: r.excerpt,
      cover: r.cover,
      coverAlt: r.coverAlt,
      tags: r.tags ?? [],
      publishedAt: r.publishedAt?.toISOString() ?? null,
      readingMinutes: r.readingMinutes,
      featured: r.featured,
      pinned: r.pinned,
      likes: likesMap.get(r.id) ?? 0,
      comments: commentsMap.get(r.id) ?? 0,
      author: {
        username: r.author?.username ?? "Shenron",
        avatar: r.author?.avatar ?? null,
      },
      question: r.question
        ? {
            id: r.question.id,
            title: r.question.title,
            category: r.question.category,
            askerName,
            anonymous: isAnon,
          }
        : null,
    };
  });

  if (sort === "popular") {
    mapped.sort((a, b) => b.likes - a.likes || Number(b.pinned) - Number(a.pinned));
  } else if (sort === "discussed") {
    mapped.sort((a, b) => b.comments - a.comments || Number(b.pinned) - Number(a.pinned));
  }

  const tagCounts = new Map<string, number>();
  for (const row of allTagRows) {
    for (const t of row.tags ?? []) {
      const k = t.trim().toLowerCase();
      if (k) tagCounts.set(k, (tagCounts.get(k) ?? 0) + 1);
    }
  }
  const tags = [...tagCounts.entries()]
    .map(([t, count]) => ({ tag: t, count }))
    .toSorted((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "fr"));

  return {
    items: mapped.slice(offset, offset + limit),
    total: mapped.length,
    tags,
  };
}

export async function getPublicFaqPost(slug: string) {
  const row = await db.query.faqPosts.findFirst({
    where: and(eq(faqPosts.slug, slug), publicFaqFilter()),
    with: {
      author: { columns: { username: true, avatar: true } },
      question: {
        columns: {
          id: true,
          title: true,
          body: true,
          category: true,
          authorName: true,
          isAnonymous: true,
          createdAt: true,
        },
        with: { author: { columns: { username: true } } },
      },
    },
  });
  if (!row) return null;

  const isAnon = Boolean(row.showAskerAnonymous || row.question?.isAnonymous);
  return {
    ...row,
    question: row.question
      ? {
          id: row.question.id,
          title: row.question.title,
          body: row.question.body,
          category: row.question.category,
          createdAt: row.question.createdAt,
          anonymous: isAnon,
          askerName: isAnon
            ? null
            : (row.question.authorName ?? row.question.author?.username ?? null),
        }
      : null,
  };
}

const TAG_MAX = 8;

const faqPostInputSchema = z.object({
  id: z.string().trim().optional(),
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().max(80).optional(),
  excerpt: z.string().trim().max(320).optional(),
  doc: z.record(z.string(), z.unknown()).nullable(),
  cover: z.string().trim().max(600).optional(),
  coverAlt: z.string().trim().max(300).optional(),
  coverCaption: z.string().trim().max(300).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(TAG_MAX).default([]),
  status: z.enum(POST_STATUSES),
  publishedAt: z.string().trim().optional(),
  featured: z.boolean().default(false),
  pinned: z.boolean().default(false),
  questionId: z.string().trim().optional().nullable(),
  showAskerAnonymous: z.boolean().default(false),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(180).optional(),
  ogImage: z.string().trim().max(600).optional(),
  noindex: z.boolean().default(false),
});

export type FaqPostInput = z.input<typeof faqPostInputSchema>;
/** Why a FAQ post was not saved: `admin.faq.saveErrors.<code>` in the catalogues. */
export type FaqSaveError =
  | "invalidInput"
  | "titleTooShort"
  | "emptyPublish"
  | "invalidSlug"
  | "slugTaken"
  | "scheduleNeedsFutureDate"
  | "notFound"
  | "createFailed";
export type FaqSaveResult =
  | { ok: true; id: string; slug: string }
  | { ok: false; error: FaqSaveError; slug?: string };

function nullify(v: string | undefined | null): string | null {
  const s = v?.trim();
  return s ? s : null;
}

function safeUrl(v: string | undefined | null): string | null {
  const s = nullify(v);
  if (!s) return null;
  if (s.startsWith("./") || s.startsWith("/")) return s;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? s : null;
  } catch {
    return null;
  }
}

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= TAG_MAX) break;
  }
  return out;
}

export async function isFaqSlugAvailable(
  rawSlug: string,
  currentId?: string,
): Promise<{ available: boolean; normalized: string }> {
  const normalized = slugify(rawSlug);
  if (!normalized || !isValidSlug(normalized)) {
    return { available: false, normalized };
  }
  const existing = await db.query.faqPosts.findFirst({
    where: currentId
      ? and(eq(faqPosts.slug, normalized), ne(faqPosts.id, currentId))
      : eq(faqPosts.slug, normalized),
    columns: { id: true },
  });
  return { available: !existing, normalized };
}

export async function saveFaqPostRecord(
  input: FaqPostInput,
  author: { userId: string },
): Promise<FaqSaveResult> {
  const parsed = faqPostInputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const titleTooShort = issue?.path[0] === "title" && issue.code === "too_small";
    return { ok: false, error: titleTooShort ? "titleTooShort" : "invalidInput" };
  }
  const v = parsed.data;
  const doc = (v.doc ?? null) as PostContentDoc | null;
  const rendered = renderPostDoc(doc);
  if (v.status !== "draft" && !rendered.text.trim()) {
    return { ok: false, error: "emptyPublish" };
  }

  const baseSlug = slugify(v.slug?.trim() ? v.slug : v.title);
  if (!baseSlug || !isValidSlug(baseSlug)) {
    return { ok: false, error: "invalidSlug" };
  }

  let slug = baseSlug;
  if (v.id) {
    const conflict = await db.query.faqPosts.findFirst({
      where: and(eq(faqPosts.slug, slug), ne(faqPosts.id, v.id)),
      columns: { id: true },
    });
    if (conflict) return { ok: false, error: "slugTaken", slug };
  } else {
    const taken = await db.select({ slug: faqPosts.slug }).from(faqPosts);
    slug = uniqueSlug(
      baseSlug,
      taken.map((r) => r.slug),
    );
  }

  let publishedAt: Date | null = null;
  if (v.status === "scheduled") {
    const d = v.publishedAt ? new Date(v.publishedAt) : null;
    if (!d || Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) {
      return { ok: false, error: "scheduleNeedsFutureDate" };
    }
    publishedAt = d;
  } else if (v.status === "published") {
    const d = v.publishedAt ? new Date(v.publishedAt) : null;
    publishedAt = d && !Number.isNaN(d.getTime()) ? d : new Date();
  }

  const published = v.status !== "draft";
  const excerpt = nullify(v.excerpt) ?? autoExcerpt(rendered.text, 200);
  const questionId = nullify(v.questionId);
  const now = new Date();

  const rowValues = {
    slug,
    title: v.title,
    excerpt,
    body: rendered.text,
    contentJson: doc,
    contentHtml: rendered.html,
    cover: safeUrl(v.cover),
    coverAlt: nullify(v.coverAlt),
    coverCaption: nullify(v.coverCaption),
    tags: normalizeTags(v.tags),
    published,
    status: v.status,
    publishedAt,
    featured: v.featured,
    pinned: v.pinned,
    questionId,
    showAskerAnonymous: v.showAskerAnonymous,
    seoTitle: nullify(v.seoTitle),
    seoDescription: nullify(v.seoDescription),
    ogImage: safeUrl(v.ogImage),
    noindex: v.noindex,
    readingMinutes: rendered.readingMinutes,
    wordCount: rendered.wordCount,
    updatedAt: now,
  };

  let id = v.id;
  let previousSlug: string | undefined;

  if (id) {
    const prev = await db.query.faqPosts.findFirst({
      where: eq(faqPosts.id, id),
      columns: { id: true, slug: true },
    });
    if (!prev) return { ok: false, error: "notFound" };
    previousSlug = prev.slug;
    await db.update(faqPosts).set(rowValues).where(eq(faqPosts.id, id));
  } else {
    const [inserted] = await db
      .insert(faqPosts)
      .values({ ...rowValues, authorId: author.userId })
      .returning({ id: faqPosts.id });
    if (!inserted) return { ok: false, error: "createFailed" };
    id = inserted.id;
  }

  if (questionId && published) {
    await db
      .update(faqQuestions)
      .set({ status: "answered", updatedAt: now })
      .where(eq(faqQuestions.id, questionId));
  }

  revalidateFaqRoutes(slug, previousSlug);
  return { ok: true, id, slug };
}

export function revalidateFaqRoutes(slug?: string, previousSlug?: string) {
  revalidatePath("/faq");
  if (slug) revalidatePath(`/faq/${slug}`);
  if (previousSlug && previousSlug !== slug) revalidatePath(`/faq/${previousSlug}`);
}

const questionInputSchema = z.object({
  title: z.string().trim().min(6, "Le sujet doit faire au moins 6 caractères.").max(180),
  body: z.string().trim().min(10, "Précisez un peu votre question (10 caractères min.).").max(4000),
  category: z.string().trim().max(40).optional(),
  authorName: z.string().trim().max(50).optional(),
  isAnonymous: z.boolean().default(false),
});

export async function submitFaqQuestion(
  input: z.input<typeof questionInputSchema>,
  viewer: { userId: string | null; username: string | null },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const parsed = questionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Question invalide." };
  }
  const v = parsed.data;
  const authorName = nullify(v.authorName) ?? viewer.username ?? null;

  const [created] = await db
    .insert(faqQuestions)
    .values({
      title: v.title,
      body: v.body,
      category: nullify(v.category),
      authorId: viewer.userId,
      authorName,
      isAnonymous: v.isAnonymous,
      status: "pending",
    })
    .returning({ id: faqQuestions.id });

  if (!created) return { ok: false, error: "Enregistrement impossible." };
  return { ok: true, id: created.id };
}

export async function moderateFaqQuestion(
  id: string,
  status: FaqQuestionStatus,
  moderatorId: string,
  note?: string,
): Promise<void> {
  if (!(FAQ_QUESTION_STATUSES as readonly string[]).includes(status)) return;
  await db
    .update(faqQuestions)
    .set({
      status,
      moderationNote: nullify(note),
      moderatedBy: moderatorId,
      moderatedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(faqQuestions.id, id));
}
