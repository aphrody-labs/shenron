// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CwAbilityPill } from "@/components/card-warriors/CwAbilityPill";
import { CwCardVisual } from "@/components/card-warriors/CwCardVisual";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  applyCardOverrides,
  CARD_BY_ID,
  CARD_LIST,
  cardNumberInfo,
  cardThumbUrl,
  registerCustomCards,
} from "@/lib/card-warriors/catalog";
import type { AdminStudioOverview } from "@/lib/card-warriors/db-admin-overview";
import type { PromoCodeSummary } from "@/lib/card-warriors/economy-extras";
import { getActiveFlashEvent, type CwGameSettings } from "@/lib/card-warriors/game-settings";
import { applyGameSettingsRuntime } from "@/lib/card-warriors/game-settings-runtime";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type {
  AbilityType,
  CardIcon,
  CardOverrideRecord,
  CardRarity,
  CardType,
  CustomEffectKind,
  CwCard,
} from "@/lib/card-warriors/types";
import { CwAdminAiAchTab } from "./CwAdminAiAchTab";
import { CwAdminAudioTab } from "./CwAdminAudioTab";
import { CwAdminBaseCardsTab } from "./CwAdminBaseCardsTab";
import { CwAdminLayoutTab } from "./CwAdminLayoutTab";
import { CwAdminLiveOpsTab } from "./CwAdminLiveOpsTab";
import { CwAdminModerationTab } from "./CwAdminModerationTab";
import { CwAdminOverviewTab } from "./CwAdminOverviewTab";
import { CwAdminPlayersTab } from "./CwAdminPlayersTab";
import { CwAdminSettingsTab } from "./CwAdminSettingsTab";
import {
  buildRequirementString,
  CwConditionBuilder,
  parseRequirementString,
} from "./CwConditionBuilder";
import {
  ALL_ABILITIES,
  buildAutoEffectDescription,
  draftToEffectPayload,
  EFFECT_KIND_CATALOG,
  EFFECT_META_BY_KIND,
  makeDefaultEffectDraft,
  optimizeCardImageToDataUrl,
  TRIGGER_PRESETS,
  triggerI18nKey,
  type EffectDraft,
} from "./cw-admin-helpers";
import "@/app/card-warriors/card-warriors.css";

type StudioTab =
  | "overview"
  | "moderation"
  | "liveops"
  | "cards"
  | "baseCards"
  | "codes"
  | "players"
  | "settings"
  | "layout"
  | "aiAch"
  | "flash"
  | "audio";

interface CardWarriorsAdminStudioProps {
  initialCards: CwCard[];
  initialOverrides: CardOverrideRecord[];
  initialCodes: PromoCodeSummary[];
  initialSettings: CwGameSettings;
  initialOverview: AdminStudioOverview;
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

export function CardWarriorsAdminStudio({
  initialCards,
  initialOverrides,
  initialCodes,
  initialSettings,
  initialOverview,
}: CardWarriorsAdminStudioProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [studioTab, setStudioTab] = useState<StudioTab>("overview");
  const [overview, setOverview] = useState<AdminStudioOverview>(initialOverview);
  const [refreshingOverview, setRefreshingOverview] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [settingsDirty, setSettingsDirty] = useState(false);
  const importSettingsRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        setPaletteQuery("");
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleExportSettingsJson = () => {
    const safeSettings: CwGameSettings = { ...settings, discordWebhookUrl: "" };
    const blob = new Blob([JSON.stringify(safeSettings, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `card-warriors-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ msg: t("adminNav.exportDone") });
  };

  const handleImportSettingsJson = async (file: File | null | undefined) => {
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      // Preserve existing Discord webhook URL if omitted in backup JSON
      const merged = {
        ...parsed,
        discordWebhookUrl:
          typeof parsed.discordWebhookUrl === "string" && parsed.discordWebhookUrl.trim()
            ? parsed.discordWebhookUrl.trim()
            : settings.discordWebhookUrl,
      };
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: merged }),
      });
      const data = (await res.json()) as { ok?: boolean; settings?: CwGameSettings };
      if (!data.ok || !data.settings) {
        setFeedback({ msg: t("adminNav.importErr"), isError: true });
        return;
      }
      applyGameSettingsRuntime(data.settings);
      cwAudio.configureFromSettings(data.settings.audio, true);
      setSettings(data.settings);
      setFeedback({ msg: t("adminNav.importDone") });
    } catch {
      setFeedback({ msg: t("adminNav.importErr"), isError: true });
    } finally {
      setBusy(false);
      if (importSettingsRef.current) importSettingsRef.current.value = "";
    }
  };
  const [customCards, setCustomCards] = useState<CwCard[]>(() => {
    registerCustomCards(initialCards);
    return initialCards;
  });
  const [overrides, setOverrides] = useState<CardOverrideRecord[]>(() => {
    applyCardOverrides(initialOverrides);
    return initialOverrides;
  });
  const [settings, setSettings] = useState<CwGameSettings>(() => {
    applyGameSettingsRuntime(initialSettings);
    cwAudio.configureFromSettings(initialSettings.audio);
    return initialSettings;
  });
  const [codes, setCodes] = useState<PromoCodeSummary[]>(initialCodes);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null);

  const cardFormRef = useRef<HTMLFormElement | null>(null);
  const codeFormRef = useRef<HTMLFormElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
  const [editingCardExistingArt, setEditingCardExistingArt] = useState<string | null>(null);
  const [clearCardImage, setClearCardImage] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // --- PROMO CODE EDITOR STATE ---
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
      return [...customCards, ...CARD_LIST.filter((c) => c.rarity >= 4)].slice(0, 18);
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
      imageUrl: clearCardImage
        ? null
        : cardImageData || cardImageUrl.trim() || editingCardExistingArt || null,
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
      editingCardExistingArt,
      t,
    ],
  );

  const reloadAll = async () => {
    setRefreshingOverview(true);
    try {
      const [cardsRes, codesRes, ovRes] = await Promise.all([
        fetch("/api/admin/card-warriors/cards", { cache: "no-store" }),
        fetch("/api/admin/card-warriors/codes", { cache: "no-store" }),
        fetch("/api/admin/card-warriors/overview", { cache: "no-store" }),
      ]);
      const cardsJson = (await cardsRes.json()) as { ok: boolean; cards?: CwCard[] };
      const codesJson = (await codesRes.json()) as { ok: boolean; codes?: PromoCodeSummary[] };
      const ovJson = (await ovRes.json()) as { ok: boolean; overview?: AdminStudioOverview };
      if (cardsJson.ok && cardsJson.cards) {
        registerCustomCards(cardsJson.cards);
        setCustomCards(cardsJson.cards);
      }
      if (codesJson.ok && codesJson.codes) {
        setCodes(codesJson.codes);
      }
      if (ovJson.ok && ovJson.overview) {
        setOverview(ovJson.overview);
      }
    } finally {
      setRefreshingOverview(false);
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
    setEditingCardExistingArt(null);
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
    setCardRarity(Math.max(1, Math.min(5, Number(c.rarity) || 4)) as CardRarity);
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
    // Keep uploaded proxy art in preview only so relative paths never trigger URL input errors
    if (c.imageUrl?.startsWith("/api/card-warriors/custom-art/")) {
      setEditingCardExistingArt(c.imageUrl);
      setCardImageUrl("");
    } else {
      setEditingCardExistingArt(null);
      setCardImageUrl(c.imageUrl ?? "");
    }
    setClearCardImage(false);
    setStudioTab("cards");
    setFeedback(null);
    setTimeout(() => {
      cardFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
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
        rarity: Number(cardRarity),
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
      const data = (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as {
        ok: boolean;
        card?: CwCard;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.card) {
        setFeedback({
          msg: `${t("adminCardErrSave")}${data.error ? ` (${data.error})` : ""}`,
          isError: true,
        });
        return;
      }
      // Update state immediately with the exact server-persisted card (rarity, effects, image)
      const savedCard = data.card;
      setCustomCards((prev) => {
        const exists = prev.some((x) => x.id === savedCard.id);
        const next = exists
          ? prev.map((x) => (x.id === savedCard.id ? savedCard : x))
          : [savedCard, ...prev];
        registerCustomCards(next);
        return next;
      });
      setFeedback({
        msg: `${editingCardId ? t("adminCardUpdated") : t("adminCardCreated")} — ${t(`rarity.${savedCard.rarity}`)}`,
      });
      resetCardForm();
      await reloadAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "network_error";
      setFeedback({ msg: `${t("adminCardErrSave")} (${msg})`, isError: true });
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
    setTimeout(() => {
      codeFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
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
    if (code.trim().length < 3) {
      setFeedback({ msg: t("adminCodesErrInvalid"), isError: true });
      return;
    }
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
      const data = (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as {
        ok: boolean;
        promo?: PromoCodeSummary;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        const baseMsg =
          data.error === "code_already_exists"
            ? t("adminCodesErrDuplicate")
            : data.error === "empty_rewards"
              ? t("adminCodesErrEmptyRewards")
              : t("adminCodesErrInvalid");
        setFeedback({
          msg:
            data.error && data.error !== "code_already_exists" && data.error !== "empty_rewards"
              ? `${baseMsg} (${data.error})`
              : baseMsg,
          isError: true,
        });
        return;
      }
      if (data.promo) {
        const saved = data.promo;
        setCodes((prev) =>
          prev.some((x) => x.id === saved.id)
            ? prev.map((x) => (x.id === saved.id ? saved : x))
            : [saved, ...prev],
        );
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

  const flashActive = Boolean(getActiveFlashEvent(settings));

  const navGroups: {
    id: string;
    label: string;
    items: {
      id: StudioTab;
      label: string;
      hint: string;
      keywords: string;
      badge?: string;
      dot?: "amber" | "emerald";
    }[];
  }[] = [
    {
      id: "monitoring",
      label: t("adminNav.groupMonitoring"),
      items: [
        {
          id: "overview",
          label: t("adminNav.overviewLabel"),
          hint: t("adminNav.overviewHint"),
          keywords: "dashboard stats kpi dojo dojos race vue ensemble accueil",
          badge: `${overview.totalProfiles}`,
        },
      ],
    },
    {
      id: "content",
      label: t("adminNav.groupContent"),
      items: [
        {
          id: "cards",
          label: t("adminStudioTabCards", { count: customCards.length }),
          hint: t("adminNav.cardsHint"),
          keywords: "carte exclusive custom creation rarete suprematique image upload",
          badge: String(customCards.length),
        },
        {
          id: "baseCards",
          label: t("adminBaseCards.tabLabel", { count: overrides.length }),
          hint: t("adminNav.baseCardsHint"),
          keywords: "carte base override modifier equilibrage stats effet",
          badge: String(overrides.length),
        },
        {
          id: "codes",
          label: t("adminStudioTabCodes", { count: codes.length }),
          hint: t("adminNav.codesHint"),
          keywords: "code promo cadeau zeni booster eclat expiration",
          badge: String(codes.length),
        },
      ],
    },
    {
      id: "community",
      label: t("adminNav.groupCommunity"),
      items: [
        {
          id: "players",
          label: t("adminPlayers.tabLabel"),
          hint: t("adminNav.playersHint"),
          keywords: "joueur membre discord donner retirer zeni carte booster inventaire",
        },
        {
          id: "moderation",
          label: t("adminNav.moderationLabel"),
          hint: t("adminNav.moderationHint"),
          keywords: "moderation signalement report chat salon pvp fermer cooldown",
          badge: overview.openReportsCount > 0 ? String(overview.openReportsCount) : undefined,
          dot: overview.openReportsCount > 0 ? "amber" : undefined,
        },
        {
          id: "liveops",
          label: t("adminNav.liveopsLabel"),
          hint: t("adminNav.liveopsHint"),
          keywords: "liveops tournoi tenkaichi boss raid regle saison compensation audit journal",
        },
      ],
    },
    {
      id: "config",
      label: t("adminNav.groupConfig"),
      items: [
        {
          id: "settings",
          label: t("adminSettings.tabLabel"),
          hint: t("adminNav.settingsHint"),
          keywords: "regles economie prix booster tour afk forge recompense",
        },
        {
          id: "layout",
          label: t("adminLayout.tabLabel"),
          hint: t("adminNav.layoutHint"),
          keywords: "placement position stats atk pv energie orbe carte layout",
        },
        {
          id: "flash",
          label: t("adminNav.flashLabel"),
          hint: t("adminNav.flashHint"),
          keywords: "flash event bonus multiplicateur promo webhook discord annonce",
          dot: flashActive ? "amber" : undefined,
        },
        {
          id: "aiAch",
          label: t("adminAiAch.tabLabel"),
          hint: t("adminNav.aiAchHint"),
          keywords: "ia campagne niveau deck photo succes trophee icone cropper",
        },
        {
          id: "audio",
          label: t("adminAudio.tabLabel"),
          hint: t("adminNav.audioHint"),
          keywords: "audio son musique sfx volume global flac mp3 revision",
          badge: `v${settings.audio.revision ?? 0}`,
          dot: "emerald",
        },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeNavItem = allNavItems.find((i) => i.id === studioTab) ?? allNavItems[0]!;
  const navQuery = navSearch.trim().toLowerCase();
  const filteredGroups = navQuery
    ? navGroups
        .map((g) => ({
          ...g,
          items: g.items.filter((item) =>
            `${item.label} ${item.hint} ${item.keywords}`.toLowerCase().includes(navQuery),
          ),
        }))
        .filter((g) => g.items.length > 0)
    : navGroups;

  const jumpToTab = (id: StudioTab) => {
    if (studioTab === "settings" && id !== "settings" && settingsDirty) {
      if (typeof window !== "undefined" && !window.confirm(t("adminNav.unsavedConfirm"))) {
        return;
      }
      setSettingsDirty(false);
    }
    setStudioTab(id);
    setFeedback(null);
    setNavSearch("");
  };

  const duplicateCustomCard = (c: CwCard) => {
    loadCardForEdit(c);
    setEditingCardId(null);
    setCardName(`${c.name} (Copy)`);
    setFeedback({ msg: t("adminCardDuplicatedHint") });
  };

  const exportCustomCardsJson = () => {
    const blob = new Blob([JSON.stringify(customCards, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `card-warriors-custom-cards-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ msg: t("adminCardExportDone") });
  };

  return (
    <div className="space-y-5">
      {/* Studio Top Header with Quick Search & Live Game Link */}
      <header className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              {t("adminCodesKicker")}
            </p>
            <h1 className="mt-0.5 text-2xl font-black text-foreground">
              {t("adminStudioPageTitle")}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">{t("adminStudioPageDesc")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importSettingsRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportSettingsJson(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery("");
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2 text-xs text-muted-foreground hover:bg-muted sm:w-64"
            >
              <span className="truncate">{t("adminNav.searchPlaceholder")}</span>
              <kbd className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                {t("adminNav.shortcutKey")}
              </kbd>
            </button>
            <button
              type="button"
              onClick={handleExportSettingsJson}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground hover:bg-muted"
            >
              {t("adminNav.exportBtn")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => importSettingsRef.current?.click()}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-50"
            >
              {t("adminNav.importBtn")}
            </button>
            <button
              type="button"
              disabled={refreshingOverview}
              onClick={() => void reloadAll()}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-50"
            >
              {refreshingOverview ? t("loading") : t("adminOverview.refreshBtn")}
            </button>
            <Link
              href="/card-warriors"
              target="_blank"
              className="rounded-xl bg-primary px-3.5 py-2 text-xs font-black text-primary-foreground hover:opacity-90"
            >
              {t("adminOverview.openGameBtn")}
            </Link>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Categorized Sticky Navigation Sidebar */}
        <aside className="space-y-4 rounded-2xl border border-border bg-card p-3.5 shadow-sm lg:sticky lg:top-4">
          <input
            type="search"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder={t("adminNav.filterSidebarPlaceholder")}
            className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground"
          />
          {filteredGroups.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-muted-foreground">
              {t("adminNav.searchEmpty")}
            </p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.id} className="space-y-1">
                <div className="px-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
                  {group.items.map((nt) => {
                    const isActive = studioTab === nt.id;
                    return (
                      <button
                        key={nt.id}
                        type="button"
                        onClick={() => jumpToTab(nt.id)}
                        className={`flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          isActive
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-black">
                            {nt.dot && (
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  nt.dot === "amber" ? "bg-amber-400" : "bg-emerald-400"
                                }`}
                              />
                            )}
                            <span className="truncate">{nt.label}</span>
                          </div>
                          <div
                            className={`mt-0.5 truncate text-[10px] ${
                              isActive ? "text-primary-foreground/85" : "text-muted-foreground"
                            }`}
                          >
                            {nt.hint}
                          </div>
                        </div>
                        {nt.badge && (
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                              isActive
                                ? "bg-primary-foreground/20 text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {nt.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </aside>

        {/* Main Active Section */}
        <div className="min-w-0 space-y-5">
          {/* Active Section Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/70 px-4 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-black text-foreground">{activeNavItem.label}</div>
              <div className="text-[11px] text-muted-foreground">{activeNavItem.hint}</div>
            </div>
            {studioTab !== "overview" && (
              <button
                type="button"
                onClick={() => jumpToTab("overview")}
                className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
              >
                {t("adminNav.backToOverview")}
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-bold ${
                feedback.isError
                  ? "border-destructive/50 bg-destructive/10 text-destructive"
                  : "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
              }`}
            >
              <span>{feedback.msg}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="shrink-0 rounded border border-current/30 px-1.5 py-0.5 text-[10px] hover:opacity-80"
              >
                {t("close")}
              </button>
            </div>
          )}

          {/* ==================== TAB 0: LIVE OVERVIEW ==================== */}
          {studioTab === "overview" && (
            <CwAdminOverviewTab
              overview={overview}
              settings={settings}
              customCardsCount={customCards.length}
              overridesCount={overrides.length}
              refreshing={refreshingOverview}
              onRefresh={reloadAll}
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
              onJump={jumpToTab}
            />
          )}

          {/* ==================== TAB 1: EXCLUSIVE CUSTOM CARDS STUDIO ==================== */}
          {studioTab === "cards" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <form
                  ref={cardFormRef}
                  noValidate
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

                  {/* Image Upload */}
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
                        {(cardImageData || cardImageUrl || editingCardExistingArt) &&
                          !clearCardImage && (
                            <button
                              type="button"
                              onClick={() => {
                                setCardImageData(null);
                                setCardImageUrl("");
                                setEditingCardExistingArt(null);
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
                      type="text"
                      inputMode="url"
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
                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldName")}
                      <input
                        type="text"
                        required
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        placeholder={t("adminCardFieldNamePlaceholder")}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldSubName")}
                      <input
                        type="text"
                        value={cardSubName}
                        onChange={(e) => setCardSubName(e.target.value)}
                        placeholder={t("adminCardFieldSubNamePlaceholder")}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldGroups")}
                      <input
                        type="text"
                        value={cardGroups}
                        onChange={(e) => setCardGroups(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                      />
                    </label>
                  </div>

                  {/* Stats & Type */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldType")}
                      <select
                        value={cardType}
                        onChange={(e) => setCardType(e.target.value as CardType)}
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                      >
                        <option value="Character">{t("cardType.Character")}</option>
                        <option value="Special">{t("cardType.Special")}</option>
                        <option value="Event">{t("cardType.Event")}</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldRarity")}
                      <select
                        value={String(cardRarity)}
                        onChange={(e) => setCardRarity(Number(e.target.value) as CardRarity)}
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                      >
                        {(["1", "2", "3", "4", "5"] as const).map((r) => (
                          <option key={r} value={r}>
                            {t(`rarity.${r}`)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldSymbol")}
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
                    </label>

                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("costShort")}
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={cardCost}
                        onChange={(e) => setCardCost(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground"
                      />
                    </label>

                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldAtk")}
                      <input
                        type="number"
                        min={0}
                        max={99999}
                        step={1}
                        disabled={cardType === "Event"}
                        value={cardAttack}
                        onChange={(e) => setCardAttack(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground disabled:opacity-40"
                      />
                    </label>

                    <label className="space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldHp")}
                      <input
                        type="number"
                        min={0}
                        max={99999}
                        step={1}
                        disabled={cardType === "Event"}
                        value={cardHp}
                        onChange={(e) => setCardHp(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground disabled:opacity-40"
                      />
                    </label>
                  </div>

                  {/* 8 Special Abilities with Coloured Icon Pills */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldAbilities")}
                    </div>
                    <div className="cw-root flex flex-wrap gap-2 rounded-xl bg-slate-950/90 p-2.5">
                      {ALL_ABILITIES.map((ab) => {
                        const checked = cardAbilities.includes(ab);
                        return (
                          <label
                            key={ab}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-1 transition ${
                              checked
                                ? "border-amber-400 bg-amber-400/15"
                                : "border-white/10 bg-slate-900/80 opacity-75"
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
                              className="h-3.5 w-3.5 accent-amber-400"
                            />
                            <CwAbilityPill ability={ab} size="xs" />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Structured French Effects & Visual Multi-Condition Builder */}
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
                            setCardEffects((prev) => [
                              ...prev,
                              makeDefaultEffectDraft("damage_unit"),
                            ])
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
                          className="space-y-2.5 rounded-lg border border-border bg-background p-3"
                        >
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground">
                              {t("adminCardEffectTriggerLabel")}
                              <select
                                value={ef.trigger}
                                onChange={(e) =>
                                  setCardEffects((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, trigger: e.target.value } : item,
                                    ),
                                  )
                                }
                                className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold normal-case text-foreground"
                              >
                                {TRIGGER_PRESETS.map((tr) => (
                                  <option key={tr || "none"} value={tr}>
                                    {t(triggerI18nKey(tr))}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground sm:col-span-2">
                              {t("adminCardEffectKindLabel")}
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
                                  className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold normal-case text-foreground"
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
                                  className="shrink-0 rounded-lg border border-destructive/40 px-2.5 py-1 text-xs font-bold normal-case text-destructive hover:bg-destructive/10"
                                >
                                  {t("btnDeleteDeck")}
                                </button>
                              </div>
                            </label>
                          </div>

                          {meta?.amountField && (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground">
                                {t(`adminEffectParam.${meta.amountField}`)}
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
                                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold normal-case text-foreground"
                                  >
                                    <option value="1">{t("adminEffectScopeSelf")}</option>
                                    <option value="2">{t("adminEffectScopeAllAllies")}</option>
                                  </select>
                                ) : (
                                  <input
                                    type="number"
                                    min={0}
                                    max={meta.max ?? 30000}
                                    step={1}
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
                                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold normal-case text-foreground"
                                  />
                                )}
                              </label>

                              {meta.hasHpField && (
                                <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground">
                                  {t("adminEffectParam.hp")}
                                  <input
                                    type="number"
                                    min={0}
                                    max={25000}
                                    step={1}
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
                                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold normal-case text-foreground"
                                  />
                                </label>
                              )}
                            </div>
                          )}

                          {/* Intuitive Multi-Condition Builder with Live Coloured Pills */}
                          <CwConditionBuilder
                            value={parseRequirementString(ef.requirements)}
                            onChange={(nextCond) => {
                              const reqStr = buildRequirementString(nextCond);
                              setCardEffects((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, requirements: reqStr } : item,
                                ),
                              );
                            }}
                          />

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

                  <div className="space-y-3">
                    <label className="block space-y-1 text-xs font-bold text-muted-foreground">
                      {t("adminCardFieldNote")}
                      <textarea
                        rows={2}
                        value={cardNote}
                        onChange={(e) => setCardNote(e.target.value)}
                        placeholder={t("adminCardFieldNotePlaceholder")}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                      />
                    </label>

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

                  {feedback && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                        feedback.isError
                          ? "border-destructive/50 bg-destructive/10 text-destructive"
                          : "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                      }`}
                    >
                      {feedback.msg}
                    </div>
                  )}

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
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-amber-300">{livePreviewCard.name}</span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {t("cardNumberChip", { num: cardNumberInfo(livePreviewCard).label })}
                      </span>
                    </div>
                    {livePreviewCard.abilities.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {livePreviewCard.abilities.map((ab) => (
                          <CwAbilityPill key={ab} ability={ab} size="xs" />
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1 pt-1 text-[10px] font-bold">
                      <span className="rounded bg-white/10 px-1.5 py-0.5">
                        {t(`cardType.${livePreviewCard.type}`)}
                      </span>
                      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-300">
                        {t(`rarity.${livePreviewCard.rarity}`)}
                      </span>
                    </div>
                  </div>
                </aside>
              </div>

              {/* Existing Custom Cards List */}
              <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-black text-foreground">
                    {t("adminCardListTitle", { count: customCards.length })}
                  </h2>
                  {customCards.length > 0 && (
                    <button
                      type="button"
                      onClick={exportCustomCardsJson}
                      className="rounded-lg border border-border px-3 py-1.5 text-[11px] font-bold text-foreground hover:bg-muted"
                    >
                      {t("adminCardExportBtn")}
                    </button>
                  )}
                </div>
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
                              {cardNumberInfo(c).label}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-600 dark:text-amber-300">
                              {t(`rarity.${c.rarity}`)}
                            </span>
                            <span className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                              {`${t("costShort")} ${c.cost}`}
                            </span>
                            {c.attack !== null && c.hp !== null && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                                {`${c.attack} / ${c.hp}`}
                              </span>
                            )}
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
                              onClick={() => duplicateCustomCard(c)}
                              className="rounded-lg border border-sky-500/40 px-2.5 py-1 text-[11px] font-bold text-sky-500 hover:bg-sky-500/10"
                            >
                              {t("adminCardDuplicateBtn")}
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

          {/* ==================== TAB 2: OFFICIAL 508 BASE CARDS OVERRIDES ==================== */}
          {studioTab === "baseCards" && (
            <CwAdminBaseCardsTab
              overrides={overrides}
              onOverridesChange={setOverrides}
              onFeedback={setFeedback}
            />
          )}

          {/* ==================== TAB 3: EDITABLE MULTI-USE GIFT CODES ==================== */}
          {studioTab === "codes" && (
            <div className="space-y-6">
              <form
                ref={codeFormRef}
                noValidate
                onSubmit={handleSaveCode}
                className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-black text-foreground">
                    {editingCodeId
                      ? t("adminCodesEditTitle", { code })
                      : t("adminCodesCreateTitle")}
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

                  <label className="space-y-1 text-xs font-bold text-muted-foreground md:col-span-2">
                    {t("adminCodesFieldDesc")}
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t("adminCodesFieldDescPlaceholder")}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <label className="space-y-1 text-xs font-bold text-muted-foreground">
                    {t("adminCodesFieldZeni")}
                    <input
                      type="number"
                      min={0}
                      value={rewardZeni}
                      onChange={(e) => setRewardZeni(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-bold text-muted-foreground">
                    {t("adminCodesFieldShards")}
                    <input
                      type="number"
                      min={0}
                      value={rewardShards}
                      onChange={(e) => setRewardShards(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-bold text-muted-foreground">
                    {t("adminCodesFieldPack")}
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
                  </label>
                  <label className="space-y-1 text-xs font-bold text-muted-foreground">
                    {t("adminCodesFieldPackQty")}
                    <input
                      type="number"
                      min={1}
                      max={50}
                      disabled={!rewardPackId}
                      value={rewardPackQty}
                      onChange={(e) => setRewardPackQty(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
                    />
                  </label>
                </div>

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
                            {cardNumberInfo(c).label}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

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

                  <label className="space-y-1 text-xs font-bold text-muted-foreground">
                    {t("adminCodesFieldMaxUses")}
                    <input
                      type="number"
                      min={1}
                      value={maxUses}
                      onChange={(e) => setMaxUses(e.target.value)}
                      placeholder={t("adminCodesUnlimitedPlaceholder")}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>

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
                          onClick={() =>
                            setExpiresAt(hrs === 0 ? "" : addHoursToDatetimeLocal(hrs))
                          }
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
                          </div>
                          {item.description && (
                            <p className="text-xs text-muted-foreground">{item.description}</p>
                          )}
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

          {/* ==================== TAB 4: FULL GAME SETTINGS ==================== */}
          {studioTab === "settings" && (
            <CwAdminSettingsTab
              settings={settings}
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
              onDirtyChange={setSettingsDirty}
            />
          )}

          {studioTab === "moderation" && (
            <CwAdminModerationTab onFeedback={setFeedback} onRefreshOverview={reloadAll} />
          )}

          {studioTab === "liveops" && (
            <CwAdminLiveOpsTab
              settings={settings}
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
            />
          )}

          {/* ==================== TAB 5: AUDIO & MUSIC STUDIO ==================== */}
          {studioTab === "players" && (
            <CwAdminPlayersTab customCards={customCards} onFeedback={setFeedback} />
          )}

          {studioTab === "layout" && (
            <CwAdminLayoutTab
              settings={settings}
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
            />
          )}

          {studioTab === "aiAch" && (
            <CwAdminAiAchTab
              settings={settings}
              defaultSub="ai"
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
            />
          )}

          {studioTab === "flash" && (
            <CwAdminAiAchTab
              settings={settings}
              defaultSub="events"
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
            />
          )}

          {studioTab === "audio" && (
            <CwAdminAudioTab
              settings={settings}
              onSettingsChange={setSettings}
              onFeedback={setFeedback}
            />
          )}
        </div>
      </div>

      {/* Ctrl+K Quick Command Palette */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-950/70 p-4 pt-20 backdrop-blur-sm"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg space-y-3 rounded-2xl border border-border bg-card p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-primary">
                {t("adminNav.paletteTitle")}
              </span>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="rounded border border-border px-2 py-0.5 text-[10px] font-bold text-foreground hover:bg-muted"
              >
                {t("close")}
              </button>
            </div>
            <input
              type="search"
              autoFocus
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder={t("adminNav.searchPlaceholder")}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {allNavItems
                .filter((item) => {
                  const q = paletteQuery.trim().toLowerCase();
                  if (!q) return true;
                  return `${item.label} ${item.hint} ${item.keywords}`.toLowerCase().includes(q);
                })
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      jumpToTab(item.id);
                      setPaletteOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-muted"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black text-foreground">
                        {item.label}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">{item.hint}</div>
                    </div>
                    {item.badge && (
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-black text-muted-foreground">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-2.5">
              <button
                type="button"
                onClick={() => {
                  handleExportSettingsJson();
                  setPaletteOpen(false);
                }}
                className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
              >
                {t("adminNav.exportBtn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  void reloadAll();
                  setPaletteOpen(false);
                }}
                className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
              >
                {t("adminOverview.refreshBtn")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
