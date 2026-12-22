// SPDX-License-Identifier: Apache-2.0

export type CardModelKind =
  | "carddass"
  | "tcg-fusion-world"
  | "tcg-masters"
  | "arcade-heroes"
  | "arcade-divers"
  | "seal-wafer"
  | "itajaga"
  | "lamincards";

export type CardModelFieldDef = {
  key: string;
  labelFr: string;
  placeholderFr: string;
};

export type CardModelDefinition = {
  id: CardModelKind;
  labelFr: string;
  formatLabelFr: string;
  frontHintFr: string;
  backHintFr: string;
  fields: readonly CardModelFieldDef[];
};

export const CARD_MODEL_DEFINITIONS: Record<CardModelKind, CardModelDefinition> = {
  carddass: {
    id: "carddass",
    labelFr: "Bandai Carddass (Hondan / FR)",
    formatLabelFr: "Carte 59 × 86 mm",
    frontHintFr: "Titre imprimé, réplique, DP / BP, niveau ou mention Prisme au recto.",
    backHintFr:
      "Texte narratif de la scène, numéro de collection, résumé et mentions Bandai au verso.",
    fields: [
      {
        key: "cardType",
        labelFr: "Finition / Type",
        placeholderFr: "Prisme, Double Prisme, Normale…",
      },
      {
        key: "powerLevel",
        labelFr: "Puissance (DP / BP)",
        placeholderFr: "Ex. BP 500 000 ou Niveau 6",
      },
      {
        key: "sceneArc",
        labelFr: "Arc / Scène",
        placeholderFr: "Ex. Arc Namek, Tenkaichi Budokai…",
      },
      {
        key: "copyright",
        labelFr: "Mention d’édition",
        placeholderFr: "Ex. © Bird Studio / Shueisha · Bandai 1988",
      },
    ],
  },
  "tcg-fusion-world": {
    id: "tcg-fusion-world",
    labelFr: "DBS Card Game — Fusion World",
    formatLabelFr: "Carte TCG 63 × 88 mm",
    frontHintFr:
      "Nom, type (Leader/Battle/Extra), coût, puissance, combo, traits et texte d’effet au recto.",
    backHintFr:
      "Face éveillée (Awaken) pour les cartes Leader (puissance et effet), ou dos standard Fusion World.",
    fields: [
      { key: "cardType", labelFr: "Type de carte", placeholderFr: "LEADER, BATTLE, EXTRA" },
      { key: "color", labelFr: "Couleur", placeholderFr: "Red, Blue, Green, Yellow, Black" },
      { key: "cost", labelFr: "Coût", placeholderFr: "Ex. 4 (RR)" },
      { key: "power", labelFr: "Puissance", placeholderFr: "Ex. 25000" },
      { key: "comboPower", labelFr: "Combo", placeholderFr: "Ex. 5000 / 10000" },
      { key: "traits", labelFr: "Traits spéciaux", placeholderFr: "Ex. Saiyan / Universe 7" },
    ],
  },
  "tcg-masters": {
    id: "tcg-masters",
    labelFr: "DBS Card Game — Masters",
    formatLabelFr: "Carte TCG 63 × 88 mm",
    frontHintFr:
      "Type, couleur, coût, puissance, combo, traits, ère et compétences (Auto, Permanent, Activate) au recto.",
    backHintFr:
      "Face éveillée (Awakened Side) pour les cartes Leader, ou dos officiel DBS Card Game Masters.",
    fields: [
      { key: "cardType", labelFr: "Type de carte", placeholderFr: "LEADER, BATTLE, EXTRA, UNISON" },
      { key: "color", labelFr: "Couleur", placeholderFr: "Red, Blue, Green, Yellow, Black" },
      { key: "cost", labelFr: "Coût d’énergie", placeholderFr: "Ex. 3 (BB)" },
      { key: "power", labelFr: "Puissance", placeholderFr: "Ex. 20000" },
      { key: "comboPower", labelFr: "Combo", placeholderFr: "Ex. 0 + 5000" },
      { key: "traits", labelFr: "Traits / Ère", placeholderFr: "Ex. Saiyan · Galactic Battle" },
    ],
  },
  "arcade-heroes": {
    id: "arcade-heroes",
    labelFr: "Dragon Ball Heroes / SDBH",
    formatLabelFr: "Carte arcade 59 × 86 mm",
    frontHintFr:
      "Nom, type de combat (HR/EL/BS), HP, Power, Guard, attaque spéciale et illustration au recto.",
    backHintFr:
      "Texte complet d’Abilité (アビリティ), CAA/TAA, Ultimate Unit et code de borne au verso.",
    fields: [
      {
        key: "battleType",
        labelFr: "Type de combat",
        placeholderFr: "HR (Hero), EL (Elite), BS (Berserker)",
      },
      { key: "hp", labelFr: "HP", placeholderFr: "Ex. 3200" },
      { key: "power", labelFr: "Power", placeholderFr: "Ex. 6500" },
      { key: "guard", labelFr: "Guard", placeholderFr: "Ex. 2000" },
      {
        key: "specialMove",
        labelFr: "Attaque spéciale (必殺技)",
        placeholderFr: "Ex. Kamehameha (Coût 6)",
      },
      {
        key: "cardAction",
        labelFr: "Action CAA / TAA",
        placeholderFr: "Ex. Double Attack, Lock-On…",
      },
    ],
  },
  "arcade-divers": {
    id: "arcade-divers",
    labelFr: "Dragon Ball Super Divers",
    formatLabelFr: "Carte arcade 59 × 86 mm",
    frontHintFr: "Nom, type (Impact/Rush/Boost), HP, Power, Guard, rareté et visuel au recto.",
    backHintFr:
      "Attaque spéciale (必殺技), compétence (スキル), Action Skill et données verso officielles.",
    fields: [
      { key: "battleType", labelFr: "Type de combat", placeholderFr: "Impact, Rush, Boost" },
      { key: "hp", labelFr: "HP", placeholderFr: "Ex. 3400" },
      { key: "power", labelFr: "Power", placeholderFr: "Ex. 5800" },
      { key: "guard", labelFr: "Guard", placeholderFr: "Ex. 1500" },
      { key: "specialMove", labelFr: "Attaque spéciale (必殺技)", placeholderFr: "Ex. Genkidama" },
      {
        key: "actionSkill",
        labelFr: "Compétence / Action Skill",
        placeholderFr: "Ex. Rush Attack…",
      },
    ],
  },
  "seal-wafer": {
    id: "seal-wafer",
    labelFr: "Dragon Ball Seal Wafer (Chousenshi)",
    formatLabelFr: "Sticker carré 52 × 52 mm (1:1)",
    frontHintFr:
      "Nom du personnage, rareté (N/R/SR/GR/SGR/UGR/SEC/DR), finition holographique/gaufrée au recto.",
    backHintFr:
      "Texte biographique / citation du personnage, numéro Chousenshi et mentions Bandai Shokugan au verso.",
    fields: [
      {
        key: "finish",
        labelFr: "Finition du sticker",
        placeholderFr: "Holographique, Gaufré or, Métal…",
      },
      {
        key: "characterForm",
        labelFr: "Personnage / Transformation",
        placeholderFr: "Ex. Son Goku Super Saiyan Blue",
      },
      { key: "waferNumber", labelFr: "Code sticker", placeholderFr: "Ex. 超10-29 SEC" },
      { key: "quote", labelFr: "Citation imprimée", placeholderFr: "Réplique au verso du sticker" },
    ],
  },
  itajaga: {
    id: "itajaga",
    labelFr: "Itajaga Dragon Ball",
    formatLabelFr: "Carte métallisée 59 × 86 mm",
    frontHintFr:
      "Illustration originale / scène clé, rareté (N/R/SR/SSR/CR/SEC) et personnage au recto.",
    backHintFr:
      "Description de la scène, citations du manga/anime et numéro de volume Itajaga au verso.",
    fields: [
      {
        key: "finish",
        labelFr: "Finition",
        placeholderFr: "Métallisée, Concept Rare (CR), Secret (SEC)…",
      },
      { key: "characterForm", labelFr: "Personnage(s)", placeholderFr: "Ex. Son Gohan Beast" },
      {
        key: "sceneArc",
        labelFr: "Arc / Film représenté",
        placeholderFr: "Ex. Dragon Ball Super: Super Hero",
      },
      { key: "volumeCode", labelFr: "Numéro de volume", placeholderFr: "Ex. Vol.1 — 1-01" },
    ],
  },
  lamincards: {
    id: "lamincards",
    labelFr: "Lamincards Dragon Ball Super (Diramix)",
    formatLabelFr: "Carte PVC transparente / Métal",
    frontHintFr:
      "Personnage, catégorie (Standard / Limited Metal Edition) et valeurs d’attaque/défense/puissance au recto.",
    backHintFr: "Fiche biographique ou récapitulatif au verso, numéro sur 162 et mentions Diramix.",
    fields: [
      {
        key: "category",
        labelFr: "Catégorie",
        placeholderFr: "Standard PVC, Limited Metal Edition…",
      },
      { key: "attack", labelFr: "Attaque", placeholderFr: "Ex. 95" },
      { key: "defense", labelFr: "Défense", placeholderFr: "Ex. 90" },
      { key: "ultraPower", labelFr: "Ultra Power", placeholderFr: "Ex. 98" },
    ],
  },
};

export const ALL_CARD_MODELS: readonly CardModelKind[] = [
  "carddass",
  "tcg-fusion-world",
  "tcg-masters",
  "arcade-heroes",
  "arcade-divers",
  "seal-wafer",
  "itajaga",
  "lamincards",
];

export function detectCardModel(seriesName: string | null | undefined): CardModelKind {
  const s = (seriesName ?? "").toLowerCase();
  if (s.includes("fusion world")) return "tcg-fusion-world";
  if (s.includes("masters")) return "tcg-masters";
  if (s.includes("divers")) return "arcade-divers";
  if (s.includes("heroes")) return "arcade-heroes";
  if (s.includes("wafer")) return "seal-wafer";
  if (s.includes("itajaga")) return "itajaga";
  if (s.includes("lamincard") || s.includes("diramix")) return "lamincards";
  return "carddass";
}

export type CardEditorialTranscription = {
  model: CardModelKind;
  summary: string;
  specs: Record<string, string>;
  frontOriginal: string;
  frontFrench: string;
  backOriginal: string;
  backFrench: string;
};

const SECTION_HEADER_RE =
  /^\[(Modèle|Résumé|Caractéristiques|Recto — Original|Recto — Français|Verso — Original|Verso — Français)\]$/;

function isValidModelKind(value: string): value is CardModelKind {
  return Object.prototype.hasOwnProperty.call(CARD_MODEL_DEFINITIONS, value);
}

/**
 * Parses a card's `description` text into structured editorial fields.
 * Plain legacy descriptions without section markers are preserved losslessly in `summary`.
 */
export function parseCardEditorialDescription(
  raw: string | null | undefined,
  fallbackModel: CardModelKind,
): CardEditorialTranscription {
  const empty: CardEditorialTranscription = {
    model: fallbackModel,
    summary: "",
    specs: {},
    frontOriginal: "",
    frontFrench: "",
    backOriginal: "",
    backFrench: "",
  };
  const text = (raw ?? "").replace(/\r\n/g, "\n").trim();
  if (!text) return empty;

  const lines = text.split("\n");
  const hasMarkers = lines.some((line) => SECTION_HEADER_RE.test(line.trim()));
  if (!hasMarkers) {
    return { ...empty, summary: text };
  }

  let currentSection: string | null = null;
  const buffers: Record<string, string[]> = {};

  for (const line of lines) {
    const match = SECTION_HEADER_RE.exec(line.trim());
    if (match?.[1]) {
      currentSection = match[1];
      if (!buffers[currentSection]) buffers[currentSection] = [];
      continue;
    }
    if (currentSection) {
      buffers[currentSection]!.push(line);
    } else if (line.trim()) {
      if (!buffers["Résumé"]) buffers["Résumé"] = [];
      buffers["Résumé"]!.push(line);
    }
  }

  const rawModel = (buffers["Modèle"] ?? []).join("\n").trim();
  const model: CardModelKind = isValidModelKind(rawModel) ? rawModel : fallbackModel;
  const specs: Record<string, string> = {};
  const def = CARD_MODEL_DEFINITIONS[model];
  const labelToKey = new Map(def.fields.map((f) => [f.labelFr.toLowerCase(), f.key]));

  for (const specLine of buffers["Caractéristiques"] ?? []) {
    const idx = specLine.indexOf(":");
    if (idx <= 0) continue;
    const rawKey = specLine.slice(0, idx).trim();
    const val = specLine.slice(idx + 1).trim();
    if (!rawKey || !val) continue;
    const resolvedKey = labelToKey.get(rawKey.toLowerCase()) ?? rawKey;
    specs[resolvedKey] = val;
  }

  return {
    model,
    summary: (buffers["Résumé"] ?? []).join("\n").trim(),
    specs,
    frontOriginal: (buffers["Recto — Original"] ?? []).join("\n").trim(),
    frontFrench: (buffers["Recto — Français"] ?? []).join("\n").trim(),
    backOriginal: (buffers["Verso — Original"] ?? []).join("\n").trim(),
    backFrench: (buffers["Verso — Français"] ?? []).join("\n").trim(),
  };
}

/**
 * Serializes structured card transcription fields into a clean, human-readable text block
 * stored in `CardCatalogCard.description`. Returns empty string if no content is filled.
 */
export function serializeCardEditorialDescription(doc: CardEditorialTranscription): string {
  const def = CARD_MODEL_DEFINITIONS[doc.model] ?? CARD_MODEL_DEFINITIONS.carddass;
  const specEntries = Object.entries(doc.specs)
    .map(([k, v]) => [k.trim(), v.trim()] as const)
    .filter(([k, v]) => k.length > 0 && v.length > 0);
  const summary = doc.summary.trim();
  const frontOriginal = doc.frontOriginal.trim();
  const frontFrench = doc.frontFrench.trim();
  const backOriginal = doc.backOriginal.trim();
  const backFrench = doc.backFrench.trim();

  if (
    !summary &&
    specEntries.length === 0 &&
    !frontOriginal &&
    !frontFrench &&
    !backOriginal &&
    !backFrench
  ) {
    return "";
  }

  const keyToLabel = new Map(def.fields.map((f) => [f.key, f.labelFr]));
  const sections: string[] = [`[Modèle]\n${doc.model}`];
  if (summary) sections.push(`[Résumé]\n${summary}`);
  if (specEntries.length > 0) {
    const lines = specEntries.map(([k, v]) => `${keyToLabel.get(k) ?? k}: ${v}`);
    sections.push(`[Caractéristiques]\n${lines.join("\n")}`);
  }
  if (frontOriginal) sections.push(`[Recto — Original]\n${frontOriginal}`);
  if (frontFrench) sections.push(`[Recto — Français]\n${frontFrench}`);
  if (backOriginal) sections.push(`[Verso — Original]\n${backOriginal}`);
  if (backFrench) sections.push(`[Verso — Français]\n${backFrench}`);

  return sections.join("\n\n");
}

export function hasRichTranscriptionContent(doc: CardEditorialTranscription): boolean {
  return Boolean(
    doc.summary.trim() ||
    Object.values(doc.specs).some((v) => v.trim().length > 0) ||
    doc.frontOriginal.trim() ||
    doc.frontFrench.trim() ||
    doc.backOriginal.trim() ||
    doc.backFrench.trim(),
  );
}
