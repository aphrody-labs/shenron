// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  createCommentsRepository,
  createRatingsRepository,
  createRedirectsRepository,
} from "../src/repos/social";

function createFakeDb(rowsQueue: unknown[][] = []) {
  const queue = [...rowsQueue];
  const next = () => queue.shift() ?? [];

  const chain = (): Record<string, unknown> => {
    const node: Record<string, unknown> = {
      from: () => node,
      leftJoin: () => node,
      where: () => node,
      groupBy: () => node,
      orderBy: () => node,
      limit: () => Promise.resolve(next()),
      values: () => node,
      set: () => node,
      onConflictDoUpdate: () => Promise.resolve(next()),
      onConflictDoNothing: () => Promise.resolve(next()),
      returning: () => Promise.resolve(next()),
      // eslint-disable-next-line unicorn/no-thenable -- Drizzle query builder mock
      then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(next()).then(resolve, reject),
    };
    return node;
  };

  return {
    select: () => chain(),
    insert: () => chain(),
    update: () => chain(),
    delete: () => chain(),
  };
}

describe("social repositories (@aphrody/shenron-db/repos/social)", () => {
  test("createRatingsRepository computes weighted average and validates 1..5 score", async () => {
    const db = createFakeDb([
      [
        { score: 5, count: 3 },
        { score: 4, count: 1 },
      ],
      [{ score: 5, comment: "Excellent" }],
    ]);
    const repo = createRatingsRepository(db as never);
    const summary = await repo.getSummary("episode", "875", "u-1");
    expect(summary.count).toBe(4);
    expect(summary.average).toBe(4.75);
    expect(summary.distribution[5]).toBe(3);
    expect(summary.distribution[4]).toBe(1);
    expect(summary.userScore).toBe(5);
    expect(summary.userComment).toBe("Excellent");

    await expect(
      repo.upsert({ targetType: "episode", targetId: "875", userId: "u-1", score: 6 }),
    ).rejects.toThrow(/between 1 and 5/);
  });

  test("createCommentsRepository rejects empty bodies and formats threads with reactions", async () => {
    const now = new Date("2026-11-23T06:00:00.000Z");
    const db = createFakeDb([
      [
        {
          id: "c-1",
          targetKind: "wiki",
          targetId: "episode:875",
          parentId: null,
          authorId: "u-1",
          authorName: "Goku",
          userUsername: "Goku",
          userAvatar: null,
          body: "Superbe animation !",
          pinned: true,
          edited: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
      [{ targetId: "c-1", count: 7 }],
      [{ targetId: "c-1" }],
    ]);
    const repo = createCommentsRepository(db as never);
    const list = await repo.listThread("wiki", "episode:875", { viewerUserId: "u-1" });
    expect(list).toHaveLength(1);
    expect(list[0]!.likes).toBe(7);
    expect(list[0]!.viewerLiked).toBe(true);
    expect(list[0]!.pinned).toBe(true);

    await expect(
      repo.create({ targetKind: "wiki", targetId: "episode:875", authorName: "Test", body: "   " }),
    ).rejects.toThrow(/cannot be empty/);
  });

  test("createRedirectsRepository normalizes paths and status codes", async () => {
    const db = createFakeDb([
      [
        {
          sourcePath: "/wiki/episodes/879",
          targetPath: "/episodes/dbs-beerus-005",
          statusCode: 301,
        },
      ],
    ]);
    const repo = createRedirectsRepository(db as never);
    const rule = await repo.resolve("wiki/episodes/879/");
    expect(rule).toEqual({
      sourcePath: "/wiki/episodes/879",
      targetPath: "/episodes/dbs-beerus-005",
      statusCode: 301,
    });
  });
});
