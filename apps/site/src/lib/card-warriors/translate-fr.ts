// SPDX-License-Identifier: Apache-2.0
import type { AbilityType, CardEffect, CwCard } from "./types";

const ABILITY_FR: Record<AbilityType, string> = {
  Guard: "Garde",
  Swift: "Vif",
  "Piercing Strike": "Frappe Perçante",
  "Natural Recovery": "Récupération Naturelle",
  "Negate Damage": "Annule Dégâts",
  Rush: "Assaut Double",
  Overpower: "Surpuissance",
  Surge: "Déferlement",
};

const TRIGGER_FR: Record<string, string> = {
  "Upon Appearance": "À l'apparition",
  Always: "Permanent",
  "When Attacking": "À l'attaque",
  "When Defeated": "À la défaite",
};

const NAME_REPLACEMENTS: readonly [RegExp, string][] = [
  [/\bFrieza\b/gi, "Freezer"],
  [/\bKrillin\b/gi, "Krilin"],
  [/\bMaster Roshi\b/gi, "Tortue Géniale"],
  [/\bMajin Buu\b/gi, "Majin Boo"],
  [/\bSuper Buu\b/gi, "Super Boo"],
  [/\bKid Buu\b/gi, "Kid Boo"],
  [/\bEvil Buu\b/gi, "Boo Maléfique"],
  [/\bBuu\b/gi, "Boo"],
  [/\bVegito\b/gi, "Vegetto"],
  [/\bChiaotzu\b/gi, "Chaozu"],
  [/\bTien\b/gi, "Ten Shin Han"],
  [/\bAndroid\s*(\d+)/gi, "C-$1"],
  [/\bAndroids\b/gi, "Cyborgs"],
  [/\bAndroid\b/gi, "Cyborg"],
  [/\bCaptain Ginyu\b/gi, "Capitaine Ginyu"],
  [/\bGinyu Force\b/gi, "Commando Ginyu"],
  [/\bOx-King\b/gi, "Gyumao"],
  [/\bKing Kai\b/gi, "Kaio du Nord"],
  [/\bSupreme Kai\b/gi, "Kaio Shin"],
  [/\bGreat Saiyaman\b/gi, "Great Saiyaman"],
  [/\bFinal Form\b/gi, "Forme Finale"],
  [/\b1st Form\b/gi, "1re Forme"],
  [/\b2nd Form\b/gi, "2e Forme"],
  [/\b3rd Form\b/gi, "3e Forme"],
  [/\bFull Power\b/gi, "Pleine Puissance"],
  [/\bPerfect\b/gi, "Parfait"],
  [/\bSemi-Perfect\b/gi, "Semi-Parfait"],
  [/\bImperfect\b/gi, "Imparfait"],
  [/\bTeen\b/gi, "Ado"],
  [/\bYouth\b/gi, "Jeune"],
  [/\bKid\b/gi, "Enfant"],
  [/\bFuture\b/gi, "du Futur"],
  [/\bInnocent\b/gi, "Innocent"],
  [/\bEvil\b/gi, "Maléfique"],
  [/\bFrog\b/gi, "Grenouille"],
  [/\bDinosaur\b/gi, "Dinosaure"],
  [/\bSaibaman\b/gi, "Saibaiman"],
  [/\bSaibamen\b/gi, "Saibaimen"],
  [/\bCell Jr\./gi, "Cell Jr."],
];

const EFFECT_REPLACEMENTS: readonly [RegExp, string][] = [
  // Multi-word gameplay phrases first
  [/\bUpon Appearance\b/gi, "À l'apparition"],
  [/\bAlways:/gi, "Permanent :"],
  [/\bPiercing Strike\b/gi, "Frappe Perçante"],
  [/\bNatural Recovery\b/gi, "Récupération Naturelle"],
  [/\bNegate Damage\b/gi, "Annule Dégâts"],
  [/\bSwift Attack\b/gi, "Attaque Rapide"],
  [/\bSwift\b/gi, "Vif"],
  [/\bGuard\b/gi, "Garde"],
  [/\bOverpower\b/gi, "Surpuissance"],
  [/\bRush\b/gi, "Assaut Double"],
  [/\bSurge\b/gi, "Déferlement"],
  [
    /\bRemoves any effects applied to all androids on the field\.?\s*\(Always effects not removed\)/gi,
    "Retire tous les effets appliqués aux Cyborgs sur le terrain (hors effets Permanents).",
  ],
  [/\bRemoves any effects applied to\b/gi, "Retire tous les effets appliqués à"],
  [/\bAlways effects not removed\b/gi, "effets Permanents non retirés"],
  [/\bGains the following:/gi, "Obtient l'effet suivant :"],
  [/\bGain (\d+)\s*ATK\s*&\s*HP/gi, "Gagne +$1 ATQ & PV"],
  [/\bAdds? (\d+)\s*ATK\s*&\s*HP/gi, "Ajoute +$1 ATQ & PV"],
  [/\b(\d+)\s*ATK\s*&\s*HP to all Friendly Units/gi, "+$1 ATQ & PV à toutes tes unités alliées"],
  [/\b(\d+)\s*ATK\s*&\s*HP to a Friendly Unit/gi, "+$1 ATQ & PV à une unité alliée"],
  [/\b(\d+)\s*ATK\s*&\s*HP to itself/gi, "+$1 ATQ & PV à cette unité"],
  [/\b(\d+)\s*ATK to all Friendly ([\w\s-]+?) Units/gi, "+$1 ATQ à toutes tes unités $2 alliées"],
  [/\b(\d+)\s*ATK to all Friendly Units/gi, "+$1 ATQ à toutes tes unités alliées"],
  [
    /\b(\d+)\s*ATK to itself for each enemy Unit/gi,
    "+$1 ATQ à cette unité pour chaque unité ennemie",
  ],
  [/\b(\d+)\s*ATK to itself/gi, "+$1 ATQ à cette unité"],
  [/\bAdds? (\d+)\s*ATK to all Friendly Units/gi, "Ajoute +$1 ATQ à toutes tes unités alliées"],
  [/\bAdds? (\d+)\s*ATK to (?:itself|self)/gi, "Ajoute +$1 ATQ à cette unité"],
  [/\bAdds? (\d+)\s*ATK/gi, "Ajoute +$1 ATQ"],
  [/\bGains? (\d+)\s*ATK/gi, "Gagne +$1 ATQ"],
  [/\bAdds? (\d+)\s*HP/gi, "Ajoute +$1 PV"],
  [/\bGains? (\d+)\s*HP/gi, "Gagne +$1 PV"],
  [
    /\bHeals? (\d+)\s*(?:HP|LP) to your Leader or a Friendly Unit/gi,
    "Soigne $1 PV à ton Leader ou une unité alliée",
  ],
  [/\bHeals? (\d+)\s*(?:HP|LP) to your Leader/gi, "Soigne $1 PV à ton Leader"],
  [
    /\bHeals? (\d+)\s*(?:HP|LP) to all Friendly Units/gi,
    "Soigne $1 PV à toutes tes unités alliées",
  ],
  [/\bHeals? (\d+)\s*(?:HP|LP)/gi, "Soigne $1 PV"],
  [/\bRecovers? (\d+)\s*(?:HP|LP|Life Points)/gi, "Récupère $1 PV"],
  [
    /\bDeals? (\d+)\s*(?:DMG|damage) to all other Units/gi,
    "Inflige $1 dégâts à toutes les autres unités",
  ],
  [
    /\bDeals? (\d+)\s*(?:DMG|damage) to all enemy Units/gi,
    "Inflige $1 dégâts à toutes les unités ennemies",
  ],
  [/\bDeals? (\d+)\s*(?:DMG|damage) to all enemies/gi, "Inflige $1 dégâts à tous les ennemis"],
  [/\bDeals? (\d+)\s*(?:DMG|damage) to an Enemy/gi, "Inflige $1 dégâts à un ennemi"],
  [/\bDeals? (\d+)\s*(?:DMG|damage) to enemy Leader/gi, "Inflige $1 dégâts au Leader adverse"],
  [/\bDeals? (\d+)\s*(?:DMG|damage)/gi, "Inflige $1 dégâts"],
  [/\bGives? itself\b/gi, "Obtient"],
  [/\bGives? you\b/gi, "Confère"],
  [/\bGives? (.+?) to all friendly Units/gi, "Donne $1 à toutes tes unités alliées"],
  [/\bGives? (.+?) to a friendly Unit/gi, "Donne $1 à une unité alliée"],
  [/\bGains?\b/gi, "Obtient"],
  [/\bDraw (\d+) cards?/gi, "Pioche $1 cartes"],
  [/\bDraw a card\b/gi, "Pioche 1 carte"],
  [/\bRestores your Bank\b/gi, "Réactive ta Banque d'Énergie"],
  [/\bUnlocks? your Bank\b/gi, "Déverrouille ta Banque d'Énergie"],
  [
    /\bAdd (\d+) Energy to your bank for each Card in your Hand/gi,
    "Ajoute $1 Énergie à ta Banque par carte en main",
  ],
  [/\bAdd (\d+) Energy to your bank/gi, "Ajoute $1 Énergie à ta Banque"],
  [/\bIncreases? (?:your )?Energy limit by (\d+)/gi, "Augmente ta limite d'Énergie de $1"],
  [
    /\bYou must have (\d+) energy in your bank to Attack with this Unit\.?/gi,
    "Nécessite au moins $1 Énergie en Banque pour attaquer avec cette unité.",
  ],
  [/\bKill all Units\b/gi, "Détruit toutes les unités sur le terrain"],
  [/\bDestroy all Units\b/gi, "Détruit toutes les unités sur le terrain"],
  [/\bDestroy an enemy Unit\b/gi, "Détruit une unité ennemie"],
  [/\bKill an enemy Unit\b/gi, "Élimine une unité ennemie"],
  [
    /\bReturn (?:an )?enemy Unit to (?:opponent's )?hand/gi,
    "Renvoie une unité ennemie dans la main adverse",
  ],
  [
    /\bReturn (?:an )?enemy Unit to (?:opponent's )?deck/gi,
    "Renvoie une unité ennemie dans le deck adverse",
  ],
  [/\bReturn (\d+) cards? from your graveyard/gi, "Récupère $1 carte(s) de ton cimetière"],
  [/\bSummon (\d+) ([\w\s-]+?) from your (?:SP )?deck/gi, "Invoque $1 $2 depuis ton deck SP"],
  [/\bSummon (\d+) Dinosaur/gi, "Invoque $1 Dinosaure"],
  [/\bSummon a Special Character/gi, "Invoque un personnage Spécial (SP)"],
  [/\bSummon\b/gi, "Invoque"],
  [/\bDiscard (\d+) cards?/gi, "Défausse $1 carte(s)"],
  [/\bDiscard a card\b/gi, "Défausse 1 carte"],
  [/\bUnable to attack Leader\b/gi, "Ne peut pas attaquer le Leader"],
  [/\bUnable to attack\b/gi, "Ne peut pas attaquer"],
  [/\bwhenever this takes (?:DMG|damage)\b/gi, "à chaque fois qu'elle subit des dégâts"],
  [/\bwhenever it takes (?:DMG|damage)\b/gi, "à chaque fois qu'elle subit des dégâts"],
  [/\bwhen this takes (?:DMG|damage)\b/gi, "lorsqu'elle subit des dégâts"],
  [/\bwhen it's your turn\b/gi, "pendant ton tour"],
  [/\bon your turn\b/gi, "pendant ton tour"],
  [/\bon Opponent's Turn\b/gi, "pendant le tour adverse"],
  [/\bwhen there is a friendly\b/gi, "s'il y a un allié"],
  [/\bfor each enemy Unit\b/gi, "pour chaque unité ennemie"],
  [/\bfor each friendly Unit\b/gi, "pour chaque unité alliée"],
  [/\bfor each Card in your Hand\b/gi, "pour chaque carte en main"],
  [/\bfor each\b/gi, "pour chaque"],
  [/\ball Friendly Units\b/gi, "toutes tes unités alliées"],
  [/\ba Friendly Unit\b/gi, "une unité alliée"],
  [/\bFriendly Unit\b/gi, "Unité alliée"],
  [/\bEnemy Unit\b/gi, "Unité ennemie"],
  [/\bOpponent's Leader\b/gi, "Leader adverse"],
  [/\byour Leader\b/gi, "ton Leader"],
  [/\bOpponent's Hand\b/gi, "main adverse"],
  [/\byour Hand\b/gi, "ta main"],
  [/\byour Deck\b/gi, "ton deck"],
  [/\byour Graveyard\b/gi, "ton cimetière"],
  [/\bOpponent\b/gi, "Adversaire"],
  [/\bon the field\b/gi, "sur le terrain"],
  [/\bthis turn\b/gi, "ce tour-ci"],
  [/\bnext turn\b/gi, "au prochain tour"],
  [/\bend of turn\b/gi, "à la fin du tour"],
  [/\bCost (\d+)/gi, "Coût $1"],
  [/\bATK\b/g, "ATQ"],
  [/\bHP\b/g, "PV"],
  [/\bDMG\b/g, "dégâts"],
];

export function translateCardName(name: string, locale: string): string {
  if (locale !== "fr") return name;
  let out = name;
  for (const [re, rep] of NAME_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out;
}

export function translateAbility(ability: AbilityType, locale: string): string {
  if (locale !== "fr") return ability;
  return ABILITY_FR[ability] ?? ability;
}

export function translateTrigger(trigger: string, locale: string): string {
  if (!trigger || locale !== "fr") return trigger;
  return TRIGGER_FR[trigger] ?? trigger;
}

export function translateRequirements(req: string, locale: string): string {
  if (!req || req.toLowerCase() === "none" || locale !== "fr") return req === "None" ? "" : req;

  const lower = req.toLowerCase();
  const parts: string[] = [];

  // Count symbols required/consumed
  const symLabels: Record<string, string> = {
    blue: "Bleu",
    purple: "Violet",
    green: "Vert",
    yellow: "Jaune",
  };
  const symsFound: string[] = [];
  for (const [k, label] of Object.entries(symLabels)) {
    const cnt = (lower.match(new RegExp(`\\b${k}\\b`, "g")) ?? []).length;
    if (cnt > 0) symsFound.push(cnt > 1 ? `${cnt}× ${label}` : label);
  }
  if (symsFound.length > 0) {
    const verb = lower.includes("consumed") ? "Consomme" : "Requis";
    parts.push(`${verb} : ${symsFound.join(" + ")}`);
  }

  if (lower.includes("bank")) {
    const m = lower.match(/\b(\d+)\b/);
    const n = m ? m[1] : "1";
    parts.push(
      lower.includes("consume")
        ? `Consomme ${n} Énergie de Banque`
        : `${n} Énergie en Banque requise`,
    );
  }

  if (lower.includes("your turn")) parts.push("Pendant ton tour");
  if (lower.includes("last card in hand")) parts.push("Dernière carte en main");
  if (lower.includes("5 units")) parts.push("5 unités sur ton terrain");
  if (lower.includes("units on both sides")) parts.push("Unités présentes des deux côtés");
  if (lower.includes("hp must be less than atk")) parts.push("PV inférieurs à l'ATQ");

  if (parts.length > 0) return parts.join(" · ");

  // Generic fallback for named character requirements ("Friendly Spopovich", "Majin Buu on the field")
  let out = translateCardName(req, "fr");
  out = out
    .replace(/\bFriendly Unit\b/gi, "Unité alliée présente")
    .replace(/\bFriendly\b/gi, "Allié requis :")
    .replace(/\bon your side of the field\b/gi, "sur ton terrain")
    .replace(/\bon the field\b/gi, "sur le terrain")
    .replace(/\bNo\b/gi, "Aucun");
  return out;
}

export function translateEffectDescription(desc: string, locale: string): string {
  if (!desc || locale !== "fr") return desc;
  let out = translateCardName(desc, "fr");
  for (const [re, rep] of EFFECT_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out;
}

export function localizeCardForDisplay(
  card: CwCard,
  locale: string,
): {
  name: string;
  abilities: string[];
  effects: { trigger: string; requirements: string; description: string }[];
} {
  return {
    name: translateCardName(card.name, locale),
    abilities: card.abilities.map((a) => translateAbility(a, locale)),
    effects: card.effects.map((e: CardEffect) => ({
      trigger: translateTrigger(e.trigger, locale),
      requirements: translateRequirements(e.requirements, locale),
      description: translateEffectDescription(e.description, locale),
    })),
  };
}
