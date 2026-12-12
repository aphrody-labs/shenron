import { describe, expect, test } from "bun:test";
import type { TierlistItem } from "@/db/schema";
import {
  TIERLIST_FILTER_ALL,
  extractAffiliationsFromText,
  extractPoolFacets,
  filterAndSortPool,
  normalizeAffiliationLabel,
  normalizeRaceLabel,
  normalizeSeriesLabel,
  resolveAllCharacterAffiliations,
  resolveCharacterCanonStatus,
  resolveCharacterRaceBadge,
} from "@/lib/tierlist-filter";
import { computeFicheCompletenessPct } from "@/lib/character-richesse";
import { computeBattleRecord } from "@/lib/character-battle-record";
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
    affiliation: "Guerriers Z",
    affiliations: [
      "Guerriers Z",
      "Famille Son",
      "École de la Tortue (Kame-Sen)",
      "Clan Saiyan",
      "Patrouille Galactique",
      "Équipe Univers 7",
    ],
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
    affiliations: ["Clan du Froid (Freezer)", "Armée de Freezer", "Équipe Univers 7"],
  },
  {
    id: "char:3",
    label: "Piccolo",
    nameJa: "ピッコロ",
    image: null,
    category: "Nameks",
    sagas: ["Saga Saiyan", "Saga Namek"],
    series: ["Dragon Ball", "Dragon Ball Z"],
    affiliation: "Guerriers Z",
    affiliations: ["Guerriers Z", "Peuple Namek", "Équipe Univers 7"],
  },
  {
    id: "char:4",
    label: "C-18",
    nameJa: "人造人間18号",
    image: "./assets/c18.png",
    category: "Androïdes",
    sagas: ["Saga Cyborgs & Cell"],
    series: ["Dragon Ball Z"],
    affiliation: "Guerriers Z",
    affiliations: ["Guerriers Z", "Armée du Ruban Rouge", "Équipe Univers 7"],
  },
];

describe("tierlist-filter", () => {
  test("extractPoolFacets counts races, series, sagas, and multi-affiliations", () => {
    const facets = extractPoolFacets(SAMPLE_POOL);
    expect(facets.races.map((r) => r.value)).toContain("Saiyans");
    expect(facets.series.map((s) => s.value)).toEqual([
      "Dragon Ball",
      "Dragon Ball Z",
      "Dragon Ball Super",
    ]);
    expect(facets.sagas.find((s) => s.value === "Saga Namek")?.count).toBe(3);
    expect(facets.affiliations.find((a) => a.value === "Guerriers Z")?.count).toBe(3);
    expect(facets.affiliations.find((a) => a.value === "Équipe Univers 7")?.count).toBe(4);
    expect(facets.affiliations.find((a) => a.value === "Patrouille Galactique")?.count).toBe(1);
  });

  test("filterAndSortPool supports multi-affiliation AND/OR filtering plus saga/search/sort", () => {
    const bySaga = filterAndSortPool(SAMPLE_POOL, {
      search: "",
      race: TIERLIST_FILTER_ALL,
      saga: "Saga Namek",
      series: TIERLIST_FILTER_ALL,
      affiliations: [],
      sort: "canonical",
    });
    expect(bySaga.map((i) => i.id)).toEqual(["char:1", "char:2", "char:3"]);

    // Mode ET (toutes cochées) : Guerriers Z + Patrouille Galactique → Goku uniquement
    const multiAnd = filterAndSortPool(SAMPLE_POOL, {
      search: "",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: TIERLIST_FILTER_ALL,
      affiliations: ["Guerriers Z", "Patrouille Galactique"],
      affiliationMatchMode: "all",
      sort: "canonical",
    });
    expect(multiAnd.map((i) => i.id)).toEqual(["char:1"]);

    // Mode OU (au moins une cochée) : Armée de Freezer OU Peuple Namek → Freezer + Piccolo
    const multiOr = filterAndSortPool(SAMPLE_POOL, {
      search: "",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: TIERLIST_FILTER_ALL,
      affiliations: ["Armée de Freezer", "Peuple Namek"],
      affiliationMatchMode: "any",
      sort: "canonical",
    });
    expect(multiOr.map((i) => i.id)).toEqual(["char:2", "char:3"]);

    const byAccentlessSearch = filterAndSortPool(SAMPLE_POOL, {
      search: "goku",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: TIERLIST_FILTER_ALL,
      affiliations: [],
      sort: "canonical",
    });
    expect(byAccentlessSearch.map((i) => i.id)).toEqual(["char:1"]);

    const byJapaneseSearch = filterAndSortPool(SAMPLE_POOL, {
      search: "フリーザ",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: TIERLIST_FILTER_ALL,
      affiliations: [],
      sort: "canonical",
    });
    expect(byJapaneseSearch.map((i) => i.id)).toEqual(["char:2"]);

    const onlyImagesAlpha = filterAndSortPool(SAMPLE_POOL, {
      search: "",
      race: TIERLIST_FILTER_ALL,
      saga: TIERLIST_FILTER_ALL,
      series: "Dragon Ball Z",
      affiliations: [],
      onlyWithImage: true,
      sort: "alpha-asc",
    });
    expect(onlyImagesAlpha.map((i) => i.label)).toEqual(["C-18", "Freezer", "Son Gokû"]);
  });

  test("resolveAllCharacterAffiliations assigns all applicable factions to a character", () => {
    const gokuAffs = resolveAllCharacterAffiliations({
      name: "Son Gokû",
      race: "Saiyan",
      affiliation: "Z Fighter",
      variantAffiliations: ["Patrouille Galactique / Guerriers Z", "Équipe Univers 7"],
      sagas: ["Saga Saiyan", "Saga Moro"],
    });
    expect(gokuAffs).toContain("Guerriers Z");
    expect(gokuAffs).toContain("Clan Saiyan");
    expect(gokuAffs).toContain("Patrouille Galactique");
    expect(gokuAffs).toContain("Équipe Univers 7");
    expect(gokuAffs).toContain("Famille Son");
    expect(gokuAffs).toContain("École de la Tortue (Kame-Sen)");

    const composite = extractAffiliationsFromText("Armée du Red Ribbon → Guerriers Z");
    expect(composite).toEqual(["Guerriers Z", "Armée du Ruban Rouge"]);
  });

  test("normalizers map raw DB labels cleanly without duplicates or garbage", () => {
    expect(normalizeSeriesLabel("dbz")).toBe("Dragon Ball Z");
    expect(normalizeSeriesLabel("daima")).toBe("Dragon Ball Daima");
    expect(normalizeAffiliationLabel("Z Fighter")).toBe("Guerriers Z");
    expect(normalizeAffiliationLabel("Dragon Team")).toBe("Guerriers Z");
    expect(normalizeAffiliationLabel("Army of Frieza")).toBe("Armée de Freezer");
    expect(normalizeAffiliationLabel("Red Ribbon Army")).toBe("Armée du Ruban Rouge");
    expect(normalizeAffiliationLabel("Assistant of Beerus")).toBe("Hiérarchie Divine & Anges");
    expect(normalizeAffiliationLabel("Pride Troopers")).toBe("Univers 11 (Pride Troopers)");
    expect(normalizeAffiliationLabel("Other")).toBeNull();
    expect(normalizeAffiliationLabel("None")).toBeNull();
    expect(normalizeAffiliationLabel("Aucune")).toBeNull();
    expect(normalizeAffiliationLabel("Unknown")).toBeNull();
    expect(normalizeRaceLabel("Terrienne (Guide)")).toBe("Terriens");
    expect(normalizeRaceLabel("Métis Saiyan (1/16 Saiyan)")).toBe("Saiyans");
    expect(normalizeRaceLabel("Humaine modifiée (Cyborg)")).toBe("Androïdes & Cyborgs");
    expect(normalizeRaceLabel("Glind type Kaiô Shin")).toBe("Glinds & Kaïos");
    expect(normalizeRaceLabel("Inconnue")).toBeNull();
    expect(resolveCharacterRaceBadge(null, "Zabon")).toBe("Extraterrestres");
    expect(resolveCharacterRaceBadge("Inconnue", "Ginyu")).toBe("Extraterrestres");
    expect(resolveCharacterRaceBadge(null, "Personnage Mystère XYZ")).toBe("Non établie");
    expect(resolveCharacterCanonStatus({ name: "Son Goku" })).toBe("Canon Manga");
    expect(resolveCharacterCanonStatus({ name: "Beerus" })).toBe("Canon Super & Daima");
    expect(resolveCharacterCanonStatus({ name: "Son Goku (Jump Force)" })).toBe(
      "Dérivé (Films / GT / Jeux)",
    );
    expect(
      computeBattleRecord("Son Goku", [
        { winnerName: "Son Goku" },
        { winnerName: "Son Goku (Ōzaru)" },
        { winnerName: "Match nul (fuite de Yamcha)" },
        { winnerName: "Cell" },
      ]),
    ).toEqual({ total: 4, wins: 2, losses: 1, draws: 1, winRatePct: 67 });
    expect(
      computeFicheCompletenessPct(
        {
          longueurArticle: 2000,
          longueurDescription: 180,
          longueurSections: 400,
          nbSections: 2,
          nbVariantes: 2,
          nbTransformations: 0,
          nbTechniques: 4,
          aNomJa: true,
          aRace: true,
          aKi: false,
          aPlaneteOrigine: true,
          imagePropre: true,
          aDebutEpisode: true,
          aDebutChapitre: true,
        },
        { hasCanonicalRace: true, hasAffiliation: true, hasImage: true, hasNameJa: true },
      ),
    ).toBe(100);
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
