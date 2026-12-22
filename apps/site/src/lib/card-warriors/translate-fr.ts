// SPDX-License-Identifier: Apache-2.0
import { EFFECTS_EXACT_FR, REQUIREMENTS_EXACT_FR } from "./effects-fr-dict";
import type { AbilityType, CardEffect, CardIcon, CwCard } from "./types";

export interface SymbolRequirementPill {
  color: Exclude<CardIcon, "">;
  mode: "owned" | "consumed" | "sp";
}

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
  "On Deployment": "À l'apparition",
  Always: "Permanent",
  Passive: "Passif",
  Activate: "Activation",
  "When Attacking": "À l'attaque",
  "On Attack": "À l'attaque",
  "When Defeated": "À la défaite",
  "On KO": "À la défaite",
  "At Turn End": "Fin de tour",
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
  // Multi-word gameplay sentences (ordered from longest/most specific to atomic)
  [/\bUpon Appearance\b/gi, "À l'apparition"],
  [/\bAlways:/gi, "Permanent :"],
  [/"Always"\s+effects\s+are\s+not\s+removed/gi, "les effets Permanents ne sont pas retirés"],
  [
    /"Upon Appearance"\s+effects\s+are\s+not\s+triggered/gi,
    "les effets « À l'apparition » ne s'activent pas",
  ],
  [
    /"À l'apparition"\s+effects\s+are\s+not\s+triggered/gi,
    "les effets « À l'apparition » ne s'activent pas",
  ],
  [/\bAlways effects not removed\b/gi, "effets Permanents non retirés"],
  [/\bPiercing Strike\b/gi, "Frappe Perçante"],
  [/\bNatural Recovery\b/gi, "Récupération Naturelle"],
  [/\bNegate Damage\b/gi, "Annule Dégâts"],
  [/\bSwift Attack\b/gi, "Attaque Rapide"],
  [/\bSwift\b/gi, "Vif"],
  [/\bGuard\b/gi, "Garde"],
  [/\bOverpower\b/gi, "Surpuissance"],
  [/\bRush\b/gi, "Assaut Double"],
  [/\bSurge\b/gi, "Déferlement"],

  // Deck-activation & symbol rules
  [
    /\bActivates from your deck at no energy cost if you consume a symbol\.?/gi,
    "S'active gratuitement depuis ton deck en consommant 1 symbole.",
  ],
  [
    /\bActivates from your deck at no energy cost if you consume (\d+) symbols?\.?/gi,
    "S'active gratuitement depuis ton deck en consommant $1 symbole(s).",
  ],
  [
    /\band symbols not required when played from your hand\.?/gi,
    "et aucun symbole requis depuis ta main.",
  ],
  [
    /\bsymbols not required when played from your hand\.?/gi,
    "Aucun symbole requis lorsqu'elle est jouée depuis ta main.",
  ],
  [/\bActivates even when you have no cards in your hand/gi, "S'active même sans carte en main"],
  [
    /\bUnlocking your bank with a card effect does not count\.?/gi,
    "Déverrouiller la Banque par effet de carte ne compte pas.",
  ],
  [/\bCan be repeated (\d+) times/gi, "Répétable $1 fois"],
  [
    /\bThis card cannot be used if no characters on your side of the field have been KO'd this turn/gi,
    "Utilisable uniquement si un de tes personnages a été mis K.O. ce tour-ci",
  ],
  [/\bThis card cannot be used if\b/gi, "Cette carte ne peut pas être utilisée si"],

  // Self ATK & HP additions (including source typos HitPoitns / HitPoints)
  [
    /\bAdds?\s*\+?(\d+)\s+to\s+its\s+own\s+Attack\s+and\s+\+?(\d+)\s+to\s+its\s+own\s+Hit\s*Poi(?:nt|tn)s/gi,
    "Gagne +$1 ATQ et +$2 PV",
  ],
  [
    /\bAdds?\s*\+?(\d+)\s+to\s+its\s+own\s+Attack,\s*\+?(\d+)\s+to\s+its\s+own\s+Hit\s*Poi(?:nt|tn)s/gi,
    "Gagne +$1 ATQ et +$2 PV",
  ],
  [/\bAdds?\s*\+?(\d+)\s+to\s+its\s+own\s+Attack/gi, "Gagne +$1 ATQ"],
  [/\bAdds?\s*\+?(\d+)\s+to\s+its\s+own\s+Hit\s*Poi(?:nt|tn)s/gi, "Gagne +$1 PV"],
  [
    /\bAdds?\s*\+?(\d+)\s+to\s+the\s+Attack\s+and\s+\+?(\d+)\s+to\s+the\s+Hit\s*Poi(?:nt|tn)s\s+of/gi,
    "Ajoute +$1 ATQ et +$2 PV à",
  ],
  [/\bAdds?\s*\+?(\d+)\s+to\s+the\s+Attack\s+of/gi, "Ajoute +$1 ATQ à"],
  [/\bAdds?\s*\+?(\d+)\s+to\s+the\s+Hit\s*Poi(?:nt|tn)s\s+of/gi, "Ajoute +$1 PV à"],
  [/\bHit\s*Poi(?:nt|tn)s/gi, "PV"],

  // Removes effects
  [
    /\bRemoves any effects applied to all Cyborgs on the field\.?\s*\(Always effects not removed\)/gi,
    "Retire tous les effets appliqués aux Cyborgs sur le terrain (hors effets Permanents).",
  ],
  [/\bRemoves any effects applied to\b/gi, "Retire tous les effets appliqués à"],
  [/\bRemoves effects from\b/gi, "Retire les effets de"],
  [/\bGains the following:/gi, "Obtient l'effet suivant :"],

  // ATK / HP buffs
  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s*&\s*HP\s+to\s+all\s+friendly\s+units?/gi,
    "Ajoute +$1 ATQ & PV à toutes tes unités alliées",
  ],
  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s*&\s*HP\s+to\s+(?:a|one)\s+friendly\s+units?/gi,
    "Ajoute +$1 ATQ & PV à une unité alliée",
  ],
  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s*&\s*HP\s+to\s+(?:itself|self)/gi,
    "Ajoute +$1 ATQ & PV à cette unité",
  ],
  [/\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s*&\s*HP/gi, "Ajoute +$1 ATQ & PV"],
  [
    /\b\+?(\d+)\s*ATK\s*&\s*HP\s+to\s+all\s+friendly\s+units?/gi,
    "+$1 ATQ & PV à toutes tes unités alliées",
  ],
  [
    /\b\+?(\d+)\s*ATK\s*&\s*HP\s+to\s+(?:a|one)\s+friendly\s+units?/gi,
    "+$1 ATQ & PV à une unité alliée",
  ],
  [/\b\+?(\d+)\s*ATK\s*&\s*HP\s+to\s+(?:itself|self)/gi, "+$1 ATQ & PV à cette unité"],

  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s+to\s+all\s+friendly\s+units?/gi,
    "Ajoute +$1 ATQ à toutes tes unités alliées",
  ],
  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s+to\s+(?:a|one)\s+friendly\s+units?/gi,
    "Ajoute +$1 ATQ à une unité alliée",
  ],
  [/\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK\s+to\s+(?:itself|self)/gi, "Ajoute +$1 ATQ à cette unité"],
  [/\b(?:Adds?|Gains?)\s*\+?(\d+)\s*ATK/gi, "Ajoute +$1 ATQ"],
  [
    /\b\+?(\d+)\s*ATK\s+to\s+all\s+friendly\s+([\w\s'-]+?)\s+units?/gi,
    "+$1 ATQ à toutes tes unités $2 alliées",
  ],
  [/\b\+?(\d+)\s*ATK\s+to\s+all\s+friendly\s+units?/gi, "+$1 ATQ à toutes tes unités alliées"],
  [/\b\+?(\d+)\s*ATK\s+to\s+(?:a|one)\s+friendly\s+units?/gi, "+$1 ATQ à une unité alliée"],
  [/\b\+?(\d+)\s*ATK\s+to\s+(?:itself|self)/gi, "+$1 ATQ à cette unité"],

  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*HP\s+to\s+all\s+friendly\s+units?/gi,
    "Ajoute +$1 PV à toutes tes unités alliées",
  ],
  [
    /\b(?:Adds?|Gains?)\s*\+?(\d+)\s*HP\s+to\s+(?:a|one)\s+friendly\s+units?/gi,
    "Ajoute +$1 PV à une unité alliée",
  ],
  [/\b(?:Adds?|Gains?)\s*\+?(\d+)\s*HP\s+to\s+(?:itself|self)/gi, "Ajoute +$1 PV à cette unité"],
  [/\b(?:Adds?|Gains?)\s*\+?(\d+)\s*HP/gi, "Ajoute +$1 PV"],
  [/\b\+?(\d+)\s*HP\s+to\s+(?:a|one)\s+friendly\s+units?/gi, "+$1 PV à une unité alliée"],
  [/\b\+?(\d+)\s*HP\s+to\s+(?:itself|self)/gi, "+$1 PV à cette unité"],

  // Healing & Damage
  [
    /\b(?:Heals?|Recovers?|Restores?)\s*(\d+)\s*(?:PV|HP|LP|Life Points)\s+(?:to|for)\s+your\s+Leader\s+or\s+(?:a|one|1)\s+(?:friendly\s+unit|character on your side of the field)/gi,
    "Soigne $1 PV à ton Leader ou une unité alliée",
  ],
  [
    /\b(?:Heals?|Recovers?|Restores?)\s*(\d+)\s*(?:PV|HP|LP|Life Points)\s+(?:to|for)\s+your\s+Leader/gi,
    "Soigne $1 PV à ton Leader",
  ],
  [
    /\b(?:Heals?|Recovers?|Restores?)\s*(\d+)\s*(?:PV|HP|LP|Life Points)\s+(?:to|for)\s+all\s+friendly\s+units?/gi,
    "Soigne $1 PV à toutes tes unités alliées",
  ],
  [/\b(?:Heals?|Recovers?|Restores?)\s*(\d+)\s*(?:PV|HP|LP|Life Points)/gi, "Soigne $1 PV"],
  [
    /\bDeals?\s*(\d+)\s*(?:DMG|damage)\s+to\s+all\s+other\s+(?:units?|characters?)/gi,
    "Inflige $1 dégâts à toutes les autres unités",
  ],
  [
    /\bDeals?\s*(\d+)\s*(?:DMG|damage)\s+to\s+all\s+enemy\s+(?:units?|characters?)/gi,
    "Inflige $1 dégâts à toutes les unités ennemies",
  ],
  [
    /\bDeals?\s*(\d+)\s*(?:DMG|damage)\s+to\s+all\s+enemies/gi,
    "Inflige $1 dégâts à tous les ennemis",
  ],
  [
    /\bDeals?\s*(\d+)\s*(?:DMG|damage)\s+to\s+(?:an|one)\s+enemy(?:\s+(?:unit|character))?/gi,
    "Inflige $1 dégâts à un ennemi",
  ],
  [
    /\bDeals?\s*(\d+)\s*(?:DMG|damage)\s+to\s+(?:the\s+)?(?:opponent's|enemy)\s+Leader/gi,
    "Inflige $1 dégâts au Leader adverse",
  ],
  [/\bDeals?\s*(\d+)\s*(?:DMG|damage)/gi, "Inflige $1 dégâts"],
  [
    /\bdeal\s+damage\s+to\s+the\s+other\s+equal\s+to\s+their\s+respective\s+ATK\s+values/gi,
    "s'infligent mutuellement des dégâts égaux à leur ATQ respective",
  ],
  [
    /\bdeals?\s+damage\s+equal\s+to\s+(?:its|their)\s+(?:own\s+)?ATK/gi,
    "inflige des dégâts égaux à son ATQ",
  ],

  // Draw, Bank, Energy, Summon, Return, Destroy, KO
  [/\bDraws?\s*(\d+)\s*cards?/gi, "Pioche $1 carte(s)"],
  [/\bDraws?\s*a\s+card\b/gi, "Pioche 1 carte"],
  [
    /\bSends?\s+all\s+cards\s+in\s+your\s+hand\s+to\s+the\s+graveyard/gi,
    "Envoie toute ta main au cimetière",
  ],
  [/\bSends?\s+to\s+the\s+graveyard/gi, "Envoie au cimetière"],
  [/\bDiscards?\s*(\d+)\s*cards?/gi, "Défausse $1 carte(s)"],
  [/\bDiscards?\s*a\s+card\b/gi, "Défausse 1 carte"],
  [/\bRestores?\s+your\s+Bank\b/gi, "Réactive ta Banque d'Énergie"],
  [/\bUnlocks?\s+your\s+Bank\b/gi, "Déverrouille ta Banque d'Énergie"],
  [
    /\bwhen you unlock your bank with (\d+) or more energy in it/gi,
    "quand tu déverrouilles ta Banque avec au moins $1 Énergie",
  ],
  [
    /\bAdds?\s*(\d+)\s*Energy\s+to\s+your\s+bank\s+for\s+each\s+Card\s+in\s+your\s+Hand/gi,
    "Ajoute $1 Énergie à ta Banque par carte en main",
  ],
  [/\bAdds?\s*(\d+)\s*(?:Bank\s*)?Energy\s+to\s+your\s+bank/gi, "Ajoute $1 Énergie à ta Banque"],
  [/\b(\d+)\s*Bank\s*Energy\b/gi, "+$1 Énergie en Banque"],
  [
    /\bIncreases?\s+(?:your\s+)?Energy\s+limit\s+by\s+(\d+)/gi,
    "Augmente ta limite d'Énergie de $1",
  ],
  [
    /\bYou\s+must\s+have\s+(\d+)\s+energy\s+in\s+your\s+bank\s+to\s+Attack\s+with\s+this\s+Unit\.?/gi,
    "Nécessite au moins $1 Énergie en Banque pour attaquer avec cette unité.",
  ],

  [
    /\bKOs?\s+a\s+random\s+character\s+on\s+the\s+opponent's\s+side\s+of\s+the\s+field/gi,
    "Met K.O. un personnage adverse aléatoire",
  ],
  [/\bKOs?\s+all\s+/gi, "Met K.O. tous les "],
  [/\bKOs?\s+/gi, "Met K.O. "],
  [/\bkilled\s+by\s+this\s+effect/gi, "éliminé par cet effet"],
  [/\bKills?\s+all\s+(?:units?|characters?)/gi, "Détruit toutes les unités sur le terrain"],
  [/\bDestroys?\s+all\s+(?:units?|characters?)/gi, "Détruit toutes les unités sur le terrain"],
  [
    /\b(?:Kills?|Destroys?)\s+(?:an|one)\s+enemy\s+(?:unit|character)/gi,
    "Détruit une unité ennemie",
  ],
  [
    /\bReturns?\s+(?:an|one)\s+enemy\s+(?:unit|character)\s+to\s+(?:the\s+)?(?:opponent's\s+)?hand/gi,
    "Renvoie une unité ennemie dans la main adverse",
  ],
  [
    /\bReturns?\s+(?:an|one)\s+enemy\s+(?:unit|character)\s+to\s+(?:the\s+)?(?:opponent's\s+)?deck/gi,
    "Renvoie une unité ennemie dans le deck adverse",
  ],
  [
    /\bReturns?\s+(\d+)\s+cards?\s+from\s+your\s+graveyard/gi,
    "Récupère $1 carte(s) depuis ton cimetière",
  ],
  [/\bReturns?\s+to\s+(?:your|the)\s+hand/gi, "Renvoie en main"],
  [/\bReturns?\s+to\s+(?:your|the)\s+deck/gi, "Renvoie dans le deck"],
  [
    /\bCauses?\s+(\d+)\s+SP\s+characters?\s+with\s+a?\s*cost\s+of\s+(\d+)\s+or\s+less\s+to\s+appear\s+from\s+your\s+SP\s+deck/gi,
    "Fait apparaître $1 personnage SP (coût $2 ou moins) depuis ton deck SP",
  ],
  [
    /\bCauses?\s+([\w\s,'-]+?)\s+to\s+randomly\s+appear\s+from\s+your\s+hand/gi,
    "Fait apparaître aléatoirement $1 depuis ta main",
  ],
  [
    /\bCauses?\s+([\w\s,'-]+?)\s+to\s+appear\s+from\s+your\s+SP\s+deck/gi,
    "Fait apparaître $1 depuis ton deck SP",
  ],
  [
    /\bCauses?\s+([\w\s,'-]+?)\s+to\s+appear\s+from\s+your\s+deck/gi,
    "Fait apparaître $1 depuis ton deck",
  ],
  [
    /\bCauses?\s+([\w\s,'-]+?)\s+to\s+appear\s+from\s+your\s+hand/gi,
    "Fait apparaître $1 depuis ta main",
  ],
  [/\bCauses?\s+([\w\s,'-]+?)\s+to\s+appear/gi, "Fait apparaître $1"],
  [
    /\bYou\s+must\s+have\s+([\w\s-]+?)\s+on\s+your\s+side\s+of\s+the\s+field\s+to\s+use\s+this\s+card/gi,
    "Nécessite $1 sur ton terrain pour utiliser cette carte",
  ],
  [
    /\bTakes?\s+control\s+of\s+(\d+)\s+characters?\s+on\s+your\s+opponent'?s?\s+side\s+of\s+the\s+field\s+and\s+gives?\s+them\b/gi,
    "Prend le contrôle de $1 personnage adverse et lui confère",
  ],
  [
    /\bwith\s+cost\s+equal\s+to\s+or\s+less,?\s+than\s+the\s+highest\s+cost\s+enemy\s+unit/gi,
    "d'un coût inférieur ou égal à l'unité ennemie au coût le plus élevé",
  ],
  [/\bthat\s+costs?\s+(\d+)\s+or\s+less/gi, "d'un coût de $1 ou moins"],
  [/\bthat\s+costs?\s+(\d+)\s+or\s+(?:more|higher)/gi, "d'un coût de $1 ou plus"],
  [/\bIf\s+it's\s+a\s+([\w\s-]+?)\s+unit/gi, "Si c'est une unité $1"],
  [/\bwith\s+HP\s+less\s+than\s+the\s+Attack/gi, "dont les PV sont inférieurs à son ATQ"],
  [/\bKill\s+(\d+)\s+Enemy\s+Units?/gi, "Élimine $1 unité(s) ennemie(s)"],
  [/\bKill\s+all\s+Enemy\s+Units?/gi, "Élimine toutes les unités ennemies"],
  [/\bKill\s+all\s+Friendly\s+Units?/gi, "Élimine toutes tes unités alliées"],
  [/\bSelect\s+(\d+)\s+Friendly\s+Units?/gi, "Choisis $1 unité(s) alliée(s)"],
  [/\bSummon\s+(\d+)\s+SP\s+Units?/gi, "Invoque $1 unité SP"],
  [/\bSummons?\s+a\s+Special\s+Character/gi, "Invoque un personnage Spécial (SP)"],
  [/\bSummons?\s+(\d+)\s+Friendly\s+/gi, "Invoque $1 allié "],
  [/\bSummons?\b/gi, "Invoque"],
  [
    /\bSelect\s+one\s+character\s+on\s+your\s+side\s+of\s+the\s+field\s+and\s+one\s+on\s+the\s+opponent's\s+side/gi,
    "Choisis un personnage sur ton terrain et un sur le terrain adverse",
  ],
  [/\bSelect\s+one\s+/gi, "Choisis un(e) "],
  [/\bSelect\s+(\d+)\s+/gi, "Choisis $1 "],
  [/\bUnable\s+to\s+attack\s+Leader\b/gi, "Ne peut pas attaquer le Leader"],
  [/\bUnable\s+to\s+attack\b/gi, "Ne peut pas attaquer"],
  [/\bCannot\s+attack\s+Leader\b/gi, "Ne peut pas attaquer le Leader"],
  [/\bCannot\s+attack\b/gi, "Ne peut pas attaquer"],

  // Conditions, cost clauses & connectors
  [
    /\bif\s+your\s+energy\s+limit\s+is\s+(\d+)\s+or\s+(?:higher|more)/gi,
    "si ta limite d'Énergie est d'au moins $1",
  ],
  [
    /\bif\s+this\s+is\s+the\s+only\s+character\s+on\s+your\s+side\s+of\s+the\s+field/gi,
    "si c'est le seul personnage sur ton terrain",
  ],
  [/\bif\s+there\s+is\s+(?:a|one)\s+/gi, "s'il y a un(e) "],
  [/\bif\s+there\s+are\s+/gi, "s'il y a "],
  [/\bwhen\s+it\s+has\s+taken\s+damage/gi, "après avoir subi des dégâts"],
  [/\bwhen\s+there\s+is\s+a\s+friendly\b/gi, "s'il y a un allié"],
  [/\bother\s+than\s+this\s+one\b/gi, "autre que celui-ci"],
  [/\bwith\s+a?\s*cost\s+of\s+(\d+)\s+or\s+less/gi, "d'un coût de $1 ou moins"],
  [/\bwith\s+a?\s*cost\s+of\s+(\d+)\s+or\s+(?:more|higher)/gi, "d'un coût de $1 ou plus"],
  [/\bcost\s+(\d+)\s+or\s+less/gi, "coût $1 ou moins"],
  [/\bcost\s+(\d+)\s+or\s+(?:more|higher)/gi, "coût $1 ou plus"],
  [/\breduces?\s+(?:the\s+)?cost\s+by\s+(\d+)/gi, "réduit le coût de $1"],
  [/\bGives?\s+itself\b/gi, "Obtient"],
  [/\bGives?\s+you\b/gi, "Confère"],
  [/\bGives?\b/gi, "Donne"],
  [/\bGains?\b/gi, "Obtient"],
  [
    /\bwhenever\s+(?:this|it)\s+takes\s+(?:DMG|damage)\b/gi,
    "à chaque fois qu'elle subit des dégâts",
  ],
  [/\bwhen\s+(?:this|it)\s+takes\s+(?:DMG|damage)\b/gi, "lorsqu'elle subit des dégâts"],
  [/\bwhen\s+(?:this|it)\s+is\s+defeated\b/gi, "lorsqu'elle est vaincue"],
  [/\bwhen\s+(?:this|it)\s+attacks\b/gi, "lorsqu'elle attaque"],
  [/\bwhen\s+it's\s+your\s+turn\b/gi, "pendant ton tour"],
  [/\bon\s+your\s+turn\b/gi, "pendant ton tour"],
  [/\bon\s+(?:the\s+)?opponent's\s+turn\b/gi, "pendant le tour adverse"],
  [
    /\bon\s+(?:the\s+|your\s+)?opponent'?s?\s+side\s+of\s+the\s+field\b/gi,
    "sur le terrain adverse",
  ],
  [/\bon\s+the\s+opponent's\s+side\b/gi, "côté adverse"],
  [/\bis\s+on\s+the\s+enemy\s+field\b/gi, "est sur le terrain adverse"],
  [/\bon\s+the\s+enemy\s+field\b/gi, "sur le terrain adverse"],
  [/\bon\s+your\s+(?:side\s+of\s+the\s+)?field\b/gi, "sur ton terrain"],
  [/\bon\s+the\s+field\b/gi, "sur le terrain"],
  [/\bfor\s+each\s+enemy\s+(?:unit|character)\b/gi, "pour chaque unité ennemie"],
  [/\bfor\s+each\s+friendly\s+(?:unit|character)\b/gi, "pour chaque unité alliée"],
  [/\bfor\s+each\s+card\s+in\s+your\s+hand\b/gi, "pour chaque carte en main"],
  [/\bfor\s+each\b/gi, "pour chaque"],
  [/\byou\s+have\s+in\s+your\s+hand\b/gi, "dans ta main"],
  [/\bin\s+your\s+hand\b/gi, "dans ta main"],
  [/\bin\s+your\s+deck\b/gi, "dans ton deck"],
  [/\bin\s+your\s+graveyard\b/gi, "dans ton cimetière"],
  [/\bin\s+your\s+bank\b/gi, "dans ta Banque"],
  [/\bfrom\s+your\s+SP\s+deck\b/gi, "depuis ton deck SP"],
  [/\bfrom\s+your\s+deck\b/gi, "depuis ton deck"],
  [/\bfrom\s+your\s+hand\b/gi, "depuis ta main"],
  [/\bfrom\s+your\s+graveyard\b/gi, "depuis ton cimetière"],
  [/\bfrom\s+the\s+graveyard\b/gi, "depuis le cimetière"],
  [/\ball\s+friendly\s+units?\b/gi, "toutes tes unités alliées"],
  [/\ball\s+enemy\s+units?\b/gi, "toutes les unités ennemies"],
  [/\b(?:a|one)\s+friendly\s+unit\b/gi, "une unité alliée"],
  [/\b(?:a|one)\s+enemy\s+unit\b/gi, "une unité ennemie"],
  [/\bfriendly\s+units?\b/gi, "unités alliées"],
  [/\bfriendly\s+characters?\b/gi, "personnages alliés"],
  [/\benemy\s+units?\b/gi, "unités ennemies"],
  [/\benemy\s+characters?\b/gi, "personnages ennemis"],
  [/\bfriendly\b/gi, "allié"],
  [/\benemy\b/gi, "ennemi"],
  [/\bopponent's\s+leader\b/gi, "Leader adverse"],
  [/\byour\s+leader\b/gi, "ton Leader"],
  [/\bopponent's\s+hand\b/gi, "la main adverse"],
  [/\byour\s+hand\b/gi, "ta main"],
  [/\buntil\s+end\s+of\s+turn\b/gi, "jusqu'à la fin du tour"],
  [/\buntil\s+the\s+end\s+of\b/gi, "jusqu'à la fin de"],
  [/\bat\s+the\s+end\s+of\s+(?:your\s+|the\s+)?turn\b/gi, "à la fin du tour"],
  [/\bat\s+the\s+start\s+of\s+(?:your\s+|the\s+)?turn\b/gi, "au début du tour"],
  [/\bend\s+of\s+turn\b/gi, "à la fin du tour"],
  [/\bthis\s+turn\b/gi, "ce tour-ci"],
  [/\bnext\s+turn\b/gi, "au prochain tour"],
  [/\bto\s+(?:self|itself)\b/gi, "à cette unité"],
  [/\bto\s+one\b/gi, "à un(e)"],
  [/\bto\s+all\b/gi, "à tous les"],
  [/\bto\s+a\b/gi, "à un(e)"],
  [/\bother\s+than\b/gi, "autre que"],
  [/\bor\s+less\b/gi, "ou moins"],
  [/\bor\s+(?:more|higher)\b/gi, "ou plus"],
  [/\benergy\s+limit\b/gi, "limite d'Énergie"],
  [/\blife\s+points\b/gi, "Points de Vie"],
  [/\bof\s+each\s+energy\s+cost/gi, "de chaque coût d'Énergie"],
  [/\bCost\s*(\d+)/gi, "Coût $1"],
  [/\bATK\b/g, "ATQ"],
  [/\bHP\b/g, "PV"],
  [/\bDMG\b/g, "dégâts"],
  // Final word-level cleanup so no dangling English connectors remain
  [/\bAdds?\b/gi, "Ajoute"],
  [/\bDraws?\b/gi, "Pioche"],
  [/\bReturns?\b/gi, "Renvoie"],
  [/\bDestroys?\b/gi, "Détruit"],
  [/\bKills?\b/gi, "Élimine"],
  [/\bRemoves?\b/gi, "Retire"],
  [/\bReduces?\b/gi, "Réduit"],
  [/\bRestores?\b/gi, "Restaure"],
  [/\bRecovers?\b/gi, "Récupère"],
  [/\bHeals?\b/gi, "Soigne"],
  [/\bActivates?\b/gi, "S'active"],
  [/\bTriggers?\b/gi, "Déclenche"],
  [/\bTriggered\b/gi, "déclenché"],
  [/\bConsumes?\b/gi, "Consomme"],
  [/\bSelects?\b/gi, "Choisis"],
  [/\bOpponent'?s?\b/gi, "Adversaire"],
  [/\bCharacters?\b/gi, "personnage(s)"],
  [/\b(?<!\p{L})Units?(?!é)/giu, "unité(s)"],
  [/\bCards?\b/gi, "carte(s)"],
  [/\bEvents?\b/gi, "Événement"],
  [/\bEffects?\b/gi, "effet(s)"],
  [/\bGraveyard\b/gi, "cimetière"],
  [/\bBank\b/gi, "Banque"],
  [/\bEnergy\b/gi, "Énergie"],
  [/\bAttack\b/gi, "attaque"],
  [/\bDamage\b/gi, "dégâts"],
  [/\bField\b/gi, "terrain"],
  [/\bHand\b/gi, "main"],
  [/\bCost\b/gi, "coût"],
  [/\bLimit\b/gi, "limite"],
  [/\bTurn\b/gi, "tour"],
  [/\bRandomly\b/gi, "aléatoirement"],
  [/\bRandom\b/gi, "aléatoire"],
  [/\bEqual\b/gi, "égal"],
  [/\bEach\b/gi, "chaque"],
  [/\bEvery\b/gi, "chaque"],
  [/\bThen\b/gi, "puis"],
  [/\bUntil\b/gi, "jusqu'à"],
  [/\bWhen\b/gi, "Quand"],
  [/\bOnly\b/gi, "seul"],
  [/\bIf\b/gi, "Si"],
  [/\bWith\b/gi, "avec"],
  [/\bFrom\b/gi, "depuis"],
  [/\bInto\b/gi, "dans"],
  [/\bAll\b/gi, "tous"],
  [/\bOther\b/gi, "autres"],
  [/\bYour\b/gi, "ton"],
  [/\bYou\b/gi, "tu"],
  [/\bIts own\b/gi, "son propre"],
  [/\bIts\b/gi, "son"],
  [/\bTheir\b/gi, "leur"],
  [/\bThis\b/gi, "cette"],
  [/\bThat\b/gi, "qui"],
  [/\bThe\b/gi, "le"],
  [/\bAnd\b/gi, "et"],
  [/\bOr\b/gi, "ou"],
  [/\bTo\b/gi, "à"],
  [/\bOf\b/gi, "de"],
  [/\bIn\b/gi, "dans"],
  [/\bOn\b/gi, "sur"],
  [/\bFor\b/gi, "pour"],
  [/\bNot\b/gi, "non"],
  [/\bNo\b/gi, "aucun"],
  [/\bIs\b/gi, "est"],
  [/\bAre\b/gi, "sont"],
  [/\bHave\b/gi, "as"],
  [/\bHas\b/gi, "a"],
  [/\bMore\b/gi, "plus"],
  [/\bLess\b/gi, "moins"],
  [/\bPoints\b/gi, "points"],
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

/** Extracts colored symbol pills from a requirement string (e.g. "Purple Purple Consumed" -> 2 Purple pills). */
export function extractSymbolPills(requirements: string): SymbolRequirementPill[] {
  if (!requirements || requirements.toLowerCase() === "none") return [];
  const lower = requirements.toLowerCase();
  const mode: "owned" | "consumed" = lower.includes("consumed") ? "consumed" : "owned";
  const pills: SymbolRequirementPill[] = [];
  const order: readonly Exclude<CardIcon, "">[] = ["Blue", "Purple", "Green", "Yellow"];
  for (const color of order) {
    const count = (lower.match(new RegExp(`\\b${color.toLowerCase()}\\b`, "g")) ?? []).length;
    for (let i = 0; i < count; i++) {
      pills.push({ color, mode });
    }
  }
  return pills;
}

/** Returns the colored symbol pill required to summon a Special (SP) card onto the battlefield. */
export function getSpSummonPills(card: CwCard): SymbolRequirementPill[] {
  if (card.type !== "Special") return [];
  if (
    card.icon === "Blue" ||
    card.icon === "Purple" ||
    card.icon === "Green" ||
    card.icon === "Yellow"
  ) {
    return [{ color: card.icon, mode: "sp" }];
  }
  return [];
}

export function translateRequirements(req: string, locale: string): string {
  if (!req || req.toLowerCase() === "none") return "";
  if (locale !== "fr") return req;

  const exact = REQUIREMENTS_EXACT_FR[req.trim()];
  if (exact !== undefined) return exact;

  const lower = req.toLowerCase();
  const parts: string[] = [];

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

  let out = translateEffectDescription(req, "fr");
  out = out
    .replace(/\bFriendly Unit\b/gi, "Unité alliée présente")
    .replace(/\bFriendly\b/gi, "Allié requis :")
    .replace(/\bTaken dégâts\b/gi, "Après avoir subi des dégâts")
    .replace(/\bKO'd\b/gi, "mis K.O.")
    .replace(/\bNo\b/gi, "Aucun");
  return out;
}

export function translateEffectDescription(desc: string, locale: string): string {
  if (!desc || locale !== "fr") return desc;
  const trimmed = desc.trim();
  const exact = EFFECTS_EXACT_FR[trimmed];
  if (exact !== undefined) return exact;
  let out = translateCardName(trimmed, "fr");
  for (const [re, rep] of EFFECT_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out.replace(/\s+/g, " ").trim();
}

export function localizeCardForDisplay(
  card: CwCard,
  locale: string,
): {
  name: string;
  abilities: string[];
  spSummonPills: SymbolRequirementPill[];
  effects: {
    trigger: string;
    requirements: string;
    symbolPills: SymbolRequirementPill[];
    description: string;
  }[];
} {
  return {
    name: translateCardName(card.name, locale),
    abilities: card.abilities.map((a) => translateAbility(a, locale)),
    spSummonPills: getSpSummonPills(card),
    effects: card.effects.map((e: CardEffect) => ({
      trigger: translateTrigger(e.trigger, locale),
      requirements: translateRequirements(e.requirements, locale),
      symbolPills: extractSymbolPills(e.requirements),
      description: translateEffectDescription(e.description, locale),
    })),
  };
}
