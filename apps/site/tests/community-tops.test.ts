/**
 * Top 3 communautaires — helpers bayésiens + catalogue + smoke source.
 */
import { describe, expect, test } from "bun:test";
import {
  COMMUNITY_TOP_BOARDS,
  COMMUNITY_TOP_LIMIT,
  bayesianScore,
  boardById,
} from "../src/lib/community-tops";
import { testDatabaseUrl } from "./helpers/test-database";

describe("community tops catalog", () => {
  test("11 boards (Global + DB + DBZ + DBS + DBS Beerus + DBGT + Daima + Kai + arcs + jeux + films)", () => {
    expect(COMMUNITY_TOP_BOARDS).toHaveLength(11);
    const ids = COMMUNITY_TOP_BOARDS.map((b) => b.id);
    expect(ids).toEqual([
      "global",
      "episodes-db",
      "episodes-dbz",
      "episodes-dbs",
      "episodes-dbs-beerus",
      "episodes-gt",
      "episodes-daima",
      "episodes-kai",
      "arcs",
      "games",
      "movies",
    ]);
  });

  test("Global, DBS Beerus, DB classique et arcs présents", () => {
    expect(boardById("global")?.kind).toBe("global");
    expect(boardById("episodes-dbs-beerus")?.series).toEqual(["DBS_BEERUS"]);
    expect(boardById("episodes-db")?.series).toEqual(["DB"]);
    expect(boardById("arcs")?.kind).toBe("arc");
  });

  test("Kai regroupe DBZ_KAI + FINAL", () => {
    const kai = boardById("episodes-kai");
    expect(kai?.series).toEqual(["DBZ_KAI", "DBZ_KAI_FINAL"]);
  });

  test("plafond top 10", () => {
    expect(COMMUNITY_TOP_LIMIT).toBe(10);
  });
});

describe("bayesianScore", () => {
  test("sans votes → 0", () => {
    expect(bayesianScore(10, 0)).toBe(0);
  });

  test("beaucoup de votes → proche de la moyenne brute", () => {
    const s = bayesianScore(10, 100);
    expect(s).toBeGreaterThan(9.8);
    expect(s).toBeLessThanOrEqual(10);
  });

  test("un seul 10/10 est moins fort que dix 9/10", () => {
    const oneTen = bayesianScore(10, 1);
    const manyHigh = bayesianScore(9, 10);
    expect(manyHigh).toBeGreaterThan(oneTen);
  });
});

describe("source features", () => {
  test("CommunityTops exporté + page classements", async () => {
    const ui = await Bun.file(
      new URL("../src/components/ratings/CommunityTops.tsx", import.meta.url),
    ).text();
    expect(ui).toContain("CommunityTops");
    expect(ui).toContain("CommunityTopsFull");
    expect(ui).toContain("PODIUM_ORDER");

    const page = await Bun.file(new URL("../src/app/rankings/page.tsx", import.meta.url)).text();
    expect(page).toContain("getCommunityTops");
    expect(page).toContain("RankingsHubClient");
  });

  test("home section tops branchée", async () => {
    const home = await Bun.file(
      new URL("../src/components/home/HomeView.tsx", import.meta.url),
    ).text();
    expect(home).toContain('case "tops"');
    expect(home).toContain("communityTops");

    const scenes = await Bun.file(
      new URL("../../../packages/config/src/home.ts", import.meta.url),
    ).text();
    expect(scenes).toContain('"tops"');
    expect(scenes).toContain("Les Top 10 de la communauté");
  });
});

const dbUrl = testDatabaseUrl;

describe.skipIf(!dbUrl)("intégration community tops (SQL)", () => {
  test("notes agrégées par type existent et max 3 par série DBZ", async () => {
    const postgres = (await import("postgres")).default;
    const client = postgres(dbUrl!, { max: 1 });
    try {
      const types = await client<{ targetType: string; n: string }[]>`
				SELECT "targetType", count(*)::text AS n
				FROM site_ratings
				GROUP BY 1
			`;
      expect(Array.isArray(types)).toBe(true);

      // Top 3 DBZ via join ratings × episodes (miroir de la query data-layer)
      const top = await client<{ id: number; avg: string; n: string }[]>`
				SELECT e.id, avg(r.score)::text AS avg, count(*)::text AS n
				FROM site_ratings r
				JOIN bot.db_episodes e ON e.id::text = r."targetId"
				WHERE r."targetType" = 'episode' AND e.series = 'DBZ'
				GROUP BY e.id
				ORDER BY avg(r.score) DESC, count(*) DESC
				LIMIT 3
			`;
      expect(top.length).toBeLessThanOrEqual(3);
    } finally {
      await client.end({ timeout: 5 });
    }
  });
});
