"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart, ThumbsDown } from "lucide-react";
import type { ProfileCharacterPick } from "@/lib/profile-card-media";

interface AffinityState {
  loaded: boolean;
  authenticated: boolean;
  favorites: ProfileCharacterPick[];
  hatedList: ProfileCharacterPick[];
}

/**
 * Allows signed-in members to toggle any wiki character directly into/out of
 * their Top 5 favorite or Top 5 hated characters from `/wiki/characters/[slug]`.
 *
 * Fetches session state client-side so the character wiki page stays cacheable.
 */
export function CharacterAffinityButtons({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  const t = useTranslations("wiki.characterDetail");
  const router = useRouter();
  const [state, setState] = useState<AffinityState>({
    loaded: false,
    authenticated: false,
    favorites: [],
    hatedList: [],
  });
  const [busySlot, setBusySlot] = useState<"favorite" | "hated" | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function loadMine() {
      try {
        const res = await fetch("/api/profile-characters?mine=1", { cache: "no-store" });
        const data = res.ok
          ? ((await res.json()) as {
              authenticated?: boolean;
              favorites?: ProfileCharacterPick[];
              hatedList?: ProfileCharacterPick[];
            })
          : null;
        if (!active || !data) return;
        setState({
          loaded: true,
          authenticated: Boolean(data.authenticated),
          favorites: Array.isArray(data.favorites) ? data.favorites : [],
          hatedList: Array.isArray(data.hatedList) ? data.hatedList : [],
        });
      } catch {
        if (active) setState((prev) => ({ ...prev, loaded: true }));
      }
    }
    void loadMine();
    return () => {
      active = false;
    };
  }, []);

  const favIdx = state.favorites.findIndex((c) => c.slug === slug);
  const hatedIdx = state.hatedList.findIndex((c) => c.slug === slug);
  const isFavorite = favIdx >= 0;
  const isHated = hatedIdx >= 0;

  async function toggleSlot(slot: "favorite" | "hated") {
    if (busySlot) return;
    if (state.loaded && !state.authenticated) {
      router.push(`/signin?callbackURL=${encodeURIComponent(`/wiki/characters/${slug}`)}`);
      return;
    }

    setBusySlot(slot);
    setNotice(null);
    try {
      const res = await fetch("/api/profile-characters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slot,
          action: "toggle",
          slug,
        }),
      });
      if (res.status === 401) {
        router.push(`/signin?callbackURL=${encodeURIComponent(`/wiki/characters/${slug}`)}`);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        added?: boolean;
        removed?: boolean;
        favorites?: ProfileCharacterPick[];
        hatedList?: ProfileCharacterPick[];
      };
      if (res.ok && data.ok) {
        const nextFavs = Array.isArray(data.favorites) ? data.favorites : state.favorites;
        const nextHated = Array.isArray(data.hatedList) ? data.hatedList : state.hatedList;
        setState({
          loaded: true,
          authenticated: true,
          favorites: nextFavs,
          hatedList: nextHated,
        });
        if (data.removed) {
          setNotice({ kind: "ok", text: t("affinityCleared") });
        } else if (slot === "favorite") {
          setNotice({ kind: "ok", text: t("affinitySavedFavorite", { name }) });
        } else {
          setNotice({ kind: "ok", text: t("affinitySavedHated", { name }) });
        }
      } else if (data.error === "list_full") {
        setNotice({ kind: "err", text: t("affinityListFull") });
      } else {
        setNotice({ kind: "err", text: t("affinitySaveError") });
      }
    } catch {
      setNotice({ kind: "err", text: t("affinitySaveError") });
    } finally {
      setBusySlot(null);
    }
  }

  return (
    <div className="mt-2.5 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void toggleSlot("favorite")}
          disabled={busySlot !== null}
          aria-pressed={isFavorite}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition ${
            isFavorite
              ? "border-amber-400 bg-amber-400/20 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.22)]"
              : "border-white/15 bg-white/[0.04] text-white/85 hover:border-amber-400/60 hover:text-amber-200"
          } disabled:opacity-60`}
        >
          <Heart className={`h-3.5 w-3.5 ${isFavorite ? "fill-amber-300 text-amber-300" : ""}`} />
          <span>
            {isFavorite
              ? t("affinityFavoriteActiveRank", { rank: favIdx + 1 })
              : t("affinityFavoriteAction")}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void toggleSlot("hated")}
          disabled={busySlot !== null}
          aria-pressed={isHated}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition ${
            isHated
              ? "border-rose-500 bg-rose-500/20 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.22)]"
              : "border-white/15 bg-white/[0.04] text-white/85 hover:border-rose-400/60 hover:text-rose-200"
          } disabled:opacity-60`}
        >
          <ThumbsDown className={`h-3.5 w-3.5 ${isHated ? "text-rose-300" : ""}`} />
          <span>
            {isHated
              ? t("affinityHatedActiveRank", { rank: hatedIdx + 1 })
              : t("affinityHatedAction")}
          </span>
        </button>
      </div>

      {notice && (
        <p
          className={`flex flex-wrap items-center gap-2 text-[11px] ${
            notice.kind === "err" ? "text-rose-300" : "text-emerald-300"
          }`}
        >
          <span>{notice.text}</span>
          <Link href="/profile" className="font-bold underline hover:opacity-80">
            {t("affinityViewProfile")}
          </Link>
        </p>
      )}
    </div>
  );
}
