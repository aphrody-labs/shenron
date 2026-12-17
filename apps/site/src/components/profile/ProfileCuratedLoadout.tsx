"use client";

import { useEffect, useState } from "react";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BookMarked, Flame, Pencil, Search, X } from "lucide-react";
import type { ProfileLoadoutPrefs } from "@/lib/profile-card-media";

interface LoadoutOption {
  slug: string;
  name: string;
  subtitle: string | null;
}

/**
 * Curated wiki-only showcase for a member's Favorite Saga & Signature Technique.
 * Zero free-text input is ever saved: all choices are strictly selected from the wiki DB.
 */
export function ProfileCuratedLoadout({
  initialLoadout,
  isOwner,
}: {
  initialLoadout: ProfileLoadoutPrefs;
  isOwner: boolean;
}) {
  const t = useTranslations("profile");
  const router = useRouter();
  const [loadout, setLoadout] = useState<ProfileLoadoutPrefs>(initialLoadout);
  const [picker, setPicker] = useState<"sagas" | "techniques" | null>(null);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<LoadoutOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!picker) return;
    const kind: "sagas" | "techniques" = picker;
    let active = true;
    const timer = window.setTimeout(
      () => {
        async function runSearch() {
          setLoading(true);
          try {
            const params = new URLSearchParams({ kind, limit: "24" });
            if (query.trim()) params.set("q", query.trim());
            const res = await fetch(`/api/profile-loadout?${params.toString()}`);
            const data = res.ok
              ? ((await res.json()) as { items?: LoadoutOption[] })
              : { items: [] };
            if (!active) return;
            setOptions(Array.isArray(data.items) ? data.items : []);
          } catch {
            if (active) setOptions([]);
          } finally {
            if (active) setLoading(false);
          }
        }
        void runSearch();
      },
      query.trim() ? 160 : 0,
    );

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [picker, query]);

  if (!isOwner && !loadout.favoriteSaga && !loadout.signatureTechnique) {
    return null;
  }

  async function saveChoice(kind: "sagas" | "techniques", slug: string | null) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/profile-loadout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: kind === "sagas" ? "set_saga" : "set_technique",
          slug,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        loadout?: ProfileLoadoutPrefs;
      };
      if (res.ok && data.ok && data.loadout) {
        setLoadout(data.loadout);
        setPicker(null);
        setQuery("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {(isOwner || loadout.favoriteSaga) && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[11px]">
            <BookMarked className="h-3.5 w-3.5 text-sky-300" aria-hidden />
            <span className="font-bold text-sky-200/80">{t("favoriteSagaLabel")}</span>
            {loadout.favoriteSaga ? (
              <ClientGatedWrap
                access={null}
                href={`/wiki/sagas/${loadout.favoriteSaga.slug}`}
                className="font-extrabold text-white hover:text-sky-200 hover:underline"
              >
                {loadout.favoriteSaga.name}
              </ClientGatedWrap>
            ) : (
              <span className="text-white/45">{t("loadoutNotSet")}</span>
            )}
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPicker(picker === "sagas" ? null : "sagas");
                    setQuery("");
                  }}
                  aria-label={t("editFavoriteSaga")}
                  className="ml-0.5 rounded-full p-0.5 text-sky-200/70 transition hover:bg-white/10 hover:text-white"
                >
                  <Pencil className="h-3 w-3" aria-hidden />
                </button>
                {loadout.favoriteSaga && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveChoice("sagas", null)}
                    aria-label={t("characterRemoveBtn")}
                    className="rounded-full p-0.5 text-sky-200/60 transition hover:text-rose-200 disabled:opacity-40"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {(isOwner || loadout.signatureTechnique) && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/35 bg-orange-500/12 px-3 py-1 text-[11px]">
            <Flame className="h-3.5 w-3.5 text-orange-300" aria-hidden />
            <span className="font-bold text-orange-200/80">{t("signatureTechniqueLabel")}</span>
            {loadout.signatureTechnique ? (
              <ClientGatedWrap
                access={null}
                href={`/wiki/techniques/${loadout.signatureTechnique.slug}`}
                className="font-extrabold text-white hover:text-orange-200 hover:underline"
              >
                {loadout.signatureTechnique.name}
              </ClientGatedWrap>
            ) : (
              <span className="text-white/45">{t("loadoutNotSet")}</span>
            )}
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPicker(picker === "techniques" ? null : "techniques");
                    setQuery("");
                  }}
                  aria-label={t("editSignatureTechnique")}
                  className="ml-0.5 rounded-full p-0.5 text-orange-200/70 transition hover:bg-white/10 hover:text-white"
                >
                  <Pencil className="h-3 w-3" aria-hidden />
                </button>
                {loadout.signatureTechnique && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveChoice("techniques", null)}
                    aria-label={t("characterRemoveBtn")}
                    className="rounded-full p-0.5 text-orange-200/60 transition hover:text-rose-200 disabled:opacity-40"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {isOwner && picker && (
        <div className="profile-tab-panel max-w-xl rounded-2xl border border-white/15 bg-black/85 p-3 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-dbz-amber">
              {picker === "sagas" ? t("pickSagaTitle") : t("pickTechniqueTitle")}
            </p>
            <button
              type="button"
              onClick={() => setPicker(null)}
              aria-label={t("characterPickerClose")}
              className="rounded-md p-1 text-white/60 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          <div className="relative mt-2">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40"
              aria-hidden
            />
            <input
              aria-label={
                picker === "sagas" ? t("searchSagaPlaceholder") : t("searchTechniquePlaceholder")
              }
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                picker === "sagas" ? t("searchSagaPlaceholder") : t("searchTechniquePlaceholder")
              }
              className="w-full rounded-xl border border-white/15 bg-zinc-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange focus:outline-none"
            />
          </div>
          <div className="mt-2.5 max-h-48 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-3 text-center text-xs text-white/50">{t("characterSearching")}</p>
            ) : options.length === 0 ? (
              <p className="py-3 text-center text-xs text-white/50">{t("characterNoResults")}</p>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {options.map((opt) => (
                  <button
                    key={opt.slug}
                    type="button"
                    disabled={busy}
                    onClick={() => void saveChoice(picker, opt.slug)}
                    className="flex flex-col items-start rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left transition hover:border-dbz-orange/60 hover:bg-white/[0.08] disabled:opacity-45"
                  >
                    <span className="w-full truncate text-xs font-bold text-white">{opt.name}</span>
                    {opt.subtitle && (
                      <span className="w-full truncate text-[10px] text-white/45">
                        {opt.subtitle}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
