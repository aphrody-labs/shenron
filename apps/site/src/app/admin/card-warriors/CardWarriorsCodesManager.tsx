// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CARD_BY_ID, CARD_LIST, cardThumbUrl } from "@/lib/card-warriors/catalog";
import type { PromoCodeSummary } from "@/lib/card-warriors/economy-extras";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";

interface CardWarriorsCodesManagerProps {
  initialCodes: PromoCodeSummary[];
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

export function CardWarriorsCodesManager({ initialCodes }: CardWarriorsCodesManagerProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [codes, setCodes] = useState<PromoCodeSummary[]>(initialCodes);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [rewardZeni, setRewardZeni] = useState("0");
  const [rewardShards, setRewardShards] = useState("0");
  const [rewardPackId, setRewardPackId] = useState("");
  const [rewardPackQty, setRewardPackQty] = useState("1");
  const [selectedCardIds, setSelectedCardIds] = useState<number[]>([]);
  const [cardSearch, setCardSearch] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null);

  const matchingCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) return CARD_LIST.filter((c) => c.rarity === 4).slice(0, 12);
    return CARD_LIST.filter((c) => {
      const fr = translateCardName(c.name, locale);
      return (
        String(c.id).includes(q) ||
        c.name.toLowerCase().includes(q) ||
        fr.toLowerCase().includes(q) ||
        c.subName.toLowerCase().includes(q)
      );
    }).slice(0, 18);
  }, [cardSearch, locale]);

  const reloadCodes = async () => {
    const res = await fetch("/api/admin/card-warriors/codes", { cache: "no-store" });
    const data = (await res.json()) as { ok: boolean; codes?: PromoCodeSummary[] };
    if (data.ok && data.codes) setCodes(data.codes);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/codes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code,
          description,
          rewardZeni: Number(rewardZeni) || 0,
          rewardShards: Number(rewardShards) || 0,
          rewardPackId: rewardPackId || null,
          rewardPackQty: rewardPackId ? Number(rewardPackQty) || 1 : 0,
          rewardCardIds: selectedCardIds,
          maxUses: maxUses.trim() ? Number(maxUses) : null,
          expiresAt: expiresAt.trim() || null,
        }),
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
      setCode("");
      setDescription("");
      setRewardZeni("0");
      setRewardShards("0");
      setRewardPackId("");
      setRewardPackQty("1");
      setSelectedCardIds([]);
      setMaxUses("");
      setExpiresAt("");
      setFeedback({ msg: t("adminCodesCreated") });
      await reloadCodes();
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (id: string, active: boolean) => {
    setBusy(true);
    try {
      await fetch("/api/admin/card-warriors/codes", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, active }),
      });
      await reloadCodes();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/admin/card-warriors/codes?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadCodes();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          {t("adminCodesKicker")}
        </p>
        <h1 className="mt-1 text-2xl font-black text-foreground">{t("adminCodesPageTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("adminCodesPageDesc")}</p>
      </header>

      {/* Create New Gift Code Form */}
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
      >
        <h2 className="text-lg font-bold text-foreground">{t("adminCodesCreateTitle")}</h2>

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
              feedback.isError
                ? "border-destructive/50 bg-destructive/10 text-destructive"
                : "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
            }`}
          >
            {feedback.msg}
          </div>
        )}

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

        {/* Specific Cards Picker */}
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
                    onClick={() => setSelectedCardIds((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/15 px-2.5 py-1 text-xs font-bold text-foreground"
                  >
                    <img src={cardThumbUrl(cid)} alt="" className="h-5 w-4 rounded object-cover" />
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
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background p-1.5 text-left text-[11px] hover:border-primary"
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
                    {`#${c.id} · ${t(`rarity.${c.rarity}`)}`}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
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
          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground">
              {t("adminCodesFieldExpires")}
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-black text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
            >
              {t("adminCodesBtnCreate")}
            </button>
          </div>
        </div>
      </form>

      {/* Existing Codes List */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-bold text-foreground">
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
                      {item.active ? t("adminCodesStatusActive") : t("adminCodesStatusDisabled")}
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
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {item.rewardZeni > 0 && (
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-600 dark:text-amber-300">
                        {t("zeniAmount", { amount: item.rewardZeni.toLocaleString(locale) })}
                      </span>
                    )}
                    {item.rewardShards > 0 && (
                      <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-600 dark:text-sky-300">
                        {t("kiShardsAmount", { amount: item.rewardShards.toLocaleString(locale) })}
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
                    onClick={() => navigator.clipboard?.writeText(item.code)}
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                  >
                    {t("btnCopyCode")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggle(item.id, !item.active)}
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                  >
                    {item.active ? t("adminCodesBtnDisable") : t("adminCodesBtnEnable")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(item.id)}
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
  );
}
