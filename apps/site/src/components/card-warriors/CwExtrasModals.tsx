// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { TEAM_STYLE_PRESETS } from "@/lib/card-warriors/deck-strategy";

interface LoginRewardDay {
  day: number;
  zeni: number;
  shards: number;
  tickets: number;
}

interface PatchNoteEntry {
  cardId: number;
  name: string;
  changes: string[];
  updatedAt: string;
}

interface PublicDeckRow {
  id: string;
  authorName: string;
  title: string;
  styleId: string;
  shareCode: string;
  likes: number;
}

interface CosmeticItem {
  id: string;
  kind: "arena" | "sleeve";
  costZeni: number;
  accent: string;
}

interface BossRushRow {
  username: string;
  bestStage: number;
}

interface CwExtrasModalsProps {
  openKind:
    | null
    | "login_streak"
    | "patch_notes"
    | "community_decks"
    | "cosmetics"
    | "boss_rush"
    | "mini_lessons";
  authenticated: boolean;
  onClose: () => void;
  onRefreshGlobal: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwExtrasModals({
  openKind,
  authenticated,
  onClose,
  onRefreshGlobal,
  onNotify,
}: CwExtrasModalsProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);

  // Login streak state
  const [streakData, setStreakData] = useState<{
    claimedToday: boolean;
    streak: number;
    currentDay: number;
    rewards: LoginRewardDay[];
  } | null>(null);

  // Patch notes state
  const [patchNotes, setPatchNotes] = useState<PatchNoteEntry[]>([]);

  // Community decks state
  const [publicDecks, setPublicDecks] = useState<PublicDeckRow[]>([]);
  const [deckStyleFilter, setDeckStyleFilter] = useState("");

  // Cosmetics state
  const [cosmetics, setCosmetics] = useState<{ items: CosmeticItem[]; owned: string[] }>({
    items: [],
    owned: [],
  });

  // Boss Rush state
  const [bossRush, setBossRush] = useState<{
    weekKey: string;
    leaderboard: BossRushRow[];
  } | null>(null);

  // Mini lessons state
  const [lessonIdx, setLessonIdx] = useState(0);

  const loadData = useCallback(async () => {
    if (!openKind || openKind === "mini_lessons") return;
    if (openKind === "login_streak" && authenticated) {
      const r = await fetch("/api/card-warriors/login-streak", { cache: "no-store" });
      const d = (await r.json()) as {
        ok?: boolean;
        claimedToday?: boolean;
        streak?: number;
        currentDay?: number;
        rewards?: LoginRewardDay[];
      };
      if (d.ok && d.rewards) {
        setStreakData({
          claimedToday: Boolean(d.claimedToday),
          streak: d.streak ?? 0,
          currentDay: d.currentDay ?? 1,
          rewards: d.rewards,
        });
      }
    } else if (openKind === "patch_notes") {
      const r = await fetch("/api/card-warriors/patch-notes", { cache: "no-store" });
      const d = (await r.json()) as { ok?: boolean; notes?: PatchNoteEntry[] };
      if (d.ok && d.notes) setPatchNotes(d.notes);
    } else if (openKind === "community_decks") {
      const url = deckStyleFilter
        ? `/api/card-warriors/community-decks?style=${encodeURIComponent(deckStyleFilter)}`
        : "/api/card-warriors/community-decks";
      const r = await fetch(url, { cache: "no-store" });
      const d = (await r.json()) as { ok?: boolean; decks?: PublicDeckRow[] };
      if (d.ok && d.decks) setPublicDecks(d.decks);
    } else if (openKind === "cosmetics") {
      const r = await fetch("/api/card-warriors/cosmetics", { cache: "no-store" });
      const d = (await r.json()) as {
        ok?: boolean;
        items?: CosmeticItem[];
        owned?: string[];
      };
      if (d.ok && d.items) setCosmetics({ items: d.items, owned: d.owned ?? [] });
    } else if (openKind === "boss_rush") {
      const r = await fetch("/api/card-warriors/boss-rush", { cache: "no-store" });
      const d = (await r.json()) as {
        ok?: boolean;
        weekKey?: string;
        leaderboard?: BossRushRow[];
      };
      if (d.ok) setBossRush({ weekKey: d.weekKey ?? "", leaderboard: d.leaderboard ?? [] });
    }
  }, [openKind, authenticated, deckStyleFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!openKind) return null;

  const claimLogin = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/login-streak", { method: "POST" });
      const d = (await r.json()) as { ok?: boolean; error?: string };
      if (!d.ok) {
        onNotify(t("extras.loginAlreadyClaimed"), true);
        return;
      }
      cwAudio.playVictory();
      onNotify(t("extras.loginClaimedToast"));
      await loadData();
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const buyCosmetic = async (itemId: string) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/cosmetics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string; owned?: string[] };
      if (!d.ok) {
        onNotify(
          d.error === "insufficient_zeni" ? t("errInsufficientZeni") : t("extras.errAction"),
          true,
        );
        return;
      }
      cwAudio.playLegendaryPull();
      if (d.owned) setCosmetics((prev) => ({ ...prev, owned: d.owned! }));
      onNotify(t("extras.cosmeticBoughtToast"));
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const likeDeck = async (deckId: string) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    const r = await fetch("/api/card-warriors/community-decks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "like", deckId }),
    });
    if (r.ok) {
      cwAudio.playCard();
      await loadData();
    }
  };

  const lessons = ["energy", "sp", "guard"] as const;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="cw-panel-accent cw-modal-pop flex max-h-[88dvh] w-full max-w-3xl flex-col gap-4 overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/35 pb-3">
          <h2 className="cw-comic-title text-2xl text-amber-300">
            {t(`extras.titles.${openKind}`)}
          </h2>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1 text-xs">
            {t("close")}
          </button>
        </div>

        {openKind === "login_streak" && (
          <div className="space-y-4">
            {!authenticated ? (
              <p className="text-xs text-slate-300">{t("errSignInRequired")}</p>
            ) : streakData ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  {streakData.rewards.map((rw) => {
                    const isCurrent = rw.day === streakData.currentDay;
                    return (
                      <div
                        key={rw.day}
                        className={`rounded-xl border p-2.5 text-center text-[10px] font-black ${
                          isCurrent
                            ? "border-amber-400 bg-amber-500/20 text-amber-200"
                            : "border-white/15 bg-slate-950/80 text-slate-300"
                        }`}
                      >
                        <div>{t("extras.dayBadge", { day: rw.day })}</div>
                        {rw.zeni > 0 && (
                          <div className="mt-1 text-amber-300">
                            {t("extras.zeniBonus", { amount: rw.zeni.toLocaleString(locale) })}
                          </div>
                        )}
                        {rw.shards > 0 && (
                          <div className="mt-1 text-sky-300">
                            {t("extras.shardsBonus", { amount: rw.shards })}
                          </div>
                        )}
                        {rw.tickets > 0 && (
                          <div className="mt-1 text-lime-300">
                            {t("extras.ticketBonus", { count: rw.tickets })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={busy || streakData.claimedToday}
                  onClick={() => void claimLogin()}
                  className={
                    streakData.claimedToday
                      ? "cw-btn-ghost w-full py-2.5 text-xs"
                      : "cw-btn-gold w-full py-2.5 text-xs"
                  }
                >
                  {streakData.claimedToday
                    ? t("extras.loginClaimedBtn")
                    : t("extras.loginClaimBtn")}
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-300">{t("loading")}</p>
            )}
          </div>
        )}

        {openKind === "patch_notes" && (
          <div className="space-y-2.5">
            {patchNotes.length === 0 ? (
              <p className="text-xs text-slate-300">{t("extras.patchEmpty")}</p>
            ) : (
              patchNotes.map((note) => (
                <div
                  key={note.cardId}
                  className="rounded-xl border border-white/15 bg-slate-950/80 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-amber-300">{`#${note.cardId} ${note.name}`}</span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(note.updatedAt).toLocaleDateString(locale)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {note.changes.map((ch, idx) => (
                      <span
                        key={idx}
                        className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200"
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {openKind === "community_decks" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDeckStyleFilter("")}
                className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                  !deckStyleFilter ? "cw-btn-gold" : "cw-btn-ghost"
                }`}
              >
                {t("filterAllTypes")}
              </button>
              {TEAM_STYLE_PRESETS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDeckStyleFilter(st.id)}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                    deckStyleFilter === st.id ? "cw-btn-sky" : "cw-btn-ghost"
                  }`}
                >
                  {t(`deckStrategy.styles.${st.id}`)}
                </button>
              ))}
            </div>
            {publicDecks.length === 0 ? (
              <p className="text-xs text-slate-300">{t("extras.communityEmpty")}</p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {publicDecks.map((dk) => (
                  <div
                    key={dk.id}
                    className="space-y-2 rounded-xl border border-white/15 bg-slate-950/80 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-black text-white">{dk.title}</div>
                        <div className="text-[10px] text-slate-400">{dk.authorName}</div>
                      </div>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                        {TEAM_STYLE_PRESETS.some((p) => p.id === dk.styleId)
                          ? t(`deckStrategy.styles.${dk.styleId}`)
                          : dk.styleId}
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(dk.shareCode).catch(() => {});
                          cwAudio.playClick();
                          onNotify(t("deckCode.copiedToast"));
                        }}
                        className="cw-btn-sky flex-1 py-1 text-[10px]"
                      >
                        {t("deckCode.copyBtn")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void likeDeck(dk.id)}
                        className="cw-btn-ghost px-3 py-1 text-[10px]"
                      >
                        {`+${dk.likes}`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {openKind === "cosmetics" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {cosmetics.items.map((item) => {
              const owned = cosmetics.owned.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/15 bg-slate-950/80 p-3.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-white/25"
                      style={{ backgroundColor: item.accent }}
                    />
                    <div>
                      <div className="font-black text-white">
                        {t(`extras.cosmetics.${item.id}`)}
                      </div>
                      <div className="text-[10px] font-bold text-amber-300">
                        {t("zeniAmount", { amount: item.costZeni.toLocaleString(locale) })}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || owned}
                    onClick={() => void buyCosmetic(item.id)}
                    className={
                      owned
                        ? "cw-btn-lime w-full py-1.5 text-[11px]"
                        : "cw-btn-gold w-full py-1.5 text-[11px]"
                    }
                  >
                    {owned ? t("extras.ownedBtn") : t("extras.buyBtn")}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {openKind === "boss_rush" && (
          <div className="space-y-3 text-xs">
            <p className="text-slate-300">{t("extras.bossRushDesc")}</p>
            {bossRush && bossRush.leaderboard.length > 0 ? (
              <div className="space-y-1.5">
                {bossRush.leaderboard.map((row, idx) => (
                  <div
                    key={`${row.username}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/80 px-3 py-2"
                  >
                    <span className="font-bold text-white">{`#${idx + 1} ${row.username}`}</span>
                    <span className="font-black text-amber-300">{`${row.bestStage} / 5`}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">{t("extras.bossRushEmpty")}</p>
            )}
          </div>
        )}

        {openKind === "mini_lessons" && (
          <div className="space-y-4 text-xs">
            <div className="flex gap-2">
              {lessons.map((lk, idx) => (
                <button
                  key={lk}
                  type="button"
                  onClick={() => setLessonIdx(idx)}
                  className={`flex-1 rounded-xl py-2 text-[11px] font-black ${
                    lessonIdx === idx ? "cw-btn-gold" : "cw-btn-ghost"
                  }`}
                >
                  {t(`extras.lessons.${lk}.title`)}
                </button>
              ))}
            </div>
            <div className="rounded-xl border border-amber-400/35 bg-slate-950/85 p-4 text-sm leading-relaxed text-slate-200">
              {t(`extras.lessons.${lessons[lessonIdx]!}.body`)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
