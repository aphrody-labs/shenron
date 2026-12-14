// SPDX-License-Identifier: Apache-2.0
import type { LegendsElement, LegendsRarity } from "@/lib/legends-data";
import type { DokkanAlignment, DokkanRarity, DokkanType } from "@/lib/dokkan-data";

/** Official Dragon Ball Legends UI icons (fr.dblegends.net) */
export const DBL_ELEMENT_ICON: Record<LegendsElement, string> = {
  RED: "https://fr.dblegends.net/assets/element_icons/Cmn_icnAttributeRED1.webp",
  YEL: "https://fr.dblegends.net/assets/element_icons/Cmn_icnAttributeYEL1.webp",
  PUR: "https://fr.dblegends.net/assets/element_icons/Cmn_icnAttributePUR1.webp",
  GRN: "https://fr.dblegends.net/assets/element_icons/Cmn_icnAttributeGRN1.webp",
  BLU: "https://fr.dblegends.net/assets/element_icons/Cmn_icnAttributeBLU1.webp",
};

export const DBL_RARITY_ICON: Record<LegendsRarity, string> = {
  ULTRA: "https://fr.dblegends.net/assets/icon_elements/MChaIco_txtRarityUL.webp",
  LL: "https://fr.dblegends.net/assets/icon_elements/MChaIco_txtRaritySP.webp",
  SP: "https://fr.dblegends.net/assets/icon_elements/MChaIco_txtRaritySP.webp",
  EX: "https://fr.dblegends.net/assets/icon_elements/MChaIco_txtRarityEX.webp",
  HE: "https://fr.dblegends.net/assets/icon_elements/MChaIco_txtRarityHE.webp",
};

export const DBL_LF_BANNER_ICON = "https://fr.dblegends.net/assets/icon_elements/lfbanner.webp";
export const DBL_ZENKAI_FRAME_ICON = "https://fr.dblegends.net/assets/ui/fx/zenkai-frame.webp";
export const DBL_TAG_CHANGE_ICON =
  "https://fr.dblegends.net/assets/icon_elements/MChaIco_icnTagChange.webp";

/** Official Dokkan Battle UI icons (dokkanbattle.net) */
const DOKKAN_TYPE_COL: Record<DokkanType, number> = {
  AGL: 0,
  TEQ: 1,
  INT: 2,
  STR: 3,
  PHY: 4,
};

export function getDokkanTypeIcon(type: DokkanType, alignment: DokkanAlignment): string {
  const klass = alignment === "Extreme" ? 2 : 1;
  const col = DOKKAN_TYPE_COL[type];
  return `https://dokkanbattle.net/assets/layout/en/image/character/cha_type_icon_${klass}${col}.png`;
}

export function getDokkanNeutralTypeIcon(type: DokkanType): string {
  const col = DOKKAN_TYPE_COL[type];
  return `https://dokkanbattle.net/assets/layout/en/image/character/cha_type_icon_0${col}.png`;
}

export const DOKKAN_RARITY_ICON: Record<DokkanRarity, string> = {
  LR: "https://dokkanbattle.net/assets/layout/image/character/cha_rare_sm_lr.webp",
  TUR: "https://dokkanbattle.net/assets/layout/image/character/cha_rare_sm_ur.webp",
};
