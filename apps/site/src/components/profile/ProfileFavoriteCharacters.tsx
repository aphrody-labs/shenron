"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart, Search, ThumbsDown, X } from "lucide-react";
import type { ProfileCharacterPick, ProfileCharactersPrefs } from "@/lib/profile-card-media";

interface SearchHit {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  race: string | null;
  image: string | null;
}

/**
 * Displays a member's favorite and hated Dragon Ball characters on `/profile/[id]`
 * and lets the profile owner search and assign either slot directly from the profile.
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
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!pickerSlot) return;
    let active = true;
    const timer = window.setTimeout(() => {
      async function runSearch() {
        setLoading(true);
        try {
          const params = new URLSearchParams();
          if (query.trim()) params.set("q", query.trim());
          params.set("limit", "16");
          const res = await fetch(`/api/profile-characters?${params.toString()}`);
          const data = res.ok
            ? ((await res.json()) as { items?: SearchHit[] })
            : { items: [] };
          if (!active) return;
          setResults(Array.isArray(data.items) ? data.items : []);
        } catch {
          if (active) setResults([]);
        } finally {
          if (active) setLoading(false);
        }
      }
      void runSearch();
    }, query.trim() ? 180 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pickerSlot, query]);

  if (!isOwner && !chars.favorite && !chars.hated) {
    return null;
  }

  async function assignSlot(slot: "favorite" | "hated", slug: string | null) {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/profile-characters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slot, slug }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        favorite?: ProfileCharacterPick | null;
        hated?: ProfileCharacterPick | null;
      };
      if (res.ok && data.ok) {
        setChars({
          favorite: data.favorite ?? null,
          hated: data.hated ?? null,
        });
        setPickerSlot(null);
        setQuery("");
        setFeedback(slug ? t("charactersSaved") : t("charactersCleared"));
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const slots: Array<{
    slot: "favorite" | "hated";
    pick: ProfileCharacterPick | null;
    title: string;
    emptyText: string;
    borderClass: string;
    badgeClass: string;
    icon: "heart" | "dislike";
  }> = [
    {
      slot: "favorite",
      pick: chars.favorite,
      title: t("favoriteCharacterTitle"),
      emptyText: t("favoriteCharacterEmpty"),
      borderClass: "border-amber-400/35 bg-gradient-to-br from-amber-500/12 via-black/45 to-black/60",
      badgeClass: "text-amber-300",
      icon: "heart",
    },
    {
      slot: "hated",
      pick: chars.hated,
      title: t("hatedCharacterTitle"),
      emptyText: t("hatedCharacterEmpty"),
      borderClass: "border-rose-500/35 bg-gradient-to-br from-rose-500/12 via-black/45 to-black/60",
      badgeClass: "text-rose-300",
      icon: "dislike",
    },
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {slots.map((entry) => {
          if (!isOwner && !entry.pick) return null;
          return (
            <div
              key={entry.slot}
              className={`rounded-2xl border p-3.5 transition ${entry.borderClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider ${entry.badgeClass}`}
                >
                  {entry.icon === "heart" ? (
                    <Heart className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <ThumbsDown className="h-3.5 w-3.5" />
                  )}
                  <span>{entry.title}</span>
                </span>
                {isOwner && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPickerSlot(pickerSlot === entry.slot ? null : entry.slot);
                        setQuery("");
                        setFeedback(null);
                      }}
                      className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1 text-[10px] font-bold text-white/85 transition hover:border-dbz-orange/60 hover:text-dbz-amber"
                    >
                      {entry.pick ? t("characterChangeBtn") : t("characterChooseBtn")}
                    </button>
                    {entry.pick && (
                      <button
                        type="button"
                        onClick={() => void assignSlot(entry.slot, null)}
                        disabled={saving}
                        aria-label={t("characterRemoveBtn")}
                        className="rounded-lg border border-white/10 bg-black/40 p-1 text-white/55 transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {entry.pick ? (
                <Link
                  href={`/wiki/characters/${entry.pick.slug}`}
                  className="mt-2.5 flex items-center gap-3 rounded-xl border border-white/10 bg-black/35 p-2 transition hover:border-white/25"
                >
                  {entry.pick.image ? (
                    <img
                      src={entry.pick.image}
                      alt={entry.pick.name}
                      className="h-12 w-12 shrink-0 rounded-xl border border-white/15 bg-zinc-900 object-cover object-top"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-zinc-900 font-saiyan text-lg text-white/70">
                      {entry.pick.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-white">{entry.pick.name}</p>
                    {entry.pick.race && (
                      <p className="truncate text-[11px] text-white/55">{entry.pick.race}</p>
                    )}
                  </div>
                </Link>
              ) : (
                <p className="mt-2.5 text-xs text-white/50">{entry.emptyText}</p>
              )}
            </div>
          );
        })}
      </div>

      {isOwner && pickerSlot && (
        <div className="rounded-2xl border border-dbz-orange/35 bg-black/75 p-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-dbz-amber">
              {pickerSlot === "favorite"
                ? t("characterPickerFavoriteTitle")
                : t("characterPickerHatedTitle")}
            </p>
            <button
              type="button"
              onClick={() => setPickerSlot(null)}
              aria-label={t("characterPickerClose")}
              className="rounded-lg border border-white/15 bg-white/5 p-1 text-white/70 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("characterSearchPlaceholder")}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange focus:outline-none"
            />
          </div>

          <div className="mt-3 max-h-60 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-4 text-center text-xs text-white/55">{t("characterSearching")}</p>
            ) : results.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/55">{t("characterNoResults")}</p>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {results.map((hit) => (
                  <button
                    key={hit.slug}
                    type="button"
                    disabled={saving}
                    onClick={() => void assignSlot(pickerSlot, hit.slug)}
                    className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-2 text-left transition hover:border-dbz-orange/60 hover:bg-white/[0.08] disabled:opacity-50"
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
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-white/55">
            <span>{t("characterWikiTip")}</span>
            <Link
              href="/wiki/characters"
              className="shrink-0 font-bold text-dbz-amber hover:underline"
            >
              {t("characterBrowseWiki")}
            </Link>
          </div>
        </div>
      )}

      {feedback && <p className="text-xs font-semibold text-emerald-300">{feedback}</p>}
    </div>
  );
}
