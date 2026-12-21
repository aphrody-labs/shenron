// SPDX-License-Identifier: Apache-2.0
/**
 * Social & routing PostgreSQL repositories built on existing `packages/db/src/schema.ts` tables:
 *   - `site_ratings`     (`createRatingsRepository`)
 *   - `ContentComment` + `ContentReaction` (`createCommentsRepository`)
 *   - `url_redirects`    (`createRedirectsRepository`)
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  contentComments,
  contentReactions,
  siteRatings,
  urlRedirects,
  users,
  type ReactionKind,
  type RatingTargetType,
  type SocialTargetKind,
} from "../schema";
import type { ShenronPgDatabase } from "../types";

// oxlint-disable-next-line no-explicit-any -- accepts both public and full Drizzle schemas
type SocialDatabase = ShenronPgDatabase<any>;

export interface RatingSummary {
  targetType: RatingTargetType;
  targetId: string;
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  userScore: number | null;
  userComment: string | null;
}

export interface RatingEntry {
  id: string;
  targetType: RatingTargetType;
  targetId: string;
  userId: string;
  username: string | null;
  avatar: string | null;
  score: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertRatingInput {
  targetType: RatingTargetType;
  targetId: string;
  userId: string;
  score: number;
  comment?: string | null;
}

export function createRatingsRepository(db: SocialDatabase) {
  return {
    async getSummary(
      targetType: RatingTargetType,
      targetId: string,
      userId?: string | null,
    ): Promise<RatingSummary> {
      const normalizedScoreExpr = sql<number>`CASE WHEN ${siteRatings.updatedAt} < '2026-12-21T13:55:00.000Z'::timestamp AND ${siteRatings.score} <= 5 THEN ${siteRatings.score} * 2 ELSE ${siteRatings.score} END`;
      const rows = await db
        .select({
          score: normalizedScoreExpr,
          count: sql<number>`count(*)::int`,
        })
        .from(siteRatings)
        .where(and(eq(siteRatings.targetType, targetType), eq(siteRatings.targetId, targetId)))
        .groupBy(normalizedScoreExpr);

      const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let totalCount = 0;
      let weightedSum = 0;
      for (const row of rows as Array<{ score: number; count: number }>) {
        const s = Math.trunc(Number(row.score));
        const c = Math.trunc(Number(row.count));
        if (s >= 1 && s <= 10 && c > 0) {
          const bucket = Math.min(5, Math.max(1, Math.ceil(s / 2))) as 1 | 2 | 3 | 4 | 5;
          distribution[bucket] += c;
          totalCount += c;
          weightedSum += s * c;
        }
      }

      let userScore: number | null = null;
      let userComment: string | null = null;
      if (userId) {
        const [mine] = await db
          .select({ score: normalizedScoreExpr, comment: siteRatings.comment })
          .from(siteRatings)
          .where(
            and(
              eq(siteRatings.targetType, targetType),
              eq(siteRatings.targetId, targetId),
              eq(siteRatings.userId, userId),
            ),
          )
          .limit(1);
        if (mine) {
          userScore = Number(mine.score);
          userComment = mine.comment ?? null;
        }
      }

      return {
        targetType,
        targetId,
        average: totalCount > 0 ? Math.round((weightedSum / totalCount) * 100) / 100 : 0,
        count: totalCount,
        distribution,
        userScore,
        userComment,
      };
    },

    async listRecent(
      targetType: RatingTargetType,
      targetId: string,
      limit = 20,
    ): Promise<RatingEntry[]> {
      const bounded = Math.min(100, Math.max(1, Math.trunc(limit)));
      const rows = await db
        .select({
          id: siteRatings.id,
          targetType: siteRatings.targetType,
          targetId: siteRatings.targetId,
          userId: siteRatings.userId,
          username: users.username,
          avatar: users.avatar,
          score: sql<number>`CASE WHEN ${siteRatings.updatedAt} < '2026-12-21T13:55:00.000Z'::timestamp AND ${siteRatings.score} <= 5 THEN ${siteRatings.score} * 2 ELSE ${siteRatings.score} END`,
          comment: siteRatings.comment,
          createdAt: siteRatings.createdAt,
          updatedAt: siteRatings.updatedAt,
        })
        .from(siteRatings)
        .leftJoin(users, eq(siteRatings.userId, users.id))
        .where(and(eq(siteRatings.targetType, targetType), eq(siteRatings.targetId, targetId)))
        .orderBy(desc(siteRatings.updatedAt))
        .limit(bounded);

      return (rows as Array<Record<string, unknown>>).map((r) => ({
        id: String(r.id),
        targetType: r.targetType as RatingTargetType,
        targetId: String(r.targetId),
        userId: String(r.userId),
        username: (r.username as string | null) ?? null,
        avatar: (r.avatar as string | null) ?? null,
        score: Number(r.score),
        comment: (r.comment as string | null) ?? null,
        createdAt:
          r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt ?? ""),
        updatedAt:
          r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt ?? ""),
      }));
    },

    async upsert(input: UpsertRatingInput): Promise<RatingSummary> {
      const score = Math.trunc(input.score);
      if (!Number.isInteger(score) || score < 1 || score > 10) {
        throw new RangeError("Rating score must be an integer between 1 and 10");
      }
      const comment = input.comment?.trim() ? input.comment.trim().slice(0, 2000) : null;
      const now = new Date();
      await db
        .insert(siteRatings)
        .values({
          targetType: input.targetType,
          targetId: input.targetId,
          userId: input.userId,
          score,
          comment,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [siteRatings.targetType, siteRatings.targetId, siteRatings.userId],
          set: {
            score,
            comment,
            updatedAt: now,
          },
        });
      return this.getSummary(input.targetType, input.targetId, input.userId);
    },

    async remove(targetType: RatingTargetType, targetId: string, userId: string): Promise<boolean> {
      const deleted = await db
        .delete(siteRatings)
        .where(
          and(
            eq(siteRatings.targetType, targetType),
            eq(siteRatings.targetId, targetId),
            eq(siteRatings.userId, userId),
          ),
        )
        .returning({ id: siteRatings.id });
      return deleted.length > 0;
    },
  };
}

export interface CommentThreadItem {
  id: string;
  targetKind: SocialTargetKind;
  targetId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string;
  avatar: string | null;
  body: string;
  pinned: boolean;
  edited: boolean;
  likes: number;
  viewerLiked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCommentInput {
  targetKind: SocialTargetKind;
  targetId: string;
  parentId?: string | null;
  authorId?: string | null;
  authorName: string;
  agentName?: string | null;
  body: string;
}

export function createCommentsRepository(db: SocialDatabase) {
  return {
    async listThread(
      targetKind: SocialTargetKind,
      targetId: string,
      options: { limit?: number; viewerUserId?: string | null } = {},
    ): Promise<CommentThreadItem[]> {
      const bounded = Math.min(200, Math.max(1, Math.trunc(options.limit ?? 50)));
      const rows = await db
        .select({
          id: contentComments.id,
          targetKind: contentComments.targetKind,
          targetId: contentComments.targetId,
          parentId: contentComments.parentId,
          authorId: contentComments.authorId,
          authorName: contentComments.authorName,
          userUsername: users.username,
          userAvatar: users.avatar,
          body: contentComments.body,
          pinned: contentComments.pinned,
          edited: contentComments.edited,
          createdAt: contentComments.createdAt,
          updatedAt: contentComments.updatedAt,
        })
        .from(contentComments)
        .leftJoin(users, eq(contentComments.authorId, users.id))
        .where(
          and(
            eq(contentComments.targetKind, targetKind),
            eq(contentComments.targetId, targetId),
            eq(contentComments.status, "visible"),
          ),
        )
        .orderBy(desc(contentComments.pinned), desc(contentComments.createdAt))
        .limit(bounded);

      const commentIds = (rows as Array<{ id: string }>).map((r) => String(r.id));
      const likeCounts = new Map<string, number>();
      const viewerLikes = new Set<string>();

      if (commentIds.length > 0) {
        const counts = await db
          .select({
            targetId: contentReactions.targetId,
            count: sql<number>`count(*)::int`,
          })
          .from(contentReactions)
          .where(
            and(
              eq(contentReactions.targetKind, "comment"),
              inArray(contentReactions.targetId, commentIds),
            ),
          )
          .groupBy(contentReactions.targetId);

        for (const c of counts as Array<{ targetId: string; count: number }>) {
          likeCounts.set(String(c.targetId), Number(c.count));
        }

        if (options.viewerUserId) {
          const mine = await db
            .select({ targetId: contentReactions.targetId })
            .from(contentReactions)
            .where(
              and(
                eq(contentReactions.targetKind, "comment"),
                eq(contentReactions.userId, options.viewerUserId),
                inArray(contentReactions.targetId, commentIds),
              ),
            );
          for (const m of mine as Array<{ targetId: string }>) {
            viewerLikes.add(String(m.targetId));
          }
        }
      }

      return (rows as Array<Record<string, unknown>>).map((r) => {
        const id = String(r.id);
        return {
          id,
          targetKind: r.targetKind as SocialTargetKind,
          targetId: String(r.targetId),
          parentId: (r.parentId as string | null) ?? null,
          authorId: (r.authorId as string | null) ?? null,
          authorName:
            (r.authorName as string | null) ?? (r.userUsername as string | null) ?? "Membre",
          avatar: (r.userAvatar as string | null) ?? null,
          body: String(r.body),
          pinned: Boolean(r.pinned),
          edited: Boolean(r.edited),
          likes: likeCounts.get(id) ?? 0,
          viewerLiked: viewerLikes.has(id),
          createdAt:
            r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt ?? ""),
          updatedAt:
            r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt ?? ""),
        };
      });
    },

    async create(input: CreateCommentInput): Promise<CommentThreadItem> {
      const body = input.body.trim();
      if (!body) throw new Error("Comment body cannot be empty");
      if (body.length > 4000) throw new RangeError("Comment body exceeds 4000 characters");
      const authorName = input.authorName.trim().slice(0, 80) || "Membre";
      const [inserted] = await db
        .insert(contentComments)
        .values({
          targetKind: input.targetKind,
          targetId: input.targetId,
          parentId: input.parentId ?? null,
          authorId: input.authorId ?? null,
          authorName,
          agentName: input.agentName ?? null,
          body,
          status: "visible",
        })
        .returning();

      if (!inserted) throw new Error("Failed to insert comment");
      return {
        id: inserted.id,
        targetKind: inserted.targetKind as SocialTargetKind,
        targetId: inserted.targetId,
        parentId: inserted.parentId ?? null,
        authorId: inserted.authorId ?? null,
        authorName: inserted.authorName ?? authorName,
        avatar: null,
        body: inserted.body,
        pinned: Boolean(inserted.pinned),
        edited: Boolean(inserted.edited),
        likes: 0,
        viewerLiked: false,
        createdAt:
          inserted.createdAt instanceof Date
            ? inserted.createdAt.toISOString()
            : String(inserted.createdAt),
        updatedAt:
          inserted.updatedAt instanceof Date
            ? inserted.updatedAt.toISOString()
            : String(inserted.updatedAt),
      };
    },

    async toggleReaction(input: {
      targetKind: SocialTargetKind;
      targetId: string;
      userId: string;
      kind?: ReactionKind;
    }): Promise<{ reacted: boolean; count: number }> {
      const kind: ReactionKind = input.kind ?? "like";
      const removed = await db
        .delete(contentReactions)
        .where(
          and(
            eq(contentReactions.targetKind, input.targetKind),
            eq(contentReactions.targetId, input.targetId),
            eq(contentReactions.userId, input.userId),
            eq(contentReactions.kind, kind),
          ),
        )
        .returning({ id: contentReactions.id });

      let reacted = false;
      if (removed.length === 0) {
        await db
          .insert(contentReactions)
          .values({
            targetKind: input.targetKind,
            targetId: input.targetId,
            userId: input.userId,
            kind,
          })
          .onConflictDoNothing();
        reacted = true;
      }

      const [agg] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(contentReactions)
        .where(
          and(
            eq(contentReactions.targetKind, input.targetKind),
            eq(contentReactions.targetId, input.targetId),
            eq(contentReactions.kind, kind),
          ),
        );
      return { reacted, count: Number(agg?.count ?? 0) };
    },

    async softDelete(id: string, moderatorId: string): Promise<boolean> {
      const updated = await db
        .update(contentComments)
        .set({
          status: "deleted",
          moderatedBy: moderatorId,
          moderatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(contentComments.id, id))
        .returning({ id: contentComments.id });
      return updated.length > 0;
    },
  };
}

export interface RedirectRule {
  sourcePath: string;
  targetPath: string;
  statusCode: 301 | 302 | 307 | 308;
}

function normalizePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "/";
  const prefixed = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return prefixed.length > 1 ? prefixed.replace(/\/+$/, "") : "/";
}

function normalizeStatusCode(code: number | null | undefined): 301 | 302 | 307 | 308 {
  if (code === 302 || code === 307 || code === 308) return code;
  return 301;
}

export function createRedirectsRepository(db: SocialDatabase) {
  return {
    async resolve(sourcePath: string): Promise<RedirectRule | null> {
      const normalized = normalizePath(sourcePath);
      const [row] = await db
        .select({
          sourcePath: urlRedirects.sourcePath,
          targetPath: urlRedirects.targetPath,
          statusCode: urlRedirects.statusCode,
        })
        .from(urlRedirects)
        .where(and(eq(urlRedirects.sourcePath, normalized), eq(urlRedirects.visible, true)))
        .limit(1);
      if (!row) return null;
      return {
        sourcePath: row.sourcePath,
        targetPath: row.targetPath,
        statusCode: normalizeStatusCode(row.statusCode),
      };
    },

    async list(limit = 200): Promise<RedirectRule[]> {
      const bounded = Math.min(1000, Math.max(1, Math.trunc(limit)));
      const rows = await db
        .select({
          sourcePath: urlRedirects.sourcePath,
          targetPath: urlRedirects.targetPath,
          statusCode: urlRedirects.statusCode,
        })
        .from(urlRedirects)
        .where(eq(urlRedirects.visible, true))
        .orderBy(desc(urlRedirects.createdAt))
        .limit(bounded);
      return (rows as Array<{ sourcePath: string; targetPath: string; statusCode: number }>).map(
        (r) => ({
          sourcePath: r.sourcePath,
          targetPath: r.targetPath,
          statusCode: normalizeStatusCode(r.statusCode),
        }),
      );
    },

    async upsert(rule: {
      sourcePath: string;
      targetPath: string;
      statusCode?: number;
    }): Promise<RedirectRule> {
      const sourcePath = normalizePath(rule.sourcePath);
      const targetPath = rule.targetPath.trim();
      if (!targetPath) throw new Error("Redirect targetPath cannot be empty");
      const statusCode = normalizeStatusCode(rule.statusCode);
      await db
        .insert(urlRedirects)
        .values({ sourcePath, targetPath, statusCode, visible: true })
        .onConflictDoUpdate({
          target: urlRedirects.sourcePath,
          set: { targetPath, statusCode, visible: true },
        });
      return { sourcePath, targetPath, statusCode };
    },

    async remove(sourcePath: string): Promise<boolean> {
      const normalized = normalizePath(sourcePath);
      const deleted = await db
        .delete(urlRedirects)
        .where(eq(urlRedirects.sourcePath, normalized))
        .returning({ sourcePath: urlRedirects.sourcePath });
      return deleted.length > 0;
    },
  };
}
