import { describe, expect, test } from "bun:test";
import type { TierlistItem } from "@/db/schema";
import {
  TIERLIST_FILTER_ALL,
  extractPoolFacets,
  filterAndSortPool,
  normalizeAffiliationLabel,
  normalizeSeriesLabel,
} from "@/lib/tierlist-filter";
import { computeTierlistConsensus } from "@/lib/tierlist-consensus";

const SAMPLE_POOL: TierlistItem[] = [
  {
    id: "char:1",
    label: "Son Gokû",
    nameJa: "孫悟空",
    image: "./assets/goku.png",
    category: "Saiyans",
    sagas: ["Saga Saiyan", "Saga Namek", "Saga Majin Buu"],
    series: ["Dragon Ball", "Dragon Ball Z", "Dragon Ball Super"],
    affiliation: "Z-Fighters",
  },
  {
    id: "char:2",
    label: "Freezer",
    nameJa: "フリーザ",
    image: "./assets/freezer.png",
    category: "Race de Freezer",
    sagas: ["Saga Namek", "Tournoi du Pouvoir"],
    series: ["Dragon Ball Z", "Dragon Ball Super"],
    affiliation: "Armée de Freezer",
  },
  {
    id: "char:3",
    label: "Piccolo",
    nameJa: "ピッコロ",
    image: null,
    category: "Nameks",
    sagas: ["Saga Saiyan", "Saga Namek"],
    series: ["Dragon Ball", "Dragon Ball Z"],
    affiliation: "Z-Fighters",
  },
  {
    id: "char:4",
    label: "C-18",
    nameJa: "人造人間18号",
    image: "./assets/c18.png",
    category: "Androïdes",
    sagas: ["Saga Cyborgs & Cell"],
    series: ["Dragon Ball Z"],
    affiliation: "Armée du Ruban Rouge",
  },
];

describe("tierlist-filter", () => {
  test("extractPoolFacets counts races, series, sagas, and affiliations", () => {
    const facets = extractPoolFacets(SAMPLE_POOL);
    expect(facets.races.map((r) => r.value)).toContain("Saiyans");
    expect(facets.series.map((s) => s.value)).toEqual([
      "Dragon Ball",
      "Dragon Ball Z",
      "Dragon Ball Super",
    ]);
    expect(facets.sagas.find((s) => s.value === "Saga Namek")?.count).toBe(3);
    expect(facets.affiliations.find((a) => a.value === "Z-Fighters")?.count).toBe(2);
  });

  test("filterAndSortPool filters by saga, race, affiliation, image and accent-insensitive search", () => {
    const bySaga = filterAndSortPool(SAMPLE_POOL, {
      search: "",
      race: TIERLIST_FILTER_ALL,
      saga: "Saga Namek",
      series: TIERLIST_FILTER_ALL,
      affiliation: TIERLIST_FILTER_ALL,
      sort: "canonical",
    });
    expect(bySaga.map((i) => i.id)).toEqual(["char:1", "char:2", "char:3"]);

    const byAccentlessSearch = filterAndSortPool(SAMPLE_POOL, {
      search: "goku",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: TIERLIST_FILTER_ALL,
      affiliation: TIERLIST_FILTER_ALL,
      sort: "canonical",
    });
    expect(byAccentlessSearch.map((i) => i.id)).toEqual(["char:1"]);

    const byJapaneseSearch = filterAndSortPool(SAMPLE_POOL, {
      search: "フリーザ",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: TIERLIST_FILTER_ALL,
      affiliation: TIERLIST_FILTER_ALL,
      sort: "canonical",
    });
    expect(byJapaneseSearch.map((i) => i.id)).toEqual(["char:2"]);

    const onlyImagesAlpha = filterAndSortPool(SAMPLE_POOL, {
      search: "",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: "Dragon Ball Z",
      affiliation: TIERLIST_FILTER_ALL,
      onlyWithImage: true,
      sort: "alpha-asc",
    });
    expect(onlyImagesAlpha.map((i) => i.label)).toEqual(["C-18", "Freezer", "Son Gokû"]);
  });

  test("normalizers map raw DB labels cleanly", () => {
    expect(normalizeSeriesLabel("dbz")).toBe("Dragon Ball Z");
    expect(normalizeSeriesLabel("daima")).toBe("Dragon Ball Daima");
    expect(normalizeAffiliationLabel("Z Fighter")).toBe("Z-Fighters");
    expect(normalizeAffiliationLabel("Army of Frieza")).toBe("Armée de Freezer");
  });

  test("computeTierlistConsensus aggregates normalized scores and S-tier shares", () => {
    const res = computeTierlistConsensus([
      {
        tiers: [
          {
            id: "s",
            label: "S",
            color: "#ff5252",
            items: [{ id: "char:1", label: "Goku", image: null }],
          },
          {
            id: "a",
            label: "A",
            color: "#ff9800",
            items: [{ id: "char:2", label: "Freezer", image: null }],
          },
          {
            id: "d",
            label: "D",
            color: "#42a5f5",
            items: [{ id: "char:3", label: "Yamcha", image: null }],
          },
        ],
      },
      {
        tiers: [
          {
            id: "s",
            label: "S",
            color: "#ff5252",
            items: [{ id: "char:1", label: "Goku", image: null }],
          },
          {
            id: "b",
            label: "B",
            color: "#ffd54f",
            items: [{ id: "char:2", label: "Freezer", image: null }],
          },
          {
            id: "d",
            label: "D",
            color: "#42a5f5",
            items: [{ id: "char:3", label: "Yamcha", image: null }],
          },
        ],
      },
    ]);
    expect(res.totalLists).toBe(2);
    expect(res.totalVotes).toBe(6);
    expect(res.topFavorites[0]?.id).toBe("char:1");
    expect(res.topFavorites[0]?.sPercent).toBe(100);
    expect(res.tiers[0]?.items.map((i) => i.id)).toContain("char:1");
    expect(res.tiers[4]?.items.map((i) => i.id)).toContain("char:3");
  });
});
