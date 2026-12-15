// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  Info,
  Layers,
  ListOrdered,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import type {
  PowerConsensusSagaId,
  PowerConsensusSagaMeta,
  PowerConsensusSavedConfig,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";

type SagaFilter = "ALL" | PowerConsensusSagaId;
type DisplayMode = "general_list" | "by_saga";
type ScopeFilter = "all" | "curated" | "variants";

const INITIAL_SAGA_PREVIEW = 12;
const INITIAL_LIST_PAGE = 80;

function RankMedallion({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-amber-400/40">
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-200 via-sky-300 to-indigo-300 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-cyan-400/35">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-300 via-amber-400 to-rose-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-orange-400/35">
        #3
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-2 text-xs font-extrabold tabular-nums text-white/85">
      #{rank}
    </span>
  );
}

function ConsensusPortrait({
  entry,
  saga,
  size = "card",
}: {
  entry: ResolvedPowerConsensusEntry;
  saga: PowerConsensusSagaMeta;
  size?: "card" | "row";
}) {
  const [src, setSrc] = useState<string | null>(entry.imageUrl);
  const [usedFallback, setUsedFallback] = useState(false);

  const originBadge = useMemo(() => {
    if (!usedFallback && entry.imageOrigin === "wiki") {
      return {
        label: entry.isVariant ? "Wiki · Version" : "Wiki",
        cls: "border-emerald-400/45 bg-emerald-950/90 text-emerald-200",
      };
    }
    if (entry.imageOrigin === "legends" || entry.tempGameArtLabel === "DB Legends") {
      return {
        label: "Legends · temp.",
        cls: "border-cyan-400/45 bg-cyan-950/90 text-cyan-200",
      };
    }
    if (entry.imageOrigin === "dokkan" || entry.tempGameArtLabel === "Dokkan Battle") {
      return {
        label: "Dokkan · temp.",
        cls: "border-amber-400/45 bg-amber-950/90 text-amber-200",
      };
    }
    return {
      label: "Wiki",
      cls: "border-white/20 bg-black/70 text-white/70",
    };
  }, [entry.imageOrigin, entry.isVariant, entry.tempGameArtLabel, usedFallback]);

  const dimCls =
    size === "row"
      ? "h-14 w-14 sm:h-16 sm:w-16 rounded-xl"
      : "h-20 w-20 sm:h-24 sm:w-24 rounded-xl";

  const initials = entry.name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <div className="relative shrink-0">
      <div
        className={`relative overflow-hidden bg-black/75 ring-2 transition ${dimCls} ${saga.ringCls}`}
      >
        {src ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={src}
            alt={`${entry.name} — ${entry.formLabel}`}
            loading="lazy"
            onError={() => {
              if (!usedFallback && entry.fallbackImageUrl && src !== entry.fallbackImageUrl) {
                setUsedFallback(true);
                setSrc(entry.fallbackImageUrl);
              } else {
                setSrc(null);
              }
            }}
            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center text-sm font-black text-white/80"
            style={{ background: `linear-gradient(135deg, ${saga.accentHex}33, #0b0c12)` }}
          >
            {initials}
          </div>
        )}
        {size === "card" && (
          <span className="absolute left-1 top-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-black tabular-nums text-white backdrop-blur-sm">
            #{entry.rank}
          </span>
        )}
      </div>
      {size === "card" && (
        <span
          className={`mt-1.5 inline-flex w-full items-center justify-center truncate rounded-md border px-1 py-0.5 text-[10px] font-semibold tracking-tight ${originBadge.cls}`}
          title={
            originBadge.label.startsWith("Wiki")
              ? "Portrait issu du Wiki Personnages DBFR"
              : "Visuel temporaire issu de Dokkan Battle / DB Legends en attendant le portrait dédié sur le Wiki"
          }
        >
          {originBadge.label}
        </span>
      )}
    </div>
  );
}

export function PowerConsensusSection({
  initialEntries,
  initialSagas,
  initialSavedConfig,
  isAdmin,
}: {
  initialEntries: ResolvedPowerConsensusEntry[];
  initialSagas: PowerConsensusSagaMeta[];
  initialSavedConfig: PowerConsensusSavedConfig | null;
  isAdmin: boolean;
}) {
  const [sagas, setSagas] = useState<PowerConsensusSagaMeta[]>(initialSagas);
  const [entries, setEntries] = useState<ResolvedPowerConsensusEntry[]>(initialEntries);
  const [sagaOverrides, setSagaOverrides] = useState<Record<string, PowerConsensusSagaId>>(
    initialSavedConfig?.sagaOverrides ?? {},
  );

  const [displayMode, setDisplayMode] = useState<DisplayMode>("by_saga");
  const [activeSaga, setActiveSaga] = useState<SagaFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [search, setSearch] = useState("");
  const [showMethod, setShowMethod] = useState(false);

  // Progressive rendering state for 700-1000+ roster performance
  const [listLimit, setListLimit] = useState(INITIAL_LIST_PAGE);
  const [expandedSagas, setExpandedSagas] = useState<Record<string, boolean>>({});

  // Admin editing state
  const [editMode, setEditMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [rankJumpInputs, setRankJumpInputs] = useState<Record<string, string>>({});

  const sagaMap = useMemo(() => {
    const map = new Map<PowerConsensusSagaId, PowerConsensusSagaMeta>();
    for (const s of sagas) map.set(s.id, s);
    return map;
  }, [sagas]);

  const curatedCount = useMemo(() => entries.filter((e) => e.curated).length, [entries]);
  const variantCount = useMemo(() => entries.filter((e) => e.isVariant).length, [entries]);
  const wikiCount = useMemo(
    () => entries.filter((e) => e.imageOrigin === "wiki").length,
    [entries],
  );

  // Re-index ranks sequentially 1..N
  function withSequentialRanks(list: ResolvedPowerConsensusEntry[]): ResolvedPowerConsensusEntry[] {
    return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
  }

  /**
   * Adapts the General Ranking order directly from the current Saga order
   * (using the Sagas and their internal ordering as a model).
   */
  function adaptGeneralToSagaOrder() {
    const sagaIdx = new Map(sagas.map((s, idx) => [s.id, idx]));
    const adapted = [...entries].sort((a, b) => {
      const sa = sagaIdx.get(a.sagaId) ?? 99;
      const sb = sagaIdx.get(b.sagaId) ?? 99;
      if (sa !== sb) return sa - sb;
      if (a.curated && !b.curated) return -1;
      if (!a.curated && b.curated) return 1;
      return a.rank - b.rank;
    });
    setEntries(withSequentialRanks(adapted));
    setDisplayMode("general_list");
    if (isAdmin) {
      setDirty(true);
      setSaveNotice({
        ok: true,
        text: "Classement général adapté à l'ordre des Sagas ! Tu peux maintenant l'ajuster puis cliquer sur Enregistrer.",
      });
    } else {
      setSaveNotice({
        ok: true,
        text: "Classement général aligné sur l'ordre des Sagas.",
      });
    }
  }

  function moveSaga(sagaId: PowerConsensusSagaId, direction: -1 | 1) {
    setSagas((prev) => {
      const idx = prev.findIndex((s) => s.id === sagaId);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setDirty(true);
  }

  function moveEntry(entryId: string, delta: number) {
    setEntries((prev) => {
      const idx = prev.findIndex((e) => e.id === entryId);
      if (idx < 0) return prev;
      const target = Math.max(0, Math.min(prev.length - 1, idx + delta));
      if (target === idx) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return withSequentialRanks(next);
    });
    setDirty(true);
  }

  function jumpEntryToRank(entryId: string, desiredRank: number) {
    setEntries((prev) => {
      const idx = prev.findIndex((e) => e.id === entryId);
      if (idx < 0) return prev;
      const target = Math.max(0, Math.min(prev.length - 1, desiredRank - 1));
      if (target === idx) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return withSequentialRanks(next);
    });
    setDirty(true);
  }

  function changeEntrySaga(entryId: string, newSagaId: PowerConsensusSagaId) {
    setEntries((prev) =>
      prev.map((e) => (e.id === entryId ? { ...e, sagaId: newSagaId } : e)),
    );
    setSagaOverrides((prev) => ({ ...prev, [entryId]: newSagaId }));
    setDirty(true);
  }

  async function handleSaveConsensus() {
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch("/api/admin/power-consensus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          sagaOrder: sagas.map((s) => s.id),
          sagaOverrides,
          generalOrder: entries.map((e) => e.id),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setSaveNotice({
          ok: false,
          text: data.error ?? "Erreur lors de l'enregistrement.",
        });
        return;
      }
      setDirty(false);
      setSaveNotice({
        ok: true,
        text: "Consensus enregistré ! Tous les visiteurs voient désormais ton ordre officiel.",
      });
    } catch {
      setSaveNotice({ ok: false, text: "Erreur réseau lors de l'enregistrement." });
    } finally {
      setSaving(false);
    }
  }

  async function handleResetConsensus() {
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch("/api/admin/power-consensus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (res.ok) {
        window.location.reload();
      } else {
        setSaveNotice({ ok: false, text: "Impossible de réinitialiser le classement." });
      }
    } catch {
      setSaveNotice({ ok: false, text: "Erreur réseau lors de la réinitialisation." });
    } finally {
      setSaving(false);
    }
  }

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (activeSaga !== "ALL" && entry.sagaId !== activeSaga) return false;
      if (scopeFilter === "curated" && !entry.curated) return false;
      if (scopeFilter === "variants" && !entry.isVariant) return false;
      if (!q) return true;
      const saga = sagaMap.get(entry.sagaId);
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.formLabel.toLowerCase().includes(q) ||
        entry.justification.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        (saga?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, activeSaga, scopeFilter, search, sagaMap]);

  const groupedBySaga = useMemo(() => {
    return sagas
      .map((saga) => ({
        saga,
        items: filteredEntries.filter((e) => e.sagaId === saga.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [sagas, filteredEntries]);

  const isSearchingOrFiltered = Boolean(search.trim()) || activeSaga !== "ALL";

  return (
    <section
      id="power-consensus"
      aria-labelledby="power-consensus-heading"
      className="space-y-6"
    >
      {/* Colorful Editorial Consensus Header */}
      <div className="pws-hero-panel rounded-3xl border border-amber-400/35 p-6 sm:p-8">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-gradient-to-r from-amber-400/25 to-orange-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-200">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                Consensus Officiel DBFR · Base PWS
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-3 py-1 text-[11px] font-semibold text-cyan-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Intégrale du Wiki : Tous les personnages &amp; versions par Saga
              </span>
            </div>

            <h1
              id="power-consensus-heading"
              className="text-[clamp(1.8rem,1.2rem+2.4vw,3rem)] font-[900] leading-[1.06] tracking-tight text-white"
            >
              Classement de Puissance Général{" "}
              <span className="bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                de l&apos;Œuvre Dragon Ball
              </span>
            </h1>

            <p className="text-sm leading-relaxed text-white/80 sm:text-[0.98rem]">
              Référentiel complet établi par Dragon Ball FR pour préparer le futur module{" "}
              <strong className="font-semibold text-white">Power Scaling (PWS)</strong>. Retrouve{" "}
              <strong className="font-semibold text-amber-200">
                chaque personnage et chacune de ses versions
              </strong>{" "}
              répartis par <strong className="font-semibold text-fuchsia-200">Saga</strong> ou dans
              un{" "}
              <strong className="font-semibold text-cyan-200">
                Classement Général unifié en liste
              </strong>{" "}
              adaptable en un clic à l&apos;ordre des Sagas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditMode((v) => !v);
                  setSaveNotice(null);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                  editMode
                    ? "border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                    : "border-emerald-400/50 bg-gradient-to-r from-emerald-400 to-cyan-400 text-black shadow-lg shadow-emerald-500/25 hover:brightness-110"
                }`}
              >
                {editMode ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                {editMode ? "Quitter le mode Édition" : "Modifier le classement (Admin)"}
              </button>
            )}
            <a
              href="#faq-hub"
              className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/20 to-amber-500/20 px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-125"
            >
              <ArrowDown className="h-3.5 w-3.5 text-amber-300" />
              Aller aux Questions &amp; Dossiers FAQ
            </a>
            <button
              type="button"
              onClick={() => setShowMethod((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
            >
              <Scale className="h-3.5 w-3.5" />
              Méthodologie &amp; Sources
              {showMethod ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Vibrant telemetry strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-white/15 pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-400/25 bg-gradient-to-br from-amber-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-amber-200/75">
              Total classés
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-white">
              {entries.length}{" "}
              <span className="text-xs font-medium text-white/60">sur {sagas.length} sagas</span>
            </p>
          </div>
          <div className="rounded-xl border border-cyan-400/25 bg-gradient-to-br from-cyan-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-cyan-200/75">
              Repères sourcés
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-cyan-300">
              {curatedCount}{" "}
              <span className="text-xs font-medium text-white/60">paliers canon</span>
            </p>
          </div>
          <div className="rounded-xl border border-fuchsia-400/25 bg-gradient-to-br from-fuchsia-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-fuchsia-200/75">
              Versions de Sagas
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-fuchsia-300">
              {variantCount}{" "}
              <span className="text-xs font-medium text-white/60">variantes Wiki</span>
            </p>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-gradient-to-br from-emerald-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/75">
              Portraits Wiki
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-emerald-300">
              {wikiCount}{" "}
              <span className="text-xs font-medium text-white/60">fiches reliées</span>
            </p>
          </div>
        </div>

        {/* Collapsible Methodology & Sources Panel */}
        {showMethod && (
          <div className="relative z-10 mt-5 grid gap-4 rounded-2xl border border-white/15 bg-black/60 p-5 text-xs leading-relaxed text-white/80 backdrop-blur-md md:grid-cols-3">
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                1. Hiérarchie des sources
              </p>
              <p>
                <strong className="text-white">Canon Absolu :</strong> les 42 tomes du manga
                original d&apos;Akira Toriyama priment sur toute adaptation.{" "}
                <strong className="text-white">Canon Supervisé :</strong> manga DBS, films{" "}
                <em>Broly</em> / <em>Super Hero</em> et <em>Dragon Ball Daima</em>.{" "}
                <strong className="text-white">Dérivés :</strong> DBGT, Films DBZ et SDBH sont
                isolés dans leurs strates dédiées.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-cyan-300">
                <Scale className="h-3.5 w-3.5" />
                2. Modèle Saga vers Classement Général
              </p>
              <p>
                Le bouton <strong className="text-white">« Adapter à l&apos;ordre des Sagas »</strong>{" "}
                prend l&apos;ordre exact des strates de Sagas comme modèle pour bâtir le Classement
                Général unifié. L&apos;administrateur peut ensuite ajuster librement le rang de
                chaque personnage ou version et enregistrer le consensus officiel.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Info className="h-3.5 w-3.5" />
                3. Portraits Wiki &amp; visuels temporaires
              </p>
              <p>
                Tous les personnages et leurs versions de saga du Wiki Personnages DBFR sont
                automatiquement présents. Les visuels officiels <em>Dokkan Battle</em> /{" "}
                <em>DB Legends</em> servent uniquement de repère temporaire pour les formes récentes
                sans portrait personnalisé sur le Wiki.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Admin Editing Bar (when editMode is active) */}
      {isAdmin && editMode && (
        <div className="sticky top-16 z-30 flex flex-col gap-3 rounded-2xl border border-emerald-400/50 bg-[#0c1118]/95 p-4 shadow-2xl shadow-emerald-500/20 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-0.5">
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
              <Pencil className="h-3.5 w-3.5" />
              Mode Édition Admin — Consensus PWS
              {dirty && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">
                  Modifications non enregistrées
                </span>
              )}
            </p>
            <p className="text-xs text-white/70">
              Utilise « Adapter à l&apos;ordre des Sagas » comme modèle, puis réordonne les Sagas ou
              chaque personnage/version avant d&apos;enregistrer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={adaptGeneralToSagaOrder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-400/15 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Adapter le Général à l&apos;ordre des Sagas
            </button>

            <button
              type="button"
              onClick={handleSaveConsensus}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-black text-black shadow-md transition hover:brightness-110 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Enregistrement..." : "Enregistrer le Consensus"}
            </button>

            <button
              type="button"
              onClick={handleResetConsensus}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white/75 transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser
            </button>
          </div>
        </div>
      )}

      {saveNotice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            saveNotice.ok
              ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
              : "border-rose-400/45 bg-rose-500/15 text-rose-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {saveNotice.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {saveNotice.text}
          </span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="text-white/60 hover:text-white"
            aria-label="Fermer la notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Primary Mode Switcher + Scope Filter + Search */}
      <div className="space-y-3 rounded-2xl border border-white/12 bg-gradient-to-r from-white/[0.04] via-white/[0.025] to-white/[0.04] p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Two clear prominent view buttons */}
          <div className="inline-flex w-full rounded-xl border border-white/15 bg-black/50 p-1 xl:w-auto">
            <button
              type="button"
              onClick={() => setDisplayMode("by_saga")}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition xl:flex-initial ${
                displayMode === "by_saga"
                  ? "bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-black shadow-md shadow-orange-500/30"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <Layers className="h-4 w-4" />
              Strates par Saga ({sagas.length})
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("general_list")}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition xl:flex-initial ${
                displayMode === "general_list"
                  ? "bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 text-black shadow-md shadow-cyan-500/30"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <ListOrdered className="h-4 w-4" />
              Classement Général · Liste ({entries.length})
            </button>
          </div>

          {/* Scope chips + Search */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-xl border border-white/12 bg-black/45 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setScopeFilter("all")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  scopeFilter === "all" ? "bg-white text-black" : "text-white/65 hover:text-white"
                }`}
              >
                Tout ({entries.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("curated")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  scopeFilter === "curated"
                    ? "bg-amber-400 text-black"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Paliers sourcés ({curatedCount})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("variants")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  scopeFilter === "variants"
                    ? "bg-fuchsia-400 text-black"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Versions Sagas ({variantCount})
              </button>
            </div>

            <div className="relative flex-1 sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher personnage, version..."
                aria-label="Filtrer le classement de puissance"
                className="w-full rounded-xl border border-white/15 bg-black/45 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/45 focus:border-cyan-400/70 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Colorful Saga Filter Strip */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setActiveSaga("ALL")}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              activeSaga === "ALL"
                ? "border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 text-black shadow-sm"
                : "border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white"
            }`}
          >
            Toutes les Sagas ({entries.length})
          </button>
          {sagas.map((saga) => {
            const count = entries.filter((e) => e.sagaId === saga.id).length;
            const active = activeSaga === saga.id;
            return (
              <button
                key={saga.id}
                type="button"
                onClick={() => setActiveSaga(saga.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? `${saga.pillCls} border-transparent shadow-sm`
                    : "border-white/12 bg-white/[0.03] text-white/75 hover:border-white/30 hover:text-white"
                }`}
              >
                {!active && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: saga.accentHex }}
                    aria-hidden="true"
                  />
                )}
                {saga.shortLabel}
                <span className="text-[11px] opacity-70">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Area */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            Aucun personnage ou version ne correspond à ce filtre.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveSaga("ALL");
              setScopeFilter("all");
              setSearch("");
            }}
            className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : displayMode === "general_list" ? (
        /* ── UNIFIED GENERAL RANKING LIST (ALL CHARACTERS & VERSIONS TOGETHER) ── */
        <div className="overflow-hidden rounded-3xl border border-cyan-400/35 bg-black/45 shadow-2xl">
          <div className="flex flex-col gap-3 border-b border-white/12 bg-gradient-to-r from-cyan-500/20 via-violet-500/15 to-amber-500/15 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-black text-white sm:text-lg">
                Classement Général Unifié — Tous les personnages &amp; versions ({filteredEntries.length})
              </h2>
              <p className="text-xs text-white/75">
                Liste globale continue du rang #1 au rang #{entries.length}. Prends l&apos;ordre des
                Sagas comme modèle en un clic, puis ajuste-le librement en mode Admin.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={adaptGeneralToSagaOrder}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/60 bg-gradient-to-r from-cyan-400/25 to-violet-400/25 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:brightness-125"
              >
                <RefreshCw className="h-3.5 w-3.5 text-cyan-300" />
                Adapter à l&apos;ordre des Sagas (modèle)
              </button>
              {isAdmin && !editMode && (
                <button
                  type="button"
                  onClick={() => setEditMode(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-black text-black transition hover:brightness-110"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Modifier l&apos;ordre
                </button>
              )}
            </div>
          </div>

          <ol className="divide-y divide-white/8">
            {filteredEntries.slice(0, isSearchingOrFiltered ? filteredEntries.length : listLimit).map((entry) => {
              const saga = sagaMap.get(entry.sagaId) ?? sagas[0];
              return (
                <li
                  key={entry.id}
                  className="pws-list-row group flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                  style={{ borderLeft: `4px solid ${saga.accentHex}` }}
                >
                  {/* Rank + Portrait + Identity */}
                  <div className="flex items-center gap-3 sm:w-80 sm:shrink-0">
                    <RankMedallion rank={entry.rank} />
                    <ConsensusPortrait entry={entry} saga={saga} size="row" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-white group-hover:text-amber-300 sm:text-[0.95rem]">
                        {entry.name}
                      </p>
                      <p className="truncate text-xs font-medium text-white/70">
                        {entry.formLabel}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                        >
                          {saga.shortLabel}
                        </span>
                        {entry.curated && (
                          <span className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                            Sourcé
                          </span>
                        )}
                        {entry.officialPowerNote && (
                          <span className="inline-flex items-center rounded-md border border-emerald-400/40 bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-200">
                            {entry.officialPowerNote}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Justification + Source */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="line-clamp-2 text-xs leading-relaxed text-white/80">
                      {entry.justification}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-white/50">
                      <BookOpen className="h-3 w-3 shrink-0 text-amber-300/85" />
                      <span className="truncate">{entry.source}</span>
                    </p>
                  </div>

                  {/* Admin Controls OR Wiki Link */}
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end sm:shrink-0">
                    {isAdmin && editMode ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => jumpEntryToRank(entry.id, 1)}
                          title="Monter au rang #1"
                          className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-amber-400 hover:text-amber-300"
                        >
                          <ChevronsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveEntry(entry.id, -1)}
                          title="Monter d'un rang"
                          className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveEntry(entry.id, 1)}
                          title="Descendre d'un rang"
                          className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <form
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            const n = Number(rankJumpInputs[entry.id]);
                            if (Number.isFinite(n) && n >= 1) {
                              jumpEntryToRank(entry.id, Math.round(n));
                              setRankJumpInputs((p) => ({ ...p, [entry.id]: "" }));
                            }
                          }}
                          className="inline-flex items-center gap-1"
                        >
                          <input
                            type="number"
                            min={1}
                            max={entries.length}
                            value={rankJumpInputs[entry.id] ?? ""}
                            onChange={(ev) =>
                              setRankJumpInputs((p) => ({ ...p, [entry.id]: ev.target.value }))
                            }
                            placeholder={`#${entry.rank}`}
                            className="w-16 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-xs tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                          />
                        </form>
                        <select
                          value={entry.sagaId}
                          onChange={(ev) =>
                            changeEntrySaga(entry.id, ev.target.value as PowerConsensusSagaId)
                          }
                          aria-label={`Saga de ${entry.name}`}
                          className="rounded-lg border border-white/20 bg-[#10121c] px-2 py-1 text-[11px] text-white focus:border-amber-400 focus:outline-none"
                        >
                          {sagas.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <Link
                        href={`/wiki/characters/${entry.wikiSlug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                      >
                        Fiche Wiki
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {!isSearchingOrFiltered && filteredEntries.length > listLimit && (
            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 bg-black/40 p-4">
              <button
                type="button"
                onClick={() => setListLimit((n) => n + 100)}
                className="rounded-xl border border-cyan-400/45 bg-cyan-400/15 px-4 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/25"
              >
                Afficher +100 ({listLimit} / {filteredEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setListLimit(filteredEntries.length)}
                className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                Tout afficher ({filteredEntries.length})
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ── STRATA BY SAGA (COLORFUL CARDS FOR ALL CHARACTERS & VERSIONS) ── */
        <div className="space-y-8">
          {groupedBySaga.map(({ saga, items }, sagaIdx) => {
            const isExpanded =
              isSearchingOrFiltered ||
              Boolean(expandedSagas[saga.id]) ||
              items.length <= INITIAL_SAGA_PREVIEW;
            const visibleItems = isExpanded ? items : items.slice(0, INITIAL_SAGA_PREVIEW);

            return (
              <div key={saga.id} className="space-y-4">
                {/* Vibrant Saga Banner */}
                <div
                  className={`flex flex-col gap-2 rounded-2xl border bg-gradient-to-r px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between ${saga.bannerCls}`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex shrink-0 items-center rounded-xl px-3 py-1 text-xs font-black uppercase tracking-wider ${saga.pillCls}`}
                    >
                      {saga.shortLabel}
                    </span>
                    <div>
                      <h2 className="text-sm font-black text-white sm:text-base">{saga.title}</h2>
                      <p className="text-xs text-white/75">{saga.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdmin && editMode && (
                      <div className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-black/50 p-1">
                        <button
                          type="button"
                          onClick={() => moveSaga(saga.id, -1)}
                          disabled={sagaIdx === 0}
                          title="Monter cette Saga"
                          className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-amber-300 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSaga(saga.id, 1)}
                          disabled={sagaIdx === groupedBySaga.length - 1}
                          title="Descendre cette Saga"
                          className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-amber-300 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <span className="shrink-0 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-xs font-bold tabular-nums text-white/85">
                      {items.length} {items.length > 1 ? "entrées" : "entrée"}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleItems.map((entry) => (
                    <article
                      key={entry.id}
                      className="pws-card group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 p-4 hover:border-white/30"
                      style={{ borderTop: `3px solid ${saga.accentHex}` }}
                    >
                      <div className="flex items-start gap-3.5">
                        <ConsensusPortrait entry={entry} saga={saga} size="card" />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div>
                            <h3 className="truncate text-base font-extrabold leading-tight text-white group-hover:text-amber-300">
                              {entry.name}
                            </h3>
                            <p
                              className="mt-0.5 truncate text-xs font-semibold"
                              style={{ color: saga.accentHex }}
                            >
                              {entry.formLabel}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.curated && (
                              <span className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                Consensus sourcé
                              </span>
                            )}
                            {entry.officialPowerNote && (
                              <span className="inline-flex items-center rounded-md border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-emerald-200">
                                {entry.officialPowerNote}
                              </span>
                            )}
                          </div>

                          <p className="line-clamp-3 text-xs leading-relaxed text-white/75">
                            {entry.justification}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        {isAdmin && editMode ? (
                          <div className="flex w-full items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveEntry(entry.id, -1)}
                                title="Monter"
                                className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveEntry(entry.id, 1)}
                                title="Descendre"
                                className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                            <select
                              value={entry.sagaId}
                              onChange={(ev) =>
                                changeEntrySaga(entry.id, ev.target.value as PowerConsensusSagaId)
                              }
                              aria-label={`Changer la saga de ${entry.name}`}
                              className="max-w-[11rem] rounded-lg border border-white/20 bg-[#10121c] px-2 py-1 text-[11px] text-white focus:border-amber-400 focus:outline-none"
                            >
                              {sagas.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.shortLabel}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <>
                            <p
                              className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-white/55"
                              title={entry.source}
                            >
                              <BookOpen className="h-3 w-3 shrink-0 text-amber-300/85" />
                              <span className="truncate">{entry.source}</span>
                            </p>
                            <Link
                              href={`/wiki/characters/${entry.wikiSlug}`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                            >
                              Fiche Wiki
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          </>
                        )}
                      </div>
                    </article>
                  ))}
                </div>

                {!isExpanded && items.length > INITIAL_SAGA_PREVIEW && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSagas((prev) => ({ ...prev, [saga.id]: true }))
                      }
                      className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2 text-xs font-bold text-white transition hover:border-amber-400/50 hover:bg-amber-400/15 hover:text-amber-200"
                    >
                      <ChevronDown className="h-4 w-4" />
                      Voir tous les {items.length} personnages &amp; versions de {saga.shortLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
