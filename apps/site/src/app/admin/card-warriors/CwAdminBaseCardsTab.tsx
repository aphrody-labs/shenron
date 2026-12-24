// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CwAbilityPill } from "@/components/card-warriors/CwAbilityPill";
import { CwCardVisual } from "@/components/card-warriors/CwCardVisual";
import {
  applyCardOverrides,
  CARD_LIST,
  cardNumberInfo,
  cardThumbUrl,
} from "@/lib/card-warriors/catalog";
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

interface CwAdminBaseCardsTabProps {
  overrides: CardOverrideRecord[];
  onOverridesChange: (next: CardOverrideRecord[]) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
}

export function CwAdminBaseCardsTab({
  overrides,
  onOverridesChange,
  onFeedback,
}: CwAdminBaseCardsTabProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const editorRef = useRef<HTMLFormElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [setFilter, setSetFilter] = useState("all");
  const [onlyModified, setOnlyModified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localMsg, setLocalMsg] = useState<{ msg: string; isError?: boolean } | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [subName, setSubName] = useState("");
  const [groups, setGroups] = useState("");
  const [type, setType] = useState<CardType>("Character");
  const [rarity, setRarity] = useState<CardRarity>(1);
  const [cost, setCost] = useState("1");
  const [icon, setIcon] = useState<CardIcon>("Blue");
  const [attack, setAttack] = useState("2000");
  const [hp, setHp] = useState("2000");
  const [abilities, setAbilities] = useState<AbilityType[]>([]);
  const [effects, setEffects] = useState<EffectDraft[]>([]);
  const [note, setNote] = useState("");
  const [imageData, setImageData] = useState<string | null>(null);
  const [clearImage, setClearImage] = useState(false);

  const overrideMap = useMemo(() => new Map(overrides.map((o) => [o.cardId, o])), [overrides]);

  const officialCards = useMemo(
    () => CARD_LIST.filter((c) => c.type !== "Support" && c.id < 90_000 && !c.isCustom),
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return officialCards
      .filter((c) => {
        if (onlyModified && !overrideMap.has(c.id)) return false;
        if (setFilter !== "all" && c.set !== setFilter) return false;
        if (!q) return true;
        const num = cardNumberInfo(c).label.toLowerCase();
        const fr = translateCardName(c.name, locale).toLowerCase();
        return (
          String(c.id).includes(q) ||
          num.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          fr.includes(q) ||
          c.subName.toLowerCase().includes(q)
        );
      })
      .slice(0, 72);
  }, [officialCards, onlyModified, overrideMap, setFilter, query, locale]);

  const openCard = (c: CwCard) => {
    setEditingId(c.id);
    setName(c.name);
    setSubName(c.subName);
    setGroups(c.groups.join(", "));
    setType(c.type === "Support" ? "Character" : c.type);
    setRarity(c.rarity);
    setCost(String(c.cost));
    setIcon(c.icon);
    setAttack(c.attack !== null ? String(c.attack) : "0");
    setHp(c.hp !== null ? String(c.hp) : "0");
    setAbilities([...c.abilities]);
    setEffects(
      c.effects.map((e) => ({
        trigger: e.trigger,
        requirements: e.requirements,
        kind: e.spec?.kind ?? "custom_text",
        amount: e.spec?.amount !== undefined ? String(e.spec.amount) : "",
        hpAmount: e.spec?.hpAmount !== undefined ? String(e.spec.hpAmount) : "",
        description: e.description,
        customDescEdited: true,
      })),
    );
    setNote(c.customNote ?? "");
    setImageData(null);
    setClearImage(false);
    if (fileRef.current) fileRef.current.value = "";
    onFeedback(null);
    setTimeout(() => {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  const baseCard = useMemo(
    () => (editingId ? (officialCards.find((c) => c.id === editingId) ?? null) : null),
    [editingId, officialCards],
  );

  const previewCard: CwCard | null = useMemo(() => {
    if (!baseCard) return null;
    return {
      ...baseCard,
      name: name.trim() || baseCard.name,
      subName: subName.trim(),
      groups: groups
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean),
      rarity,
      cost: Math.max(0, Math.min(15, Number(cost) || 0)),
      type,
      icon,
      attack: type === "Event" ? null : Math.max(0, Number(attack) || 0),
      hp: type === "Event" ? null : Math.max(0, Number(hp) || 0),
      abilities,
      effects: effects
        .map(draftToEffectPayload)
        .filter((e) => e.description.trim() || e.spec)
        .map((e) => ({
          types: e.spec ? [e.spec.kind] : ["custom"],
          trigger: e.trigger,
          requirements: e.requirements,
          description: e.description.trim(),
          ...(e.spec ? { spec: e.spec } : {}),
        })),
      customNote: note.trim(),
      isOverridden: true,
      overrideArtUrl: clearImage ? null : imageData || baseCard.overrideArtUrl || null,
    };
  }, [
    baseCard,
    name,
    subName,
    groups,
    rarity,
    cost,
    type,
    icon,
    attack,
    hp,
    abilities,
    effects,
    note,
    imageData,
    clearImage,
  ]);

  const reloadOverrides = async () => {
    const res = await fetch("/api/admin/card-warriors/overrides", { cache: "no-store" });
    const data = (await res.json()) as { ok: boolean; overrides?: CardOverrideRecord[] };
    if (data.ok && data.overrides) {
      applyCardOverrides(data.overrides);
      onOverridesChange(data.overrides);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setBusy(true);
    onFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/overrides", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          cardId: editingId,
          imageData,
          clearImage,
          patch: {
            name: name.trim(),
            subName: subName.trim(),
            groups: groups
              .split(",")
              .map((g) => g.trim())
              .filter(Boolean),
            rarity,
            cost: Number(cost) || 0,
            type,
            icon,
            attack: type === "Event" ? null : Number(attack) || 0,
            hp: type === "Event" ? null : Number(hp) || 0,
            abilities,
            effects: effects
              .map(draftToEffectPayload)
              .filter((ef) => ef.description.trim() || ef.spec),
            customNote: note.trim(),
          },
        }),
      });
      const data = (await res.json().catch(() => ({ ok: false, error: "network_error" }))) as {
        ok: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        const fb = {
          msg: `${t("adminBaseCards.errSave")}${data.error ? ` (${data.error})` : ""}`,
          isError: true,
        };
        setLocalMsg(fb);
        onFeedback(fb);
        return;
      }
      await reloadOverrides();
      const okFb = {
        msg: `${t("adminBaseCards.savedToast", { id: editingId })} — ${t(`rarity.${rarity}`)}`,
      };
      setLocalMsg(okFb);
      onFeedback(okFb);
    } catch (err) {
      const fb = {
        msg: `${t("adminBaseCards.errSave")} (${err instanceof Error ? err.message : "network_error"})`,
        isError: true,
      };
      setLocalMsg(fb);
      onFeedback(fb);
    } finally {
      setBusy(false);
    }
  };

  const handleResetOriginal = async (cardId: number) => {
    setBusy(true);
    onFeedback(null);
    try {
      const res = await fetch(`/api/admin/card-warriors/overrides?cardId=${cardId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        onFeedback({ msg: t("adminBaseCards.errReset"), isError: true });
        return;
      }
      await reloadOverrides();
      if (editingId === cardId) setEditingId(null);
      onFeedback({ msg: t("adminBaseCards.resetToast", { id: cardId }) });
    } finally {
      setBusy(false);
    }
  };

  const handlePickArt = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await optimizeCardImageToDataUrl(file);
      setImageData(url);
      setClearImage(false);
    } catch {
      onFeedback({ msg: t("adminCardErrImageUpload"), isError: true });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-foreground">{t("adminBaseCards.title")}</h2>
            <p className="text-xs text-muted-foreground">
              {t("adminBaseCards.subtitle", { count: overrides.length })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("adminBaseCards.searchPlaceholder")}
              className="w-56 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
            />
            <select
              value={setFilter}
              onChange={(e) => setSetFilter(e.target.value)}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            >
              <option value="all">{t("adminBaseCards.allSets")}</option>
              {["BS", "C1", "C2", "C3", "CB3"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground">
              <input
                type="checkbox"
                checked={onlyModified}
                onChange={(e) => setOnlyModified(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>{t("adminBaseCards.onlyModified")}</span>
            </label>
          </div>
        </div>

        <div className="mt-4 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filtered.map((c) => {
            const modRec = overrideMap.get(c.id);
            const mod = Boolean(modRec);
            const num = cardNumberInfo(c);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => openCard(c)}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition hover:border-primary ${
                  editingId === c.id
                    ? "border-primary bg-primary/15"
                    : mod
                      ? "border-amber-500/70 bg-amber-500/10"
                      : "border-border bg-background"
                }`}
              >
                <img
                  src={cardThumbUrl(c.id)}
                  alt=""
                  loading="lazy"
                  className="h-12 w-9 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-black text-foreground">
                    {translateCardName(c.name, locale)}
                  </div>
                  <div className="text-[10px] font-bold text-muted-foreground">{num.label}</div>
                  <div className="flex flex-wrap gap-1 pt-0.5 text-[9px] font-black">
                    <span className="rounded bg-muted px-1 text-foreground">
                      {t(`rarity.${c.rarity}`)}
                    </span>
                    {mod && (
                      <span className="rounded bg-amber-500/25 px-1 text-amber-600 dark:text-amber-300">
                        {t("adminBaseCards.modifiedBadge")}
                      </span>
                    )}
                    {modRec?.patch.attack !== undefined && modRec.patch.attack !== null && (
                      <span className="rounded bg-sky-500/15 px-1 text-sky-600 dark:text-sky-300">
                        {t("adminBaseCards.diffAtkBadge", { value: modRec.patch.attack })}
                      </span>
                    )}
                    {modRec?.patch.hp !== undefined && modRec.patch.hp !== null && (
                      <span className="rounded bg-emerald-500/15 px-1 text-emerald-600 dark:text-emerald-300">
                        {t("adminBaseCards.diffHpBadge", { value: modRec.patch.hp })}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {editingId && previewCard && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <form
            ref={editorRef}
            noValidate
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-black text-foreground">
                  {t("adminBaseCards.editTitle", {
                    num: cardNumberInfo(previewCard).label,
                    id: editingId,
                  })}
                </h3>
                {overrideMap.has(editingId) && (
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-600 dark:text-amber-300">
                    {t("adminBaseCards.modifiedBadge")}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {overrideMap.has(editingId) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResetOriginal(editingId)}
                    className="rounded-lg border border-destructive/50 px-3 py-1.5 text-xs font-bold text-destructive hover:bg-destructive/10"
                  >
                    {t("adminBaseCards.btnResetOriginal")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                >
                  {t("adminCancelEdit")}
                </button>
              </div>
            </div>

            {/* Replacement Artwork Upload */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-primary/45 bg-muted/20 p-3">
              <div className="text-xs font-bold text-foreground">
                {t("adminBaseCards.replaceArtLabel")}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => void handlePickArt(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-black text-primary-foreground"
                >
                  {uploading ? t("loading") : t("adminCardBtnPickImage")}
                </button>
                {(imageData || overrideMap.get(editingId)?.hasArt) && !clearImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageData(null);
                      setClearImage(true);
                    }}
                    className="rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-bold text-destructive"
                  >
                    {t("adminCardBtnClearImage")}
                  </button>
                )}
              </div>
            </div>

            {/* Identity */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs font-bold text-muted-foreground">
                {t("adminCardFieldName")}
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-muted-foreground">
                {t("adminCardFieldSubName")}
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-muted-foreground">
                {t("adminCardFieldGroups")}
                <input
                  type="text"
                  value={groups}
                  onChange={(e) => setGroups(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
            </div>

            {/* Stats & Rarity */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
              <label className="space-y-1 text-xs font-bold text-muted-foreground">
                {t("adminCardFieldType")}
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as CardType)}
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
                  value={String(rarity)}
                  onChange={(e) => setRarity(Number(e.target.value) as CardRarity)}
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
                  value={icon}
                  onChange={(e) => setIcon(e.target.value as CardIcon)}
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
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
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
                  disabled={type === "Event"}
                  value={attack}
                  onChange={(e) => setAttack(e.target.value)}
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
                  disabled={type === "Event"}
                  value={hp}
                  onChange={(e) => setHp(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-bold text-foreground disabled:opacity-40"
                />
              </label>
            </div>

            {/* Abilities with Coloured Pills */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-muted-foreground">
                {t("adminCardFieldAbilities")}
              </div>
              <div className="cw-root flex flex-wrap gap-2 rounded-xl bg-slate-950/90 p-2.5">
                {ALL_ABILITIES.map((ab) => {
                  const checked = abilities.includes(ab);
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
                          setAbilities((prev) =>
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

            {/* Effects & Visual Multi-Condition Builder */}
            <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-foreground">
                  {t("adminCardFieldEffects")}
                </span>
                <button
                  type="button"
                  onClick={() => setEffects((prev) => [...prev, makeDefaultEffectDraft("draw")])}
                  className="rounded-lg bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/25"
                >
                  {t("adminCardBtnAddEffect")}
                </button>
              </div>
              {effects.map((ef, idx) => {
                const meta = EFFECT_META_BY_KIND.get(ef.kind);
                return (
                  <div
                    key={`base-eff-${idx}`}
                    className="space-y-2.5 rounded-lg border border-border bg-background p-3"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select
                        value={ef.trigger}
                        onChange={(e) =>
                          setEffects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, trigger: e.target.value } : item,
                            ),
                          )
                        }
                        className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                      >
                        {TRIGGER_PRESETS.map((tr) => (
                          <option key={tr || "none"} value={tr}>
                            {t(triggerI18nKey(tr))}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5 sm:col-span-2">
                        <select
                          value={ef.kind}
                          onChange={(e) => {
                            const nextKind = e.target.value as CustomEffectKind;
                            const nextMeta = EFFECT_META_BY_KIND.get(nextKind);
                            const amt = nextMeta?.defaultAmount ?? 0;
                            const hpAmt = nextMeta?.defaultHpAmount ?? 0;
                            setEffects((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      kind: nextKind,
                                      amount: amt ? String(amt) : "",
                                      hpAmount: hpAmt ? String(hpAmt) : "",
                                      description: buildAutoEffectDescription(nextKind, amt, hpAmt),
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
                          onClick={() => setEffects((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg border border-destructive/40 px-2.5 py-1 text-xs font-bold text-destructive"
                        >
                          {t("btnDeleteDeck")}
                        </button>
                      </div>
                    </div>

                    {meta?.amountField && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="number"
                          min={0}
                          max={meta.max ?? 30000}
                          step={1}
                          value={ef.amount}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setEffects((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      amount: raw,
                                      description: item.customDescEdited
                                        ? item.description
                                        : buildAutoEffectDescription(
                                            item.kind,
                                            Number(raw) || 0,
                                            Number(item.hpAmount) || 0,
                                          ),
                                    }
                                  : item,
                              ),
                            );
                          }}
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                        />
                        {meta.hasHpField && (
                          <input
                            type="number"
                            min={0}
                            max={25000}
                            step={1}
                            value={ef.hpAmount}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setEffects((prev) =>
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
                                              Number(raw) || 0,
                                            ),
                                      }
                                    : item,
                                ),
                              );
                            }}
                            className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground"
                          />
                        )}
                      </div>
                    )}

                    <CwConditionBuilder
                      value={parseRequirementString(ef.requirements)}
                      onChange={(nextCond) => {
                        const reqStr = buildRequirementString(nextCond);
                        setEffects((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, requirements: reqStr } : item,
                          ),
                        );
                      }}
                    />

                    <textarea
                      rows={2}
                      value={ef.description}
                      onChange={(e) =>
                        setEffects((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, description: e.target.value, customDescEdited: true }
                              : item,
                          ),
                        )
                      }
                      placeholder={t("adminCardEffectDescPlaceholder")}
                      className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                );
              })}
            </div>

            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("adminCardFieldNotePlaceholder")}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />

            {localMsg && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                  localMsg.isError
                    ? "border-destructive/50 bg-destructive/10 text-destructive"
                    : "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                }`}
              >
                {localMsg.msg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || uploading}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
            >
              {t("adminBaseCards.btnSaveOverride")}
            </button>
          </form>

          {/* Live Preview */}
          <aside className="cw-root space-y-3 rounded-2xl border border-border bg-slate-950 p-5 text-white shadow-xl">
            <div className="text-center text-xs font-black uppercase tracking-wider text-amber-300">
              {t("cardNumberChip", { num: cardNumberInfo(previewCard).label })}
            </div>
            <div className="flex justify-center">
              <CwCardVisual card={previewCard} size="lg" />
            </div>
            <div className="flex flex-wrap justify-center gap-1">
              {previewCard.abilities.map((ab) => (
                <CwAbilityPill key={ab} ability={ab} size="xs" />
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
