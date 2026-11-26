import { describe, expect, test } from "bun:test";
import {
  classifyTransformation,
  formatTransformationDisplayName,
  getTransformationSupplement,
} from "../src/lib/transformations-lore";
import { getRaceLoreMeta } from "../src/lib/races-lore";

describe("transformations-lore", () => {
  test("normalizes legacy uppercase or typoed transformation names", () => {
    expect(formatTransformationDisplayName("SUPER SAIYAN ROSé")).toBe("Super Saiyan Rosé");
    expect(formatTransformationDisplayName("FORME Géante")).toBe("Forme Géante & Rapetissée");
    expect(formatTransformationDisplayName("NAMEK AU YEUX ROUGE")).toBe("Namek aux Yeux Rouges");
  });

  test("classifies canon, supervised, anime filler and non-canon forms accurately", () => {
    expect(classifyTransformation("Super Saiyan").canon).toBe("canon");
    expect(classifyTransformation("Super Saiyan Blue").canon).toBe("supervised");
    expect(classifyTransformation("Water Vegeta").canon).toBe("anime_filler");
    expect(classifyTransformation("Super Saiyan 4").canon).toBe("non_canon");
    expect(classifyTransformation("FORME Géante").family).toBe("size_shape");
  });

  test("includes Super Saiyan Grades 1-4 and combinations directly in the parent sheet", () => {
    const ssj = getTransformationSupplement("Super Saiyan");
    expect(ssj).not.toBeNull();
    const tags = ssj!.items.map((i) => i.tag);
    expect(tags).toContain("Grade 1");
    expect(tags).toContain("Grade 2");
    expect(tags).toContain("Grade 3");
    expect(tags).toContain("Grade 4");
    expect(tags).toContain("Combinaison");
  });

  test("includes the shrunk 1/100th form inside Forme Géante", () => {
    const giant = getTransformationSupplement("FORME Géante");
    expect(giant).not.toBeNull();
    const shrunk = giant!.items.find((i) => i.tag === "Rétrécissement");
    expect(shrunk).toBeDefined();
    expect(shrunk!.multiplier).toContain("1/100e");
    expect(shrunk!.users).toEqual(["Goku", "Vegeta"]);
  });
});

describe("races-lore", () => {
  test("provides biological traits and related transformations for core races", () => {
    const saiyan = getRaceLoreMeta("saiyan");
    expect(saiyan.category).toBe("mortal");
    expect(saiyan.traits.length).toBeGreaterThan(0);
    expect(saiyan.relatedTransformations?.some((t) => t.slug === "super-saiyan-1")).toBe(true);

    const namek = getRaceLoreMeta("namekian");
    expect(namek.traits).toContain("Régénération");
    expect(namek.traits).toContain("Gigantification");
  });
});
