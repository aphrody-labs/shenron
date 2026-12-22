// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CARD_BY_ID,
  CARD_LIST,
  cardThumbUrl,
  registerCustomCards,
} from "@/lib/card-warriors/catalog";
import type { PromoCodeSummary } from "@/lib/card-warriors/economy-extras";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type {
  AbilityType,
  CardIcon,
  CardRarity,
  CardType,
  CustomEffectKind,
  CustomEffectSpec,
  CwCard,
} from "@/lib/card-warriors/types";
import { CwCardVisual } from "@/components/card-warriors/CwCardVisual";
import "@/app/card-warriors/card-warriors.css";

interface CardWarriorsAdminStudioProps {
  initialCards: CwCard[];
  initialCodes: PromoCodeSummary[];
}

const ALL_ABILITIES: readonly AbilityType[] = [
  "Guard",
  "Swift",
  "Piercing Strike",
  "Natural Recovery",
  "Negate Damage",
  "Rush",
  "Overpower",
  "Surge",
];

const TRIGGER_PRESETS = [
  "",
  "On Deployment",
  "On Attack",
  "On KO",
  "At Turn End",
  "Activate",
  "Passive",
] as const;

interface EffectDraft {
  trigger: string;
  requirements: string;
  kind: CustomEffectKind;
  amount: string;
  hpAmount: string;
  description: string;
  customDescEdited?: boolean;
}

interface EffectKindMeta {
  kind: CustomEffectKind;
  defaultAmount?: number;
  defaultHpAmount?: number;
  amountField?: "cards" | "damage" | "heal" | "atk" | "energy" | "turns" | "scope";
  hasHpField?: boolean;
  step?: number;
  min?: number;
  max?: number;
}

const EFFECT_KIND_CATALOG: readonly EffectKindMeta[] = [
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

const EFFECT_META_BY_KIND = new Map<CustomEffectKind, EffectKindMeta>(
  EFFECT_KIND_CATALOG.map((m) => [m.kind, m]),
);

function buildAutoEffectDescription(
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

function makeDefaultEffectDraft(kind: CustomEffectKind = "damage_unit"): EffectDraft {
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

function draftToEffectPayload(ef: EffectDraft): {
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

function generateRandomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let partA = "";
  let partB = "";
  for (let i = 0; i < 4; i++) {
    partA += alphabet[Math.floor(Math.random() * alphabet.length)];
    partB += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `DBCW-${partA}-${partB}`;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addHoursToDatetimeLocal(hours: number): string {
  return toDatetimeLocalValue(new Date(Date.now() + hours * 3_600_000).toISOString());
}

/**
 * Optimizes an uploaded image file client-side via offscreen Canvas (max 720px, crisp WebP/PNG)
 * so uploads never fail due to huge camera/artwork file sizes or incompatible formats.
 */
async function optimizeCardImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("invalid_image_format");
  }
  // Keep small animated GIFs intact under 1.4 MB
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

    // Prefer WebP for crisp quality & tiny size, fallback to PNG if browser doesn't encode WebP
    const webp = canvas.toDataURL("image/webp", 0.88);
    if (webp.startsWith("data:image/webp;base64,") && webp.length <= 1_800_000) {
      return webp;
    }
    const jpeg = canvas.toDataURL("image/jpeg", 0.88);
    if (jpeg.length <= 1_800_000) return jpeg;
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function CardWarriorsAdminStudio({
  initialCards,
  initialCodes,
}: CardWarriorsAdminStudioProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [studioTab, setStudioTab] = useState<"cards" | "codes">("cards");
  const [customCards, setCustomCards] = useState<CwCard[]>(() => {
    registerCustomCards(initialCards);
    return initialCards;
  });
  const [codes, setCodes] = useState<PromoCodeSummary[]>(initialCodes);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null);

  // --- CUSTOM EXCLUSIVE CARD EDITOR STATE ---
  const [editingCardId, setEditingCardId] = useState<number | null>(null);
  const [cardName, setCardName] = useState("");
  const [cardSubName, setCardSubName] = useState("");
  const [cardSet, setCardSet] = useState("EX");
  const [cardGroups, setCardGroups] = useState("Exclusif DBFR");
  const [cardType, setCardType] = useState<CardType>("Character");
  const [cardRarity, setCardRarity] = useState<CardRarity>(4);
  const [cardCost, setCardCost] = useState("5");
  const [cardIcon, setCardIcon] = useState<CardIcon>("Yellow");
  const [cardAttack, setCardAttack] = useState("9500");
  const [cardHp, setCardHp] = useState("9000");
  const [cardAbilities, setCardAbilities] = useState<AbilityType[]>([]);
  const [cardEffects, setCardEffects] = useState<EffectDraft[]>([
    makeDefaultEffectDraft("damage_unit"),
  ]);
  const [cardIsExclusive, setCardIsExclusive] = useState(true);
  const [cardNote, setCardNote] = useState("");
  const [cardImageData, setCardImageData] = useState<string | null>(null);
  const [cardImageUrl, setCardImageUrl] = useState("");
  const [clearCardImage, setClearCardImage] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // --- PROMO CODE EDITOR STATE (CREATE + EDIT + MULTI-USE + CUSTOM DURATION) ---
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [rewardZeni, setRewardZeni] = useState("0");
  const [rewardShards, setRewardShards] = useState("0");
  const [rewardPackId, setRewardPackId] = useState("");
  const [rewardPackQty, setRewardPackQty] = useState("1");
  const [selectedCardIds, setSelectedCardIds] = useState<number[]>([]);
  const [cardSearch, setCardSearch] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [maxUsesPerUser, setMaxUsesPerUser] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [codeActive, setCodeActive] = useState(true);

  const allSelectableCards = useMemo(() => [...customCards, ...CARD_LIST], [customCards]);

  const matchingCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) {
      return [...customCards, ...CARD_LIST.filter((c) => c.rarity === 4)].slice(0, 18);
    }
    return allSelectableCards
      .filter((c) => {
        const fr = translateCardName(c.name, locale);
        return (
          String(c.id).includes(q) ||
          c.name.toLowerCase().includes(q) ||
          fr.toLowerCase().includes(q) ||
          c.subName.toLowerCase().includes(q) ||
          c.set.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [allSelectableCards, cardSearch, customCards, locale]);

  const livePreviewCard: CwCard = useMemo(
    () => ({
      id: editingCardId ?? 99999,
      set: cardSet.trim().toUpperCase() || "EX",
      name: cardName.trim() || t("adminCardPreviewDefaultName"),
      subName: cardSubName.trim(),
      groups: cardGroups
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean),
      rarity: cardRarity,
      cost: Math.max(0, Math.min(15, Number(cardCost) || 0)),
      type: cardType,
      icon: cardIcon,
      attack: cardType === "Event" ? null : Math.max(0, Number(cardAttack) || 0),
      hp: cardType === "Event" ? null : Math.max(0, Number(cardHp) || 0),
      abilities: cardAbilities,
      effects: cardEffects
        .map(draftToEffectPayload)
        .filter((e) => e.description.trim() || e.spec)
        .map((e) => ({
          types: e.spec ? [e.spec.kind] : ["custom"],
          trigger: e.trigger,
          requirements: e.requirements,
          description: e.description.trim(),
          ...(e.spec ? { spec: e.spec } : {}),
        })),
      imageUrl: clearCardImage ? null : cardImageData || cardImageUrl.trim() || null,
      isCustom: true,
      isExclusive: cardIsExclusive,
      customNote: cardNote.trim(),
    }),
    [
      cardAbilities,
      cardAttack,
      cardCost,
      cardEffects,
      cardGroups,
      cardHp,
      cardIcon,
      cardImageData,
      cardImageUrl,
      cardIsExclusive,
      cardName,
      cardNote,
      cardRarity,
      cardSet,
      cardSubName,
      cardType,
      clearCardImage,
      editingCardId,
      t,
    ],
  );

  const reloadAll = async () => {
    const [cardsRes, codesRes] = await Promise.all([
      fetch("/api/admin/card-warriors/cards", { cache: "no-store" }),
      fetch("/api/admin/card-warriors/codes", { cache: "no-store" }),
    ]);
    const cardsJson = (await cardsRes.json()) as { ok: boolean; cards?: CwCard[] };
    const codesJson = (await codesRes.json()) as { ok: boolean; codes?: PromoCodeSummary[] };
    if (cardsJson.ok && cardsJson.cards) {
      registerCustomCards(cardsJson.cards);
      setCustomCards(cardsJson.cards);
    }
    if (codesJson.ok && codesJson.codes) {
      setCodes(codesJson.codes);
    }
  };

  const resetCardForm = () => {
    setEditingCardId(null);
    setCardName("");
    setCardSubName("");
    setCardSet("EX");
    setCardGroups("Exclusif DBFR");
    setCardType("Character");
    setCardRarity(4);
    setCardCost("5");
    setCardIcon("Yellow");
    setCardAttack("9500");
    setCardHp("9000");
    setCardAbilities([]);
    setCardEffects([makeDefaultEffectDraft("damage_unit")]);
    setCardIsExclusive(true);
    setCardNote("");
    setCardImageData(null);
    setCardImageUrl("");
    setClearCardImage(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const loadCardForEdit = (c: CwCard) => {
    setEditingCardId(c.id);
    setCardName(c.name);
    setCardSubName(c.subName);
    setCardSet(c.set || "EX");
    setCardGroups(c.groups.join(", "));
    setCardType(c.type === "Support" ? "Character" : c.type);
    setCardRarity(c.rarity);
    setCardCost(String(c.cost));
    setCardIcon(c.icon);
    setCardAttack(c.attack !== null ? String(c.attack) : "0");
    setCardHp(c.hp !== null ? String(c.hp) : "0");
    setCardAbilities([...c.abilities]);
    setCardEffects(
      c.effects.length > 0
        ? c.effects.map((e) => ({
            trigger: e.trigger,
            requirements: e.requirements,
            kind: e.spec?.kind ?? "custom_text",
            amount: e.spec?.amount !== undefined ? String(e.spec.amount) : "",
            hpAmount: e.spec?.hpAmount !== undefined ? String(e.spec.hpAmount) : "",
            description: e.description,
            customDescEdited: true,
          }))
        : [makeDefaultEffectDraft("damage_unit")],
    );
    setCardIsExclusive(c.isExclusive !== false);
    setCardNote(c.customNote ?? "");
    setCardImageData(null);
    setCardImageUrl(c.imageUrl ?? "");
    setClearCardImage(false);
    setStudioTab("cards");
    setFeedback(null);
  };

  const handleImageFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadingImg(true);
    setFeedback(null);
    try {
      const optimized = await optimizeCardImageToDataUrl(file);
      setCardImageData(optimized);
      setClearCardImage(false);
    } catch {
      setFeedback({ msg: t("adminCardErrImageUpload"), isError: true });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        id: editingCardId ?? undefined,
        name: cardName.trim(),
        subName: cardSubName.trim(),
        set: cardSet.trim().toUpperCase() || "EX",
        groups: cardGroups
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean),
        rarity: cardRarity,
        cost: Number(cardCost) || 0,
        type: cardType,
        icon: cardIcon,
        attack: cardType === "Event" ? null : Number(cardAttack) || 0,
        hp: cardType === "Event" ? null : Number(cardHp) || 0,
        abilities: cardAbilities,
        effects: cardEffects
          .map(draftToEffectPayload)
          .filter((ef) => ef.description.trim().length > 0 || Boolean(ef.spec)),
        imageData: cardImageData,
        imageUrl: !cardImageData && cardImageUrl.trim() ? cardImageUrl.trim() : null,
        clearImage: clearCardImage,
        isExclusive: cardIsExclusive,
        customNote: cardNote.trim(),
      };
      const res = await fetch("/api/admin/card-warriors/cards", {
        method: editingCardId ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setFeedback({ msg: t("adminCardErrSave"), isError: true });
        return;
      }
      setFeedback({ msg: editingCardId ? t("adminCardUpdated") : t("adminCardCreated") });
      resetCardForm();
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCard = async (id: number) => {
    setBusy(true);
    try {
      await fetch(`/api/admin/card-warriors/cards?id=${id}`, { method: "DELETE" });
      if (editingCardId === id) resetCardForm();
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  // --- PROMO CODES HANDLERS ---
  const resetCodeForm = () => {
    setEditingCodeId(null);
    setCode("");
    setDescription("");
    setRewardZeni("0");
    setRewardShards("0");
    setRewardPackId("");
    setRewardPackQty("1");
    setSelectedCardIds([]);
    setMaxUses("");
    setMaxUsesPerUser("1");
    setExpiresAt("");
    setCodeActive(true);
  };

  const loadCodeForEdit = (item: PromoCodeSummary) => {
    setEditingCodeId(item.id);
    setCode(item.code);
    setDescription(item.description);
    setRewardZeni(String(item.rewardZeni));
    setRewardShards(String(item.rewardShards));
    setRewardPackId(item.rewardPackId ?? "");
    setRewardPackQty(String(item.rewardPackQty || 1));
    setSelectedCardIds([...item.rewardCardIds]);
    setMaxUses(item.maxUses !== null ? String(item.maxUses) : "");
    setMaxUsesPerUser(item.maxUsesPerUser !== null ? String(item.maxUsesPerUser) : "");
    setExpiresAt(toDatetimeLocalValue(item.expiresAt));
    setCodeActive(item.active);
    setStudioTab("codes");
    setFeedback(null);
  };

  const startCodeForExclusiveCard = (card: CwCard) => {
    resetCodeForm();
    setCode(generateRandomCode());
    setDescription(card.name);
    setSelectedCardIds([card.id]);
    setStudioTab("codes");
  };

  const handleSaveCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        id: editingCodeId ?? undefined,
        code,
        description,
        rewardZeni: Number(rewardZeni) || 0,
        rewardShards: Number(rewardShards) || 0,
        rewardPackId: rewardPackId || null,
        rewardPackQty: rewardPackId ? Number(rewardPackQty) || 1 : 0,
        rewardCardIds: selectedCardIds,
        maxUses: maxUses.trim() ? Number(maxUses) : null,
        maxUsesPerUser: maxUsesPerUser.trim() ? Number(maxUsesPerUser) : null,
        expiresAt: expiresAt.trim() ? new Date(expiresAt).toISOString() : null,
        active: codeActive,
      };
      const res = await fetch("/api/admin/card-warriors/codes", {
        method: editingCodeId ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setFeedback({
          msg:
            data.error === "code_already_exists"
              ? t("adminCodesErrDuplicate")
              : data.error === "empty_rewards"
                ? t("adminCodesErrEmptyRewards")
                : t("adminCodesErrInvalid"),
          isError: true,
        });
        return;
      }
      setFeedback({ msg: editingCodeId ? t("adminCodesUpdated") : t("adminCodesCreated") });
      resetCodeForm();
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCode = async (id: string, active: boolean) => {
    setBusy(true);
    try {
      await fetch("/api/admin/card-warriors/codes", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, active }),
      });
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCode = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/admin/card-warriors/codes?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (editingCodeId === id) resetCodeForm();
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              {t("adminCodesKicker")}
            </p>
            <h1 className="mt-1 text-2xl font-black text-foreground">
              {t("adminStudioPageTitle")}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{t("adminStudioPageDesc")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setStudioTab("cards");
                setFeedback(null);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
                studioTab === "cards"
                  ? "bg-primary text-primary-foreground shadow"
                  : "border border-border bg-background text-foreground hover:bg-muted"
              }`}
            >
              {t("adminStudioTabCards", { count: customCards.length })}
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioTab("codes");
                setFeedback(null);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
                studioTab === "codes"
                  ? "bg-primary text-primary-foreground shadow"
                  : "border border-border bg-background text-foreground hover:bg-muted"
              }`}
            >
              {t("adminStudioTabCodes", { count: codes.length })}
            </button>
          </div>
        </div>
      </header>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.isError
              ? "border-destructive/50 bg-destructive/10 text-destructive"
              : "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* ==================== TAB 1: EXCLUSIVE CUSTOM CARDS STUDIO ==================== */}
      {studioTab === "cards" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <form
              onSubmit={handleSaveCard}
              className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-black text-foreground">
                  {editingCardId
                    ? t("adminCardEditTitle", { id: editingCardId })
                    : t("adminCardCreateTitle")}
                </h2>
                {editingCardId && (
                  <button
                    type="button"
                    onClick={resetCardForm}
                    className="rounded-lg border border-border px-3 py-1 text-xs font-bold text-foreground hover:bg-muted"
                  >
                    {t("adminCancelEdit")}
                  </button>
                )}
              </div>

              {/* Image Upload Dropzone (Auto-optimized client-side WebP/PNG + Magic-byte verified server-side) */}
              <div className="space-y-2 rounded-xl border-2 border-dashed border-primary/45 bg-muted/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-foreground">
                      {t("adminCardImageUploadTitle")}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {t("adminCardImageUploadHint")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => void handleImageFileSelected(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImg}
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg bg-primary px-3.5 py-2 text-xs font-black text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {uploadingImg ? t("loading") : t("adminCardBtnPickImage")}
                    </button>
                    {(cardImageData || cardImageUrl) && !clearCardImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setCardImageData(null);
                          setCardImageUrl("");
                          setClearCardImage(true);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="rounded-lg border border-destructive/50 px-3 py-2 text-xs font-bold text-destructive hover:bg-destructive/10"
                      >
                        {t("adminCardBtnClearImage")}
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="url"
                  value={cardImageUrl}
                  onChange={(e) => {
                    setCardImageUrl(e.target.value);
                    setCardImageData(null);
                    setClearCardImage(false);
                  }}
                  placeholder={t("adminCardImageUrlPlaceholder")}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                />
              </div>

              {/* Identity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldName")}
                  </label>
                  <input
                    type="text"
                    required
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    placeholder={t("adminCardFieldNamePlaceholder")}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldSubName")}
                  </label>
                  <input
                    type="text"
                    value={cardSubName}
                    onChange={(e) => setCardSubName(e.target.value)}
                    placeholder={t("adminCardFieldSubNamePlaceholder")}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldGroups")}
                  </label>
                  <input
                    type="text"
                    value={cardGroups}
                    onChange={(e) => setCardGroups(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>

              {/* Stats & Type */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldType")}
                  </label>
                  <select
                    value={cardType}
                    onChange={(e) => setCardType(e.target.value as CardType)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                  >
                    <option value="Character">{t("cardType.Character")}</option>
                    <option value="Special">{t("cardType.Special")}</option>
                    <option value="Event">{t("cardType.Event")}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldRarity")}
                  </label>
                  <select
                    value={cardRarity}
                    onChange={(e) => setCardRarity(Number(e.target.value) as CardRarity)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                  >
                    <option value={1}>{t("rarity.1")}</option>
                    <option value={2}>{t("rarity.2")}</option>
                    <option value={3}>{t("rarity.3")}</option>
                    <option value={4}>{t("rarity.4")}</option>
                    <option value={5}>{t("rarity.5")}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldSymbol")}
                  </label>
                  <select
                    value={cardIcon}
                    onChange={(e) => setCardIcon(e.target.value as CardIcon)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                  >
                    <option value="Blue">{t("symbol.Blue")}</option>
                    <option value="Purple">{t("symbol.Purple")}</option>
                    <option value="Green">{t("symbol.Green")}</option>
                    <option value="Yellow">{t("symbol.Yellow")}</option>
                    <option value="">{t("adminCardNoSymbol")}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("costShort")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={cardCost}
                    onChange={(e) => setCardCost(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldAtk")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    step={500}
                    disabled={cardType === "Event"}
                    value={cardAttack}
                    onChange={(e) => setCardAttack(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground disabled:opacity-40"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldHp")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    step={500}
                    disabled={cardType === "Event"}
                    value={cardHp}
                    onChange={(e) => setCardHp(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground disabled:opacity-40"
                  />
                </div>
              </div>

              {/* 8 Official Special Abilities Checkboxes */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-muted-foreground">
                  {t("adminCardFieldAbilities")}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_ABILITIES.map((ab) => {
                    const checked = cardAbilities.includes(ab);
                    return (
                      <label
                        key={ab}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                          checked
                            ? "border-primary bg-primary/15 text-foreground"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCardAbilities((prev) =>
                              prev.includes(ab) ? prev.filter((x) => x !== ab) : [...prev, ab],
                            )
                          }
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span>{ab}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Structured Executable Effects Builder */}
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-foreground">
                      {t("adminCardFieldEffects")}
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      {t("adminCardEffectsStudioHint")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCardEffects((prev) => [...prev, makeDefaultEffectDraft("draw")])
                      }
                      className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-bold text-foreground hover:bg-muted"
                    >
                      {t("adminCardBtnAddDrawEffect")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCardEffects((prev) => [...prev, makeDefaultEffectDraft("damage_unit")])
                      }
                      className="rounded-lg bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/25"
                    >
                      {t("adminCardBtnAddEffect")}
                    </button>
                  </div>
                </div>

                {cardEffects.map((ef, idx) => {
                  const meta = EFFECT_META_BY_KIND.get(ef.kind);
                  return (
                    <div
                      key={`eff-${idx}`}
                      className="space-y-2 rounded-lg border border-border bg-background p-3"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-muted-foreground">
                            {t("adminCardEffectTriggerLabel")}
                          </label>
                          <select
                            value={ef.trigger}
                            onChange={(e) =>
                              setCardEffects((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, trigger: e.target.value } : item,
                                ),
                              )
                            }
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                          >
                            {TRIGGER_PRESETS.map((tr) => (
                              <option key={tr || "none"} value={tr}>
                                {tr || t("adminCardNoTrigger")}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <label className="text-[10px] font-bold uppercase text-muted-foreground">
                            {t("adminCardEffectKindLabel")}
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              value={ef.kind}
                              onChange={(e) => {
                                const nextKind = e.target.value as CustomEffectKind;
                                const nextMeta = EFFECT_META_BY_KIND.get(nextKind);
                                const nextAmt = nextMeta?.defaultAmount ?? 0;
                                const nextHp = nextMeta?.defaultHpAmount ?? 0;
                                setCardEffects((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          kind: nextKind,
                                          amount: nextAmt ? String(nextAmt) : "",
                                          hpAmount: nextHp ? String(nextHp) : "",
                                          description: buildAutoEffectDescription(
                                            nextKind,
                                            nextAmt,
                                            nextHp,
                                          ),
                                          customDescEdited: false,
                                        }
                                      : item,
                                  ),
                                );
                              }}
                              className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                            >
                              {EFFECT_KIND_CATALOG.map((opt) => (
                                <option key={opt.kind} value={opt.kind}>
                                  {t(`adminEffectKinds.${opt.kind}`)}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setCardEffects((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="shrink-0 rounded-lg border border-destructive/40 px-2.5 py-1 text-xs font-bold text-destructive hover:bg-destructive/10"
                            >
                              {t("btnDeleteDeck")}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Dynamic Numeric Parameters for Selected Effect */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {meta?.amountField && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground">
                              {t(`adminEffectParam.${meta.amountField}`)}
                            </label>
                            {meta.amountField === "scope" ? (
                              <select
                                value={ef.amount || "1"}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 1;
                                  setCardEffects((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            amount: String(val),
                                            description: item.customDescEdited
                                              ? item.description
                                              : buildAutoEffectDescription(item.kind, val, 0),
                                          }
                                        : item,
                                    ),
                                  );
                                }}
                                className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                              >
                                <option value="1">{t("adminEffectScopeSelf")}</option>
                                <option value="2">{t("adminEffectScopeAllAllies")}</option>
                              </select>
                            ) : (
                              <input
                                type="number"
                                min={meta.min ?? 0}
                                max={meta.max ?? 30000}
                                step={meta.step ?? 1}
                                value={ef.amount}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const numVal = Math.max(0, Number(raw) || 0);
                                  setCardEffects((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            amount: raw,
                                            description: item.customDescEdited
                                              ? item.description
                                              : buildAutoEffectDescription(
                                                  item.kind,
                                                  numVal,
                                                  Number(item.hpAmount) || 0,
                                                ),
                                          }
                                        : item,
                                    ),
                                  );
                                }}
                                className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                              />
                            )}
                          </div>
                        )}

                        {meta?.hasHpField && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground">
                              {t("adminEffectParam.hp")}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={25000}
                              step={500}
                              value={ef.hpAmount}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const hpVal = Math.max(0, Number(raw) || 0);
                                setCardEffects((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          hpAmount: raw,
                                          description: item.customDescEdited
                                            ? item.description
                                            : buildAutoEffectDescription(
                                                item.kind,
                                                Number(item.amount) || 0,
                                                hpVal,
                                              ),
                                        }
                                      : item,
                                  ),
                                );
                              }}
                              className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                            />
                          </div>
                        )}

                        <div
                          className={`space-y-1 ${
                            !meta?.amountField
                              ? "sm:col-span-3"
                              : !meta?.hasHpField
                                ? "sm:col-span-2"
                                : ""
                          }`}
                        >
                          <label className="text-[10px] font-bold uppercase text-muted-foreground">
                            {t("adminCardEffectReqLabel")}
                          </label>
                          <input
                            type="text"
                            value={ef.requirements}
                            onChange={(e) =>
                              setCardEffects((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, requirements: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder={t("adminCardEffectReqPlaceholder")}
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[10px] font-bold uppercase text-muted-foreground">
                            {t("adminCardEffectTextLabel")}
                          </label>
                          {ef.kind !== "custom_text" && (
                            <button
                              type="button"
                              onClick={() =>
                                setCardEffects((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          description: buildAutoEffectDescription(
                                            item.kind,
                                            Number(item.amount) || 0,
                                            Number(item.hpAmount) || 0,
                                          ),
                                          customDescEdited: false,
                                        }
                                      : item,
                                  ),
                                )
                              }
                              className="text-[10px] font-bold text-primary hover:underline"
                            >
                              {t("adminCardBtnAutoDesc")}
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={2}
                          value={ef.description}
                          onChange={(e) =>
                            setCardEffects((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      description: e.target.value,
                                      customDescEdited: true,
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder={t("adminCardEffectDescPlaceholder")}
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Description / Lore + Exclusive Toggle */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    {t("adminCardFieldNote")}
                  </label>
                  <textarea
                    rows={2}
                    value={cardNote}
                    onChange={(e) => setCardNote(e.target.value)}
                    placeholder={t("adminCardFieldNotePlaceholder")}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={cardIsExclusive}
                    onChange={(e) => setCardIsExclusive(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-fuchsia-500"
                  />
                  <span>
                    <span className="block font-black text-foreground">
                      {t("adminCardFieldExclusiveToggle")}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {t("adminCardFieldExclusiveHint")}
                    </span>
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy || uploadingImg}
                className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
              >
                {editingCardId ? t("adminCardBtnUpdate") : t("adminCardBtnCreate")}
              </button>
            </form>

            {/* LIVE CARD PREVIEW */}
            <aside className="cw-root space-y-3 rounded-2xl border border-border bg-slate-950 p-5 text-white shadow-xl">
              <div className="text-center text-xs font-black uppercase tracking-wider text-amber-300">
                {t("adminCardLivePreviewTitle")}
              </div>
              <div className="flex justify-center">
                <CwCardVisual card={livePreviewCard} size="lg" />
              </div>
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-slate-900/90 p-3 text-xs">
                <div className="font-black text-amber-300">{livePreviewCard.name}</div>
                {livePreviewCard.subName && (
                  <div className="text-[11px] font-bold text-slate-300">
                    {livePreviewCard.subName}
                  </div>
                )}
                <div className="flex flex-wrap gap-1 pt-1 text-[10px] font-bold">
                  <span className="rounded bg-white/10 px-1.5 py-0.5">
                    {t(`cardType.${livePreviewCard.type}`)}
                  </span>
                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-300">
                    {t(`rarity.${livePreviewCard.rarity}`)}
                  </span>
                  {livePreviewCard.isExclusive && (
                    <span className="rounded bg-fuchsia-500/30 px-1.5 py-0.5 text-fuchsia-200">
                      {t("exclusiveCardBadge")}
                    </span>
                  )}
                </div>
                {livePreviewCard.effects.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {livePreviewCard.effects.map((ef, i) => (
                      <p key={i} className="text-[11px] leading-snug text-slate-200">
                        {ef.trigger ? `[${ef.trigger}] ` : ""}
                        {ef.description}
                      </p>
                    ))}
                  </div>
                )}
                {livePreviewCard.customNote && (
                  <p className="pt-1 text-[11px] italic text-fuchsia-200">
                    {livePreviewCard.customNote}
                  </p>
                )}
              </div>
            </aside>
          </div>

          {/* Existing Custom Exclusive Cards Grid */}
          <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-black text-foreground">
              {t("adminCardListTitle", { count: customCards.length })}
            </h2>
            {customCards.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("adminCardListEmpty")}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {customCards.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start gap-3 rounded-xl border border-border bg-background p-3"
                  >
                    <div className="cw-root shrink-0">
                      <CwCardVisual card={c} size="xs" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-black text-foreground">
                          {c.name}
                        </span>
                        <span className="text-[10px] font-bold text-muted-foreground">
                          {`#${c.id}`}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                          {`${t("costShort")} ${c.cost}`}
                        </span>
                        {c.attack !== null && c.hp !== null && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                            {`${c.attack} / ${c.hp}`}
                          </span>
                        )}
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            c.isExclusive
                              ? "bg-fuchsia-500/20 text-fuchsia-600 dark:text-fuchsia-300"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          }`}
                        >
                          {c.isExclusive
                            ? t("adminCardBadgeExclusive")
                            : t("adminCardBadgeStandard")}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => loadCardForEdit(c)}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
                        >
                          {t("btnEditDeck")}
                        </button>
                        <button
                          type="button"
                          onClick={() => startCodeForExclusiveCard(c)}
                          className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-500/30 dark:text-amber-300"
                        >
                          {t("adminCardBtnMakeCode")}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteCard(c.id)}
                          className="rounded-lg border border-destructive/40 px-2 py-1 text-[11px] font-bold text-destructive hover:bg-destructive/10"
                        >
                          {t("btnDeleteDeck")}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: EDITABLE MULTI-USE GIFT CODES ==================== */}
      {studioTab === "codes" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveCode}
            className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black text-foreground">
                {editingCodeId ? t("adminCodesEditTitle", { code }) : t("adminCodesCreateTitle")}
              </h2>
              {editingCodeId && (
                <button
                  type="button"
                  onClick={resetCodeForm}
                  className="rounded-lg border border-border px-3 py-1 text-xs font-bold text-foreground hover:bg-muted"
                >
                  {t("adminCancelEdit")}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldCode")}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder={t("promoCodePlaceholder")}
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-black uppercase text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => setCode(generateRandomCode())}
                    className="rounded-lg border border-border bg-muted px-3 py-2 text-xs font-bold text-foreground hover:bg-muted/80"
                  >
                    {t("adminCodesBtnRandom")}
                  </button>
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldDesc")}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("adminCodesFieldDescPlaceholder")}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
            </div>

            {/* Rewards Row */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldZeni")}
                </label>
                <input
                  type="number"
                  min={0}
                  value={rewardZeni}
                  onChange={(e) => setRewardZeni(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldShards")}
                </label>
                <input
                  type="number"
                  min={0}
                  value={rewardShards}
                  onChange={(e) => setRewardShards(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldPack")}
                </label>
                <select
                  value={rewardPackId}
                  onChange={(e) => setRewardPackId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">{t("adminCodesNoPackOption")}</option>
                  {PACK_DEFINITIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${p.code} — ${t(`packs.${p.id}.name`)}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldPackQty")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={!rewardPackId}
                  value={rewardPackQty}
                  onChange={(e) => setRewardPackQty(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
                />
              </div>
            </div>

            {/* Specific Cards Picker (includes Exclusive Custom Cards at top!) */}
            <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-foreground">
                  {t("adminCodesFieldCards", { count: selectedCardIds.length })}
                </label>
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder={t("searchCardPlaceholder")}
                  className="w-64 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                />
              </div>

              {selectedCardIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedCardIds.map((cid, idx) => {
                    const c = CARD_BY_ID.get(cid);
                    return (
                      <button
                        key={`${cid}-${idx}`}
                        type="button"
                        onClick={() =>
                          setSelectedCardIds((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/15 px-2.5 py-1 text-xs font-bold text-foreground"
                      >
                        <img
                          src={cardThumbUrl(cid)}
                          alt=""
                          className="h-5 w-4 rounded object-cover"
                        />
                        <span>{c ? translateCardName(c.name, locale) : `#${cid}`}</span>
                        <span>{"×"}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3 md:grid-cols-6">
                {matchingCards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedCardIds((prev) => (prev.length < 30 ? [...prev, c.id] : prev))
                    }
                    className={`flex items-center gap-1.5 rounded-lg border bg-background p-1.5 text-left text-[11px] hover:border-primary ${
                      c.isExclusive ? "border-fuchsia-500/60" : "border-border"
                    }`}
                  >
                    <img
                      src={cardThumbUrl(c.id)}
                      alt=""
                      className="h-9 w-7 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-foreground">
                        {translateCardName(c.name, locale)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {c.isExclusive
                          ? `${t("exclusiveCardBadge")} #${c.id}`
                          : `#${c.id} · ${t(`rarity.${c.rarity}`)}`}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Duration & Per-User / Global Multi-Claim Controls */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldPerUser")}
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxUsesPerUser}
                  onChange={(e) => setMaxUsesPerUser(e.target.value)}
                  placeholder={t("adminCodesUnlimitedPlaceholder")}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
                <div className="flex flex-wrap gap-1">
                  {["1", "3", "5", ""].map((preset) => (
                    <button
                      key={preset || "inf"}
                      type="button"
                      onClick={() => setMaxUsesPerUser(preset)}
                      className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground hover:bg-muted/70"
                    >
                      {preset ? `${preset}×` : t("adminCodesInfiniteLabel")}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldMaxUses")}
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder={t("adminCodesUnlimitedPlaceholder")}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  {t("adminCodesFieldExpires")}
                </label>
                <input
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      [1, "+1h"],
                      [24, "+24h"],
                      [168, "+7j"],
                      [720, "+30j"],
                      [0, "∞"],
                    ] as const
                  ).map(([hrs, lbl]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setExpiresAt(hrs === 0 ? "" : addHoursToDatetimeLocal(hrs))}
                      className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground hover:bg-muted/70"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {editingCodeId && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-foreground">
                  <input
                    type="checkbox"
                    checked={codeActive}
                    onChange={(e) => setCodeActive(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{t("adminCodesStatusActive")}</span>
                </label>
              )}
              <button
                type="submit"
                disabled={busy}
                className="ml-auto rounded-xl bg-primary px-6 py-2.5 text-sm font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
              >
                {editingCodeId ? t("adminCodesBtnSaveEdit") : t("adminCodesBtnCreate")}
              </button>
            </div>
          </form>

          {/* Existing Codes List */}
          <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-black text-foreground">
              {t("adminCodesListTitle", { count: codes.length })}
            </h2>

            {codes.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("adminCodesEmpty")}</p>
            ) : (
              <div className="space-y-2.5">
                {codes.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-amber-500/20 px-2.5 py-0.5 font-mono text-sm font-black text-amber-500">
                          {item.code}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            item.active
                              ? "bg-emerald-500/15 text-emerald-500"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {item.active
                            ? t("adminCodesStatusActive")
                            : t("adminCodesStatusDisabled")}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {item.maxUses
                            ? `${item.usesCount} / ${item.maxUses}`
                            : t("adminCodesUsesUnlimited", { count: item.usesCount })}
                        </span>
                        <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-600 dark:text-sky-300">
                          {item.maxUsesPerUser
                            ? t("adminCodesPerUserBadge", { count: item.maxUsesPerUser })
                            : t("adminCodesPerUserUnlimitedBadge")}
                        </span>
                        {item.expiresAt && (
                          <span className="text-[11px] font-bold text-rose-500">
                            {new Date(item.expiresAt).toLocaleString(locale)}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                      )}
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                        {item.rewardZeni > 0 && (
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-600 dark:text-amber-300">
                            {t("zeniAmount", { amount: item.rewardZeni.toLocaleString(locale) })}
                          </span>
                        )}
                        {item.rewardShards > 0 && (
                          <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-600 dark:text-sky-300">
                            {t("kiShardsAmount", {
                              amount: item.rewardShards.toLocaleString(locale),
                            })}
                          </span>
                        )}
                        {item.rewardPackId && item.rewardPackQty > 0 && (
                          <span className="rounded bg-purple-500/15 px-2 py-0.5 text-purple-600 dark:text-purple-300">
                            {`${item.rewardPackQty}× ${t(`packs.${item.rewardPackId}.name`)}`}
                          </span>
                        )}
                        {item.rewardCardIds.length > 0 && (
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-600 dark:text-emerald-300">
                            {t("adminCodesCardsBadge", { count: item.rewardCardIds.length })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadCodeForEdit(item)}
                        className="rounded-lg bg-primary/15 px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/25"
                      >
                        {t("btnEditDeck")}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(item.code)}
                        className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                      >
                        {t("btnCopyCode")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleCode(item.id, !item.active)}
                        className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                      >
                        {item.active ? t("adminCodesBtnDisable") : t("adminCodesBtnEnable")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteCode(item.id)}
                        className="rounded-lg border border-destructive/50 px-2.5 py-1.5 text-xs font-bold text-destructive hover:bg-destructive/10"
                      >
                        {t("btnDeleteDeck")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
