// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  SEG_CATEGORY_LABELS,
  TECHNIQUE_DOSSIER_PROFILES,
  buildTechniqueSearchTerms,
  extractDatabookTechniqueExcerpts,
  resolveTechniqueDossierProfile,
} from "@/lib/technique-citations";

describe("technique-citations: curated dossiers", () => {
  test("every curated profile has databook and anime/canon citations with Japanese quotes and sources", () => {
    expect(TECHNIQUE_DOSSIER_PROFILES.length).toBeGreaterThanOrEqual(24);

    const seenKeys = new Set<string>();
    for (const profile of TECHNIQUE_DOSSIER_PROFILES) {
      expect(profile.slugs.length).toBeGreaterThan(0);
      expect(profile.jaHeadwords.length).toBeGreaterThan(0);
      expect(profile.mechanics.length).toBeGreaterThan(40);
      expect(profile.execution.length).toBeGreaterThan(30);
      expect(profile.strengthsAndLimits.length).toBeGreaterThan(30);

      const hasDatabook = profile.citations.some((c) => c.tier === "databook");
      const hasAnimeOrCanon = profile.citations.some(
        (c) => c.tier === "anime" || c.tier === "supervised" || c.tier === "canon",
      );
      expect(hasDatabook).toBe(true);
      expect(hasAnimeOrCanon).toBe(true);

      if (profile.segCategory) {
        expect(SEG_CATEGORY_LABELS[profile.segCategory]).toBeTruthy();
      }
      if (profile.evolutionTimeline) {
        for (const step of profile.evolutionTimeline) {
          expect(step.era.length).toBeGreaterThan(2);
          expect(step.title.length).toBeGreaterThan(3);
          expect(step.detail.length).toBeGreaterThan(10);
          expect(step.sourceLabel.length).toBeGreaterThan(3);
        }
      }
      if (profile.knownCounters) {
        for (const counter of profile.knownCounters) {
          expect(counter.counterName.length).toBeGreaterThan(3);
          expect(counter.howItWorks.length).toBeGreaterThan(10);
          expect(counter.sourceLabel.length).toBeGreaterThan(3);
        }
      }

      for (const c of profile.citations) {
        expect(seenKeys.has(c.key)).toBe(false);
        seenKeys.add(c.key);
        expect(c.quoteJa.trim().length).toBeGreaterThan(5);
        expect(c.translationFr.trim().length).toBeGreaterThan(10);
        expect(c.sourceLabel.trim().length).toBeGreaterThan(5);
        if (c.sourceHref) {
          expect(c.sourceHref.startsWith("/wiki/")).toBe(true);
        }
      }
    }
  });

  test("resolves profiles by id, canonical slug, Japanese headword, or folded name", () => {
    const byId = resolveTechniqueDossierProfile({
      id: 114,
      slug: "autre-slug",
      name: "Kamehameha",
      nameJa: null,
    });
    expect(byId?.jaHeadwords).toContain("かめはめ波");

    const bySlug = resolveTechniqueDossierProfile({
      id: 99999,
      slug: "final-flash",
      name: "Final Flash",
    });
    expect(bySlug?.jaHeadwords).toContain("ファイナルフラッシュ");

    const byJa = resolveTechniqueDossierProfile({
      id: 99999,
      slug: "custom-slug",
      name: "Custom",
      nameJa: "魔貫光殺砲",
    });
    expect(byJa?.slugs).toContain("makankosappo");

    const unknown = resolveTechniqueDossierProfile({
      id: 99998,
      slug: "attaque-inconnue-xv2",
      name: "Attaque inconnue XV2",
      nameJa: null,
    });
    expect(unknown).toBeNull();
  });

  test("builds deduplicated search terms prioritizing Japanese headwords", () => {
    const profile = resolveTechniqueDossierProfile({
      id: 128,
      slug: "genkidama",
      name: "Genkidama",
      nameJa: "元気玉",
    });
    const terms = buildTechniqueSearchTerms(
      { name: "Genkidama", nameJa: "元気玉", nameRomaji: "Genkidama" },
      profile,
    );
    expect(terms[0]).toBe("元気玉");
    expect(terms).toContain("Genkidama");
    expect(new Set(terms.map((t) => t.toLowerCase())).size).toBe(terms.length);
  });
});

describe("technique-citations: databook plate excerpt extractor", () => {
  test("extracts bilingual Japanese + French columns from Daizenshuu 7 markdown table", () => {
    const plateText = [
      "### 【か】 — [Ka] (suite : かめはめ波)",
      "",
      "| 日本語 (Transcription) | Français (Traduction) |",
      "| --- | --- |",
      "| **かめはめ波** 【初】其之十四 【系】気功 【特】亀仙人が編み出した気功技。気を一か所に凝縮させて放つ技である。 | **Kamehameha** [初] Chapitre 14 [系] Kikoha [特] Technique de ki mise au point par Tortue Géniale consistant à concentrer son ki en un point avant de le projeter. |",
      "| **別の技** 【特】無関係な説明。 | **Autre technique** [特] Explication sans rapport. |",
    ].join("\n");

    const excerpt = extractDatabookTechniqueExcerpts({
      databookId: 4,
      databookTitle: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
      databookCategory: "Daizenshuu",
      pageNumber: 127,
      verified: true,
      image: "./assets/wiki/databooks/d7-p127.jpg",
      text: plateText,
      textFr: null,
      terms: ["かめはめ波", "Kamehameha"],
    });

    expect(excerpt).not.toBeNull();
    expect(excerpt!.isDictionary).toBe(true);
    expect(excerpt!.verified).toBe(true);
    expect(excerpt!.image).toBe("./assets/wiki/databooks/d7-p127.jpg");
    expect(excerpt!.href).toBe("/wiki/databooks/4#planche-127");
    expect(excerpt!.quoteJa).toContain("亀仙人が編み出した気功技");
    expect(excerpt!.translationFr).toContain("Technique de ki mise au point par Tortue Géniale");
  });

  test("extracts section under matching heading in Chozenshu 4 and stops at next heading", () => {
    const plateText = [
      "## 気功砲 — Kikoho",
      "| 日本語 (Transcription) | Français (Traduction) |",
      "| --- | --- |",
      "| 初133 系 気功 人 天津飯 | 1re app. : ch. 133 — Cat. : Kikoha — Util. : Tenshinhan |",
      "| 特 鶴仙流の奥義。気合いを一点に集中し、全身の気を放出させる。 | Car. : Arcane suprême de l'École de la Grue. Il concentre son kiai en un point et libère tout le ki de son corps. |",
      "## 別の見出し — Autre section",
      "| 無関係な行 | Ligne sans rapport |",
    ].join("\n");

    const excerpt = extractDatabookTechniqueExcerpts({
      databookId: 19,
      databookTitle: "Dragon Ball Chōzenshū 4",
      databookCategory: "Chōzenshū",
      pageNumber: 145,
      verified: true,
      text: plateText,
      terms: ["気功砲", "Kikoho"],
    });

    expect(excerpt).not.toBeNull();
    expect(excerpt!.heading).toBe("気功砲 — Kikoho");
    expect(excerpt!.quoteJa).toContain("鶴仙流の奥義");
    expect(excerpt!.quoteJa).not.toContain("無関係な行");
    expect(excerpt!.translationFr).toContain("Arcane suprême de l'École de la Grue");
  });

  test("falls back cleanly to plain text + text_fr on non-table databook plates", () => {
    const excerpt = extractDatabookTechniqueExcerpts({
      databookId: 12,
      databookTitle: "Daizenshuu 6: Movies & TV Specials",
      databookCategory: "Daizenshuu",
      pageNumber: 124,
      verified: false,
      text: "ブロリーとの最終決戦では、悟空・悟飯・悟天の親子3人によるかめはめ波が炸裂した。",
      textFr: "Lors du combat final contre Broly, le Kamehameha familial Père-Fils explose.",
      terms: ["かめはめ波", "Kamehameha"],
    });

    expect(excerpt).not.toBeNull();
    expect(excerpt!.isDictionary).toBe(false);
    expect(excerpt!.quoteJa).toContain("かめはめ波");
    expect(excerpt!.translationFr).toContain("Kamehameha familial");
  });
});
