// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { BoxAdviceItem } from "@/lib/game-extras";

export interface SummonUnitView {
  id: string;
  name: string;
  rarity: string;
  episode?: string;
  isTopPull: boolean;
  imageUrl?: string;
  badgeIconUrl?: string;
  rarityIconUrl?: string;
}

interface ThemedBanner {
  id: string;
  label: string;
  desc: string;
  filter: (u: SummonUnitView) => boolean;
}

const LEGENDS_BANNERS: readonly ThemedBanner[] = [
  {
    id: "ultra",
    label: "Portail ULTRA Vedette",
    desc: "Taux ULTRA boostés · Pity garantie au 50e tirage",
    filter: (u) => u.rarity === "ULTRA" || u.rarity === "LL",
  },
  {
    id: "festival",
    label: "Legends Festival (LL ×2)",
    desc: "Tous les Legends Limited & Sparking récents",
    filter: (u) => u.rarity === "LL",
  },
  {
    id: "boo-fusion",
    label: "Saga Boo & Guerriers Fusion",
    desc: "Spécial Saga Boo, Gogeta, Vegetto & Gotenks",
    filter: (u) => /boo|buu|gogeta|vegetto|vegito|gotenks/i.test(`${u.name} ${u.episode ?? ""}`),
  },
  {
    id: "all",
    label: "Portail Général (721 persos)",
    desc: "L'intégralité du catalogue Dragon Ball Legends",
    filter: (u) => u.isTopPull,
  },
];

const DOKKAN_BANNERS: readonly ThemedBanner[] = [
  {
    id: "anniv",
    label: "Portail Anniversaire LR",
    desc: "Têtes d'affiche LR Dokkan Fest · Pity au 50e tirage",
    filter: (u) => u.rarity === "LR",
  },
  {
    id: "super-hero",
    label: "Super Héros & Survie U7",
    desc: "Beast Gohan, Ultra Instinct, Gogeta Blue, Gammas",
    filter: (u) =>
      /beast|ultra instinct|gogeta|gamma|jiren|vegeta|broly/i.test(`${u.name} ${u.episode ?? ""}`),
  },
  {
    id: "extreme",
    label: "Portail Boss & Extrême",
    desc: "Broly, Cell, Freezer, Zamasu, Boo & Cooler",
    filter: (u) => /broly|cell|frieza|freezer|zamasu|buu|boo|cooler|janemba|black/i.test(u.name),
  },
  {
    id: "all",
    label: "Portail Général (1 385 cartes)",
    desc: "L'intégralité du catalogue Dokkan Battle",
    filter: (u) => u.isTopPull,
  },
];

export function GameSummonSimulator({
  game,
  pool,
  onAddPullsToBox,
}: {
  game: "legends" | "dokkan";
  pool: SummonUnitView[];
  onAddPullsToBox: (unitIds: string[]) => void;
}) {
  const tUi = useTranslations("uiInline");
  const banners = game === "legends" ? LEGENDS_BANNERS : DOKKAN_BANNERS;
  const [bannerId, setBannerId] = useState(banners[0]!.id);
  const [results, setResults] = useState<SummonUnitView[]>([]);
  const [history, setHistory] = useState<
    Array<{ multiNum: number; banner: string; tops: string[] }>
  >([]);
  const [bannerMsg, setBannerMsg] = useState<string>("");
  const [spent, setSpent] = useState(0);
  const [totalPulls, setTotalPulls] = useState(0);
  const [pityCounter, setPityCounter] = useState(0);
  const [totalTopPulls, setTotalTopPulls] = useState(0);
  const [addedToast, setAddedToast] = useState(false);

  const activeBanner = banners.find((b) => b.id === bannerId) ?? banners[0]!;
  const currency = game === "legends" ? "Cristaux du Temps" : "Pierres du Dragon";
  const multiCost = game === "legends" ? 1000 : 50;

  const rollMulti = () => {
    if (pool.length === 0) return;
    const featuredPool = pool.filter(activeBanner.filter);
    const topUnits = featuredPool.length > 0 ? featuredPool : pool.filter((u) => u.isTopPull);
    const midUnits = pool.filter((u) => !u.isTopPull);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

    const pulls: SummonUnitView[] = [];
    let topHits = 0;
    let nextPity = pityCounter;

    for (let i = 0; i < 10; i++) {
      nextPity++;
      const r = Math.random();
      const hitPity = nextPity >= 50;
      const guaranteedSlot = i === 9;
      const topRate =
        game === "legends" ? (guaranteedSlot ? 0.16 : 0.065) : guaranteedSlot ? 0.2 : 0.085;

      if (topUnits.length > 0 && (hitPity || r < topRate)) {
        pulls.push(pick(topUnits));
        topHits++;
        nextPity = 0;
      } else if (midUnits.length > 0) {
        pulls.push(pick(midUnits));
      } else {
        pulls.push(pick(pool));
      }
    }

    setResults(pulls);
    setSpent((s) => s + multiCost);
    setTotalPulls((n) => n + 10);
    setPityCounter(nextPity);
    setTotalTopPulls((t) => t + topHits);
    setAddedToast(false);

    const topNames = pulls.filter((p) => p.isTopPull || activeBanner.filter(p)).map((p) => p.name);
    setHistory((prev) =>
      [
        {
          multiNum: Math.floor((totalPulls + 10) / 10),
          banner: activeBanner.label,
          tops: topNames.slice(0, 3),
        },
        ...prev,
      ].slice(0, 6),
    );

    if (topHits >= 2) {
      setBannerMsg(
        game === "legends"
          ? "🔥 CIEL ROUGE + SHENRON + BROLY ! DOUBLE TIRAGE VEDETTE !"
          : "🔥 WHIS REWIND + ZENO ! DOUBLE TIRAGE LR VEDETTE !",
      );
    } else if (topHits === 1) {
      setBannerMsg(
        game === "legends"
          ? "⚡ CRAQUAGE D'ÉCRAN ! Une Vedette du portail apparaît !"
          : "⚡ FUSION VEGITO BLUE ! Un LR Vedette rejoint le tirage !",
      );
    } else {
      setBannerMsg(
        game === "legends"
          ? "✨ Ciel doré · 10 capsules ouvertes (Sparking garanti sur le 10e)."
          : "✨ 5 capsules · Super Saiyan 3 ! 10 cartes invoquées.",
      );
    }
  };

  const handleAddAll = () => {
    if (results.length === 0) return;
    onAddPullsToBox(results.map((r) => r.id));
    setAddedToast(true);
  };

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border p-5 space-y-4 ${
          game === "legends"
            ? "border-amber-400/40 bg-gradient-to-br from-amber-500/12 via-zinc-950 to-purple-500/12"
            : "border-red-400/40 bg-gradient-to-br from-red-500/12 via-zinc-950 to-amber-500/12"
        }`}
      >
        {/* Banner Selector */}
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {banners.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBannerId(b.id)}
              className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                bannerId === b.id
                  ? game === "legends"
                    ? "border-amber-400 bg-amber-400/20"
                    : "border-red-400 bg-red-500/20"
                  : "border-white/12 bg-black/45 hover:border-white/25"
              }`}
            >
              <div className="text-xs font-extrabold text-white">{b.label}</div>
              <div className="mt-0.5 text-[10px] text-zinc-300 leading-snug">{b.desc}</div>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
            <span className="rounded-lg border border-white/10 bg-black/45 px-3 py-1.5">
              {tUi("depenses_17p7cyl")}{" "}
              <strong className="text-amber-300">{spent.toLocaleString()}</strong> {currency}
            </span>
            <span className="rounded-lg border border-white/10 bg-black/45 px-3 py-1.5">
              {tUi("vedettes_ia5jtx5")}{" "}
              <strong className="text-emerald-300">{totalTopPulls}</strong>
            </span>
            <span className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-sky-200">
              {tUi("pity_7skwd8k")} <strong>{pityCounter}/50</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={rollMulti}
              className={`min-h-11 rounded-xl px-5 text-xs font-black cursor-pointer shadow-lg ${
                game === "legends"
                  ? "bg-amber-400 text-zinc-950 hover:bg-amber-300"
                  : "bg-red-500 text-white hover:bg-red-400"
              }`}
            >
              {tUi("invoquer_10_2gtmu04")}
              {multiCost.toLocaleString()}{" "}
              {game === "legends" ? tUi("cc_34hwtnm") : tUi("ds_9ksyb0a")}) ⚡
            </button>
            {results.length > 0 && (
              <button
                type="button"
                onClick={handleAddAll}
                className="min-h-11 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
              >
                {addedToast
                  ? tUi("ajoutes_a_ta_box_1069v1v")
                  : tUi("tout_ajouter_a_ma_box_ulx1jyu")}
              </button>
            )}
          </div>
        </div>

        {bannerMsg && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200">
            {bannerMsg}
          </div>
        )}

        {results.length > 0 && (
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {results.map((u, idx) => (
              <div
                key={`${u.id}-${idx}`}
                className={`game-tile rounded-xl border p-2 flex flex-col justify-between ${
                  u.isTopPull
                    ? "border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                    : "border-white/15"
                }`}
              >
                {u.imageUrl && (
                  <div className="game-art-layer" aria-hidden="true">
                    <img
                      src={u.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      style={{ objectPosition: "50% 16%" }}
                    />
                    <div className="game-art-fade" />
                  </div>
                )}
                <div className="relative z-10 flex items-start justify-between">
                  {u.rarityIconUrl ? (
                    <img
                      src={u.rarityIconUrl}
                      alt={u.rarity}
                      referrerPolicy="no-referrer"
                      className="h-4 w-auto object-contain drop-shadow"
                    />
                  ) : (
                    <span className="rounded bg-black/70 px-1 text-[9px] font-black text-amber-300">
                      {u.rarity}
                    </span>
                  )}
                  {u.badgeIconUrl && (
                    <img
                      src={u.badgeIconUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 object-contain drop-shadow"
                    />
                  )}
                </div>
                <div className="relative z-10 mt-auto">
                  {u.isTopPull && (
                    <span className="inline-block rounded bg-amber-400 px-1.5 py-0.5 text-[8px] font-black text-zinc-950 mb-0.5">
                      {tUi("vedette_1xgvsf6")}
                    </span>
                  )}
                  <div className="truncate text-[11px] font-extrabold text-white drop-shadow">
                    {u.name}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {history.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-black/40 p-3 space-y-1.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              {tUi("historique_de_la_session_1u0tvn5")}
            </div>
            {history.map((h) => (
              <div key={h.multiNum} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-zinc-400">
                  {tUi("multi_rfd2vqb")}
                  {h.multiNum} · {h.banner}
                </span>
                <span className="truncate font-bold text-amber-200">
                  {h.tops.length > 0 ? h.tops.join(", ") : "Tirage standard"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface CompareTeamSummary {
  name: string;
  score: number;
  hp: number;
  atk: number;
  synergyLabel: string;
  synergyValue: number;
}

export function GameTeamComparator({
  teamA,
  teamB,
  savedTeams,
  selectedCompareId,
  onSelectCompareId,
}: {
  teamA: CompareTeamSummary;
  teamB: CompareTeamSummary | null;
  savedTeams: Array<{ id: string; name: string }>;
  selectedCompareId: string;
  onSelectCompareId: (id: string) => void;
}) {
  const tUi = useTranslations("uiInline");
  if (savedTeams.length === 0) return null;

  const renderBar = (label: string, valA: number, valB: number, suffix = "") => {
    const max = Math.max(1, valA, valB);
    const pctA = Math.round((valA / max) * 100);
    const pctB = Math.round((valB / max) * 100);
    return (
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-bold">
          <span className={valA >= valB ? "text-emerald-300" : "text-zinc-400"}>
            {valA.toLocaleString()}
            {suffix}
          </span>
          <span className="text-zinc-400 uppercase text-[10px]">{label}</span>
          <span className={valB >= valA ? "text-sky-300" : "text-zinc-400"}>
            {valB.toLocaleString()}
            {suffix}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 h-2">
          <div className="flex justify-end rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${pctA}%` }} />
          </div>
          <div className="rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-sky-400 rounded-full" style={{ width: `${pctB}%` }} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-sky-400/30 bg-zinc-950/85 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-white">
          {tUi("comparateur_d_equipes_duel_2fxmp87")}
        </h3>
        <select
          aria-label={tUi("a11y_select_field")}
          value={selectedCompareId}
          onChange={(e) => onSelectCompareId(e.target.value)}
          className="min-h-9 rounded-xl border border-sky-400/40 bg-black/60 px-3 text-xs font-bold text-sky-200"
        >
          <option value="">{tUi("choisir_une_equipe_sauvega_gaerdtg")}</option>
          {savedTeams.map((t) => (
            <option key={t.id} value={t.id}>
              {tUi("vs_3bh3fjt")} {t.name}
            </option>
          ))}
        </select>
      </div>

      {teamB && (
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/45 p-3.5">
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-emerald-300 truncate">
              {teamA.name} {tUi("active_1xa6nnm")}
            </span>
            <span className="text-zinc-500">{tUi("vs_100572x")}</span>
            <span className="text-sky-300 truncate">{teamB.name}</span>
          </div>
          {renderBar("Score Global", teamA.score, teamB.score)}
          {renderBar("PV", teamA.hp, teamB.hp)}
          {renderBar("Attaque", teamA.atk, teamB.atk)}
          {renderBar(teamA.synergyLabel, teamA.synergyValue, teamB.synergyValue)}
          <div className="pt-1 text-center text-xs font-extrabold text-amber-300">
            {tUi("verdict_39oxaxn")}{" "}
            {teamA.score > teamB.score
              ? `« ${teamA.name} » domine (+${(teamA.score - teamB.score).toLocaleString()} pts)`
              : teamB.score > teamA.score
                ? `« ${teamB.name} » est plus solide (+${(teamB.score - teamA.score).toLocaleString()} pts)`
                : "Égalité parfaite entre les deux compositions !"}
          </div>
        </div>
      )}
    </div>
  );
}

export function GameBoxStatsDashboard({
  totalUnits,
  ownedCount,
  sagaProgress,
  onExportJson,
  onImportJson,
  onBulkAddVisible,
  visibleCount,
}: {
  totalUnits: number;
  ownedCount: number;
  sagaProgress: Array<{ saga: string; owned: number; total: number }>;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onBulkAddVisible: () => void;
  visibleCount: number;
}) {
  const tUi = useTranslations("uiInline");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [showSagasMobile, setShowSagasMobile] = useState(false);
  const pct = totalUnits > 0 ? Math.round((ownedCount / totalUnits) * 100) : 0;
  const topSagas = useMemo(() => sagaProgress.slice(0, 6), [sagaProgress]);

  return (
    <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-3 sm:p-4 space-y-2.5 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] sm:text-xs font-extrabold text-white">
            {tUi("avancement_box_1jkty0k")}
            {pct} % · {ownedCount}/{totalUnits})
          </div>
          <div className="mt-1 h-1.5 sm:h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSagasMobile((v) => !v)}
            className="sm:hidden min-h-8 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 text-[10px] font-bold text-amber-200 cursor-pointer"
          >
            {showSagasMobile ? tUi("sagas_1wrshvz") : tUi("sagas_qxsrnh6")}
          </button>
          <button
            type="button"
            onClick={onBulkAddVisible}
            className="min-h-8 sm:min-h-9 rounded-lg sm:rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 sm:px-3 text-[10px] sm:text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
          >
            {tUi("page_1v12aze")}
            {visibleCount})
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="min-h-8 sm:min-h-9 rounded-lg sm:rounded-xl border border-white/15 bg-white/5 px-2.5 sm:px-3 text-[10px] sm:text-[11px] font-bold text-zinc-200 hover:bg-white/10 cursor-pointer"
          >
            {tUi("json_1op0axt")}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-8 sm:min-h-9 rounded-lg sm:rounded-xl border border-sky-400/40 bg-sky-500/15 px-2.5 sm:px-3 text-[10px] sm:text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            {tUi("json_2jpwql3")}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJson(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {topSagas.length > 0 && (
        <div
          className={`${showSagasMobile ? "grid" : "hidden sm:grid"} grid-cols-2 gap-1.5 sm:gap-2 sm:grid-cols-3 lg:grid-cols-6`}
        >
          {topSagas.map((s) => {
            const sp = s.total > 0 ? Math.round((s.owned / s.total) * 100) : 0;
            return (
              <div key={s.saga} className="rounded-xl border border-white/10 bg-black/45 p-2">
                <div className="truncate text-[10px] font-bold text-zinc-200">{s.saga}</div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-amber-300 font-black">
                  <span>
                    {s.owned}/{s.total}
                  </span>
                  <span>{sp}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${sp}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function GameTacticalGuide({ game }: { game: "legends" | "dokkan" }) {
  const tUi = useTranslations("uiInline");
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-white/12 bg-zinc-950/75 p-3.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left text-xs font-extrabold text-amber-200 cursor-pointer"
      >
        <span>
          {tUi("memo_tactique_1nq1u70")}{" "}
          {game === "legends" ? tUi("dragon_ball_legends_3kz2ugc") : tUi("dokkan_battle_u0o6iqb")}{" "}
          {tUi("roue_des_couleurs_regles_d_2sm15mo")}
        </span>
        <span>{open ? tUi("masquer_1x4k4a2") : tUi("ouvrir_1v51u01")}</span>
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-[11px] text-zinc-300">
          {game === "legends" ? (
            <>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1">
                <div className="font-black text-amber-300">
                  {tUi("1_roue_des_elements_1iplqi9")}
                </div>
                <p>{tUi("red_yel_pur_grn_blu_red_vi_z1sxyvi")}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1">
                <div className="font-black text-sky-300">
                  {tUi("2_regle_du_leader_slot_1_175c2s0")}
                </div>
                <p>{tUi("le_leader_recoit_toutes_le_2u6h4zp")}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1">
                <div className="font-black text-purple-300">
                  {tUi("3_banc_zenkai_paliers_k8inqfi")}
                </div>
                <p>{tUi("les_3_unites_du_banc_slots_4llwb6v")}</p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1">
                <div className="font-black text-red-300">{tUi("1_roue_des_types_130tyc8")}</div>
                <p>{tUi("agi_pui_end_int_tec_agi_le_r74e6ph")}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1">
                <div className="font-black text-amber-300">
                  {tUi("2_double_leader_200_33z86dh")}
                </div>
                <p>{tUi("base_170_categorie_princip_2haoi6t")}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1">
                <div className="font-black text-emerald-300">
                  {tUi("3_rotations_floaters_152ykd3")}
                </div>
                <p>{tUi("les_emplacements_1_2_revie_1wlv3i8")}</p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

interface CommunityLeader {
  discordId: string;
  displayName: string;
  ownedCount: number;
  highlightCount: number;
  teamCount: number;
}

interface CommunityTeam {
  id: string;
  authorId: string;
  authorName: string;
  name: string;
  slotIds: (string | null)[];
  supportMemoryId?: string | null;
}

export function GameCommunityPanel({
  game,
  unitLookup,
  onLoadTeam,
}: {
  game: "legends" | "dokkan";
  unitLookup: Record<string, { name: string; imageUrl?: string }>;
  onLoadTeam: (team: {
    name: string;
    slotIds: (string | null)[];
    supportMemoryId?: string | null;
  }) => void;
}) {
  const tUi = useTranslations("uiInline");
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<CommunityLeader[]>([]);
  const [teams, setTeams] = useState<CommunityTeam[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/games/community?game=${game}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { leaderboard?: CommunityLeader[]; teams?: CommunityTeam[] } | null) => {
        if (!active || !d) return;
        setLeaderboard(d.leaderboard ?? []);
        setTeams(d.teams ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [game]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6 text-center text-xs text-zinc-400">
        {tUi("chargement_des_equipes_et__33dhdye")}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Shared Teams Gallery */}
      <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-5 space-y-3 lg:col-span-2">
        <h2 className="text-base font-extrabold text-white">
          {tUi("galerie_des_equipes_de_la__zsu9lug")}
          {teams.length})
        </h2>
        {teams.length === 0 ? (
          <p className="text-xs text-zinc-400">{tUi("aucune_equipe_publique_enr_19ay6ng")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {teams.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-white/12 bg-black/50 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-white">{t.name}</div>
                    <Link
                      href={`/profile/${t.authorId}`}
                      className="text-[10px] font-semibold text-amber-300 hover:underline"
                    >
                      {tUi("par_1fopmuy")} {t.authorName}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onLoadTeam({
                        name: t.name,
                        slotIds: t.slotIds,
                        supportMemoryId: t.supportMemoryId,
                      })
                    }
                    className="shrink-0 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                  >
                    {tUi("copier_3mp5vwa")}
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {t.slotIds.map((sid, i) => {
                    const u = sid ? unitLookup[sid] : null;
                    return (
                      <div
                        key={i}
                        title={u?.name ?? "Vide"}
                        className="aspect-square overflow-hidden rounded-lg border border-white/15 bg-zinc-900"
                      >
                        {u?.imageUrl ? (
                          <img
                            src={u.imageUrl}
                            alt={u.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[9px] text-zinc-600">
                            —
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Box Collector Leaderboard */}
      <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-5 space-y-3">
        <h2 className="text-base font-extrabold text-white">
          {tUi("classement_des_box_8sk595i")}
          {leaderboard.length})
        </h2>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-zinc-400">{tUi("ajoute_des_personnages_a_t_gvyruxs")}</p>
        ) : (
          <div className="space-y-2">
            {leaderboard.map((m, idx) => (
              <Link
                key={m.discordId}
                href={`/profile/${m.discordId}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 hover:border-amber-400/50 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                      idx === 0
                        ? "bg-amber-400 text-zinc-950"
                        : idx === 1
                          ? "bg-zinc-300 text-zinc-950"
                          : idx === 2
                            ? "bg-orange-400 text-zinc-950"
                            : "bg-white/10 text-zinc-300"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">{m.displayName}</div>
                    <div className="text-[10px] text-zinc-400">
                      {m.highlightCount} {game === "legends" ? tUi("14_z7_34aubtb") : "100% ★"} ·{" "}
                      {m.teamCount} {tUi("eq_26xaca4")}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-black text-amber-300">{m.ownedCount}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GameBoxAdvisorStrip({ title, items }: { title: string; items: BoxAdviceItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/20 p-4 space-y-2.5">
      <h3 className="text-xs font-black uppercase tracking-wider text-emerald-300">{title}</h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it, i) => (
          <div key={i} className="rounded-xl border border-white/10 bg-black/45 p-2.5 space-y-1">
            <span className="inline-block rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
              {it.tag}
            </span>
            <div className="text-xs font-bold text-white leading-snug">{it.title}</div>
            <p className="text-[10px] text-zinc-400 leading-relaxed">{it.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
