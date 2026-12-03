import { describe, expect, test } from "bun:test";
import { CHARACTER_MERGES, validateCharacterMerge } from "../src/lib/character-consolidation";
import postgres from "postgres";
import { consolidateCharacters } from "../scripts/consolide-personnages";
import { testDatabaseUrl } from "./helpers/test-database";

describe("character consolidation", () => {
  test("contains no repeated source or target", () => {
    expect(new Set(CHARACTER_MERGES.map((m) => m.duplicateId)).size).toBe(CHARACTER_MERGES.length);
    expect(new Set(CHARACTER_MERGES.map((m) => m.winnerId)).size).toBe(CHARACTER_MERGES.length);
  });
  test("accepts an exact reviewed identity", () => {
    const m = CHARACTER_MERGES[0]!;
    expect(
      validateCharacterMerge(
        m,
        { id: m.winnerId, name: m.winnerName, nameJa: m.nameJa, visible: true },
        { id: m.duplicateId, name: m.duplicateName, nameJa: m.nameJa, visible: true },
      ),
    ).toBeNull();
  });
  test("names follow the French manga edition used in production (2026-10)", () => {
    // Fiches renommées en production d'après l'édition française du manga.
    const PROD: Record<number, string> = {
      1: "Son Goku",
      6: "Zabon",
      9: "Cell",
      10: "Son Gohan",
      11: "Krilin",
      17: "Tortue Géniale",
      19: "Lunch",
      32: "Majin Boo",
      63: "Kaio du Nord",
      70: "Kaio",
      71: "Kaio",
      72: "Dai Kaio",
      73: "Kaio Shin",
      74: "Kaio Shin",
      75: "Kaio Shin",
      76: "Kaio Shin",
      77: "Dai Kaio Shin",
      107: "Vieux Kaio Shin",
    };
    for (const m of CHARACTER_MERGES) {
      if (PROD[m.winnerId])
        expect([m.winnerId, m.winnerName]).toEqual([m.winnerId, PROD[m.winnerId]!]);
      if (PROD[m.duplicateId])
        expect([m.duplicateId, m.duplicateName]).toEqual([m.duplicateId, PROD[m.duplicateId]!]);
    }
  });
  test("timeline homonyms sharing a Japanese name are never merged", () => {
    // Cell (futur) 331 et Cell (présent) 333 portent セル comme Cell 9.
    const ids = new Set(CHARACTER_MERGES.flatMap((m) => [m.winnerId, m.duplicateId]));
    expect(ids.has(331)).toBe(false);
    expect(ids.has(333)).toBe(false);
  });
  test("rejects drift and distinct Japanese identities", () => {
    const m = CHARACTER_MERGES[0]!;
    expect(
      validateCharacterMerge(
        m,
        { id: m.winnerId, name: m.winnerName, nameJa: m.nameJa, visible: true },
        { id: m.duplicateId, name: m.duplicateName, nameJa: "別人", visible: true },
      ),
    ).toBe("Japanese identities differ");
  });
});

const dbUrl = testDatabaseUrl;

test.skipIf(!dbUrl)(
  "executes atomically against disposable PostgreSQL tables",
  async () => {
    const url = dbUrl!;
    const sql = postgres(url, { max: 1, prepare: false });
    try {
      await sql`create temporary table sh_chars (id bigint primary key, name text not null, name_ja text, visible boolean not null)`;
      await sql`create temporary table sh_variants (id bigint primary key, character_id bigint not null, saga_id bigint not null, slug text not null, visible boolean not null, summary text, technique_ids jsonb, unique(character_id,saga_id))`;
      await sql`create temporary table sh_revisions (id text primary key, "tableName" text, "rowId" text, action text, label text, before jsonb, after jsonb, "editorId" text, "editorName" text)`;
      for (const merge of CHARACTER_MERGES) {
        await sql`insert into sh_chars (id,name,name_ja,visible) values
				(${merge.winnerId},${merge.winnerName},${merge.nameJa},true),
				(${merge.duplicateId},${merge.duplicateName},${merge.nameJa},true)`;
      }
      await sql`insert into sh_variants values (9001,${CHARACTER_MERGES[0]!.duplicateId},901,${"moved"},true,null,null)`;
      await sql`insert into sh_variants values (2330,89,902,${"super-buu-buu"},true,null,null)`;
      await sql`insert into sh_variants values (9002,11,9,'krillin-namek',false,'hidden','[]'), (9003,706,9,'krilin-namek',true,'published narrative','[42]')`;
      const result = await consolidateCharacters(sql, true, {
        characters: "pg_temp.sh_chars",
        variants: "pg_temp.sh_variants",
        revisions: "pg_temp.sh_revisions",
      });
      expect(result.rejected).toEqual([]);
      const [moved] = await sql<
        { character_id: string }[]
      >`select character_id from sh_variants where id=9001`;
      const [quarantined] = await sql<
        { visible: boolean }[]
      >`select visible from sh_variants where id=2330`;
      const [audit] = await sql<{ n: number }[]>`select count(*)::int n from sh_revisions`;
      expect(Number(moved!.character_id)).toBe(CHARACTER_MERGES[0]!.winnerId);
      expect(quarantined!.visible).toBe(true);
      const [canonical] = await sql<
        { visible: boolean; summary: string; slug: string; technique_ids: number[] }[]
      >`select visible, summary, slug, technique_ids from sh_variants where id=9002`;
      expect(canonical).toEqual({
        visible: true,
        summary: "published narrative",
        slug: "krillin-namek",
        technique_ids: [42],
      });
      expect(audit!.n).toBe(CHARACTER_MERGES.length + 3);
    } finally {
      await sql.end();
    }
  },
  20_000,
);
