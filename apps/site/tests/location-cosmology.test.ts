// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { DIMENSIONAL_STRATA, resolveLocationStratum } from "../src/lib/location-cosmology";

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
    expect(
      resolveLocationStratum({ slug: "planete-sadala", realm_type: "Univers 6 & 7" }).id,
    ).toBe("other-universe");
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
});
