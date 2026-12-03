// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { createTranslator } from "next-intl";
import fr from "../messages/fr.json";
import en from "../messages/en.json";
import ja from "../messages/ja.json";
import {
  buildLocationScaleBlueprint,
  DIMENSIONAL_STRATA,
  resolveLocationStratum,
  type GpsTranslate,
} from "../src/lib/location-cosmology";

function gpsTranslator(locale: "fr" | "en" | "ja", messages: typeof fr): GpsTranslate {
  const t = createTranslator({
    locale,
    messages,
    namespace: "wiki.locationDetail.gps",
    onError: (error) => {
      throw error;
    },
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}

const tFr = gpsTranslator("fr", fr);

/** One slug per scene, plus unknown slugs that exercise every fallback. */
const SCENE_SAMPLES = [
  { slug: "kame-house", realm_type: "Terre" },
  { slug: "tour-karin", realm_type: "Terre" },
  { slug: "sanctuaire-de-dieu", realm_type: "Terre" },
  { slug: "lieu-inconnu", realm_type: "Terre", planet: null },
  { slug: "monde-des-vivants" },
  { slug: "planete-namek" },
  { slug: "planete-inconnue", realm_type: "Univers 7" },
  { slug: "planete-sadala" },
  { slug: "salle-esprit-temps" },
  { slug: "dead-zone" },
  { slug: "sugoroku-space" },
  { slug: "royaume-des-demons" },
  { slug: "autre-monde" },
  { slug: "palais-enma" },
  { slug: "chemin-du-serpent" },
  { slug: "planete-kaio" },
  { slug: "paradis-et-planete-grand-kaio" },
  { slug: "enfer" },
  { slug: "domaine-kaioshin" },
  { slug: "planete-beerus" },
  { slug: "macrocosme-univers-7" },
  { slug: "palais-zeno" },
  { slug: "monde-du-vide" },
] as const;

describe("location-cosmology dimensional GPS mapping", () => {
  test("Terre et secteurs humains sont au niveau 0 (3D Humains)", () => {
    expect(resolveLocationStratum({ slug: "kame-house", realm_type: "Terre" }).level).toBe(0);
    expect(resolveLocationStratum({ slug: "sanctuaire-de-dieu", realm_type: "Terre" }).level).toBe(
      0,
    );
  });

  test("Planètes de l'Univers 7 sont au niveau 1 et Sadala (Univers 6) au niveau 2", () => {
    expect(resolveLocationStratum({ slug: "planete-namek", realm_type: "Univers 7" }).level).toBe(
      1,
    );
    expect(resolveLocationStratum({ slug: "planete-sadala", realm_type: "Univers 6 & 7" }).id).toBe(
      "other-universe",
    );
  });

  test("Dimensions parallèles, Autre Monde, Kaiōshinkai et Palais de Zeno suivent la hiérarchie", () => {
    const salle = resolveLocationStratum({ slug: "salle-esprit-temps", realm_type: "Dimension" });
    const afterlife = resolveLocationStratum({
      slug: "autre-monde",
      realm_type: "Royaume des Morts",
    });
    const kaioshin = resolveLocationStratum({ slug: "domaine-kaioshin", realm_type: "Divin" });
    const zeno = resolveLocationStratum({ slug: "palais-zeno", realm_type: "Sommet Multiversel" });

    expect(salle.id).toBe("sub-dimensions");
    expect(afterlife.level).toBeGreaterThan(salle.level);
    expect(kaioshin.level).toBeGreaterThan(afterlife.level);
    expect(zeno.level).toBe(DIMENSIONAL_STRATA.length - 1);
  });

  test("Chaque fiche produit une carte focalisée distincte et ses boutons de scale", () => {
    const kame = buildLocationScaleBlueprint({ slug: "kame-house", name: "Kame House" }, tFr);
    const karin = buildLocationScaleBlueprint({ slug: "tour-karin", name: "Tour Karin" }, tFr);
    const salle = buildLocationScaleBlueprint(
      { slug: "salle-esprit-temps", name: "Salle de l'Esprit et du Temps" },
      tFr,
    );
    const afterlife = buildLocationScaleBlueprint(
      { slug: "autre-monde", name: "L'Autre Monde", realm_type: "Royaume des Morts" },
      tFr,
    );

    expect(kame.sceneKind).toBe("terrestrial-island");
    expect(karin.sceneKind).toBe("terrestrial-vertical");
    expect(salle.sceneKind).toBe("pocket-time-chamber");
    expect(afterlife.sceneKind).toBe("afterlife-overview");

    expect(kame.mapTitle).not.toBe(karin.mapTitle);
    expect(afterlife.scaleModes.some((m) => m.id === "afterlife-sobre")).toBe(true);
    expect(afterlife.scaleModes.some((m) => m.id === "afterlife-daizenshuu")).toBe(true);
    expect(afterlife.scaleModes.some((m) => m.id === "afterlife-koyama")).toBe(true);
  });

  test("every scene resolves its texts in every locale", () => {
    for (const [locale, messages] of [
      ["fr", fr],
      ["en", en],
      ["ja", ja],
    ] as const) {
      const t = gpsTranslator(locale, messages as typeof fr);
      for (const sample of SCENE_SAMPLES) {
        const blueprint = buildLocationScaleBlueprint({ ...sample, name: "Lieu" }, t);
        expect(t(`strata.${blueprint.stratum.labelKey}`)).not.toBe("");
        for (const text of [
          blueprint.mapTitle,
          blueprint.scaleBadge,
          blueprint.gravityLabel,
          blueprint.accessLabel,
          blueprint.humanRatioLabel,
          blueprint.sectorCode,
          blueprint.terrainTag,
          ...blueprint.scaleModes.flatMap((m) => [m.label, m.tierTag, m.summary, m.visualCue]),
          ...blueprint.focusZones.flatMap((z) => [
            z.stepLabel,
            z.title,
            z.humanComparison,
            z.detail,
          ]),
          ...blueprint.legendItems.flatMap((l) => [l.label, l.description]),
        ]) {
          expect(text.length).toBeGreaterThan(0);
        }
      }
    }
  });

  test("the French blueprint keeps the reference wording", () => {
    const kame = buildLocationScaleBlueprint({ slug: "kame-house", name: "Kame House" }, tFr);
    expect(kame.mapTitle).toBe("Carte GPS Locale · Kame House");
    expect(kame.scaleModes[0]?.summary).toBe(
      "Kame House à échelle humaine directe : gravité 1 G, temps linéaire et distances en mètres/kilomètres.",
    );
    const fallback = buildLocationScaleBlueprint(
      { slug: "lieu-inconnu", name: "Lieu", planet: "Secteur Est" },
      tFr,
    );
    expect(fallback.terrainTag).toBe("Secteur Est");
  });
});
