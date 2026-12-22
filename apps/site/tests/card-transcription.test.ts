// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import {
  CARD_MODEL_DEFINITIONS,
  detectCardModel,
  hasRichTranscriptionContent,
  parseCardEditorialDescription,
  serializeCardEditorialDescription,
} from "../src/lib/card-transcription";

test("detectCardModel maps every official series line to its authentic card model", () => {
  expect(detectCardModel("DBS Card Game — Fusion World")).toBe("tcg-fusion-world");
  expect(detectCardModel("DBS Card Game — Masters")).toBe("tcg-masters");
  expect(detectCardModel("Dragon Ball Carddass")).toBe("carddass");
  expect(detectCardModel("Dragon Ball Carddass Francais")).toBe("carddass");
  expect(detectCardModel("Dragon Ball Heroes")).toBe("arcade-heroes");
  expect(detectCardModel("Super Dragon Ball Heroes")).toBe("arcade-heroes");
  expect(detectCardModel("Dragon Ball Super Divers")).toBe("arcade-divers");
  expect(detectCardModel("Dragon Ball Seal Wafer (Chousenshi)")).toBe("seal-wafer");
  expect(detectCardModel("Itajaga Dragon Ball")).toBe("itajaga");
  expect(detectCardModel("Lamincards Dragon Ball Super (Diramix)")).toBe("lamincards");
});

test("parseCardEditorialDescription preserves plain legacy descriptions losslessly", () => {
  const parsed = parseCardEditorialDescription(
    "Carte prisme de Son Goku issue de la Part 1 Hondan.",
    "carddass",
  );
  expect(parsed.model).toBe("carddass");
  expect(parsed.summary).toBe("Carte prisme de Son Goku issue de la Part 1 Hondan.");
  expect(parsed.frontOriginal).toBe("");
  expect(parsed.backOriginal).toBe("");
  expect(hasRichTranscriptionContent(parsed)).toBe(true);
});

test("serialize and parse round-trip structured model specs and recto/verso transcriptions", () => {
  const original = {
    model: "tcg-fusion-world" as const,
    summary: "Carte Leader Son Goku du Starter Deck FS01.",
    specs: {
      cardType: "LEADER",
      color: "Red",
      power: "15000",
      traits: "Saiyan / Universe 7",
    },
    frontOriginal:
      "[When Attacking] Draw 1 card.\n[Awaken] When your life is at 4 or less, draw 1 card.",
    frontFrench:
      "[En attaquant] Piochez 1 carte.\n[Éveil] Quand vos points de vie sont à 4 ou moins, piochez 1 carte.",
    backOriginal:
      "[When Attacking] Draw 1 card. Choose up to 1 of your Battle Cards and it gets +5000 power.",
    backFrench:
      "[En attaquant] Piochez 1 carte. Choisissez jusqu'à 1 de vos cartes Combat (+5000 puissance).",
  };
  const serialized = serializeCardEditorialDescription(original);
  expect(serialized).toContain("[Modèle]\ntcg-fusion-world");
  expect(serialized).toContain("[Recto — Original]");
  expect(serialized).toContain("[Verso — Français]");
  expect(serialized).toContain("Type de carte: LEADER");

  const parsed = parseCardEditorialDescription(serialized, "carddass");
  expect(parsed).toEqual(original);
  expect(CARD_MODEL_DEFINITIONS[parsed.model].fields.length).toBeGreaterThanOrEqual(4);
});

test("serializeCardEditorialDescription returns empty string when all fields are empty", () => {
  const serialized = serializeCardEditorialDescription({
    model: "seal-wafer",
    summary: "   ",
    specs: { finish: "  " },
    frontOriginal: "",
    frontFrench: "",
    backOriginal: "",
    backFrench: "",
  });
  expect(serialized).toBe("");
});
