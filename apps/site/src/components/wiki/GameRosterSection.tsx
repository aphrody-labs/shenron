// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight, ChevronDown, Search, Users, X } from "lucide-react";
import type { ResolvedRosterCharacter } from "@/lib/game-roster-resolve";
import type { RosterTag } from "@/data/games/game-rosters";

const INITIAL_VISIBLE = 36;

function fold(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function GameRosterSection({
  characters,
  totalSlots,
  hubHref,
  unannounced,
}: {
  characters: readonly ResolvedRosterCharacter[];
  totalSlots: number | null;
  hubHref: "/legends" | "/dokkan" | null;
  unannounced: boolean;
}) {
  const t = useTranslations("wiki.gameDetail");
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<"all" | RosterTag>("all");
  const [expanded, setExpanded] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const availableTags = useMemo(() => {
    const present = new Set<RosterTag>();
    for (const c of characters) present.add(c.tag);
    const ordered: RosterTag[] = ["base", "dlc", "unlockable", "raider", "survivor"];
    return ordered.filter((tag) => present.has(tag));
  }, [characters]);

  const filtered = useMemo(() => {
    const q = fold(query.trim());
    return characters.filter((c) => {
      if (activeTag !== "all" && c.tag !== activeTag) return false;
      if (!q) return true;
      if (fold(c.name).includes(q)) return true;
      return c.forms.some((form) => fold(form).includes(q));
    });
  }, [characters, query, activeTag]);

  if (unannounced && characters.length === 0) {
    return (
      <section className="mb-12 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-center gap-2 text-white">
          <Users className="h-5 w-5 text-dbz-orange" aria-hidden />
          <h2 className="font-display text-lg font-bold">{t("rosterTitle")}</h2>
        </div>
        <p className="mt-2 text-sm text-white/65">{t("rosterUnannounced")}</p>
      </section>
    );
  }

  if (characters.length === 0) return null;

  const isFiltering = query.trim().length > 0 || activeTag !== "all";
  const showAll = expanded || isFiltering || filtered.length <= INITIAL_VISIBLE;
  const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const remaining = filtered.length - visible.length;

  const tagLabel = (tag: RosterTag) => {
    if (tag === "dlc") return t("rosterTagDlc");
    if (tag === "unlockable") return t("rosterTagUnlockable");
    if (tag === "raider") return t("rosterTagRaider");
    if (tag === "survivor") return t("rosterTagSurvivor");
    return t("rosterTagBase");
  };

  const tagBadgeStyle = (tag: RosterTag) => {
    if (tag === "dlc") return "bg-fuchsia-500/95 text-white";
    if (tag === "unlockable") return "bg-amber-400/95 text-black";
    if (tag === "raider") return "bg-red-600/95 text-white";
    if (tag === "survivor") return "bg-sky-500/95 text-white";
    return "bg-black/75 text-white/85";
  };

  return (
    <section className="mb-12 space-y-4" aria-label={t("rosterTitle")}>
      {/* Header + counts + optional full hub link */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Users className="h-5 w-5 text-dbz-orange" aria-hidden />
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            {t("playableCharacters", { count: characters.length })}
          </h2>
          {totalSlots && totalSlots > characters.length && (
            <span className="rounded-full border border-dbz-orange/40 bg-dbz-orange/15 px-2.5 py-0.5 text-xs font-bold tabular-nums text-dbz-yellow">
              {t("rosterSlotsBadge", { count: totalSlots })}
            </span>
          )}
        </div>

        {hubHref && (
          <Link
            href={hubHref}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-dbz-orange/50 bg-dbz-orange/15 px-3 text-xs font-bold text-dbz-yellow transition-colors hover:bg-dbz-orange hover:text-black"
          >
            <span>
              {hubHref === "/legends" ? t("rosterOpenLegendsHub") : t("rosterOpenDokkanHub")}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </div>

      {/* Search + filter bar (shown when roster has > 10 fighters or multiple tags) */}
      {(characters.length > 10 || availableTags.length > 1) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/35 p-2.5">
          {characters.length > 10 && (
            <div className="relative min-w-[180px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-white/45"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("rosterSearchPlaceholder")}
                aria-label={t("rosterSearchPlaceholder")}
                className="h-9 w-full rounded-lg border border-white/15 bg-black/50 pr-8 pl-8 text-xs text-white placeholder:text-white/45 focus:border-dbz-orange focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("rosterClearSearch")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-white/60 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              )}
            </div>
          )}

          {availableTags.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-pressed={activeTag === "all"}
                onClick={() => setActiveTag("all")}
                className={`min-h-8 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                  activeTag === "all"
                    ? "border-dbz-orange bg-dbz-orange text-black"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/35"
                }`}
              >
                {t("rosterFilterAll", { count: characters.length })}
              </button>
              {availableTags.map((tag) => {
                const count = characters.filter((c) => c.tag === tag).length;
                const active = activeTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveTag(active ? "all" : tag)}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-dbz-orange bg-dbz-orange/25 text-dbz-yellow"
                        : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/35"
                    }`}
                  >
                    {tagLabel(tag)} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Fighter grid */}
      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/15 py-6 text-center text-sm text-white/60">
          {t("rosterEmptyFilter")}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {visible.map((c) => {
            const hasImage = Boolean(c.image) && !failedImages[c.key];
            const cardInner = (
              <>
                <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-white/10 bg-zinc-950 transition-colors group-hover:border-dbz-orange/70">
                  {hasImage ? (
                    <Image
                      unoptimized
                      src={c.image!}
                      alt={c.name}
                      fill
                      sizes="(max-width: 640px) 30vw, 130px"
                      className="object-cover object-top transition-transform duration-200 group-hover:scale-105"
                      onError={() => setFailedImages((prev) => ({ ...prev, [c.key]: true }))}
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-gradient-to-br from-dbz-orange/20 via-zinc-900 to-black p-2 text-center">
                      <span className="font-display text-lg font-black text-dbz-orange/80">
                        {c.name.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                  )}

                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
                  />

                  {c.tag !== "base" && (
                    <span
                      className={`absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase shadow ${tagBadgeStyle(c.tag)}`}
                    >
                      {tagLabel(c.tag)}
                    </span>
                  )}

                  {c.forms.length > 0 && (
                    <span
                      title={c.forms.join(" · ")}
                      className="absolute bottom-1.5 left-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-dbz-yellow backdrop-blur-sm"
                    >
                      {t("rosterFormsCount", { count: c.forms.length })}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 min-w-0 text-center">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-white/90 group-hover:text-dbz-orange">
                    {c.name}
                  </p>
                  {c.forms.length > 0 && (
                    <p
                      title={c.forms.join(" · ")}
                      className="mt-0.5 line-clamp-1 text-[9px] text-white/50"
                    >
                      {c.forms.slice(0, 3).join(" · ")}
                    </p>
                  )}
                </div>
              </>
            );

            return c.href ? (
              <Link
                key={c.key}
                href={c.href}
                prefetch={false}
                className="group flex min-w-0 flex-col rounded-xl p-1 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange"
              >
                {cardInner}
              </Link>
            ) : (
              <div key={c.key} className="group flex min-w-0 flex-col rounded-xl p-1">
                {cardInner}
              </div>
            );
          })}
        </div>
      )}

      {!isFiltering && filtered.length > INITIAL_VISIBLE && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-bold text-white/85 transition-colors hover:border-dbz-orange hover:text-dbz-yellow"
          >
            <span>
              {expanded
                ? t("rosterShowLess")
                : t("rosterShowMore", { count: remaining })}
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
        </div>
      )}
    </section>
  );
}
