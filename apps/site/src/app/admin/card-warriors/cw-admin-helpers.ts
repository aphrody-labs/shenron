// SPDX-License-Identifier: Apache-2.0
import type { AbilityType, CustomEffectKind, CustomEffectSpec } from "@/lib/card-warriors/types";

export const ALL_ABILITIES: readonly AbilityType[] = [
  "Guard",
  "Swift",
  "Piercing Strike",
  "Natural Recovery",
  "Negate Damage",
  "Rush",
  "Overpower",
  "Surge",
];

export const TRIGGER_PRESETS = [
  "",
  "On Deployment",
  "On Attack",
  "On KO",
  "At Turn End",
  "Activate",
  "Passive",
] as const;

export function triggerI18nKey(trigger: string): string {
  switch (trigger) {
    case "On Deployment":
      return "adminTriggers.onDeployment";
    case "On Attack":
      return "adminTriggers.onAttack";
    case "On KO":
      return "adminTriggers.onKo";
    case "At Turn End":
      return "adminTriggers.atTurnEnd";
    case "Activate":
      return "adminTriggers.activate";
    case "Passive":
      return "adminTriggers.passive";
    default:
      return "adminTriggers.none";
  }
}

export interface EffectDraft {
  trigger: string;
  requirements: string;
  kind: CustomEffectKind;
  amount: string;
  hpAmount: string;
  description: string;
  customDescEdited?: boolean;
}

export interface EffectKindMeta {
  kind: CustomEffectKind;
  defaultAmount?: number;
  defaultHpAmount?: number;
  amountField?: "cards" | "damage" | "heal" | "atk" | "energy" | "turns" | "scope";
  hasHpField?: boolean;
  step?: number;
  min?: number;
  max?: number;
}

export const EFFECT_KIND_CATALOG: readonly EffectKindMeta[] = [
  { kind: "draw", defaultAmount: 2, amountField: "cards", step: 1, min: 1, max: 5 },
  {
    kind: "damage_unit",
    defaultAmount: 3000,
    amountField: "damage",
    step: 500,
    min: 500,
    max: 30000,
  },
  {
    kind: "damage_all_enemies",
    defaultAmount: 2000,
    amountField: "damage",
    step: 500,
    min: 500,
    max: 25000,
  },
  {
    kind: "damage_leader",
    defaultAmount: 3000,
    amountField: "damage",
    step: 500,
    min: 500,
    max: 30000,
  },
  { kind: "destroy_unit" },
  { kind: "destroy_all_enemies" },
  { kind: "bounce_unit" },
  { kind: "freeze_unit", defaultAmount: 1, amountField: "turns", step: 1, min: 1, max: 2 },
  {
    kind: "heal_leader",
    defaultAmount: 4000,
    amountField: "heal",
    step: 500,
    min: 500,
    max: 20000,
  },
  {
    kind: "heal_allies",
    defaultAmount: 2500,
    amountField: "heal",
    step: 500,
    min: 500,
    max: 15000,
  },
  {
    kind: "buff_self",
    defaultAmount: 2000,
    defaultHpAmount: 2000,
    amountField: "atk",
    hasHpField: true,
    step: 500,
    min: 0,
    max: 25000,
  },
  {
    kind: "buff_ally",
    defaultAmount: 2000,
    defaultHpAmount: 1000,
    amountField: "atk",
    hasHpField: true,
    step: 500,
    min: 0,
    max: 25000,
  },
  {
    kind: "buff_all_allies",
    defaultAmount: 1500,
    defaultHpAmount: 1500,
    amountField: "atk",
    hasHpField: true,
    step: 500,
    min: 0,
    max: 20000,
  },
  {
    kind: "debuff_enemy",
    defaultAmount: 2500,
    defaultHpAmount: 1000,
    amountField: "atk",
    hasHpField: true,
    step: 500,
    min: 0,
    max: 25000,
  },
  {
    kind: "debuff_all_enemies",
    defaultAmount: 2000,
    defaultHpAmount: 1000,
    amountField: "atk",
    hasHpField: true,
    step: 500,
    min: 0,
    max: 20000,
  },
  { kind: "gain_energy", defaultAmount: 2, amountField: "energy", step: 1, min: 1, max: 5 },
  { kind: "increase_max_energy", defaultAmount: 1, amountField: "energy", step: 1, min: 1, max: 3 },
  { kind: "bank_energy", defaultAmount: 2, amountField: "energy", step: 1, min: 1, max: 5 },
  { kind: "unlock_bank" },
  { kind: "grant_shield", defaultAmount: 1, amountField: "scope", step: 1, min: 1, max: 2 },
  { kind: "grant_guard" },
  { kind: "grant_swift", defaultAmount: 1, amountField: "scope", step: 1, min: 1, max: 2 },
  { kind: "discard_enemy", defaultAmount: 1, amountField: "cards", step: 1, min: 1, max: 3 },
  { kind: "recover_graveyard", defaultAmount: 1, amountField: "cards", step: 1, min: 1, max: 3 },
  { kind: "summon_sp" },
  { kind: "custom_text" },
];

export const EFFECT_META_BY_KIND = new Map<CustomEffectKind, EffectKindMeta>(
  EFFECT_KIND_CATALOG.map((m) => [m.kind, m]),
);

export function buildAutoEffectDescription(
  kind: CustomEffectKind,
  amountNum: number,
  hpNum: number,
): string {
  switch (kind) {
    case "draw":
      return `Pioche ${Math.max(1, amountNum || 1)} carte(s).`;
    case "damage_unit":
      return `Inflige ${Math.max(500, amountNum || 2000)} dégâts à un personnage adverse au choix.`;
    case "damage_all_enemies":
      return `Inflige ${Math.max(500, amountNum || 2000)} dégâts à tous les personnages adverses.`;
    case "damage_leader":
      return `Inflige ${Math.max(500, amountNum || 2000)} dégâts directs au Leader adverse.`;
    case "destroy_unit":
      return "Met K.O. un personnage adverse au choix sur le terrain.";
    case "destroy_all_enemies":
      return "Met K.O. tous les personnages adverses sur le terrain.";
    case "bounce_unit":
      return "Renvoie un personnage adverse au choix dans la main de son propriétaire.";
    case "freeze_unit":
      return `Bloque un personnage adverse au choix (ne peut plus attaquer pendant ${Math.max(1, amountNum || 1)} tour(s)).`;
    case "heal_leader":
      return `Restaure ${Math.max(500, amountNum || 3000)} PV à ton Leader.`;
    case "heal_allies":
      return `Soigne ${Math.max(500, amountNum || 2000)} PV à tous tes personnages alliés.`;
    case "buff_self":
      return `Gagne +${amountNum} ATQ et +${hpNum} PV.`;
    case "buff_ally":
      return `Confère +${amountNum} ATQ et +${hpNum} PV à un personnage allié.`;
    case "buff_all_allies":
      return `Confère +${amountNum} ATQ et +${hpNum} PV à tous tes personnages alliés.`;
    case "debuff_enemy":
      return `Réduit de -${amountNum} ATQ et -${hpNum} PV un personnage adverse au choix.`;
    case "debuff_all_enemies":
      return `Réduit de -${amountNum} ATQ et -${hpNum} PV tous les personnages adverses.`;
    case "gain_energy":
      return `Gagne +${Math.max(1, amountNum || 1)} Énergie pour ce tour.`;
    case "increase_max_energy":
      return `Augmente définitivement ta limite d'Énergie de +${Math.max(1, amountNum || 1)}.`;
    case "bank_energy":
      return `Ajoute +${Math.max(1, amountNum || 2)} Énergie dans ta Banque d'Énergie.`;
    case "unlock_bank":
      return "Réactive ta Banque d'Énergie (utilisable une fois de plus).";
    case "grant_shield":
      return amountNum >= 2
        ? "Confère Annule Dégâts (Bouclier) à tous tes personnages alliés."
        : "Confère Annule Dégâts (Bouclier) à cette unité.";
    case "grant_guard":
      return "Confère Garde à cette unité.";
    case "grant_swift":
      return amountNum >= 2
        ? "Confère Vif (attaque immédiate) à tous tes personnages alliés."
        : "Confère Vif (attaque immédiate) à cette unité.";
    case "discard_enemy":
      return `Force l'adversaire à défausser ${Math.max(1, amountNum || 1)} carte(s) de sa main.`;
    case "recover_graveyard":
      return `Récupère ${Math.max(1, amountNum || 1)} carte(s) depuis ton cimetière vers ta main.`;
    case "summon_sp":
      return "Invoque gratuitement la première carte SP de ton deck SP sur le terrain.";
    default:
      return "";
  }
}

export function makeDefaultEffectDraft(kind: CustomEffectKind = "damage_unit"): EffectDraft {
  const meta = EFFECT_META_BY_KIND.get(kind);
  const amt = meta?.defaultAmount ?? 0;
  const hp = meta?.defaultHpAmount ?? 0;
  return {
    trigger: "On Deployment",
    requirements: "",
    kind,
    amount: amt ? String(amt) : "",
    hpAmount: hp ? String(hp) : "",
    description: buildAutoEffectDescription(kind, amt, hp),
    customDescEdited: false,
  };
}

export function draftToEffectPayload(ef: EffectDraft): {
  trigger: string;
  requirements: string;
  description: string;
  spec?: CustomEffectSpec;
} {
  const meta = EFFECT_META_BY_KIND.get(ef.kind);
  const amountNum = ef.amount.trim() ? Math.max(0, Math.trunc(Number(ef.amount) || 0)) : undefined;
  const hpNum =
    meta?.hasHpField && ef.hpAmount.trim()
      ? Math.max(0, Math.trunc(Number(ef.hpAmount) || 0))
      : undefined;
  const spec: CustomEffectSpec | undefined =
    ef.kind === "custom_text"
      ? undefined
      : {
          kind: ef.kind,
          ...(amountNum !== undefined ? { amount: amountNum } : {}),
          ...(hpNum !== undefined ? { hpAmount: hpNum } : {}),
        };
  return {
    trigger: ef.trigger,
    requirements: ef.requirements,
    description:
      ef.description.trim() || buildAutoEffectDescription(ef.kind, amountNum ?? 0, hpNum ?? 0),
    ...(spec ? { spec } : {}),
  };
}

export async function optimizeCardImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("invalid_image_format");
  }
  if (file.type === "image/gif" && file.size <= 1_400_000) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("read_failed"));
      reader.readAsDataURL(file);
    });
  }
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("invalid_image_format"));
      el.src = bitmapUrl;
    });
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 500) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 720) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas_unavailable");
    ctx.drawImage(img, 0, 0, w, h);
    const webp = canvas.toDataURL("image/webp", 0.88);
    if (webp.startsWith("data:image/webp;base64,") && webp.length <= 1_800_000) return webp;
    const jpeg = canvas.toDataURL("image/jpeg", 0.88);
    if (jpeg.length <= 1_800_000) return jpeg;
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
