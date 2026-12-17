"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Crown, ExternalLink, Search, Sparkles, Star, Users } from "lucide-react";
import {
  DOKKAN_ROSTER,
  type DokkanCropConfig,
  type DokkanOwnedEntry,
  type DokkanSavedTeam,
  type DokkanType,
  type DokkanUnit,
} from "@/lib/dokkan-data";
import { DOKKAN_RARITY_ICON, getDokkanTypeIcon } from "@/lib/game-ui-assets";
import { encodeTeamShare } from "@/lib/game-extras";

const ALL_TYPES: readonly DokkanType[] = ["AGL", "TEQ", "INT", "STR", "PHY"];
const PAGE_SIZE = 24;

type FilterBucket = "all" | "LR" | "TUR" | "rainbow" | "eza";

const TYPE_RING: Record<DokkanType, string> = {
  AGL: "border-sky-400/55 from-sky-500/20 to-blue-950/80",
  TEQ: "border-emerald-400/55 from-emerald-500/20 to-emerald-950/80",
  INT: "border-purple-400/55 from-purple-500/20 to-purple-950/80",
  STR: "border-rose-400/55 from-rose-500/20 to-red-950/80",
  PHY: "border-amber-400/55 from-amber-500/20 to-amber-950/80",
};

const TYPE_PILL_ACTIVE: Record<DokkanType, string> = {
  AGL: "border-sky-400 bg-sky-500/25 text-sky-200",
  TEQ: "border-emerald-400 bg-emerald-500/25 text-emerald-200",
  INT: "border-purple-400 bg-purple-500/25 text-purple-200",
  STR: "border-rose-400 bg-rose-500/25 text-rose-200",
  PHY: "border-amber-400 bg-amber-500/25 text-amber-200",
};

const TIER_RANK: Record<string, number> = {
  "Z+": 6,
  Z: 5,
  "S+": 4,
  S: 3,
  A: 2,
  B: 1,
};

function resolveUnitArt(unit: DokkanUnit | undefined, crop?: DokkanCropConfig): string | null {
  if (crop?.customUrl) return crop.customUrl;
  return unit?.imageUrl || unit?.fallbackImageUrl || null;
}

/**
 * Rich visual Dokkan Battle Box embedded inside `/profile/[id]`.
 * Resolves all 1,385 Dokkan catalog units via `/data/dokkan-catalog.json` (with
 * instant `DOKKAN_ROSTER` fallback), renders stats, saved 6-unit teams with 1-click
 * import to `/dokkan`, and a filterable, paginated Rainbow/LR/ZLR card grid.
 */
export function ProfileDokkanBox({
  owned,
  teams,
  crops,
  isOwner,
}: {
  owned: Record<string, DokkanOwnedEntry>;
  teams: DokkanSavedTeam[];
  crops?: Record<string, DokkanCropConfig>;
  isOwner: boolean;
}) {
  const tUi = useTranslations("uiInline");
  const t = useTranslations("profile");
  const [catalog, setCatalog] = useState<readonly DokkanUnit[]>(DOKKAN_ROSTER);
  const [bucket, setBucket] = useState<FilterBucket>("all");
  const [typeFilter, setTypeFilter] = useState<DokkanType | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const ownedIds = useMemo(() => Object.keys(owned), [owned]);
  const hasUnits = ownedIds.length > 0;
  const hasTeams = teams.length > 0;

  useEffect(() => {
    if (!hasUnits && !hasTeams) return;
    let active = true;
    async function loadCatalog() {
      try {
        const res = await fetch("/data/dokkan-catalog.json");
        if (!res.ok) return;
        const data = (await res.json()) as { units?: DokkanUnit[] };
        if (active && Array.isArray(data.units) && data.units.length > 0) {
          setCatalog(data.units);
        }
      } catch {
        // keep DOKKAN_ROSTER fallback
      }
    }
    void loadCatalog();
    return () => {
      active = false;
    };
  }, [hasUnits, hasTeams]);

  const unitById = useMemo(() => {
    const map = new Map<string, DokkanUnit>();
    for (const u of catalog) map.set(u.id, u);
    return map;
  }, [catalog]);

  const ownedCards = useMemo(() => {
    return ownedIds
      .map((id) => {
        const entry = owned[id]!;
        const unit = unitById.get(id);
        return { id, entry, unit };
      })
      .filter((x): x is { id: string; entry: DokkanOwnedEntry; unit: DokkanUnit } =>
        Boolean(x.unit),
      )
      .toSorted((a, b) => {
        if (a.unit.rarity !== b.unit.rarity) return a.unit.rarity === "LR" ? -1 : 1;
        const ta = TIER_RANK[a.unit.tier] ?? 0;
        const tb = TIER_RANK[b.unit.tier] ?? 0;
        if (tb !== ta) return tb - ta;
        if (b.entry.dupePct !== a.entry.dupePct) return b.entry.dupePct - a.entry.dupePct;
        return b.unit.basePower - a.unit.basePower;
      });
  }, [ownedIds, owned, unitById]);

  const stats = useMemo(() => {
    const vals = Object.values(owned);
    const total = vals.length;
    const rainbow = vals.filter((e) => e.dupePct === 100).length;
    const eza = vals.filter((e) => e.eza || e.seza).length;
    const ll10 = vals.filter((e) => e.linkLevel >= 10).length;
    const lr = ownedCards.filter((c) => c.unit.rarity === "LR").length;
    return { total, rainbow, eza, ll10, lr };
  }, [owned, ownedCards]);

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownedCards.filter(({ unit, entry }) => {
      if (bucket === "LR" && unit.rarity !== "LR") return false;
      if (bucket === "TUR" && unit.rarity !== "TUR") return false;
      if (bucket === "rainbow" && entry.dupePct < 100) return false;
      if (bucket === "eza" && !entry.eza && !entry.seza) return false;
      if (typeFilter !== "ALL" && unit.type !== typeFilter) return false;
      if (q) {
        const hay = `${unit.name} ${unit.subtitle} ${unit.saga ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ownedCards, bucket, typeFilter, query]);

  if (!hasUnits && !hasTeams) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/12 via-black/60 to-amber-500/10 p-6 text-center">
        <p className="font-saiyan text-2xl text-amber-200">{t("dokkanEmptyTitle")}</p>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-white/65">
          {isOwner ? t("dokkanEmptyOwner") : t("dokkanEmptyVisitor")}
        </p>
        {isOwner && (
          <Link
            href="/dokkan"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 px-4 py-2 text-xs font-black text-black transition hover:brightness-110"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            <span>{t("dokkanOpenBuilderBtn")}</span>
          </Link>
        )}
      </div>
    );
  }

  const shownCards = filteredCards.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredCards.length - shownCards.length);

  return (
    <div className="space-y-4">
      {/* Header & KPI Metrics */}
      <div className="rounded-2xl border border-rose-500/35 bg-gradient-to-r from-rose-500/15 via-black/55 to-amber-500/12 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-rose-300">
              {t("dokkanBoxTitle")}
            </p>
            <h2 className="mt-0.5 font-saiyan text-2xl text-white">
              {t("dokkanBoxHeadline", { count: stats.total, catalog: catalog.length })}
            </h2>
          </div>
          <Link
            href="/dokkan"
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/20 px-3.5 py-2 text-xs font-extrabold text-rose-100 transition hover:bg-rose-500 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            <span>{isOwner ? t("dokkanManageBoxBtn") : t("gameSeeDokkan")}</span>
          </Link>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-400/30 bg-black/45 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80">
              {t("dokkanStatLr")}
            </p>
            <p className="mt-0.5 font-saiyan text-2xl text-amber-200">{stats.lr}</p>
          </div>
          <div className="rounded-xl border border-fuchsia-400/30 bg-black/45 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300/80">
              {t("dokkanStatRainbow")}
            </p>
            <p className="mt-0.5 font-saiyan text-2xl text-fuchsia-200">{stats.rainbow}</p>
          </div>
          <div className="rounded-xl border border-rose-400/30 bg-black/45 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-300/80">
              {t("dokkanStatEza")}
            </p>
            <p className="mt-0.5 font-saiyan text-2xl text-rose-200">{stats.eza}</p>
          </div>
          <div className="rounded-xl border border-cyan-400/30 bg-black/45 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300/80">
              {t("dokkanStatLink10")}
            </p>
            <p className="mt-0.5 font-saiyan text-2xl text-cyan-200">{stats.ll10}</p>
          </div>
        </div>
      </div>

      {/* Saved Teams Showcase */}
      {hasTeams && (
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-4">
          <h3 className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-200">
            <Users className="h-4 w-4 text-amber-300" aria-hidden />
            <span>{t("dokkanSavedTeamsTitle", { count: teams.length })}</span>
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {teams.slice(0, 4).map((team) => (
              <div key={team.id} className="rounded-xl border border-white/10 bg-black/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-extrabold text-white">{team.name}</p>
                  <Link
                    href={`/dokkan?team=${encodeTeamShare({
                      name: team.name,
                      slots: team.slotIds,
                      memoryId: team.supportMemoryId,
                    })}`}
                    className="shrink-0 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 transition hover:bg-rose-500 hover:text-white"
                  >
                    {t("gameImportTeam")}
                  </Link>
                </div>
                <div className="mt-2.5 grid grid-cols-6 gap-1.5">
                  {team.slotIds.slice(0, 6).map((slotId, slotIdx) => {
                    const u = slotId ? unitById.get(slotId) : undefined;
                    const art = resolveUnitArt(u, slotId ? crops?.[slotId] : undefined);
                    return (
                      <div
                        key={`${team.id}-slot-${slotId ?? "empty"}-${slotIdx === 0 ? "lead" : slotIdx}`}
                        className={`relative aspect-square overflow-hidden rounded-lg border bg-zinc-950 ${
                          u ? TYPE_RING[u.type] : "border-white/10"
                        }`}
                        title={u ? `${u.name} (${u.rarity} ${u.type})` : undefined}
                      >
                        {art ? (
                          <img
                            src={art}
                            alt={u?.name ?? ""}
                            className="h-full w-full object-cover object-top"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-white/30">
                            {u ? u.name.slice(0, 2).toUpperCase() : "—"}
                          </div>
                        )}
                        {slotIdx === 0 && (
                          <span className="absolute left-0.5 top-0.5 rounded bg-amber-400 p-0.5 text-black">
                            <Crown className="h-2.5 w-2.5" aria-hidden />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filterable Card Grid */}
      {hasUnits && (
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", t("invTypeAll")],
                  ["LR", t("dokkanFilterLr")],
                  ["TUR", t("dokkanFilterTur")],
                  ["rainbow", t("dokkanFilterRainbow")],
                  ["eza", t("dokkanFilterEza")],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setBucket(id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    bucket === id
                      ? "border-rose-400 bg-rose-500/20 text-rose-100"
                      : "border-white/10 bg-black/40 text-white/60 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_TYPES.map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => {
                    setTypeFilter((prev) => (prev === tp ? "ALL" : tp));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-black transition ${
                    typeFilter === tp
                      ? TYPE_PILL_ACTIVE[tp]
                      : "border-white/10 bg-black/40 text-white/55 hover:text-white"
                  }`}
                >
                  {tp}
                </button>
              ))}
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40"
                  aria-hidden
                />
                <input
                  aria-label={t("dokkanSearchPlaceholder")}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder={t("dokkanSearchPlaceholder")}
                  className="w-40 rounded-lg border border-white/15 bg-black/55 py-1 pl-7 pr-2 text-xs text-white placeholder:text-white/40 focus:border-rose-400 focus:outline-none sm:w-48"
                />
              </div>
            </div>
          </div>

          {shownCards.length > 0 ? (
            <>
              <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {shownCards.map(({ id, unit, entry }) => {
                  const crop = crops?.[id];
                  const art = resolveUnitArt(unit, crop);
                  const isRainbow = entry.dupePct >= 100;
                  const typeIcon = getDokkanTypeIcon(unit.type, unit.alignment);
                  const rarityIcon = DOKKAN_RARITY_ICON[unit.rarity];
                  return (
                    <li
                      key={id}
                      className={`group relative overflow-hidden rounded-xl border bg-gradient-to-b p-1.5 transition hover:-translate-y-0.5 ${TYPE_RING[unit.type]}`}
                    >
                      <div className="relative aspect-square overflow-hidden rounded-lg bg-zinc-950">
                        {art ? (
                          <img
                            src={art}
                            alt={unit.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            style={
                              crop
                                ? {
                                    objectPosition: `${crop.x}% ${crop.y}%`,
                                    transform: `scale(${crop.zoom / 100})`,
                                  }
                                : { objectPosition: "50% 18%" }
                            }
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-saiyan text-lg text-white/45">
                            {unit.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        {rarityIcon && (
                          <img
                            src={rarityIcon}
                            alt={unit.rarity}
                            className="pointer-events-none absolute bottom-0.5 left-0.5 h-5 w-auto drop-shadow"
                            loading="lazy"
                          />
                        )}
                        {typeIcon && (
                          <img
                            src={typeIcon}
                            alt={unit.type}
                            className="pointer-events-none absolute right-0.5 top-0.5 h-5 w-5 drop-shadow"
                            loading="lazy"
                          />
                        )}
                        {isRainbow && (
                          <span className="absolute left-0.5 top-0.5 inline-flex items-center rounded bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 p-0.5 text-black shadow">
                            <Star className="h-2.5 w-2.5 fill-current" aria-hidden />
                          </span>
                        )}
                      </div>

                      <p className="mt-1 truncate text-[10px] font-extrabold text-white">
                        {unit.name}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between gap-1 text-[9px] font-bold">
                        <span
                          className={
                            isRainbow
                              ? "bg-gradient-to-r from-amber-300 via-fuchsia-300 to-cyan-300 bg-clip-text text-transparent"
                              : "text-white/65"
                          }
                        >
                          {`${entry.dupePct}%`}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {(entry.seza || entry.eza) && (
                            <span className="rounded bg-rose-500/30 px-1 text-[8px] font-black text-rose-200">
                              {entry.seza ? tUi("seza_2hcfyqx") : tUi("zlr_10j3cwn")}
                            </span>
                          )}
                          {entry.linkLevel >= 10 && (
                            <span className="rounded bg-cyan-500/30 px-1 text-[8px] font-black text-cyan-200">
                              {t("dokkanLink10Short")}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {remainingCount > 0 && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                    className="rounded-xl border border-white/15 bg-black/50 px-4 py-2 text-xs font-bold text-white/85 transition hover:border-rose-400/60 hover:text-white"
                  >
                    {t("dokkanShowMoreBtn", { count: remainingCount })}
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="mt-4 py-6 text-center text-xs text-white/50">{t("characterNoResults")}</p>
          )}
        </div>
      )}
    </div>
  );
}
