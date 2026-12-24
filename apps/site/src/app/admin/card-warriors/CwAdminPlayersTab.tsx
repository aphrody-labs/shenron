// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CARD_BY_ID, CARD_LIST } from "@/lib/card-warriors/catalog";
import type { AdminPlayerExtraInfo } from "@/lib/card-warriors/db-admin-ops";
import type { AdminPlayerDetail, AdminPlayerSummary } from "@/lib/card-warriors/db-players";
import { DOJO_DEFS } from "@/lib/card-warriors/dojos";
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
  const [extra, setExtra] = useState<AdminPlayerExtraInfo | null>(null);
  const [rankInput, setRankInput] = useState("");
  const [winsInput, setWinsInput] = useState("");
  const [lossesInput, setLossesInput] = useState("");
  const [ticketDelta, setTicketDelta] = useState("1");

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
      const [res, extraRes] = await Promise.all([
        fetch(`/api/admin/card-warriors/players?userId=${encodeURIComponent(userId)}`, {
          cache: "no-store",
        }),
        fetch(
          `/api/admin/card-warriors/ops?view=player_extra&userId=${encodeURIComponent(userId)}`,
          { cache: "no-store" },
        ),
      ]);
      const data = (await res.json()) as { ok?: boolean; player?: AdminPlayerDetail };
      const extraData = (await extraRes.json()) as { ok?: boolean; extra?: AdminPlayerExtraInfo };
      if (data.ok && data.player) setSelected(data.player);
      if (extraData.ok && extraData.extra) {
        setExtra(extraData.extra);
        setRankInput(String(extraData.extra.rankPoints));
        setWinsInput(String(extraData.extra.pvpWins));
        setLossesInput(String(extraData.extra.pvpLosses));
      } else {
        setExtra(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePlayerOp = async (payload: Record<string, unknown>, okMsg: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/card-warriors/ops", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: selected.userId, ...payload }),
      });
      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        onFeedback({ msg: okMsg });
        await loadDetail(selected.userId);
      } else {
        onFeedback({ msg: t("adminPlayers.errAction"), isError: true });
      }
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
            {extra && (
              <div className="space-y-3 border-t border-border pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {extra.raceDojoId && (
                      <span
                        className="rounded px-2 py-0.5 text-[10px] font-black text-slate-950"
                        style={{
                          backgroundColor:
                            DOJO_DEFS.find((d) => d.id === extra.raceDojoId)?.color ?? "#fbbf24",
                        }}
                      >
                        {t(`dojos.items.${extra.raceDojoId}`)}
                      </span>
                    )}
                    <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground">
                      {t("adminPlayers.campaignBadge", { lvl: extra.aiLevelCleared })}
                    </span>
                    {extra.pvpCooldownUntil && (
                      <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-black text-rose-500">
                        {t("adminPlayers.cooldownActiveBadge")}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handlePlayerOp(
                          { action: "clear_cooldown" },
                          t("adminPlayers.cooldownClearedToast"),
                        )
                      }
                      className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
                    >
                      {t("adminPlayers.clearCooldownBtn")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handlePlayerOp(
                          { action: "reset_dailies" },
                          t("adminPlayers.dailiesResetToast"),
                        )
                      }
                      className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
                    >
                      {t("adminPlayers.resetDailiesBtn")}
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={ticketDelta}
                      onChange={(e) => setTicketDelta(e.target.value)}
                      className="w-14 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-bold text-foreground"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handlePlayerOp(
                          { action: "grant_tickets", delta: Math.max(1, Number(ticketDelta) || 1) },
                          t("adminPlayers.ticketsGrantedToast"),
                        )
                      }
                      className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-500 hover:bg-amber-500/30"
                    >
                      {t("adminPlayers.grantTicketsBtn")}
                    </button>
                  </div>
                </div>

                {/* Adjust Elo / W-L */}
                <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-background p-3">
                  <label className="space-y-0.5 text-[10px] font-bold text-muted-foreground">
                    <span>{t("adminPlayers.eloLabel")}</span>
                    <input
                      type="number"
                      min={0}
                      max={20000}
                      value={rankInput}
                      onChange={(e) => setRankInput(e.target.value)}
                      className="block w-24 rounded border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
                    />
                  </label>
                  <label className="space-y-0.5 text-[10px] font-bold text-muted-foreground">
                    <span>{t("adminPlayers.winsLabel")}</span>
                    <input
                      type="number"
                      min={0}
                      value={winsInput}
                      onChange={(e) => setWinsInput(e.target.value)}
                      className="block w-20 rounded border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
                    />
                  </label>
                  <label className="space-y-0.5 text-[10px] font-bold text-muted-foreground">
                    <span>{t("adminPlayers.lossesLabel")}</span>
                    <input
                      type="number"
                      min={0}
                      value={lossesInput}
                      onChange={(e) => setLossesInput(e.target.value)}
                      className="block w-20 rounded border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handlePlayerOp(
                        {
                          action: "adjust_rank",
                          rankPoints: Number(rankInput),
                          pvpWins: Number(winsInput),
                          pvpLosses: Number(lossesInput),
                        },
                        t("adminPlayers.rankSavedToast"),
                      )
                    }
                    className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-black text-primary-foreground hover:opacity-90"
                  >
                    {t("adminPlayers.saveRankBtn")}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1 rounded-xl border border-border bg-background p-3">
                    <div className="text-[10px] font-black uppercase text-muted-foreground">
                      {t("adminPlayers.decksTitle", { count: extra.decks.length })}
                    </div>
                    {extra.decks.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">-</p>
                    ) : (
                      extra.decks.map((dk) => (
                        <div key={dk.id} className="flex items-center justify-between text-[11px]">
                          <span className="truncate font-bold text-foreground">
                            {dk.isActive ? `* ${dk.name}` : dk.name}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            {`${dk.mainCount}+${dk.spCount}`}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="space-y-1 rounded-xl border border-border bg-background p-3">
                    <div className="text-[10px] font-black uppercase text-muted-foreground">
                      {t("adminPlayers.matchesTitle", { count: extra.recentMatches.length })}
                    </div>
                    {extra.recentMatches.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">-</p>
                    ) : (
                      extra.recentMatches.map((m) => (
                        <div key={m.id} className="flex items-center justify-between text-[11px]">
                          <span className="truncate text-foreground">{m.opponentName}</span>
                          <span
                            className={`shrink-0 font-black uppercase ${
                              m.result === "win" ? "text-emerald-500" : "text-rose-500"
                            }`}
                          >
                            {m.result}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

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
