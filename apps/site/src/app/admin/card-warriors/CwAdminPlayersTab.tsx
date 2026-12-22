// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CARD_BY_ID, CARD_LIST } from "@/lib/card-warriors/catalog";
import type { AdminPlayerDetail, AdminPlayerSummary } from "@/lib/card-warriors/db-players";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type { CwCard } from "@/lib/card-warriors/types";

interface CwAdminPlayersTabProps {
  customCards: CwCard[];
  onFeedback: (fb: { msg: string; isError?: boolean }) => void;
}

export function CwAdminPlayersTab({ customCards, onFeedback }: CwAdminPlayersTabProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [players, setPlayers] = useState<AdminPlayerSummary[]>([]);
  const [selected, setSelected] = useState<AdminPlayerDetail | null>(null);
  const [busy, setBusy] = useState(false);

  const [zeniDelta, setZeniDelta] = useState("10000");
  const [shardsDelta, setShardsDelta] = useState("250");
  const [packId, setPackId] = useState<string>(PACK_DEFINITIONS[0]?.id ?? "standard");
  const [packDelta, setPackDelta] = useState("1");
  const [cardSearch, setCardSearch] = useState("");
  const [chosenCardId, setChosenCardId] = useState<number>(customCards[0]?.id ?? 1003);
  const [cardDelta, setCardDelta] = useState("1");

  const searchPlayers = async (q: string) => {
    const res = await fetch(`/api/admin/card-warriors/players?q=${encodeURIComponent(q)}`, {
      cache: "no-store",
    });
    const data = (await res.json()) as { ok?: boolean; players?: AdminPlayerSummary[] };
    if (data.ok && data.players) setPlayers(data.players);
  };

  useEffect(() => {
    void searchPlayers("");
  }, []);

  const loadDetail = async (userId: string) => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/card-warriors/players?userId=${encodeURIComponent(userId)}`,
        { cache: "no-store" },
      );
      const data = (await res.json()) as { ok?: boolean; player?: AdminPlayerDetail };
      if (data.ok && data.player) setSelected(data.player);
    } finally {
      setBusy(false);
    }
  };

  const applyMutation = async (payload: {
    action: "zeni" | "shards" | "pack" | "card";
    delta: number;
    cardId?: number;
    packId?: string;
  }) => {
    if (!selected) return;
    if (!Number.isFinite(payload.delta) || payload.delta === 0) {
      onFeedback({ msg: t("adminPlayers.errInvalidDelta"), isError: true });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/card-warriors/players", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: selected.userId, ...payload }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        player?: AdminPlayerDetail;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.player) {
        onFeedback({
          msg: `${t("adminPlayers.errAction")}${data.error ? ` (${data.error})` : ""}`,
          isError: true,
        });
        return;
      }
      setSelected(data.player);
      onFeedback({ msg: t("adminPlayers.savedToast", { name: data.player.username }) });
      await searchPlayers(query);
    } finally {
      setBusy(false);
    }
  };

  const cardOptions = useMemo(() => {
    const all = [...customCards, ...CARD_LIST];
    const q = cardSearch.trim().toLowerCase();
    if (!q) return all.slice(0, 30);
    return all
      .filter((c) => {
        const loc = translateCardName(c.name, locale).toLowerCase();
        return (
          String(c.id).includes(q) ||
          c.name.toLowerCase().includes(q) ||
          loc.includes(q) ||
          c.set.toLowerCase().includes(q)
        );
      })
      .slice(0, 30);
  }, [customCards, cardSearch, locale]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Left: Search & Player List */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-black uppercase text-foreground">
          {t("adminPlayers.listTitle")}
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void searchPlayers(query);
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("adminPlayers.searchPlaceholder")}
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
          />
          <button type="submit" className="cw-btn-gold px-3 py-1.5 text-[11px]">
            {t("adminPlayers.btnSearch")}
          </button>
        </form>

        <div className="max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
          {players.map((p) => {
            const active = selected?.userId === p.userId;
            return (
              <button
                key={p.userId}
                type="button"
                onClick={() => void loadDetail(p.userId)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  active
                    ? "border-amber-400 bg-amber-500/15"
                    : "border-border bg-background hover:border-amber-400/50"
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate font-black text-foreground">{p.username}</div>
                  <div className="truncate text-[10px] text-muted-foreground">{p.userId}</div>
                </div>
                <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black text-amber-400">
                  {t("adminPlayers.cardCountBadge", { count: p.uniqueCards })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Selected Player Detail + Grant / Deduct Controls */}
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        {!selected ? (
          <p className="py-12 text-center text-xs text-muted-foreground">
            {t("adminPlayers.selectPrompt")}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-black text-foreground">{selected.username}</h2>
                <div className="text-[11px] text-muted-foreground">{selected.userId}</div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-3 py-1 font-black text-amber-400">
                  {t("zeniAmount", { amount: selected.zeni.toLocaleString(locale) })}
                </span>
                <span className="rounded-lg border border-sky-400/50 bg-sky-500/10 px-3 py-1 font-black text-sky-400">
                  {t("kiShardsAmount", { amount: selected.kiShards.toLocaleString(locale) })}
                </span>
                <span className="rounded-lg border border-emerald-400/50 bg-emerald-500/10 px-3 py-1 font-black text-emerald-400">
                  {t("adminPlayers.cardCountBadge", { count: selected.uniqueCards })}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Zeni Grant / Deduct */}
              <div className="space-y-2 rounded-xl border border-border bg-background p-3">
                <div className="text-xs font-black uppercase text-amber-400">
                  {t("adminPlayers.zeniTitle")}
                </div>
                <input
                  type="number"
                  step={1}
                  value={zeniDelta}
                  onChange={(e) => setZeniDelta(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "zeni",
                        delta: Math.abs(Math.trunc(Number(zeniDelta) || 0)),
                      })
                    }
                    className="cw-btn-lime flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnGive")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "zeni",
                        delta: -Math.abs(Math.trunc(Number(zeniDelta) || 0)),
                      })
                    }
                    className="cw-btn-rose flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnRemove")}
                  </button>
                </div>
              </div>

              {/* Ki Shards Grant / Deduct */}
              <div className="space-y-2 rounded-xl border border-border bg-background p-3">
                <div className="text-xs font-black uppercase text-sky-400">
                  {t("adminPlayers.shardsTitle")}
                </div>
                <input
                  type="number"
                  step={1}
                  value={shardsDelta}
                  onChange={(e) => setShardsDelta(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "shards",
                        delta: Math.abs(Math.trunc(Number(shardsDelta) || 0)),
                      })
                    }
                    className="cw-btn-lime flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnGive")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "shards",
                        delta: -Math.abs(Math.trunc(Number(shardsDelta) || 0)),
                      })
                    }
                    className="cw-btn-rose flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnRemove")}
                  </button>
                </div>
              </div>

              {/* Booster Grant / Deduct */}
              <div className="space-y-2 rounded-xl border border-border bg-background p-3">
                <div className="text-xs font-black uppercase text-emerald-400">
                  {t("adminPlayers.packTitle")}
                </div>
                <div className="flex gap-2">
                  <select
                    value={packId}
                    onChange={(e) => setPackId(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                  >
                    {PACK_DEFINITIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {`${t(`packs.${p.id}.name`)} (${selected.packs[p.id]?.quantity ?? 0})`}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    value={packDelta}
                    onChange={(e) => setPackDelta(e.target.value)}
                    className="w-16 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "pack",
                        packId,
                        delta: Math.abs(Math.trunc(Number(packDelta) || 1)),
                      })
                    }
                    className="cw-btn-lime flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnGive")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "pack",
                        packId,
                        delta: -Math.abs(Math.trunc(Number(packDelta) || 1)),
                      })
                    }
                    className="cw-btn-rose flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnRemove")}
                  </button>
                </div>
              </div>

              {/* Card Grant / Deduct */}
              <div className="space-y-2 rounded-xl border border-border bg-background p-3">
                <div className="text-xs font-black uppercase text-fuchsia-400">
                  {t("adminPlayers.cardTitle")}
                </div>
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder={t("adminPlayers.cardSearchPlaceholder")}
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="flex gap-2">
                  <select
                    value={chosenCardId}
                    onChange={(e) => setChosenCardId(Number(e.target.value))}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                  >
                    {cardOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {`#${c.id} ${translateCardName(c.name, locale)} (${t(`rarity.${c.rarity}`)})`}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={1}
                    value={cardDelta}
                    onChange={(e) => setCardDelta(e.target.value)}
                    className="w-16 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "card",
                        cardId: chosenCardId,
                        delta: Math.abs(Math.trunc(Number(cardDelta) || 1)),
                      })
                    }
                    className="cw-btn-lime flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnGive")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyMutation({
                        action: "card",
                        cardId: chosenCardId,
                        delta: -Math.abs(Math.trunc(Number(cardDelta) || 1)),
                      })
                    }
                    className="cw-btn-rose flex-1 py-1.5 text-[11px]"
                  >
                    {t("adminPlayers.btnRemove")}
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Remove / Inspect Owned Cards */}
            <div className="space-y-2 border-t border-border pt-3">
              <div className="text-xs font-black uppercase text-muted-foreground">
                {t("adminPlayers.ownedTitle", { count: selected.cards.length })}
              </div>
              <div className="flex max-h-52 flex-wrap gap-1.5 overflow-y-auto">
                {selected.cards.slice(0, 120).map((rec) => {
                  const c = CARD_BY_ID.get(rec.cardId);
                  if (!c) return null;
                  return (
                    <button
                      key={rec.cardId}
                      type="button"
                      onClick={() => setChosenCardId(rec.cardId)}
                      className="rounded-lg border border-border bg-background px-2 py-1 text-[10px] font-bold text-foreground hover:border-amber-400"
                    >
                      {t("adminPlayers.ownedCardPill", {
                        id: rec.cardId,
                        name: translateCardName(c.name, locale),
                        qty: rec.quantity,
                      })}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
