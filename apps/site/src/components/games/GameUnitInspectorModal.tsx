// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  computeLegendsUnitStats,
  isEquipmentCompatible,
  type LegendsEquipmentDef,
  type LegendsOwnedEntry,
  type LegendsUnit,
} from "@/lib/legends-data";
import {
  computeDokkanUnitStats,
  getDokkanUnitSaga,
  sharedLinksBetween,
  type DokkanDupePct,
  type DokkanOwnedEntry,
  type DokkanUnit,
} from "@/lib/dokkan-data";
import {
  DBL_ELEMENT_ICON,
  DBL_RARITY_ICON,
  DBL_TAG_CHANGE_ICON,
  DOKKAN_RARITY_ICON,
  getDokkanTypeIcon,
} from "@/lib/game-ui-assets";
import { getActiveLegendsPvpSeason, getLegendsSeasonBoost } from "@/lib/game-seasons";

interface LegendsLiveDetail {
  game: "legends";
  id: number;
  name: string;
  cardCode: string;
  rarity: string;
  isLL: boolean;
  element: string;
  releaseDate: string | null;
  kiRestore: number | null;
  vanishRestore: number | null;
  critical: number | null;
  maxStats: {
    hp: number;
    strikeAtk: number;
    blastAtk: number;
    strikeDef: number;
    blastDef: number;
  };
  mainAbility: { title: string; description: string } | null;
  zAbilities: Array<{ tier: string; title: string; description: string }>;
  zenkaiAbilities: Array<{ tier: string; title: string; description: string }>;
  uniqueAbilities: Array<{ title: string; description: string; isUltra?: boolean }>;
  heldCards: Array<{ title: string; effect: string }>;
  artsMoves: Array<{ name: string; description: string; cost: number | null }>;
  banners: Array<{
    id: number;
    name: string;
    beginDate: string | null;
    endDate: string | null;
    isNew: boolean;
    isFeatured: boolean;
    isStepUp: boolean;
    isPermanent: boolean;
  }>;
  totalBanners: number;
  sourceUrl: string;
}

interface DokkanLiveDetail {
  game: "dokkan";
  id: number;
  name: string;
  title: string;
  rarity: string;
  typeLabel: string;
  cost: number | null;
  lvMax: number | null;
  skillLvMax: number | null;
  releaseDate: string | null;
  ki12Mult: number | null;
  ki24Mult: number | null;
  states: Array<{
    label: string;
    lvMax: number | null;
    skillLvMax: number | null;
    hp100: number | null;
    atk100: number | null;
    def100: number | null;
    hpBase: number | null;
    atkBase: number | null;
    defBase: number | null;
    leaderName: string;
    leaderDesc: string;
    passiveName: string;
    passiveDesc: string;
  }>;
  supers: Array<{ ki: number; style: string; name: string; desc: string }>;
  active: { name: string; condition: string; desc: string } | null;
  standby: Array<{ name: string; condition: string; desc: string }>;
  finish: Array<{ name: string; condition: string; desc: string }>;
  dokkanField: { name: string; desc: string } | null;
  categories: string[];
  links: Array<{ name: string; lv1: string; lv10: string }>;
  linkPartners: Array<{ id: number; name: string; rarity: string; shared: number }>;
  topLeaders: Array<{ id: number; name: string; ki: number; hp: number; atk: number; def: number }>;
  awakeningChain: Array<{ id: number; name: string; date: string | null }>;
  transformsInto: Array<{ id: number; name: string; via: string; condition: string }>;
  transformsFrom: Array<{ id: number; name: string; via: string }>;
  sourceUrl: string;
}

function fmtDateFr(iso: string | null | undefined): string {
  if (!iso) return "Non communiquée";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

export function LegendsUnitInspectorModal({
  unit,
  entry,
  roster,
  owned,
  equipPool,
  equipMap,
  onClose,
  onAddToTeam,
  onOpenConfig,
}: {
  unit: LegendsUnit;
  entry?: LegendsOwnedEntry;
  roster: readonly LegendsUnit[];
  owned: Record<string, LegendsOwnedEntry>;
  equipPool: readonly LegendsEquipmentDef[];
  equipMap: Record<string, LegendsEquipmentDef>;
  onClose: () => void;
  onAddToTeam: () => void;
  onOpenConfig: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [section, setSection] = useState<"abilities" | "arts" | "tags" | "banners">("abilities");
  const [detail, setDetail] = useState<LegendsLiveDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const season = useMemo(() => getActiveLegendsPvpSeason(), []);
  const seasonBoost = useMemo(() => getLegendsSeasonBoost(unit, season), [unit, season]);

  useEffect(() => {
    let active = true;
    const numId = unit.numId ?? Number(unit.id.replace(/\D+/g, ""));
    if (!Number.isFinite(numId) || numId <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setDetail(null);
    fetch(`/api/games/unit-detail?game=legends&id=${numId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: LegendsLiveDetail | null) => {
        if (!active) return;
        setDetail(d);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [unit.id, unit.numId]);

  const starBenchmarks = useMemo(
    () =>
      [3, 5, 6, 7, 9, 14].map((stars) => ({
        stars,
        stats: computeLegendsUnitStats(
          unit,
          { ...(entry ?? { stars, zenkai: 0 }), stars },
          equipMap,
        ),
      })),
    [unit, entry, equipMap],
  );

  const zenkaiPartners = useMemo(() => {
    return roster
      .filter(
        (cand) =>
          cand.id !== unit.id &&
          cand.zenkaiEligible &&
          cand.zenkaiBuffElement === unit.element &&
          cand.zenkaiBuffTag &&
          unit.tags.includes(cand.zenkaiBuffTag),
      )
      .sort((a, b) => Number(Boolean(owned[b.id])) - Number(Boolean(owned[a.id])))
      .slice(0, 6);
  }, [roster, unit, owned]);

  const topEquips = useMemo(
    () => equipPool.filter((eq) => isEquipmentCompatible(eq, unit)).slice(0, 8),
    [equipPool, unit],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={tUi("fiche_complete_p0_1rtgf0i", { p0: unit.name })}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-amber-400/45 bg-zinc-950 p-4 sm:p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-amber-400/50 bg-zinc-900">
              {unit.imageUrl && (
                <img
                  src={unit.imageUrl}
                  alt={unit.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              )}
              {unit.isTagSwitch && (
                <img
                  src={DBL_TAG_CHANGE_ICON}
                  alt={tUi("tag_switch_lvkypb8")}
                  referrerPolicy="no-referrer"
                  className="absolute bottom-1 right-1 h-5 w-5 drop-shadow"
                />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <img
                  src={DBL_RARITY_ICON[unit.rarity]}
                  alt={unit.rarity}
                  referrerPolicy="no-referrer"
                  className="h-4 w-auto object-contain"
                />
                <img
                  src={DBL_ELEMENT_ICON[unit.element]}
                  alt={unit.element}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 object-contain"
                />
                {unit.tagElement && (
                  <img
                    src={DBL_ELEMENT_ICON[unit.tagElement]}
                    alt={unit.tagElement}
                    referrerPolicy="no-referrer"
                    className="h-4 w-4 object-contain"
                  />
                )}
                <span className="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {unit.episode}
                </span>
                {(detail?.cardCode || unit.dblCode) && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-zinc-200">
                    {detail?.cardCode || unit.dblCode}
                  </span>
                )}
                {seasonBoost.tier !== "Standard" && (
                  <span className="rounded border border-amber-300/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                    🏆 {seasonBoost.tier} (+{seasonBoost.atkPct}
                    {tUi("atk_13sj9my")}
                    {seasonBoost.defPct}
                    {tUi("def_1jkycxz")}
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                {unit.name}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                <span>
                  {tUi("sortie_1eft23y")}{" "}
                  <strong className="text-white">
                    {loading ? "…" : fmtDateFr(detail?.releaseDate)}
                  </strong>
                </span>
                {detail?.totalBanners ? (
                  <span>
                    · <strong className="text-amber-300">{detail.totalBanners}</strong>{" "}
                    {tUi("portail_11t4cco")}
                    {detail.totalBanners > 1 ? tUi("s_nvxhlyt") : ""}
                  </span>
                ) : null}
                {detail?.kiRestore ? (
                  <span>
                    {tUi("ki_28d8z68")} {detail.kiRestore}
                  </span>
                ) : null}
                {detail?.vanishRestore ? (
                  <span>
                    {tUi("esquive_oin8o0r")} {detail.vanishRestore}
                  </span>
                ) : null}
                {detail?.critical ? (
                  <span>
                    {tUi("crit_26n1wuk")} {detail.critical}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-bold text-zinc-300 hover:bg-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* QUICK ACTIONS */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onAddToTeam();
              onClose();
            }}
            className="min-h-9 rounded-xl bg-amber-400 px-3.5 text-xs font-black text-zinc-950 hover:bg-amber-300 cursor-pointer"
          >
            {tUi("ajouter_a_mon_equipe_1tqdvli")}
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenConfig();
              onClose();
            }}
            className="min-h-9 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            {tUi("etoiles_zenkai_equipements_wyr2ixt")}
          </button>
          {unit.sourceUrl && (
            <a
              href={unit.sourceUrl}
              rel="noreferrer"
              className="ml-auto min-h-9 inline-flex items-center rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-300 hover:text-white"
            >
              {tUi("fr_dblegends_net_32cu7ve")}
            </a>
          )}
        </div>

        {/* SECTION TABS */}
        <div className="flex overflow-x-auto no-scrollbar gap-1.5 border-b border-white/10 pb-2">
          {(
            [
              { id: "abilities", label: "Capacités, Z & Boosts" },
              {
                id: "arts",
                label: `Arts & Attaques${detail ? ` (${detail.artsMoves.length})` : ""}`,
              },
              {
                id: "tags",
                label: `Tags (${unit.tags.length}) & Mécaniques (${unit.traits?.length ?? 0})`,
              },
              {
                id: "banners",
                label: `Date & Portails${detail ? ` (${detail.totalBanners})` : ""}`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                section === t.id
                  ? "bg-amber-400 text-zinc-950"
                  : "border border-white/12 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 animate-pulse">
            {tUi("chargement_des_capacites_o_2swn2k3")}
          </div>
        )}

        {/* TAB 1: CAPACITÉS, CAP. Z, ZENKAI & BOOSTS */}
        {section === "abilities" && (
          <div className="space-y-3">
            {detail?.mainAbility && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-950/20 p-3 space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {tUi("capacite_principale_3ov8wdy")} {detail.mainAbility.title}
                </div>
                <p className="whitespace-pre-line text-xs text-zinc-200 leading-relaxed">
                  {detail.mainAbility.description}
                </p>
              </div>
            )}

            {detail && detail.uniqueAbilities.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">
                  {tUi("capacites_uniques_passifs_j9p2ble")}
                  {detail.uniqueAbilities.length})
                </h4>
                {detail.uniqueAbilities.map((ab, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3 space-y-1 ${
                      ab.isUltra
                        ? "border-fuchsia-400/45 bg-fuchsia-950/25"
                        : "border-white/10 bg-black/45"
                    }`}
                  >
                    <div className="text-xs font-extrabold text-white">{ab.title}</div>
                    <p className="whitespace-pre-line text-[11px] text-zinc-300 leading-relaxed">
                      {ab.description}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {detail && detail.zAbilities.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">
                  {tUi("capacite_z_i_iv_30tow3g")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detail.zAbilities.map((z) => (
                    <div
                      key={z.tier}
                      className="rounded-xl border border-emerald-400/25 bg-emerald-950/15 p-2.5 space-y-1"
                    >
                      <div className="text-[11px] font-black text-emerald-300">
                        {tUi("cap_z_dcmpptk")} {z.tier} {z.title ? `— ${z.title}` : ""}
                      </div>
                      <p className="whitespace-pre-line text-[11px] text-zinc-200">
                        {z.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail && detail.zenkaiAbilities.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-purple-300">
                  {tUi("capacite_zenkai_i_iv_5onl7j3")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detail.zenkaiAbilities.map((zk) => (
                    <div
                      key={zk.tier}
                      className="rounded-xl border border-purple-400/30 bg-purple-950/20 p-2.5 space-y-1"
                    >
                      <div className="text-[11px] font-black text-purple-300">
                        {tUi("zenkai_3h2g933")} {zk.tier} {zk.title ? `— ${zk.title}` : ""}
                      </div>
                      <p className="whitespace-pre-line text-[11px] text-zinc-200">
                        {zk.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Best Zenkai Bench Partners */}
            <div className="space-y-2 pt-1">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-purple-300">
                {tUi("meilleurs_partenaires_de_b_1uqbtho")}
                {zenkaiPartners.length})
              </h4>
              {zenkaiPartners.length === 0 ? (
                <p className="text-xs text-zinc-500">{tUi("aucun_buffeur_zenkai_direc_3o2qxhs")}</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {zenkaiPartners.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 p-2"
                    >
                      {p.imageUrl && (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-white">{p.name}</div>
                        <div className="text-[9px] text-purple-300">
                          {owned[p.id] ? tUi("dans_ta_box_2cvthkr") : tUi("non_possede_v9izayo")}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ARTS, CARTES TENUES & ATTAQUES */}
        {section === "arts" && (
          <div className="space-y-3">
            {detail && detail.heldCards.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                  {tUi("cartes_d_arts_detenues_2bu8oy0")}
                  {detail.heldCards.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detail.heldCards.map((hc, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-amber-400/25 bg-black/50 p-2.5 space-y-0.5"
                    >
                      <div className="text-xs font-extrabold text-amber-200">{hc.title}</div>
                      {hc.effect && <p className="text-[11px] text-zinc-300">{hc.effect}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail && detail.artsMoves.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">
                  {tUi("attaques_physique_energie__1orkkep")}
                </h4>
                {detail.artsMoves.map((mv, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">{mv.name}</span>
                      {mv.cost !== null && (
                        <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-black text-sky-200">
                          {tUi("cout_ki_iamawym")} {mv.cost}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-line text-[11px] text-zinc-300 leading-relaxed">
                      {mv.description}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Top Compatible Equipments */}
            {topEquips.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  {tUi("equipements_officiels_comp_3r51qhf")}
                  {topEquips.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {topEquips.map((eq) => (
                    <div
                      key={eq.id}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 p-2"
                    >
                      {eq.iconUrl && (
                        <img
                          src={eq.iconUrl}
                          alt={eq.name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-white">{eq.name}</div>
                        <div className="truncate text-[9px] text-zinc-400">
                          [{eq.grade}] {eq.requirementLabel}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TAGS, MÉCANIQUES & COURBE ÉTOILES */}
        {section === "tags" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                {tUi("tags_officiels_23054no")}
                {unit.tags.length})
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {unit.tags.map((tg) => (
                  <span
                    key={tg}
                    className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-100"
                  >
                    {tg}
                  </span>
                ))}
              </div>
            </div>

            {unit.traits && unit.traits.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  {tUi("mecaniques_de_combat_offic_2yqz3ci")}
                  {unit.traits.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {unit.traits.map((tr) => (
                    <span
                      key={tr}
                      className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-100"
                    >
                      ⚡ {tr}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                {tUi("progression_des_stats_3_14_2wckpgd")}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase text-zinc-400">
                      <th className="py-1.5 pr-2">{tUi("etoiles_2ngl0m8")}</th>
                      <th className="py-1.5 pr-2">{tUi("pv_ycx9q2s")}</th>
                      <th className="py-1.5 pr-2">{tUi("atk_ph_kuk83mi")}</th>
                      <th className="py-1.5 pr-2">{tUi("atk_en_1qre1jk")}</th>
                      <th className="py-1.5">{tUi("def_moy_1ak3cyv")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {starBenchmarks.map(({ stars, stats }) => {
                      const isCur = entry?.stars === stars;
                      return (
                        <tr
                          key={stars}
                          className={`border-b border-white/5 ${isCur ? "bg-amber-400/15 font-black" : ""}`}
                        >
                          <td className="py-1.5 pr-2 text-amber-300 font-bold">
                            {stars > 7 ? `${stars - 7}★ Rouge (${stars}★)` : `${stars}★`}
                          </td>
                          <td className="py-1.5 pr-2 text-emerald-300">
                            {stats.hp.toLocaleString()}
                          </td>
                          <td className="py-1.5 pr-2 text-white">
                            {stats.strikeAtk.toLocaleString()}
                          </td>
                          <td className="py-1.5 pr-2 text-sky-300">
                            {stats.blastAtk.toLocaleString()}
                          </td>
                          <td className="py-1.5 text-purple-300">
                            {Math.round((stats.strikeDef + stats.blastDef) / 2).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DATE DE SORTIE & PORTAILS D'INVOCATION */}
        {section === "banners" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-400/35 bg-amber-950/20 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {tUi("date_de_sortie_officielle_1yah9kw")}
                </div>
                <div className="text-sm font-extrabold text-white">
                  {fmtDateFr(detail?.releaseDate)}
                </div>
              </div>
              <div className="text-xs font-bold text-zinc-300">
                {tUi("apparu_dans_3thugj0")}{" "}
                <strong className="text-amber-300">{detail?.totalBanners ?? 0}</strong>{" "}
                {tUi("portail_11t4cco")}
                {(detail?.totalBanners ?? 0) > 1 ? tUi("s_nvxhlyt") : ""}{" "}
                {tUi("d_invocation_1ldsprs")}
              </div>
            </div>

            {detail && detail.banners.length > 0 ? (
              <div className="space-y-1.5">
                {detail.banners.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-white">{b.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        {fmtDateFr(b.beginDate)} →{" "}
                        {b.isPermanent ? "Permanent" : fmtDateFr(b.endDate)}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {b.isNew && (
                        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-zinc-950">
                          {tUi("sortie_3gqu8u7")}
                        </span>
                      )}
                      {b.isFeatured && (
                        <span className="rounded bg-emerald-500/25 border border-emerald-400/40 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                          {tUi("vedette_g0d7224")}
                        </span>
                      )}
                      {b.isStepUp && (
                        <span className="rounded bg-purple-500/25 border border-purple-400/40 px-1.5 py-0.5 text-[9px] font-black text-purple-200">
                          {tUi("step_up_1nggkr5")}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">{tUi("unite_evenementielle_gratu_3jbf38t")}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function DokkanUnitInspectorModal({
  unit,
  entry,
  roster,
  owned,
  onClose,
  onAddToTeam,
  onOpenConfig,
}: {
  unit: DokkanUnit;
  entry?: DokkanOwnedEntry;
  roster: readonly DokkanUnit[];
  owned: Record<string, DokkanOwnedEntry>;
  onClose: () => void;
  onAddToTeam: () => void;
  onOpenConfig: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [section, setSection] = useState<"skills" | "supers" | "taxo" | "banners">("skills");
  const [detail, setDetail] = useState<DokkanLiveDetail | null>(null);
  const [stateIdx, setStateIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const cardId = unit.cardId ?? Number(unit.id.replace(/\D+/g, ""));
    if (!Number.isFinite(cardId) || cardId <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setDetail(null);
    setStateIdx(0);
    fetch(`/api/games/unit-detail?game=dokkan&id=${cardId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: DokkanLiveDetail | null) => {
        if (!active) return;
        setDetail(d);
        if (d?.states?.length) setStateIdx(d.states.length - 1); // Default to latest state (EZA / SEZA if available)
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [unit.id, unit.cardId]);

  const dupeBenchmarks = useMemo(
    () =>
      ([55, 69, 79, 90, 100] as DokkanDupePct[]).map((dupePct) => ({
        dupePct,
        stats: computeDokkanUnitStats(unit, {
          ...(entry ?? { dupePct, eza: Boolean(unit.ezaAvailable), linkLevel: 10 }),
          dupePct,
        }),
      })),
    [unit, entry],
  );

  const bestLinkPartners = useMemo(() => {
    return roster
      .filter((cand) => cand.id !== unit.id)
      .map((cand) => ({ cand, shared: sharedLinksBetween(unit, cand) }))
      .filter((x) => x.shared.length >= 3)
      .sort(
        (a, b) =>
          b.shared.length - a.shared.length ||
          Number(Boolean(owned[b.cand.id])) - Number(Boolean(owned[a.cand.id])) ||
          b.cand.basePower - a.cand.basePower,
      )
      .slice(0, 6);
  }, [roster, unit, owned]);

  const activeState = detail?.states?.[stateIdx] ?? detail?.states?.[0] ?? null;
  const allCategories =
    detail && detail.categories.length > 0 ? detail.categories : [...unit.categories];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={tUi("fiche_complete_p0_1rtgf0i", { p0: unit.name })}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-red-400/45 bg-zinc-950 p-4 sm:p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {unit.imageUrl && (
              <img
                src={unit.imageUrl}
                alt={unit.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (unit.fallbackImageUrl && e.currentTarget.src !== unit.fallbackImageUrl) {
                    e.currentTarget.src = unit.fallbackImageUrl;
                  }
                }}
                className="h-20 w-20 shrink-0 rounded-xl border border-red-400/50 object-cover"
              />
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <img
                  src={DOKKAN_RARITY_ICON[unit.rarity]}
                  alt={unit.rarity}
                  referrerPolicy="no-referrer"
                  className="h-4 w-auto object-contain"
                />
                <img
                  src={getDokkanTypeIcon(unit.type, unit.alignment)}
                  alt={`${unit.alignment} ${unit.type}`}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 object-contain"
                />
                <span className="rounded border border-red-400/35 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-200">
                  {getDokkanUnitSaga(unit)}
                </span>
                {unit.sezaAvailable ? (
                  <span className="rounded bg-fuchsia-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                    {tUi("super_eza_17tgqcv")}
                  </span>
                ) : unit.ezaAvailable ? (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-zinc-950">
                    {tUi("z_tur_eza_3l7l8jn")}
                  </span>
                ) : null}
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                {detail?.name || unit.name}
              </h3>
              {detail?.title && (
                <p className="text-xs font-semibold text-amber-200">[{detail.title}]</p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                <span>
                  {tUi("sortie_1eft23y")}{" "}
                  <strong className="text-white">
                    {loading ? "…" : fmtDateFr(detail?.releaseDate)}
                  </strong>
                </span>
                {detail?.cost ? (
                  <span>
                    {tUi("cout_2c1z946")} {detail.cost}
                  </span>
                ) : null}
                {detail?.lvMax ? (
                  <span>
                    {tUi("niv_1b08q0l")} {detail.lvMax}
                  </span>
                ) : null}
                {detail?.skillLvMax ? (
                  <span>
                    {tUi("spe_3ku22nz")} {detail.skillLvMax}
                  </span>
                ) : null}
                {detail?.ki12Mult ? (
                  <span>
                    {tUi("ki_12_7ylhxon")} {detail.ki12Mult}%
                    {detail.ki24Mult ? ` / Ki 24: ${detail.ki24Mult}%` : ""}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-bold text-zinc-300 hover:bg-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* QUICK ACTIONS */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onAddToTeam();
              onClose();
            }}
            className="min-h-9 rounded-xl bg-amber-400 px-3.5 text-xs font-black text-zinc-950 hover:bg-amber-300 cursor-pointer"
          >
            {tUi("ajouter_a_mon_equipe_1tqdvli")}
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenConfig();
              onClose();
            }}
            className="min-h-9 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            {tUi("potentiel_liens_spheres_4w1t3q7")}
          </button>
          {unit.sourceUrl && (
            <a
              href={unit.sourceUrl}
              rel="noreferrer"
              className="ml-auto min-h-9 inline-flex items-center rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-300 hover:text-white"
            >
              {tUi("dokkanbattle_net_13w9y5n")}
            </a>
          )}
        </div>

        {/* SECTION TABS */}
        <div className="flex overflow-x-auto no-scrollbar gap-1.5 border-b border-white/10 pb-2">
          {(
            [
              { id: "skills", label: "Leader & Passif" },
              {
                id: "supers",
                label: `Spé, Active & Transfo${detail ? ` (${detail.supers.length})` : ""}`,
              },
              {
                id: "taxo",
                label: `Catégories (${allCategories.length}) & Liens (${detail?.links.length ?? unit.links.length})`,
              },
              {
                id: "banners",
                label: `Date, Éveil & Portails`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                section === t.id
                  ? "bg-red-500 text-white"
                  : "border border-white/12 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-200 animate-pulse">
            {tUi("chargement_de_l_aptitude_l_1aoecxq")}
          </div>
        )}

        {/* TAB 1: LEADER SKILL, PASSIVE SKILL & STATS (BASE / EZA / SEZA) */}
        {section === "skills" && (
          <div className="space-y-3">
            {detail && detail.states.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  {tUi("etat_qdtqjor")}
                </span>
                {detail.states.map((st, idx) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => setStateIdx(idx)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer ${
                      stateIdx === idx
                        ? "bg-amber-400 text-zinc-950"
                        : "border border-white/15 bg-white/5 text-zinc-300"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}

            {activeState && (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/15 p-2">
                    <div className="text-[10px] text-zinc-400">{tUi("pv_100_base_394p7co")}</div>
                    <div className="text-sm font-black text-emerald-300">
                      {activeState.hp100?.toLocaleString() ?? "—"}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {tUi("base_3aqd90g")} {activeState.hpBase?.toLocaleString() ?? "—"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-amber-400/25 bg-amber-950/15 p-2">
                    <div className="text-[10px] text-zinc-400">{tUi("atk_100_base_24atcyz")}</div>
                    <div className="text-sm font-black text-amber-300">
                      {activeState.atk100?.toLocaleString() ?? "—"}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {tUi("base_3aqd90g")} {activeState.atkBase?.toLocaleString() ?? "—"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-400/25 bg-sky-950/15 p-2">
                    <div className="text-[10px] text-zinc-400">{tUi("def_100_base_2r0k43k")}</div>
                    <div className="text-sm font-black text-sky-300">
                      {activeState.def100?.toLocaleString() ?? "—"}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {tUi("base_3aqd90g")} {activeState.defBase?.toLocaleString() ?? "—"}
                    </div>
                  </div>
                </div>

                {activeState.leaderDesc && (
                  <div className="rounded-xl border border-amber-400/35 bg-amber-950/20 p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                      {tUi("aptitude_leader_36m4sy7")}{" "}
                      {activeState.leaderName ? `— ${activeState.leaderName}` : ""}
                    </div>
                    <p className="whitespace-pre-line text-xs text-zinc-100 leading-relaxed">
                      {activeState.leaderDesc}
                    </p>
                  </div>
                )}

                {activeState.passiveDesc && (
                  <div className="rounded-xl border border-sky-400/35 bg-sky-950/20 p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                      {tUi("aptitude_passive_xbubvkj")}{" "}
                      {activeState.passiveName ? `— ${activeState.passiveName}` : ""}
                    </div>
                    <p className="whitespace-pre-line text-xs text-zinc-100 leading-relaxed">
                      {activeState.passiveDesc}
                    </p>
                  </div>
                )}
              </>
            )}

            {/* Dupe curve fallback / summary */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                {tUi("progression_potentiel_55_1_2r2fw2n")}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase text-zinc-400">
                      <th className="py-1.5 pr-2">{tUi("potentiel_m3bht14")}</th>
                      <th className="py-1.5 pr-2">{tUi("pv_ycx9q2s")}</th>
                      <th className="py-1.5 pr-2">{tUi("atk_1ns61l5")}</th>
                      <th className="py-1.5">{tUi("def_2iz77m5")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dupeBenchmarks.map(({ dupePct, stats }) => (
                      <tr
                        key={dupePct}
                        className={`border-b border-white/5 ${
                          entry?.dupePct === dupePct ? "bg-amber-400/15 font-black" : ""
                        }`}
                      >
                        <td className="py-1.5 pr-2 text-amber-300 font-bold">
                          {dupePct === 100 ? "100% ★" : `${dupePct}%`}
                        </td>
                        <td className="py-1.5 pr-2 text-emerald-300">
                          {stats.hp.toLocaleString()}
                        </td>
                        <td className="py-1.5 pr-2 text-white">{stats.atk.toLocaleString()}</td>
                        <td className="py-1.5 text-sky-300">{stats.def.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SUPERS, ACTIVE, STANDBY, FINISH, DOMAIN & TRANSFO */}
        {section === "supers" && (
          <div className="space-y-3">
            {detail && detail.supers.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-red-300">
                  {tUi("attaques_speciales_ultra_s_3fr5mxt")}
                </h4>
                {detail.supers.map((sp, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-white/10 bg-black/50 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">{sp.name}</span>
                      <span className="rounded bg-red-500/20 px-2 py-0.5 text-[10px] font-black text-red-200">
                        {tUi("ki_2n4i8i0")} {sp.ki} · {sp.style}
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-[11px] text-zinc-300">{sp.desc}</p>
                  </div>
                ))}
              </div>
            )}

            {detail?.active && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-950/20 p-3 space-y-1">
                <div className="text-xs font-black text-amber-300">
                  {tUi("active_skill_ug6v2he")} {detail.active.name}
                </div>
                {detail.active.condition && (
                  <p className="text-[11px] font-semibold text-amber-100/90">
                    {tUi("condition_36ait22")} {detail.active.condition}
                  </p>
                )}
                <p className="whitespace-pre-line text-xs text-zinc-200">{detail.active.desc}</p>
              </div>
            )}

            {detail?.standby.map((sb, i) => (
              <div
                key={i}
                className="rounded-xl border border-purple-400/40 bg-purple-950/20 p-3 space-y-1"
              >
                <div className="text-xs font-black text-purple-300">
                  {tUi("standby_skill_1onz2hb")} {sb.name}
                </div>
                {sb.condition && (
                  <p className="text-[11px] text-purple-200/90">
                    {tUi("condition_36ait22")} {sb.condition}
                  </p>
                )}
                <p className="whitespace-pre-line text-xs text-zinc-200">{sb.desc}</p>
              </div>
            ))}

            {detail?.finish.map((fn, i) => (
              <div
                key={i}
                className="rounded-xl border border-rose-400/40 bg-rose-950/20 p-3 space-y-1"
              >
                <div className="text-xs font-black text-rose-300">
                  {tUi("finish_skill_qsbo3v5")} {fn.name}
                </div>
                {fn.condition && (
                  <p className="text-[11px] text-rose-200/90">
                    {tUi("condition_36ait22")} {fn.condition}
                  </p>
                )}
                <p className="whitespace-pre-line text-xs text-zinc-200">{fn.desc}</p>
              </div>
            ))}

            {detail?.dokkanField && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/20 p-3 space-y-1">
                <div className="text-xs font-black text-emerald-300">
                  {tUi("domaine_dokkan_field_wibkjkc")} {detail.dokkanField.name}
                </div>
                <p className="whitespace-pre-line text-xs text-zinc-200">
                  {detail.dokkanField.desc}
                </p>
              </div>
            )}

            {detail && detail.transformsInto.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">
                  {tUi("transformations_echanges_3oaqgwr")}
                </h4>
                {detail.transformsInto.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-sky-400/25 bg-black/50 p-2.5 text-xs space-y-0.5"
                  >
                    <div className="font-extrabold text-white">
                      → {t.name} {t.via ? `(${t.via})` : ""}
                    </div>
                    {t.condition && <p className="text-[11px] text-zinc-300">{t.condition}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TOUTES LES CATÉGORIES, TOUS LES LIENS & PARTENAIRES */}
        {section === "taxo" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                {tUi("toutes_les_categories_offi_2t3xf7x")}
                {allCategories.length})
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {allCategories.map((c) => (
                  <span
                    key={c}
                    className="rounded-lg border border-amber-400/30 bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-100"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                {tUi("aptitudes_de_lien_3f3c2i3")}
                {detail?.links.length ?? unit.links.length})
              </h4>
              {detail && detail.links.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detail.links.map((l) => (
                    <div
                      key={l.name}
                      className="rounded-xl border border-emerald-400/25 bg-black/50 p-2.5 space-y-0.5"
                    >
                      <div className="text-xs font-extrabold text-emerald-200">{l.name}</div>
                      {l.lv1 && (
                        <div className="text-[10px] text-zinc-400">
                          {tUi("niv_1_10twdhp")} {l.lv1}
                        </div>
                      )}
                      {l.lv10 && (
                        <div className="text-[10px] font-semibold text-emerald-300">
                          {tUi("niv_10_3jnn80e")} {l.lv10}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {unit.links.map((l) => (
                    <span
                      key={l}
                      className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200"
                    >
                      {l}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Best Link Partners */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                {tUi("meilleurs_partenaires_de_l_2tpniqs")}
              </h4>
              {detail && detail.linkPartners.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {detail.linkPartners.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-white/10 bg-black/50 p-2 space-y-0.5"
                    >
                      <div className="truncate text-[11px] font-bold text-white">{p.name}</div>
                      <div className="text-[10px] font-black text-emerald-300">
                        {p.shared} {tUi("liens_partages_39sz441")} {p.rarity}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {bestLinkPartners.map(({ cand, shared }) => (
                    <div
                      key={cand.id}
                      className="rounded-xl border border-white/10 bg-black/50 p-2"
                    >
                      <div className="truncate text-[11px] font-bold text-white">{cand.name}</div>
                      <div className="text-[10px] text-emerald-300">
                        {shared.length}
                        {tUi("7_liens_2urkfc6")}{" "}
                        {owned[cand.id] ? tUi("box_1ci0pij") : tUi("hors_box_7zwyjzx")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detail && detail.topLeaders.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-purple-300">
                  {tUi("meilleurs_leaders_compatib_2szdgkx")}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detail.topLeaders.map((ld) => (
                    <div
                      key={ld.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-purple-400/25 bg-black/50 p-2 text-xs"
                    >
                      <span className="truncate font-bold text-white">{ld.name}</span>
                      <span className="shrink-0 rounded bg-purple-500/25 px-1.5 py-0.5 text-[10px] font-black text-purple-200">
                        {tUi("ki_2a6pvgo")}
                        {ld.ki} · {ld.hp}%/{ld.atk}%/{ld.def}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: DATE DE SORTIE, CHAÎNE D'ÉVEIL & PORTAILS */}
        {section === "banners" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-red-400/35 bg-red-950/20 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-red-300">
                  {tUi("date_de_sortie_officielle_1yah9kw")}
                </div>
                <div className="text-sm font-extrabold text-white">
                  {fmtDateFr(detail?.releaseDate)}
                </div>
              </div>
              <div className="text-xs text-zinc-300">
                {tUi("id_carte_hj1ntbv")}{" "}
                <strong className="font-mono text-white">{unit.cardId ?? unit.id}</strong>
              </div>
            </div>

            {detail && detail.awakeningChain.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                  {tUi("chaine_d_eveil_dokkan_yfymvkt")}
                  {detail.awakeningChain.length} {tUi("etapes_3d93rer")}
                </h4>
                <div className="space-y-1">
                  {detail.awakeningChain.map((step, i) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/50 p-2 text-xs"
                    >
                      <span className="font-bold text-white">
                        {i + 1}. {step.name}
                      </span>
                      <span className="text-[10px] text-zinc-400">{fmtDateFr(step.date)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">
                {tUi("portails_d_invocation_repe_sfur3y5")}
                {unit.banners?.length ?? 0})
              </h4>
              {unit.banners && unit.banners.length > 0 ? (
                <div className="space-y-1.5">
                  {unit.banners.map((b) => (
                    <a
                      key={b.id}
                      href={`https://dokkanbattle.net/gacha/${b.id}`}
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5 hover:border-amber-400/50 transition-colors"
                    >
                      <span className="text-xs font-extrabold text-white">{b.name}</span>
                      <span className="shrink-0 text-[10px] text-amber-200">
                        {fmtDateFr(b.date)} ↗
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">
                  {tUi("aucun_portail_recent_mis_e_vzhq4rc")}{" "}
                  <a
                    href={unit.sourceUrl ?? `https://dokkanbattle.net/card/${unit.cardId}`}
                    rel="noreferrer"
                    className="text-amber-300 underline"
                  >
                    {tUi("dokkanbattle_net_2ak2w4i")}
                  </a>
                  .
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
