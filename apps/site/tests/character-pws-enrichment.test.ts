// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { resolveCharacterPwsProfile } from "@/lib/character-pws";
import {
  enrichSonGokuVariants,
  isKidBuuCharacter,
  isMajinBooMainCharacter,
  KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS,
  KID_BUU_SUPPLEMENTAL_STATS,
  KID_BUU_SUPPLEMENTAL_TECHNIQUES,
  MAJIN_BOO_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS,
  MAJIN_BOO_SUPPLEMENTAL_STATS,
  MAJIN_BOO_SUPPLEMENTAL_TECHNIQUES,
  resolveSupplementalGokuSagaAbilities,
} from "@/lib/character-saga-enrichment";
import { resolveCharacterCitations } from "@/lib/character-citations";
import { mergeGokuSagaBattles } from "@/lib/character-battles-enrichment";
import {
  classifyCharacterProfileBucket,
  filterGokuRelationsBySaga,
  mergeCharacterRelations,
} from "@/lib/character-page-helpers";
import { splitArticleSections } from "@/lib/wiki-article-sections";
import type { CharacterVariant } from "@/lib/shenron";

describe("character PWS per saga & version", () => {
  test("changes PWS dynamically across Son Goku sagas", () => {
    const pilaf = resolveCharacterPwsProfile({
      characterSlug: "son-goku",
      characterName: "Son Goku",
      variantSagaSlug: "pilaf",
      variantSagaName: "Saga de Pilaf",
    });
    const freezer = resolveCharacterPwsProfile({
      characterSlug: "son-goku",
      characterName: "Son Goku",
      variantSagaSlug: "saga_freezer",
      variantSagaName: "Saga Freezer",
    });
    const top = resolveCharacterPwsProfile({
      characterSlug: "son-goku",
      characterName: "Son Goku",
      variantSagaSlug: "tournament-of-power",
      variantSagaName: "Saga Survie de l'Univers",
    });
    const gtBaby = resolveCharacterPwsProfile({
      characterSlug: "son-goku",
      characterName: "Son Goku",
      variantSagaSlug: "gt-baby",
      variantSagaName: "Saga Baby",
    });
    const daima = resolveCharacterPwsProfile({
      characterSlug: "son-goku",
      characterName: "Son Goku",
      variantSagaSlug: "daima",
      variantSagaName: "Saga Daima",
    });

    for (const profile of [pilaf, freezer, top, gtBaby, daima]) {
      expect(profile).not.toBeNull();
      expect(profile!.entries).toHaveLength(9);
    }

    expect(pilaf!.tierSummary).toContain("10 BP");
    expect(freezer!.tierSummary).toContain("150 000 000 BP");
    expect(top!.tierSummary).toContain("Ultra Instinct");
    expect(gtBaby!.tierSummary).toContain("Super Saiyan 4");
    expect(daima!.tierSummary).toContain("Daima");
    expect(pilaf!.entries[0]!.body).not.toBe(freezer!.entries[0]!.body);
  });

  test("provides distinct PWS profiles for alternate Goku versions", () => {
    for (const slug of [
      "son-goku-xeno",
      "son-goku-cc",
      "son-goku-god-fusion",
      "son-goku-jump-force",
    ]) {
      const profile = resolveCharacterPwsProfile({
        characterSlug: slug,
        characterName: slug,
      });
      expect(profile).not.toBeNull();
      expect(profile!.entries).toHaveLength(9);
    }
  });

  test("provides complete 9-category PWS and enrichments for Kid Buu", () => {
    const profile = resolveCharacterPwsProfile({
      characterSlug: "kid-buu-majin-buu-pur",
      characterName: "Kid Buu / Majin Buu Pur",
      variantSagaSlug: "buu",
      variantSagaName: "Saga Majin Boo",
    });
    expect(profile).not.toBeNull();
    expect(profile!.entries).toHaveLength(9);
    expect(profile!.tierSummary).toContain("Kid Buu > Buuhan");
    expect(
      isKidBuuCharacter({ id: 90, slug: "kid-buu-majin-buu-pur", name: "Kid Buu / Majin Buu Pur" }),
    ).toBe(true);
    expect(KID_BUU_SUPPLEMENTAL_STATS.length).toBeGreaterThanOrEqual(6);
    expect(KID_BUU_SUPPLEMENTAL_TECHNIQUES.length).toBeGreaterThanOrEqual(6);
    expect(KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS.map((s) => s.key)).toEqual([
      "puissance-kid-buu-demonstration",
      "origine-du-nom",
      "apparitions",
      "donnees-canoniques-databooks",
      "anecdotes",
    ]);
    expect(
      classifyCharacterProfileBucket(
        "puissance-kid-buu-demonstration",
        "Pourquoi Kid Buu est le Majin le plus puissant (Dossier sourcé)",
        "",
      ),
    ).toBe("powers");
  });
});

describe("Goku missing sagas & rubric placement", () => {
  test("enrichSonGokuVariants adds Bardock, GT, and Daima sagas without duplicates", () => {
    const existing: CharacterVariant[] = [
      {
        id: 1,
        slug: "goku-pilaf",
        label: "Saga de Pilaf",
        displayName: null,
        nameJa: null,
        form: "Base",
        image: null,
        age: 12,
        powerLevel: null,
        ki: null,
        maxKi: null,
        role: null,
        affiliation: null,
        summary: null,
        article: null,
        highlights: null,
        firstVolume: 1,
        lastVolume: 2,
        firstEpisode: 1,
        lastEpisode: 13,
        keyEpisodes: null,
        episodeSeries: "DB",
        origin: "editorial",
        evidence: null,
        transformationIds: [],
        techniqueIds: [],
        sagaId: 1,
        sagaName: "Saga de Pilaf",
        sagaSlug: "pilaf",
        sagaSeries: "DB",
        sagaImage: null,
      },
    ];
    const enriched = enrichSonGokuVariants(existing);
    const slugs = enriched.map((v) => v.sagaSlug);
    expect(slugs).toContain("pilaf");
    expect(slugs).toContain("saga_bardock");
    expect(slugs).toContain("gt-black-star");
    expect(slugs).toContain("gt-baby");
    expect(slugs).toContain("gt-super-17");
    expect(slugs).toContain("gt-shadow-dragons");
    expect(slugs).toContain("daima");
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("splitArticleSections strips markdown links from H2 headings", () => {
    const sections = splitArticleSections(
      "## Rôle dans [Saga de Pilaf](/wiki/sagas/pilaf)\n\nTexte.",
    );
    expect(sections[0]?.label).toBe("Rôle dans Saga de Pilaf");
  });

  test("classifyCharacterProfileBucket routes saga narrative sections to history and complementary sections to additional", () => {
    expect(
      classifyCharacterProfileBucket("role-dans-saga-de-pilaf", "Rôle dans Saga de Pilaf", null, {
        isVariantArticle: true,
      }),
    ).toBe("history");
    expect(
      classifyCharacterProfileBucket("le-debut-du-voyage", "Le début du voyage", null, {
        isVariantArticle: true,
      }),
    ).toBe("history");
    expect(
      classifyCharacterProfileBucket("interpretes", "Interprètes", null, {
        isVariantArticle: true,
      }),
    ).toBe("additional");
    expect(
      classifyCharacterProfileBucket("equipe-animation", "Les équipes d'animation", null, {
        isVariantArticle: true,
      }),
    ).toBe("additional");
    expect(
      classifyCharacterProfileBucket("pws-saga-profile", "PWS", "Pouvoirs et formes", {
        isVariantArticle: true,
      }),
    ).toBe("powers");
    expect(
      classifyCharacterProfileBucket(
        "informations-complementaires",
        "Informations complémentaires",
        null,
        {
          isVariantArticle: true,
        },
      ),
    ).toBe("additional");
    expect(
      classifyCharacterProfileBucket("citations-originales", "Citations originales", "Anecdotes", {
        isVariantArticle: true,
      }),
    ).toBe("additional");
  });

  test("filterGokuRelationsBySaga removes anachronistic or dead characters per arc", () => {
    const sample = [
      { id: 1, variantId: null, slug: "bulma", name: "Bulma" },
      { id: 2, variantId: null, slug: "pan", name: "Pan" },
      { id: 3, variantId: null, slug: "beerus", name: "Beerus" },
      { id: 4, variantId: null, slug: "raditz", name: "Raditz" },
      { id: 5, variantId: null, slug: "son-gohan", name: "Son Gohan" },
      { id: 6, variantId: null, slug: "vegeta", name: "Vegeta" },
    ];
    const pilaf = filterGokuRelationsBySaga(sample, "pilaf").map((r) => r.slug);
    expect(pilaf).toEqual(["bulma"]);

    const saiyan = filterGokuRelationsBySaga(sample, "saiyan").map((r) => r.slug);
    expect(saiyan).toEqual(["bulma", "raditz", "son-gohan", "vegeta"]);

    const cell = filterGokuRelationsBySaga(sample, "cell").map((r) => r.slug);
    expect(cell).toEqual(["bulma", "son-gohan", "vegeta"]);
  });

  test("mergeCharacterRelations preserves family & friends when variant only defines enemies", () => {
    const rows = [
      {
        id: 1,
        variantId: null,
        category: "family",
        relatedCharacterId: 2,
        slug: "son-gohan",
        name: "Son Gohan",
      },
      {
        id: 2,
        variantId: null,
        category: "friend",
        relatedCharacterId: 3,
        slug: "krillin",
        name: "Krillin",
      },
      {
        id: 3,
        variantId: 10,
        category: "enemy",
        relatedCharacterId: 4,
        slug: "nappa",
        name: "Nappa",
      },
    ];
    const merged = mergeCharacterRelations(rows, 10);
    expect(merged.map((r) => r.name)).toEqual(["Nappa", "Son Gohan", "Krillin"]);
  });

  test("resolves Cosmology-style Japanese citations for Goku and Majin Buu family", () => {
    for (const args of [
      {
        characterSlug: "son-goku",
        characterName: "Son Goku",
        variantSagaSlug: "pilaf",
        variantSeries: "DB",
      },
      {
        characterSlug: "son-goku",
        characterName: "Son Goku",
        variantSagaSlug: "saiyan",
        variantSeries: "DBZ",
      },
      {
        characterSlug: "son-goku",
        characterName: "Son Goku",
        variantSagaSlug: "tournament-of-power",
        variantSeries: "DBS",
      },
      {
        characterSlug: "son-goku",
        characterName: "Son Goku",
        variantSagaSlug: "gt-baby",
        variantSeries: "DBGT",
      },
      {
        characterSlug: "son-goku",
        characterName: "Son Goku",
        variantSagaSlug: "daima",
        variantSeries: "DB_DAIMA",
      },
      { characterSlug: "son-goku-xeno", characterName: "Son Goku (Xeno)" },
      { characterSlug: "majin-boo", characterName: "Majin Boo" },
      { characterSlug: "kid-buu-majin-buu-pur", characterName: "Kid Buu / Majin Buu Pur" },
    ]) {
      const cites = resolveCharacterCitations(args);
      expect(cites.length).toBeGreaterThanOrEqual(2);
      for (const c of cites) {
        expect(c.quoteJa.length).toBeGreaterThan(3);
        expect(c.translationFr.length).toBeGreaterThan(10);
        expect(c.sourceHref?.startsWith("/wiki/")).toBe(true);
        expect(["history", "relations", "powers", "additional"]).toContain(c.bucket);
      }
    }
  });

  test("resolves complete individual Goku techniques and transformations per saga", () => {
    const saiyan = resolveSupplementalGokuSagaAbilities("son-goku", "saiyan");
    expect(saiyan.transformations.map((t) => t.name)).toEqual(
      expect.arrayContaining(["Kaiōken (×2)", "Kaiōken ×3", "Kaiōken ×4"]),
    );
    expect(saiyan.techniques.map((t) => t.slug)).toEqual(
      expect.arrayContaining(["kamehameha", "kaioken", "genkidama", "bukujutsu", "zanzoken"]),
    );

    const freezer = resolveSupplementalGokuSagaAbilities("son-goku", "saga_freezer");
    expect(freezer.transformations.map((t) => t.name)).toEqual(
      expect.arrayContaining(["Kaiōken (×2)", "Kaiōken ×10", "Kaiōken ×20", "Super Saiyan"]),
    );

    const cell = resolveSupplementalGokuSagaAbilities("son-goku", "cell");
    expect(cell.transformations.map((t) => t.slug)).toEqual(
      expect.arrayContaining(["super-saiyan", "super-saiyan-full-power"]),
    );
    expect(cell.techniques.map((t) => t.slug)).toEqual(
      expect.arrayContaining(["kamehameha", "shunkan-ido", "bukujutsu", "taiyoken"]),
    );

    const buu = resolveSupplementalGokuSagaAbilities("son-goku", "buu");
    expect(buu.transformations.map((t) => t.slug)).toEqual(
      expect.arrayContaining(["super-saiyan", "super-saiyan-2", "super-saiyan-3"]),
    );
    expect(buu.techniques.map((t) => t.slug)).toEqual(
      expect.arrayContaining([
        "janken",
        "kamehameha",
        "kaioken",
        "genkidama",
        "shunkan-ido",
        "fusion-metamol",
        "fusion-potara",
        "kienzan",
      ]),
    );

    const top = resolveSupplementalGokuSagaAbilities("son-goku", "tournament-of-power");
    expect(top.techniques.map((t) => t.slug)).toEqual(
      expect.arrayContaining(["janken", "kaioken", "shunkan-ido", "mafuba", "hakai", "kiai-mines"]),
    );
  });

  test("mergeGokuSagaBattles adds missing Buu battles including Yakon, Super Buu internal, and mental copies", () => {
    const buuBattles = mergeGokuSagaBattles({
      characterSlug: "son-goku",
      sagaSlug: "buu",
      existingBattles: [
        {
          id: 1,
          slug: "goku-vs-kid-buu",
          title: "Son Goku vs Kid Buu",
          titleJa: null,
          image: null,
          imageAlt: null,
          series: "DBZ",
          winnerName: "Son Goku",
          climaxSummary: null,
          location: null,
        },
      ],
    });
    const titles = buuBattles.map((b) => b.title);
    expect(titles.some((t) => t.includes("Yakon"))).toBe(true);
    expect(titles.some((t) => t.includes("Copies de Gohan Ultime"))).toBe(true);
    expect(titles.some((t) => t.includes("Dans son corps"))).toBe(true);
    expect(titles.filter((t) => t.includes("Kid Buu")).length).toBe(1);
  });

  test("enriches Majin Boo and Goku GT/Daima fallback abilities", () => {
    expect(isMajinBooMainCharacter({ id: 32, slug: "majin-boo", name: "Majin Boo" })).toBe(true);
    expect(MAJIN_BOO_SUPPLEMENTAL_STATS.length).toBeGreaterThanOrEqual(5);
    expect(MAJIN_BOO_SUPPLEMENTAL_TECHNIQUES.length).toBeGreaterThanOrEqual(5);
    expect(MAJIN_BOO_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS.length).toBe(5);
    const daima = resolveSupplementalGokuSagaAbilities("son-goku", "daima");
    expect(daima.transformations.length).toBeGreaterThan(0);
    expect(daima.techniques.length).toBeGreaterThan(0);
  });
});
