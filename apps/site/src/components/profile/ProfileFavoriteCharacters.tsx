"use client";

import { useEffect, useState } from "react";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  Heart,
  Plus,
  Search,
  ThumbsDown,
  X,
} from "lucide-react";
import {
  MAX_PROFILE_CHARACTERS_PER_LIST,
  type ProfileCharacterPick,
  type ProfileCharactersPrefs,
} from "@/lib/profile-card-media";

interface SearchHit {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  race: string | null;
  image: string | null;
}

/**
 * Compact Podium showcase for a member's Top 5 favorite & Top 5 hated Dragon Ball characters:
 * - `#1` rendered as a prominent glowing hero card
 * - `#2`..`#5` rendered in a compact 4-column horizontal thumbnail strip
 * - Owner gets instant click-to-toggle search picker + left/right reorder + remove controls
 */
export function ProfileFavoriteCharacters({
  initialCharacters,
  isOwner,
}: {
  initialCharacters: ProfileCharactersPrefs;
  isOwner: boolean;
}) {
  const t = useTranslations("profile");
  const router = useRouter();
  const [chars, setChars] = useState<ProfileCharactersPrefs>(initialCharacters);
  const [pickerSlot, setPickerSlot] = useState<"favorite" | "hated" | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!pickerSlot) return;
    let active = true;
    const timer = window.setTimeout(
      () => {
        async function runSearch() {
          setLoading(true);
          try {
            const params = new URLSearchParams();
            if (query.trim()) params.set("q", query.trim());
            params.set("limit", "20");
            const res = await fetch(`/api/profile-characters?${params.toString()}`);
            const data = res.ok ? ((await res.json()) as { items?: SearchHit[] }) : { items: [] };
            if (!active) return;
            setResults(Array.isArray(data.items) ? data.items : []);
          } catch {
            if (active) setResults([]);
          } finally {
            if (active) setLoading(false);
          }
        }
        void runSearch();
      },
      query.trim() ? 180 : 0,
    );

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pickerSlot, query]);

  if (!isOwner && chars.favorites.length === 0 && chars.hatedList.length === 0) {
    return null;
  }

  async function mutateList(payload: {
    slot: "favorite" | "hated";
    action: "toggle" | "add" | "remove" | "move_up" | "move_down" | "clear";
    slug?: string;
    characterId?: number;
  }) {
    const key = `${payload.slot}:${payload.action}:${payload.slug ?? ""}`;
    if (busyKey) return;
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await fetch("/api/profile-characters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        added?: boolean;
        removed?: boolean;
        favorites?: ProfileCharacterPick[];
        hatedList?: ProfileCharacterPick[];
        favorite?: ProfileCharacterPick | null;
        hated?: ProfileCharacterPick | null;
      };
      if (res.ok && data.ok) {
        const nextFavorites = Array.isArray(data.favorites) ? data.favorites : chars.favorites;
        const nextHated = Array.isArray(data.hatedList) ? data.hatedList : chars.hatedList;
        setChars({
          favorites: nextFavorites,
          hatedList: nextHated,
          favorite: data.favorite ?? nextFavorites[0] ?? null,
          hated: data.hated ?? nextHated[0] ?? null,
        });
        if (payload.action === "remove" || data.removed) {
          setFeedback({ kind: "ok", text: t("charactersCleared") });
        } else if (payload.action === "toggle" || payload.action === "add") {
          setFeedback({ kind: "ok", text: t("charactersSaved") });
        }
        router.refresh();
      } else if (data.error === "list_full") {
        setFeedback({ kind: "err", text: t("characterListFull") });
      } else {
        setFeedback({ kind: "err", text: t("characterSaveError") });
      }
    } catch {
      setFeedback({ kind: "err", text: t("characterSaveError") });
    } finally {
      setBusyKey(null);
    }
  }

  const activePickerList =
    pickerSlot === "favorite" ? chars.favorites : pickerSlot === "hated" ? chars.hatedList : [];

  const lists: Array<{
    slot: "favorite" | "hated";
    items: ProfileCharacterPick[];
    title: string;
    emptyText: string;
    cardClass: string;
    heroGlowClass: string;
    badgeClass: string;
    rankPillClass: string;
    icon: "heart" | "dislike";
  }> = [
    {
      slot: "favorite",
      items: chars.favorites,
      title: t("favoriteCharacterTop5Title"),
      emptyText: t("favoriteCharacterEmpty"),
      cardClass:
        "border-amber-400/35 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.16),transparent_60%),linear-gradient(145deg,rgba(24,20,14,0.92),rgba(10,10,12,0.94))]",
      heroGlowClass: "border-amber-400/45 bg-amber-500/10 hover:border-amber-300/80",
      badgeClass: "text-amber-300",
      rankPillClass: "border-amber-300 bg-amber-400 text-black",
      icon: "heart",
    },
    {
      slot: "hated",
      items: chars.hatedList,
      title: t("hatedCharacterTop5Title"),
      emptyText: t("hatedCharacterEmpty"),
      cardClass:
        "border-rose-500/35 bg-[radial-gradient(circle_at_top_left,rgba(244,63,94,0.16),transparent_60%),linear-gradient(145deg,rgba(24,14,18,0.92),rgba(10,10,12,0.94))]",
      heroGlowClass: "border-rose-400/45 bg-rose-500/10 hover:border-rose-300/80",
      badgeClass: "text-rose-300",
      rankPillClass: "border-rose-300 bg-rose-500 text-white",
      icon: "dislike",
    },
  ];

  return (
    <section className="mt-5 space-y-3" aria-label={t("charactersSectionLabel")}>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {lists.map((entry) => {
          if (!isOwner && entry.items.length === 0) return null;
          const pickerOpen = pickerSlot === entry.slot;
          const topOne = entry.items[0] ?? null;
          const rest = entry.items.slice(1, MAX_PROFILE_CHARACTERS_PER_LIST);

          return (
            <div
              key={entry.slot}
              className={`rounded-2xl border p-4 shadow-[0_12px_36px_rgba(0,0,0,0.32)] transition ${entry.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${entry.badgeClass}`}
                >
                  {entry.icon === "heart" ? (
                    <Heart className="h-3.5 w-3.5 fill-current" aria-hidden />
                  ) : (
                    <ThumbsDown className="h-3.5 w-3.5" aria-hidden />
                  )}
                  <span>{entry.title}</span>
                  <span className="rounded-full border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] text-white/80">
                    {t("characterCountRatio", {
                      count: entry.items.length,
                      max: MAX_PROFILE_CHARACTERS_PER_LIST,
                    })}
                  </span>
                </span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickerSlot(pickerOpen ? null : entry.slot);
                      setQuery("");
                      setFeedback(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      pickerOpen
                        ? "border-dbz-orange bg-dbz-orange/20 text-dbz-amber"
                        : "border-white/15 bg-black/50 text-white/85 hover:border-dbz-orange/60 hover:text-dbz-amber"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    <span>
                      {entry.items.length > 0 ? t("characterEditTop5Btn") : t("characterChooseBtn")}
                    </span>
                  </button>
                )}
              </div>

              {topOne ? (
                <div className="mt-3 space-y-2.5">
                  {/* Podium #1 hero spotlight */}
                  <div
                    className={`group flex items-center gap-3 rounded-xl border p-2.5 transition ${entry.heroGlowClass}`}
                  >
                    <ClientGatedWrap
                      access={null}
                      href={`/wiki/characters/${topOne.slug}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <div className="relative shrink-0">
                        {topOne.image ? (
                          <img
                            src={topOne.image}
                            alt={topOne.name}
                            className="h-14 w-14 rounded-xl border border-white/20 bg-zinc-900 object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/20 bg-zinc-900 font-saiyan text-xl text-white/75">
                            {topOne.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span
                          className={`absolute -left-1.5 -top-1.5 inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-black shadow ${entry.rankPillClass}`}
                        >
                          <Crown className="h-2.5 w-2.5" aria-hidden />
                          <span>{t("characterRankNumber", { rank: 1 })}</span>
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black text-white group-hover:text-dbz-amber">
                          {topOne.name}
                        </p>
                        {topOne.race && (
                          <p className="truncate text-[11px] text-white/60">{topOne.race}</p>
                        )}
                      </div>
                    </ClientGatedWrap>

                    {isOwner && (
                      <div className="flex shrink-0 items-center gap-1">
                        {rest.length > 0 && (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() =>
                              void mutateList({
                                slot: entry.slot,
                                action: "move_down",
                                slug: topOne.slug,
                              })
                            }
                            aria-label={t("characterMoveDown")}
                            className="rounded-md border border-white/10 bg-black/40 p-1 text-white/60 transition hover:text-white disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void mutateList({
                              slot: entry.slot,
                              action: "remove",
                              slug: topOne.slug,
                            })
                          }
                          aria-label={t("characterRemoveBtn")}
                          className="rounded-md border border-white/10 bg-black/40 p-1 text-white/60 transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-30"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Compact horizontal strip for #2 to #5 */}
                  {rest.length > 0 && (
                    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {rest.map((pick, offset) => {
                        const rank = offset + 2;
                        const isLast = rank === entry.items.length;
                        return (
                          <li
                            key={pick.slug}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-black/40 transition hover:-translate-y-0.5 hover:border-white/30"
                          >
                            <ClientGatedWrap
                              access={null}
                              href={`/wiki/characters/${pick.slug}`}
                              className="flex items-center gap-2 p-1.5 sm:flex-col sm:gap-1 sm:p-2 sm:text-center"
                            >
                              <div className="relative shrink-0">
                                {pick.image ? (
                                  <img
                                    src={pick.image}
                                    alt={pick.name}
                                    className="h-10 w-10 rounded-lg border border-white/15 bg-zinc-900 object-cover object-top sm:h-11 sm:w-11"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 font-saiyan text-base text-white/70 sm:h-11 sm:w-11">
                                    {pick.name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <span className="absolute -left-1 -top-1 rounded border border-white/20 bg-zinc-950/90 px-1 text-[9px] font-black text-white/90">
                                  {t("characterRankNumber", { rank })}
                                </span>
                              </div>
                              <span className="min-w-0 truncate text-[11px] font-bold text-white/90 group-hover:text-dbz-amber sm:w-full">
                                {pick.name}
                              </span>
                            </ClientGatedWrap>
                            {isOwner && (
                              <div className="flex items-center justify-center gap-1 border-t border-white/10 bg-black/50 px-1 py-0.5">
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    void mutateList({
                                      slot: entry.slot,
                                      action: "move_up",
                                      slug: pick.slug,
                                    })
                                  }
                                  aria-label={t("characterMoveUp")}
                                  className="rounded p-0.5 text-white/50 hover:text-white disabled:opacity-25"
                                >
                                  <ArrowLeft className="h-3 w-3" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  disabled={isLast || busyKey !== null}
                                  onClick={() =>
                                    void mutateList({
                                      slot: entry.slot,
                                      action: "move_down",
                                      slug: pick.slug,
                                    })
                                  }
                                  aria-label={t("characterMoveDown")}
                                  className="rounded p-0.5 text-white/50 hover:text-white disabled:opacity-25"
                                >
                                  <ArrowRight className="h-3 w-3" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    void mutateList({
                                      slot: entry.slot,
                                      action: "remove",
                                      slug: pick.slug,
                                    })
                                  }
                                  aria-label={t("characterRemoveBtn")}
                                  className="rounded p-0.5 text-white/50 hover:text-rose-300 disabled:opacity-25"
                                >
                                  <X className="h-3 w-3" aria-hidden />
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              ) : (
                <p className="mt-2.5 text-xs text-white/50">{entry.emptyText}</p>
              )}
            </div>
          );
        })}
      </div>

      {isOwner && pickerSlot && (
        <div className="profile-tab-panel rounded-2xl border border-dbz-orange/35 bg-black/85 p-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-dbz-amber">
                {pickerSlot === "favorite"
                  ? t("characterPickerFavoriteTitle")
                  : t("characterPickerHatedTitle")}
              </p>
              <p className="mt-0.5 text-[11px] text-white/55">
                {t("characterPickerHint", {
                  count: activePickerList.length,
                  max: MAX_PROFILE_CHARACTERS_PER_LIST,
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPickerSlot(null)}
              aria-label={t("characterPickerClose")}
              className="rounded-lg border border-white/15 bg-white/5 p-1 text-white/70 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="relative mt-2.5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
              aria-hidden
            />
            <input
              aria-label={t("characterSearchPlaceholder")}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("characterSearchPlaceholder")}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange focus:outline-none"
            />
          </div>

          <div className="mt-3 max-h-64 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-4 text-center text-xs text-white/55">{t("characterSearching")}</p>
            ) : results.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/55">{t("characterNoResults")}</p>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((hit) => {
                  const selectedIdx = activePickerList.findIndex((c) => c.slug === hit.slug);
                  const isSelected = selectedIdx >= 0;
                  const isFullAndNew =
                    !isSelected && activePickerList.length >= MAX_PROFILE_CHARACTERS_PER_LIST;
                  return (
                    <button
                      key={hit.slug}
                      type="button"
                      disabled={busyKey !== null || isFullAndNew}
                      aria-pressed={isSelected}
                      onClick={() =>
                        void mutateList({
                          slot: pickerSlot,
                          action: "toggle",
                          slug: hit.slug,
                          characterId: hit.id,
                        })
                      }
                      className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition disabled:opacity-45 ${
                        isSelected
                          ? pickerSlot === "favorite"
                            ? "border-amber-400 bg-amber-500/15 shadow-[0_0_12px_rgba(251,191,36,0.18)]"
                            : "border-rose-400 bg-rose-500/15 shadow-[0_0_12px_rgba(244,63,94,0.18)]"
                          : "border-white/10 bg-white/[0.03] hover:border-dbz-orange/60 hover:bg-white/[0.08]"
                      }`}
                    >
                      {hit.image ? (
                        <img
                          src={hit.image}
                          alt={hit.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-white/10 bg-zinc-900 object-cover object-top"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 font-saiyan text-base text-white/65">
                          {hit.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">{hit.name}</p>
                        <p className="truncate text-[10px] text-white/50">
                          {hit.race ?? hit.nameJa ?? hit.slug}
                        </p>
                      </div>
                      <span
                        className={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border px-1.5 text-[10px] font-black ${
                          isSelected
                            ? pickerSlot === "favorite"
                              ? "border-amber-300 bg-amber-400 text-black"
                              : "border-rose-300 bg-rose-500 text-white"
                            : "border-white/15 bg-black/50 text-white/40"
                        }`}
                      >
                        {isSelected ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Check className="h-3 w-3" aria-hidden />
                            <span>{t("characterRankNumber", { rank: selectedIdx + 1 })}</span>
                          </span>
                        ) : (
                          <Plus className="h-3 w-3" aria-hidden />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-white/55">
            <span>{t("characterWikiTip")}</span>
            <ClientGatedWrap
              access={null}
              href="/wiki/characters"
              className="shrink-0 font-bold text-dbz-amber hover:underline"
            >
              {t("characterBrowseWiki")}
            </ClientGatedWrap>
          </div>
        </div>
      )}

      {feedback && (
        <p
          className={`text-xs font-semibold ${
            feedback.kind === "err" ? "text-rose-300" : "text-emerald-300"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
