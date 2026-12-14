// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  ALL_TEAM_PROFILES,
  enrichCharacterTeamVariants,
  filterCharacterTeamVariantsByTimeline,
  getCharacterTeamProfile,
} from "../src/lib/character-team-versions";
import {
  CHARACTER_SAGA_VISUALS,
  resolveCharacterSagaVisual,
} from "../src/lib/character-manga-panels";
import { enrichSonGokuVariants } from "../src/lib/character-saga-enrichment";
import { verifiedCharacterVariantImage } from "../src/lib/wiki-image-evidence";
import {
  buildSagaVersionTierlistPool,
  buildTransformationTierlistPool,
} from "../src/lib/character-tierlist-pools";

describe("character multi-era & saga versions with manga illustrations", () => {
  test("Vegeta has Enfant, DBZ, DBS, Daima, and GT timelines with distinct verified manga images", () => {
    const profile = getCharacterTeamProfile(2);
    expect(profile).not.toBeNull();
    expect(profile!.timelines.map((t) => t.slug)).toEqual([
      "vegeta-enfant",
      "vegeta-dbz",
      "vegeta-dbs",
      "vegeta-daima",
      "vegeta-gt",
    ]);

    const variants = enrichCharacterTeamVariants(2, []);
    expect(variants.length).toBeGreaterThanOrEqual(15);

    const images = new Set<string>();
    for (const v of variants) {
      const verified = verifiedCharacterVariantImage(v.image, v.evidence);
      expect(verified).not.toBeNull();
      expect(verified!).toContain("/assets/manga/");
      expect(images.has(verified!)).toBe(false);
      images.add(verified!);
    }

    const enfant = filterCharacterTeamVariantsByTimeline(profile!, variants, "vegeta-enfant");
    expect(enfant.map((v) => v.slug)).toEqual(["vegeta-enfant"]);

    // Vegeta transformations per saga
    expect(resolveCharacterSagaVisual("vegeta-saiyan", 2)?.appearances?.length).toBeGreaterThan(0);
    expect(resolveCharacterSagaVisual("vegeta-cell", 2)?.appearances?.length).toBeGreaterThan(0);
    expect(resolveCharacterSagaVisual("vegeta-buu", 2)?.appearances?.length).toBeGreaterThan(0);
    expect(
      resolveCharacterSagaVisual("vegeta-dbs-moro-granola", 2)?.appearances?.length,
    ).toBeGreaterThan(0);
    expect(resolveCharacterSagaVisual("vegeta-gt-dragons", 2)?.appearances?.length).toBeGreaterThan(
      0,
    );
  });

  test("Covers 40+ multi-era/multi-saga characters with verified unique manga images per character", () => {
    expect(ALL_TEAM_PROFILES.length).toBeGreaterThanOrEqual(45);
    for (const id of [
      2, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 32, 33, 34, 38, 63, 64, 65, 66,
      68, 73, 79, 80, 89, 90, 91, 94, 106, 108, 109, 111, 114, 179, 280, 326, 342, 398, 669, 684,
      853, 923, 926, 975, 996,
    ]) {
      const profile = getCharacterTeamProfile(id);
      expect(profile).not.toBeNull();
      const variants = enrichCharacterTeamVariants(id, []);
      expect(variants.length).toBeGreaterThan(0);
      const charImages = new Set<string>();
      for (const v of variants) {
        const verified = verifiedCharacterVariantImage(v.image, v.evidence);
        expect(verified).not.toBeNull();
        expect(charImages.has(verified!)).toBe(false);
        charImages.add(verified!);
      }
    }
  });

  test("All local transformation appearance assets exist on disk", () => {
    const publicDir = join(import.meta.dir, "..", "public");
    let localCount = 0;
    for (const visual of Object.values(CHARACTER_SAGA_VISUALS)) {
      for (const app of visual.appearances ?? []) {
        if (app.image.startsWith("/")) {
          localCount++;
          expect(existsSync(join(publicDir, app.image))).toBe(true);
        }
      }
    }
    expect(localCount).toBeGreaterThan(20);
  });

  test("Enriches Son Goku supplemental sagas with verified manga panels", () => {
    const gokuVariants = enrichSonGokuVariants([]);
    expect(gokuVariants.length).toBeGreaterThanOrEqual(6);
    for (const v of gokuVariants) {
      expect(verifiedCharacterVariantImage(v.image, v.evidence)).not.toBeNull();
    }
  });

  test("Builds distinct saga-version and saga-transformation tierlist pools", () => {
    const sagaPool = buildSagaVersionTierlistPool(220);
    expect(sagaPool.length).toBeGreaterThanOrEqual(100);
    expect(sagaPool.some((item) => item.id === "saga:vegeta-enfant")).toBe(true);
    expect(sagaPool.some((item) => item.id === "saga:vegeta-freezer")).toBe(true);
    expect(sagaPool.some((item) => item.id === "saga:goku-freezer")).toBe(true);
    expect(new Set(sagaPool.map((item) => item.id)).size).toBe(sagaPool.length);

    const formPool = buildTransformationTierlistPool(160);
    expect(formPool.length).toBeGreaterThanOrEqual(45);
    expect(formPool.some((item) => /Majin Vegeta/i.test(item.label))).toBe(true);
    expect(formPool.some((item) => /Ultra Ego/i.test(item.label))).toBe(true);
    expect(formPool.some((item) => /Gohan Beast/i.test(item.label))).toBe(true);
    expect(formPool.some((item) => /Orange Piccolo/i.test(item.label))).toBe(true);
    expect(new Set(formPool.map((item) => item.id)).size).toBe(formPool.length);
  });
});
