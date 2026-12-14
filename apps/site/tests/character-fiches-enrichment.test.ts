// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import fichesData from "@/data/characters/fiches.json";
import {
  findDecisiveBattlesForCharacter,
  normalizeGenderFr,
  resolveCharacterTheme,
  type CharacterFicheRecord,
} from "@/lib/character-fiches-enrichment";
import {
  enrichCharacterTeamVariants,
  filterCharacterTeamVariantsByTimeline,
  getCharacterTeamProfile,
  getCharacterTeamTimelineChoices,
} from "@/lib/character-team-versions";
import { CHARACTER_DUPLICATE_REDIRECTS } from "@aphrody/shenron-config/wiki-slugs";

const FICHES = fichesData as unknown as Record<string, CharacterFicheRecord>;
const ALL_RECORDS = Object.values(FICHES);

const PREVIOUSLY_MISSING_IDS = [
  396, 412, 425, 427, 518, 539, 559, 561, 635, 645, 735, 738, 739, 744, 755, 757, 763, 815, 827,
  859, 865, 872, 896, 904, 922, 928, 933, 935, 947, 973, 981, 993, 1004, 1035, 1070, 1078, 1138,
  1143, 1159, 1166, 1167, 1190, 1274, 1310, 1323,
];

describe("character fiches enrichment (all 683 characters)", () => {
  test("covers all 683 characters with required 7-section fields", () => {
    expect(ALL_RECORDS.length).toBe(683);

    for (const rec of ALL_RECORDS) {
      expect(rec.id).toBeGreaterThan(0);
      expect(rec.slug.length).toBeGreaterThan(0);
      expect(rec.infobox.genderFr.length).toBeGreaterThan(0);
      expect(rec.infobox.birthYear.length).toBeGreaterThan(0);
      expect(rec.infobox.deathYear.length).toBeGreaterThan(0);
      expect(rec.overviewSummary.trim().length).toBeGreaterThan(10);
      expect(rec.biographyArcs.length).toBeGreaterThan(0);
      expect(rec.differencesAndGuides.length).toBeGreaterThan(0);
      expect(rec.sources.length).toBeGreaterThan(0);
    }
  });

  test("fills all 45 previously missing-article characters", () => {
    for (const id of PREVIOUSLY_MISSING_IDS) {
      const rec = FICHES[String(id)];
      expect(rec).toBeDefined();
      expect(rec.overviewSummary.trim().length).toBeGreaterThan(30);
      expect(rec.biographyArcs.length).toBeGreaterThan(0);
      expect(rec.sources.length).toBeGreaterThan(0);
    }
  });

  test("resolves faction/aura themes accurately", () => {
    expect(
      resolveCharacterTheme({ name: "Son Goku", race: "Saiyan", affiliation: "Guerriers Z" })
        .accent,
    ).toBe("orange");
    expect(resolveCharacterTheme({ name: "Piccolo", race: "Namek" }).accent).toBe("green");
    expect(resolveCharacterTheme({ name: "Freezer", affiliation: "Armée de Freezer" }).accent).toBe(
      "purple",
    );
    expect(resolveCharacterTheme({ name: "Cell", race: "Androïde" }).accent).toBe("red");
    expect(resolveCharacterTheme({ name: "Kid Buu", affiliation: "Majin" }).accent).toBe("pink");
    expect(
      resolveCharacterTheme({ name: "Beerus", affiliation: "Dieu de la Destruction" }).accent,
    ).toBe("cyan");
    expect(resolveCharacterTheme({ name: "Krilin", race: "Terrien" }).accent).toBe("blue");
  });

  test("normalizes gender strings into French labels", () => {
    expect(normalizeGenderFr("Male")).toBe("Masculin");
    expect(normalizeGenderFr("Female")).toBe("Féminin");
    expect(normalizeGenderFr("Asexué")).toBe("Asexué");
    expect(normalizeGenderFr(null)).toBe("Non établi");
  });

  test("matches decisive battles for flagship fighters", () => {
    expect(findDecisiveBattlesForCharacter("Son Goku").length).toBeGreaterThan(0);
    expect(findDecisiveBattlesForCharacter("Vegeta").length).toBeGreaterThan(0);
    expect(findDecisiveBattlesForCharacter("Freezer").length).toBeGreaterThan(0);
  });

  test("provides Version -> Saga profiles for Vegeta, Piccolo, Gohan, Krilin and main team", () => {
    const teamIds = [2, 3, 10, 11, 12, 13, 4, 16, 109, 79, 17, 280, 5, 9, 326, 14, 80, 20];
    for (const id of teamIds) {
      const profile = getCharacterTeamProfile(id);
      expect(profile).not.toBeNull();
      const choices = getCharacterTeamTimelineChoices(profile!);
      expect(choices.length).toBeGreaterThan(0);
      const variants = enrichCharacterTeamVariants(id, []);
      expect(variants.length).toBeGreaterThan(0);
      const filtered = filterCharacterTeamVariantsByTimeline(
        profile!,
        variants,
        profile!.defaultTimeline,
      );
      expect(filtered.length).toBeGreaterThan(0);
    }
    // Verify Majin Buu (32) has Gros Buu, Evil Buu, Super Buu, and Mr. Buu versions
    const majinBuu = getCharacterTeamProfile(32)!;
    expect(majinBuu).not.toBeNull();
    expect(majinBuu.timelines.map((t) => t.slug)).toEqual([
      "buu-gros",
      "buu-evil",
      "buu-super",
      "buu-dbs-gt",
    ]);
    const superBuuSagas = filterCharacterTeamVariantsByTimeline(
      majinBuu,
      enrichCharacterTeamVariants(32, []),
      "buu-super",
    );
    expect(superBuuSagas.map((s) => s.slug)).toEqual([
      "super-buu-base",
      "super-buu-buutenks",
      "super-buu-buucolo",
      "super-buu-buuhan",
    ]);
  });
});
