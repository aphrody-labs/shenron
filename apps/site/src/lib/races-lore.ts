// SPDX-License-Identifier: Apache-2.0
/**
 * Biological traits, categories and related transformations for `/wiki/races`.
 *
 * Pure & client-safe: no database or server imports.
 */

export type RaceCategory = "mortal" | "divine" | "demon_dragon";

export interface RaceLoreMeta {
  category: RaceCategory;
  categoryLabel: string;
  traits: string[];
  relatedTransformations?: Array<{ label: string; slug?: string }>;
}

export const RACE_CATEGORY_LABELS: Record<RaceCategory, string> = {
  mortal: "Mortels & Guerriers",
  divine: "Divinités & Hiérarchie",
  demon_dragon: "Démons & Dragons",
};

const RACE_META: Record<string, RaceLoreMeta> = {
  saiyan: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Queue & Ōzaru (×10)", "Zenkai Power", "Éveil Super Saiyan", "Cellules S"],
    relatedTransformations: [
      { label: "Ōzaru (Grand Singe)" },
      { label: "Super Saiyan", slug: "super-saiyan-1" },
      { label: "Super Saiyan 2", slug: "super-saiyan-2-2" },
      { label: "Super Saiyan 3", slug: "super-saiyan-3-3" },
      { label: "Super Saiyan God", slug: "super-saiyan-god-5" },
      { label: "Super Saiyan Blue", slug: "super-saiyan-blue-6" },
    ],
  },
  human: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Maîtrise du Ki", "Arts martiaux terrestres", "Hybridation Saiyan"],
    relatedTransformations: [{ label: "Max Power (Tortue Géniale)" }],
  },
  namekian: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Régénération", "Création de Dragon Balls", "Fusion Namek", "Gigantification"],
    relatedTransformations: [{ label: "Forme Géante (Kyōdaika)" }, { label: "Orange Piccolo" }],
  },
  "frieza-race": {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Survie dans le vide spatial", "Formes de réduction", "Potentiel latent"],
    relatedTransformations: [
      { label: "Forme Finale / 100 %" },
      { label: "Golden Freezer" },
      { label: "Black Freezer" },
    ],
  },
  android: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Énergie infinie (modèles C-17/C-18)", "Ki indétectable", "Bio-ingénierie"],
    relatedTransformations: [{ label: "Absorption (Cell)" }],
  },
  majin: {
    category: "demon_dragon",
    categoryLabel: "Démons & Dragons",
    traits: ["Régénération cellulaire extrême", "Absorption", "Métamorphose"],
    relatedTransformations: [{ label: "Transformation par absorption" }],
  },
  "god-of-destruction": {
    category: "divine",
    categoryLabel: "Divinités & Hiérarchie",
    traits: ["Ki Divin", "Énergie de Destruction (Hakai)", "Lien vital avec le Kaïōshin"],
    relatedTransformations: [{ label: "Ultra Ego" }],
  },
  angel: {
    category: "divine",
    categoryLabel: "Divinités & Hiérarchie",
    traits: ["Ultra Instinct naturel", "Manipulation temporelle", "Neutralité cosmique"],
    relatedTransformations: [{ label: "Ultra Instinct" }],
  },
  kaioshin: {
    category: "divine",
    categoryLabel: "Divinités & Hiérarchie",
    traits: ["Peuple Glind (Arbres Kaijū)", "Création de planètes & vie", "Potara"],
  },
  kaio: {
    category: "divine",
    categoryLabel: "Divinités & Hiérarchie",
    traits: ["Peuple Glind", "Supervision des quadrants", "Techniques divines (Kaiōken)"],
  },
  dieu: {
    category: "divine",
    categoryLabel: "Divinités & Hiérarchie",
    traits: ["Gardien planétaire", "Observation du monde mortel"],
  },
  "core-person": {
    category: "divine",
    categoryLabel: "Divinités & Hiérarchie",
    traits: ["Originaire du Royaume des Démons", "Naissance sur les Arbres Glind", "Longévité"],
  },
  demon: {
    category: "demon_dragon",
    categoryLabel: "Démons & Dragons",
    traits: ["Magie démoniaque", "Royaume des Démons (Makai)", "Oreilles pointues"],
  },
  "namek-shenron": {
    category: "demon_dragon",
    categoryLabel: "Démons & Dragons",
    traits: ["Exaucement des vœux", "Liés aux Dragon Balls", "Magie draconique"],
  },
  yardrat: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Contrôle de l'Esprit", "Déplacement Instantané", "Clonage & Gigantification"],
    relatedTransformations: [{ label: "Gigantification" }],
  },
  metamorian: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Danse de la Fusion (Métamol)", "Maîtrise du Ki harmonisé"],
    relatedTransformations: [{ label: "Fusion (Danse Métamol)" }],
  },
  cerealian: {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Œil droit sniper ultra-précis", "Longévité ~200 ans", "Anciens alliés des Nameks"],
  },
  "armee-de-freezer": {
    category: "mortal",
    categoryLabel: "Mortels & Guerriers",
    traits: ["Coalition galactique", "Scouters & armures de combat", "Races multiples"],
  },
};

export function getRaceLoreMeta(slug: string): RaceLoreMeta {
  return (
    RACE_META[slug] ?? {
      category: "mortal",
      categoryLabel: "Mortels & Guerriers",
      traits: ["Peuple de l'univers Dragon Ball"],
    }
  );
}
