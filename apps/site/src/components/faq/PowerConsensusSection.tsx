// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  Equal,
  Eye,
  EyeOff,
  GitCompareArrows,
  GripVertical,
  Info,
  Layers,
  ListOrdered,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Swords,
  Trash2,
  Trophy,
  Undo2,
  X,
} from "lucide-react";
import type {
  PowerConsensusContinuityId,
  PowerConsensusCustomEntry,
  PowerConsensusEntryOverride,
  PowerConsensusSagaId,
  PowerConsensusSagaMeta,
  PowerConsensusSagaMetaOverride,
  PowerConsensusSavedConfig,
  PowerConsensusScalingLink,
  PowerConsensusTierId,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import {
  applyDenseTiedRanks,
  DEFAULT_POWER_SCALING_LINKS,
  deriveDefaultTierId,
  detectScalingContradictions,
  getTierMeta,
  POWER_CONSENSUS_CONTINUITIES,
  POWER_CONSENSUS_TIERS,
  type ScalingContradiction,
} from "@/lib/power-consensus-shared";
import {
  CompareModal,
  DuelSorterModal,
  ScalingChainsPanel,
} from "@/components/faq/PowerConsensusStudioTools";

type SagaFilter = "ALL" | PowerConsensusSagaId;
type TierFilter = "ALL" | PowerConsensusTierId;
type DisplayMode = "general_list" | "by_saga";
type ScopeFilter = "all" | "curated" | "variants";

interface StudioSnapshot {
  entries: ResolvedPowerConsensusEntry[];
  sagas: PowerConsensusSagaMeta[];
  entryOverrides: Record<string, PowerConsensusEntryOverride>;
  sagaOverrides: Record<string, PowerConsensusSagaId>;
  scalingLinks: PowerConsensusScalingLink[];
}

const INITIAL_SAGA_PREVIEW = 12;
const INITIAL_LIST_PAGE = 80;

const ACCENT_PRESETS = [
  "#fbbf24",
  "#22d3ee",
  "#a78bfa",
  "#e879f9",
  "#fb7185",
  "#f472b6",
  "#34d399",
  "#c084fc",
  "#fb923c",
  "#38bdf8",
  "#f87171",
  "#2dd4bf",
];

function RankMedallion({ rank, isTied }: { rank: number; isTied?: boolean }) {
  const label = isTied ? `#${rank} =` : `#${rank}`;
  if (rank === 1) {
    return (
      <span
        title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
        className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-amber-400/40"
      >
        {label}
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
        className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-200 via-sky-300 to-indigo-300 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-cyan-400/35"
      >
        {label}
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
        className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-300 via-amber-400 to-rose-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-orange-400/35"
      >
        {label}
      </span>
    );
  }
  return (
    <span
      title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
      className={`inline-flex h-8 min-w-10 items-center justify-center rounded-xl border px-2 text-xs font-extrabold tabular-nums ${
        isTied
          ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-200"
          : "border-white/15 bg-white/[0.06] text-white/85"
      }`}
    >
      {label}
    </span>
  );
}

function ConsensusPortrait({
  entry,
  saga,
  size = "card",
  isTied = false,
}: {
  entry: ResolvedPowerConsensusEntry;
  saga: PowerConsensusSagaMeta;
  size?: "card" | "row";
  isTied?: boolean;
}) {
  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);

  const activeSrc = !failedPrimary
    ? entry.imageUrl
    : !failedFallback
      ? entry.fallbackImageUrl
      : null;

  const originBadge = useMemo(() => {
    if (!failedPrimary && entry.imageOrigin === "custom") {
      return {
        label: "Image perso",
        cls: "border-fuchsia-400/45 bg-fuchsia-950/90 text-fuchsia-200",
      };
    }
    if (!failedPrimary && entry.imageOrigin === "wiki") {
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
  }, [entry.imageOrigin, entry.isVariant, entry.tempGameArtLabel, failedPrimary]);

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
        {activeSrc ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={activeSrc}
            alt={`${entry.name} — ${entry.formLabel}`}
            loading="lazy"
            onError={() => {
              if (!failedPrimary) setFailedPrimary(true);
              else setFailedFallback(true);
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
          <span
            className={`absolute left-1 top-1 rounded-md px-1.5 py-0.5 text-[10px] font-black tabular-nums backdrop-blur-sm ${
              isTied ? "bg-emerald-500/90 text-black" : "bg-black/80 text-white"
            }`}
          >
            #{entry.rank}
            {isTied ? " =" : ""}
          </span>
        )}
      </div>
      {size === "card" && (
        <span
          className={`mt-1.5 inline-flex w-full items-center justify-center truncate rounded-md border px-1 py-0.5 text-[10px] font-semibold tracking-tight ${originBadge.cls}`}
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
  const [entryOverrides, setEntryOverrides] = useState<Record<string, PowerConsensusEntryOverride>>(
    initialSavedConfig?.entryOverrides ?? {},
  );
  const [sagaMetaOverrides, setSagaMetaOverrides] = useState<
    Partial<Record<PowerConsensusSagaId, PowerConsensusSagaMetaOverride>>
  >(initialSavedConfig?.sagaMetaOverrides ?? {});
  const [customEntries, setCustomEntries] = useState<PowerConsensusCustomEntry[]>(
    initialSavedConfig?.customEntries ?? [],
  );
  const [scalingLinks, setScalingLinks] = useState<PowerConsensusScalingLink[]>(
    initialSavedConfig?.scalingLinks ?? [...DEFAULT_POWER_SCALING_LINKS],
  );

  const [displayMode, setDisplayMode] = useState<DisplayMode>("by_saga");
  const [continuityFilter, setContinuityFilter] = useState<PowerConsensusContinuityId>("all");
  const [tierFilter, setTierFilter] = useState<TierFilter>("ALL");
  const [activeSaga, setActiveSaga] = useState<SagaFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [search, setSearch] = useState("");
  const [showMethod, setShowMethod] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  // Studio tools: Duel Sorter, 1v1 Comparator, Multi-Select Batch & Undo/Redo
  const [duelChallenger, setDuelChallenger] = useState<ResolvedPowerConsensusEntry | null>(null);
  const [comparePair, setComparePair] = useState<{ leftId: string; rightId: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchRankInput, setBatchRankInput] = useState("");
  const [historyPast, setHistoryPast] = useState<StudioSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioSnapshot[]>([]);

  // Progressive rendering state
  const [listLimit, setListLimit] = useState(INITIAL_LIST_PAGE);
  const [expandedSagas, setExpandedSagas] = useState<Record<string, boolean>>({});

  // Admin editing state
  const [editMode, setEditMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [rankJumpInputs, setRankJumpInputs] = useState<Record<string, string>>({});

  // Drag & Drop state
  const [dragEntryId, setDragEntryId] = useState<string | null>(null);
  const [dragOverEntryId, setDragOverEntryId] = useState<string | null>(null);
  const [dragSagaId, setDragSagaId] = useState<PowerConsensusSagaId | null>(null);
  const [dragOverSagaId, setDragOverSagaId] = useState<PowerConsensusSagaId | null>(null);

  // Modals: Edit Entry, Edit Saga, Add Custom Entry
  const [editingEntry, setEditingEntry] = useState<ResolvedPowerConsensusEntry | null>(null);
  const [editingSaga, setEditingSaga] = useState<PowerConsensusSagaMeta | null>(null);
  const [addingCustom, setAddingCustom] = useState(false);
  const [newEntryForm, setNewEntryForm] = useState<{
    name: string;
    formLabel: string;
    sagaId: PowerConsensusSagaId;
    wikiSlug: string;
    imageUrl: string;
    officialPowerNote: string;
    justification: string;
    source: string;
  }>({
    name: "",
    formLabel: "",
    sagaId: "black-frieza-super-hero",
    wikiSlug: "son-goku",
    imageUrl: "",
    officialPowerNote: "",
    justification: "",
    source: "Consensus DBFR",
  });

  const sagaMap = useMemo(() => {
    const map = new Map<PowerConsensusSagaId, PowerConsensusSagaMeta>();
    for (const s of sagas) map.set(s.id, s);
    return map;
  }, [sagas]);

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const unrankedRoster = useMemo(() => entries.filter((e) => e.hidden), [entries]);
  const hiddenCount = unrankedRoster.length;
  const visibleRoster = useMemo(() => entries.filter((e) => !e.hidden), [entries]);
  const rankCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const e of visibleRoster) {
      if (e.rank > 0) counts.set(e.rank, (counts.get(e.rank) ?? 0) + 1);
    }
    return counts;
  }, [visibleRoster]);
  const maxRank = useMemo(
    () => visibleRoster.reduce((acc, e) => (e.rank > acc ? e.rank : acc), 0),
    [visibleRoster],
  );
  const contradictions = useMemo(
    () => detectScalingContradictions(scalingLinks, entryMap),
    [scalingLinks, entryMap],
  );
  const curatedCount = useMemo(() => visibleRoster.filter((e) => e.curated).length, [visibleRoster]);
  const variantCount = useMemo(() => visibleRoster.filter((e) => e.isVariant).length, [visibleRoster]);
  const wikiCount = useMemo(
    () => visibleRoster.filter((e) => e.imageOrigin === "wiki").length,
    [visibleRoster],
  );

  function withSequentialRanks(list: ResolvedPowerConsensusEntry[]): ResolvedPowerConsensusEntry[] {
    return applyDenseTiedRanks(list);
  }

  const pushUndoSnapshot = useCallback(() => {
    const snap: StudioSnapshot = {
      entries,
      sagas,
      entryOverrides,
      sagaOverrides,
      scalingLinks,
    };
    setHistoryPast((prev) => [...prev.slice(-24), snap]);
    setHistoryFuture([]);
  }, [entries, sagas, entryOverrides, sagaOverrides, scalingLinks]);

  const handleUndo = useCallback(() => {
    setHistoryPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      const currentSnap: StudioSnapshot = {
        entries,
        sagas,
        entryOverrides,
        sagaOverrides,
        scalingLinks,
      };
      setHistoryFuture((f) => [currentSnap, ...f.slice(0, 24)]);
      setEntries(last.entries);
      setSagas(last.sagas);
      setEntryOverrides(last.entryOverrides);
      setSagaOverrides(last.sagaOverrides);
      setScalingLinks(last.scalingLinks);
      setDirty(true);
      return prev.slice(0, -1);
    });
  }, [entries, sagas, entryOverrides, sagaOverrides, scalingLinks]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0]!;
      const currentSnap: StudioSnapshot = {
        entries,
        sagas,
        entryOverrides,
        sagaOverrides,
        scalingLinks,
      };
      setHistoryPast((p) => [...p.slice(-24), currentSnap]);
      setEntries(next.entries);
      setSagas(next.sagas);
      setEntryOverrides(next.entryOverrides);
      setSagaOverrides(next.sagaOverrides);
      setScalingLinks(next.scalingLinks);
      setDirty(true);
      return prev.slice(1);
    });
  }, [entries, sagas, entryOverrides, sagaOverrides, scalingLinks]);

  useEffect(() => {
    if (!isAdmin || !editMode) return;
    function onKeyDown(ev: KeyboardEvent) {
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        if (ev.shiftKey) handleRedo();
        else handleUndo();
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") {
        ev.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, editMode, handleUndo, handleRedo]);

  function toggleEntryTied(entryId: string) {
    const current = entries.find((e) => e.id === entryId);
    if (!current || current.hidden) return;
    pushUndoSnapshot();
    const nextTied = !current.tiedWithPrev;
    setEntries((prev) =>
      withSequentialRanks(
        prev.map((e) => (e.id === entryId ? { ...e, tiedWithPrev: nextTied } : e)),
      ),
    );
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: { ...prev[entryId], tiedWithPrev: nextTied },
    }));
    setDirty(true);
  }

  function handleDuelPlace(insertIndex: number, tiedWithPrev: boolean) {
    if (!duelChallenger) return;
    pushUndoSnapshot();
    const targetId = duelChallenger.id;
    setEntries((prev) => {
      const targetEntry = prev.find((e) => e.id === targetId);
      if (!targetEntry) return prev;
      const ranked = prev.filter((e) => !e.hidden && e.id !== targetId);
      const unranked = prev.filter((e) => e.hidden && e.id !== targetId);
      const clamped = Math.max(0, Math.min(ranked.length, insertIndex));
      const moved: ResolvedPowerConsensusEntry = {
        ...targetEntry,
        hidden: false,
        tiedWithPrev: clamped === 0 ? false : tiedWithPrev,
      };
      ranked.splice(clamped, 0, moved);
      return withSequentialRanks([...ranked, ...unranked]);
    });
    setEntryOverrides((prev) => ({
      ...prev,
      [targetId]: {
        ...prev[targetId],
        hidden: false,
        tiedWithPrev: insertIndex === 0 ? false : tiedWithPrev,
      },
    }));
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: `« ${duelChallenger.name} » placé automatiquement par duels${tiedWithPrev ? " (ex-æquo)" : ""} ! Pense à cliquer sur Enregistrer.`,
    });
    setDuelChallenger(null);
  }

  function handleAddScalingLink(link: PowerConsensusScalingLink) {
    pushUndoSnapshot();
    setScalingLinks((prev) => [link, ...prev]);
    setDirty(true);
  }

  function handleDeleteScalingLink(linkId: string) {
    pushUndoSnapshot();
    setScalingLinks((prev) => prev.filter((l) => l.id !== linkId));
    setDirty(true);
  }

  function handleFixContradiction(c: ScalingContradiction) {
    pushUndoSnapshot();
    const { fromId, toId, op } = c.link;
    setEntries((prev) => {
      const ranked = prev.filter((e) => !e.hidden);
      const unranked = prev.filter((e) => e.hidden);
      const fromIdx = ranked.findIndex((e) => e.id === fromId);
      const toIdx = ranked.findIndex((e) => e.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...ranked];
      const [moved] = next.splice(fromIdx, 1);
      const newToIdx = next.findIndex((e) => e.id === toId);
      if (op === "≈") {
        // Place immediately after B and tie ex-aequo
        next.splice(newToIdx + 1, 0, { ...moved!, tiedWithPrev: true });
      } else {
        // Place immediately above B
        next.splice(newToIdx, 0, { ...moved!, tiedWithPrev: false });
      }
      return withSequentialRanks([...next, ...unranked]);
    });
    if (op === "≈") {
      setEntryOverrides((prev) => ({
        ...prev,
        [fromId]: { ...prev[fromId], tiedWithPrev: true },
      }));
    } else {
      setEntryOverrides((prev) => ({
        ...prev,
        [fromId]: { ...prev[fromId], tiedWithPrev: false },
      }));
    }
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: "Contradiction corrigée automatiquement ! Vérifie le résultat puis clique sur Enregistrer.",
    });
  }

  function toggleSelectId(entryId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      return next;
    });
  }

  function batchTieExAequo() {
    if (selectedIds.size < 2) return;
    pushUndoSnapshot();
    const chosen = entries.filter((e) => selectedIds.has(e.id) && !e.hidden);
    if (chosen.length < 2) return;
    const firstId = chosen[0]!.id;
    const followerIds = new Set(chosen.slice(1).map((e) => e.id));
    setEntries((prev) => {
      const ranked = prev.filter((e) => !e.hidden);
      const unranked = prev.filter((e) => e.hidden);
      const anchorIdx = ranked.findIndex((e) => e.id === firstId);
      if (anchorIdx < 0) return prev;
      const withoutFollowers = ranked.filter((e) => !followerIds.has(e.id));
      const newAnchorIdx = withoutFollowers.findIndex((e) => e.id === firstId);
      const followers = chosen.slice(1).map((e) => ({ ...e, tiedWithPrev: true }));
      withoutFollowers.splice(newAnchorIdx + 1, 0, ...followers);
      return withSequentialRanks([...withoutFollowers, ...unranked]);
    });
    setEntryOverrides((prev) => {
      const next = { ...prev };
      for (const fid of followerIds) {
        next[fid] = { ...next[fid], tiedWithPrev: true };
      }
      return next;
    });
    setSelectedIds(new Set());
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: `${chosen.length} personnages groupés ex-æquo (=) au même rang !`,
    });
  }

  function batchHideSelected() {
    if (selectedIds.size === 0) return;
    pushUndoSnapshot();
    const ids = new Set(selectedIds);
    setEntries((prev) =>
      withSequentialRanks(
        prev.map((e) => (ids.has(e.id) ? { ...e, hidden: true, tiedWithPrev: false } : e)),
      ),
    );
    setEntryOverrides((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        next[id] = { ...next[id], hidden: true, tiedWithPrev: false };
      }
      return next;
    });
    setSelectedIds(new Set());
    setDirty(true);
  }

  function batchChangeSaga(newSagaId: PowerConsensusSagaId) {
    if (selectedIds.size === 0) return;
    pushUndoSnapshot();
    const ids = new Set(selectedIds);
    setEntries((prev) =>
      prev.map((e) => (ids.has(e.id) ? { ...e, sagaId: newSagaId } : e)),
    );
    setSagaOverrides((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = newSagaId;
      return next;
    });
    setEntryOverrides((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = { ...next[id], sagaId: newSagaId };
      return next;
    });
    setSelectedIds(new Set());
    setDirty(true);
  }

  function batchMoveToRank(desiredRank: number) {
    if (selectedIds.size === 0 || !Number.isFinite(desiredRank) || desiredRank < 1) return;
    pushUndoSnapshot();
    const ids = new Set(selectedIds);
    setEntries((prev) => {
      const moving = prev
        .filter((e) => ids.has(e.id))
        .map((e) => ({ ...e, hidden: false }));
      const rankedRest = prev.filter((e) => !e.hidden && !ids.has(e.id));
      const unrankedRest = prev.filter((e) => e.hidden && !ids.has(e.id));
      const clampedIdx = Math.max(0, Math.min(rankedRest.length, Math.round(desiredRank) - 1));
      rankedRest.splice(clampedIdx, 0, ...moving);
      return withSequentialRanks([...rankedRest, ...unrankedRest]);
    });
    setEntryOverrides((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = { ...next[id], hidden: false };
      return next;
    });
    setSelectedIds(new Set());
    setBatchRankInput("");
    setDirty(true);
  }

  function adaptGeneralToSagaOrder() {
    // When sagas are in chronological order (Dragon Ball Classique first), reverse them so
    // the power ranking goes from strongest/most recent era (#1) down to Dragon Ball Classique.
    const orderedForPower =
      sagas[0]?.id === "db-classique" ? [...sagas].reverse() : sagas;
    const sagaIdx = new Map(orderedForPower.map((s, idx) => [s.id, idx]));
    const adapted = [...entries].sort((a, b) => {
      const sa = sagaIdx.get(a.sagaId) ?? 99;
      const sb = sagaIdx.get(b.sagaId) ?? 99;
      if (sa !== sb) return sa - sb;
      return a.rank - b.rank;
    });
    setEntries(withSequentialRanks(adapted));
    setDisplayMode("general_list");
    if (isAdmin) {
      setDirty(true);
      setSaveNotice({
        ok: true,
        text: "Classement général adapté à l'ordre des Sagas ! Tu peux maintenant glisser-déposer ou ajuster les rangs puis cliquer sur Enregistrer.",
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

  function dropSagaOnto(sourceId: PowerConsensusSagaId, targetId: PowerConsensusSagaId) {
    if (sourceId === targetId) return;
    setSagas((prev) => {
      const from = prev.findIndex((s) => s.id === sourceId);
      const to = prev.findIndex((s) => s.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDirty(true);
  }

  function moveEntry(entryId: string, delta: number) {
    pushUndoSnapshot();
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

  function dropEntryOnto(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    pushUndoSnapshot();
    setEntries((prev) => {
      const from = prev.findIndex((e) => e.id === sourceId);
      const to = prev.findIndex((e) => e.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      // When dropping inside "by_saga" mode onto an entry in another saga, adopt target's saga too
      const targetSaga = next[to > from ? to - 1 : to]?.sagaId;
      if (displayMode === "by_saga" && targetSaga && targetSaga !== moved.sagaId) {
        moved.sagaId = targetSaga;
        setSagaOverrides((p) => ({ ...p, [moved.id]: targetSaga }));
      }
      next.splice(to, 0, moved);
      return withSequentialRanks(next);
    });
    setDirty(true);
  }

  function jumpEntryToRank(entryId: string, desiredRank: number) {
    pushUndoSnapshot();
    setEntries((prev) => {
      const targetEntry = prev.find((e) => e.id === entryId);
      if (!targetEntry) return prev;
      // Operate strictly on ranked (!hidden) entries so unranked/hidden items never skew rank numbers
      const ranked = prev.filter((e) => !e.hidden && e.id !== entryId);
      const unranked = prev.filter((e) => e.hidden && e.id !== entryId);
      const moved: ResolvedPowerConsensusEntry = targetEntry.hidden
        ? { ...targetEntry, hidden: false, tiedWithPrev: false }
        : { ...targetEntry, tiedWithPrev: false };
      const clampedIdx = Math.max(0, Math.min(ranked.length, Math.round(desiredRank) - 1));
      ranked.splice(clampedIdx, 0, moved);
      return withSequentialRanks([...ranked, ...unranked]);
    });
    const current = entries.find((e) => e.id === entryId);
    if (current?.hidden || current?.tiedWithPrev) {
      setEntryOverrides((prev) => ({
        ...prev,
        [entryId]: { ...prev[entryId], hidden: false, tiedWithPrev: false },
      }));
    }
    setDirty(true);
  }

  function changeEntrySaga(entryId: string, newSagaId: PowerConsensusSagaId) {
    setEntries((prev) =>
      prev.map((e) => (e.id === entryId ? { ...e, sagaId: newSagaId } : e)),
    );
    setSagaOverrides((prev) => ({ ...prev, [entryId]: newSagaId }));
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: { ...prev[entryId], sagaId: newSagaId },
    }));
    setDirty(true);
  }

  function toggleEntryHidden(entryId: string) {
    pushUndoSnapshot();
    const current = entries.find((e) => e.id === entryId);
    const nextHidden = !(current?.hidden ?? false);
    setEntries((prev) =>
      withSequentialRanks(
        prev.map((e) =>
          e.id === entryId
            ? { ...e, hidden: nextHidden, tiedWithPrev: nextHidden ? false : e.tiedWithPrev }
            : e,
        ),
      ),
    );
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: {
        ...prev[entryId],
        hidden: nextHidden,
        tiedWithPrev: nextHidden ? false : prev[entryId]?.tiedWithPrev,
      },
    }));
    setDirty(true);
  }

  function applyEntryEdit(updated: ResolvedPowerConsensusEntry) {
    pushUndoSnapshot();
    setEntries((prev) =>
      withSequentialRanks(prev.map((e) => (e.id === updated.id ? updated : e))),
    );
    setSagaOverrides((prev) => ({ ...prev, [updated.id]: updated.sagaId }));
    setEntryOverrides((prev) => ({
      ...prev,
      [updated.id]: {
        name: updated.name,
        formLabel: updated.formLabel,
        sagaId: updated.sagaId,
        officialPowerNote: updated.officialPowerNote ?? "",
        justification: updated.justification,
        source: updated.source,
        imageUrl: updated.imageUrl ?? "",
        wikiSlug: updated.wikiSlug,
        hidden: updated.hidden ?? false,
        tiedWithPrev: updated.tiedWithPrev ?? false,
        tierId: updated.tierId,
      },
    }));
    if (updated.isCustom) {
      setCustomEntries((prev) =>
        prev.map((c) =>
          c.id === updated.id
            ? {
                id: updated.id,
                sagaId: updated.sagaId,
                name: updated.name,
                formLabel: updated.formLabel,
                wikiSlug: updated.wikiSlug,
                imageUrl: updated.imageUrl ?? undefined,
                officialPowerNote: updated.officialPowerNote,
                justification: updated.justification,
                source: updated.source,
              }
            : c,
        ),
      );
    }
    setEditingEntry(null);
    setDirty(true);
  }

  function deleteCustomEntry(entryId: string) {
    setEntries((prev) => withSequentialRanks(prev.filter((e) => e.id !== entryId)));
    setCustomEntries((prev) => prev.filter((c) => c.id !== entryId));
    setEditingEntry(null);
    setDirty(true);
  }

  function applySagaEdit(updated: PowerConsensusSagaMeta) {
    setSagas((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setSagaMetaOverrides((prev) => ({
      ...prev,
      [updated.id]: {
        shortLabel: updated.shortLabel,
        title: updated.title,
        subtitle: updated.subtitle,
        accentHex: updated.accentHex,
      },
    }));
    setEditingSaga(null);
    setDirty(true);
  }

  function handleCreateCustomEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!newEntryForm.name.trim()) return;
    const id = `custom-${Date.now().toString(36)}`;
    const custom: PowerConsensusCustomEntry = {
      id,
      sagaId: newEntryForm.sagaId,
      name: newEntryForm.name.trim(),
      formLabel: newEntryForm.formLabel.trim() || "Forme personnalisée",
      wikiSlug: newEntryForm.wikiSlug.trim() || "son-goku",
      imageUrl: newEntryForm.imageUrl.trim() || undefined,
      officialPowerNote: newEntryForm.officialPowerNote.trim() || undefined,
      justification: newEntryForm.justification.trim() || "Entrée ajoutée au consensus DBFR.",
      source: newEntryForm.source.trim() || "Consensus DBFR",
    };

    const resolvedNew: ResolvedPowerConsensusEntry = {
      id,
      rank: 1,
      sagaId: custom.sagaId,
      name: custom.name,
      formLabel: custom.formLabel,
      wikiSlug: custom.wikiSlug,
      tempGameArtUrl: "",
      tempGameArtLabel: null,
      officialPowerNote: custom.officialPowerNote,
      justification: custom.justification,
      source: custom.source,
      curated: true,
      isVariant: false,
      isCustom: true,
      imageUrl: custom.imageUrl ?? null,
      fallbackImageUrl: null,
      imageOrigin: custom.imageUrl ? "custom" : "none",
      wikiTitle: custom.name,
    };

    setCustomEntries((prev) => [custom, ...prev]);
    setEntries((prev) => withSequentialRanks([resolvedNew, ...prev]));
    setAddingCustom(false);
    setNewEntryForm({
      name: "",
      formLabel: "",
      sagaId: "black-frieza-super-hero",
      wikiSlug: "son-goku",
      imageUrl: "",
      officialPowerNote: "",
      justification: "",
      source: "Consensus DBFR",
    });
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: `« ${custom.name} » ajouté en tête du classement. Glisse-le à sa place puis clique sur Enregistrer.`,
    });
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
          sagaMetaOverrides,
          sagaOverrides,
          entryOverrides,
          customEntries,
          generalOrder: entries.map((e) => e.id),
          scalingLinks,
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
        text: "Consensus enregistré ! Tous les visiteurs voient désormais ton classement officiel.",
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

  const continuityAllowedSagas = useMemo(() => {
    const meta = POWER_CONSENSUS_CONTINUITIES.find((c) => c.id === continuityFilter);
    return meta?.sagas ? new Set<PowerConsensusSagaId>(meta.sagas) : null;
  }, [continuityFilter]);

  const visibleSagas = useMemo(() => {
    if (!continuityAllowedSagas) return sagas;
    return sagas.filter((s) => continuityAllowedSagas.has(s.id));
  }, [sagas, continuityAllowedSagas]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleRoster.filter((entry) => {
      if (continuityAllowedSagas && !continuityAllowedSagas.has(entry.sagaId)) return false;
      if (activeSaga !== "ALL" && entry.sagaId !== activeSaga) return false;
      if (tierFilter !== "ALL") {
        const effectiveTier = entry.tierId ?? deriveDefaultTierId(entry);
        if (effectiveTier !== tierFilter) return false;
      }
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
  }, [
    visibleRoster,
    continuityAllowedSagas,
    activeSaga,
    tierFilter,
    scopeFilter,
    search,
    sagaMap,
  ]);

  const groupedBySaga = useMemo(() => {
    return visibleSagas
      .map((saga) => ({
        saga,
        items: filteredEntries.filter((e) => e.sagaId === saga.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [visibleSagas, filteredEntries]);

  const isSearchingOrFiltered =
    Boolean(search.trim()) ||
    activeSaga !== "ALL" ||
    continuityFilter !== "all" ||
    tierFilter !== "ALL";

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
                Classement complet pré-rempli · Tous les personnages &amp; versions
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
              <strong className="font-semibold text-white">Power Scaling (PWS)</strong>. L&apos;ensemble
              des personnages et de leurs versions du Wiki y est classé de façon cohérente{" "}
              <strong className="font-semibold text-amber-200">par Saga</strong> et en{" "}
              <strong className="font-semibold text-cyan-200">Classement Général unifié</strong>.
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
                {editMode ? "Quitter l'Atelier Admin" : "Ouvrir l'Atelier Admin"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const first = visibleRoster[0]?.id ?? entries[0]?.id ?? "";
                const second = visibleRoster[1]?.id ?? entries[1]?.id ?? first;
                if (first) setComparePair({ leftId: first, rightId: second });
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              Comparer 1v1
            </button>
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

        {/* Telemetry strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-white/15 pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-400/25 bg-gradient-to-br from-amber-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-amber-200/75">
              Total classés
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-white">
              {visibleRoster.length}{" "}
              <span className="text-xs font-medium text-white/60">sur {sagas.length} sagas</span>
            </p>
          </div>
          <div className="rounded-xl border border-cyan-400/25 bg-gradient-to-br from-cyan-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-cyan-200/75">
              Paliers sourcés
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-cyan-300">
              {curatedCount}{" "}
              <span className="text-xs font-medium text-white/60">repères canon</span>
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

        {/* Collapsible Methodology */}
        {showMethod && (
          <div className="relative z-10 mt-5 grid gap-4 rounded-2xl border border-white/15 bg-black/60 p-5 text-xs leading-relaxed text-white/80 backdrop-blur-md md:grid-cols-3">
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                1. Intégralité officielle de l&apos;œuvre
              </p>
              <p>
                Sur Dragon Ball FR, <strong className="text-white">toutes les continuités officielles</strong>{" "}
                sont intégrées au classement : Manga original (42 tomes), Anime,{" "}
                <em>Dragon Ball Super</em> (Manga &amp; Films), <em>Dragon Ball Daima</em>,{" "}
                <em>Dragon Ball GT</em>, Films DBZ, <em>Super Dragon Ball Heroes</em> et{" "}
                <em>Xenoverse</em>.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-cyan-300">
                <Scale className="h-3.5 w-3.5" />
                2. Modèle Saga vers Classement Général
              </p>
              <p>
                Le bouton <strong className="text-white">« Adapter à l&apos;ordre des Sagas »</strong>{" "}
                prend l&apos;ordre exact des strates de Sagas comme modèle pour générer le
                Classement Général unifié. L&apos;administrateur peut tout retoucher (glisser-déposer,
                rang exact, textes, images, couleurs et sagas).
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Info className="h-3.5 w-3.5" />
                3. Portraits Wiki &amp; visuels temporaires
              </p>
              <p>
                Tous les personnages et leurs versions du Wiki DBFR sont classés automatiquement par
                ordre de puissance canonique (transformations, puissances officielles et rôle), avec
                des visuels vérifiés <em>Dokkan Battle</em> / <em>DB Legends</em> en repère temporaire
                pour les formes sans portrait dédié sur le Wiki.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Admin Studio Bar */}
      {isAdmin && editMode && (
        <div className="sticky top-16 z-30 flex flex-col gap-3 rounded-2xl border border-emerald-400/55 bg-[#0b1018]/95 p-4 shadow-2xl shadow-emerald-500/20 backdrop-blur-md xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-0.5">
            <p className="flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
              <Pencil className="h-3.5 w-3.5" />
              Atelier Admin — Glisser-Déposer &amp; Édition Totale
              {dirty && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">
                  Modifications non enregistrées
                </span>
              )}
            </p>
            <p className="text-xs text-white/70">
              Glisse les cartes/lignes ou les bannières de Sagas pour réordonner, clique sur{" "}
              <strong className="text-white">Modifier</strong> pour éditer nom/image/source/puissance,
              ou ajoute une entrée.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/50 p-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title="Annuler (Ctrl+Z)"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Annuler
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title="Rétablir (Ctrl+Y)"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAddingCustom(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/20 px-3 py-2 text-xs font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter une entrée
            </button>

            <button
              type="button"
              onClick={adaptGeneralToSagaOrder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-400/15 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Adapter le Général aux Sagas
            </button>

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowHidden((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  showHidden
                    ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                    : "border-white/15 bg-white/[0.05] text-white/75"
                }`}
              >
                {showHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                Pas encore classé ({hiddenCount})
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveConsensus}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-black text-black shadow-md transition hover:brightness-110 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Enregistrement..." : "Enregistrer"}
            </button>

            <button
              type="button"
              onClick={handleResetConsensus}
              disabled={saving}
              title="Réinitialiser le classement par défaut"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white/75 transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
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

      {/* Batch Selection Toolbar (Admin editMode) */}
      {isAdmin && editMode && selectedIds.size > 0 && (
        <div className="sticky top-36 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/55 bg-[#09131f]/95 px-4 py-3 text-xs shadow-2xl shadow-cyan-500/20 backdrop-blur-md">
          <div className="flex items-center gap-2 font-black text-cyan-200">
            <CheckSquare className="h-4 w-4" />
            {selectedIds.size}{" "}
            {selectedIds.size > 1 ? "personnages sélectionnés" : "personnage sélectionné"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.size >= 2 && (
              <button
                type="button"
                onClick={batchTieExAequo}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/55 bg-emerald-500/20 px-3 py-1.5 font-black text-emerald-200 hover:bg-emerald-500/35"
              >
                <Equal className="h-3.5 w-3.5" />
                Grouper Ex-æquo (=)
              </button>
            )}
            <button
              type="button"
              onClick={batchHideSelected}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/30"
            >
              <EyeOff className="h-3.5 w-3.5" />
              Hors classement
            </button>
            <select
              defaultValue=""
              onChange={(ev) => {
                if (ev.target.value) {
                  batchChangeSaga(ev.target.value as PowerConsensusSagaId);
                  ev.target.value = "";
                }
              }}
              aria-label="Changer la saga de la sélection"
              className="rounded-xl border border-white/20 bg-[#0b0d14] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="">Changer de Saga...</option>
              {sagas.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortLabel}
                </option>
              ))}
            </select>
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                const n = Number.parseInt(batchRankInput.replace(/[^0-9]/g, ""), 10);
                if (Number.isFinite(n) && n >= 1) batchMoveToRank(n);
              }}
              className="inline-flex items-center gap-1"
            >
              <input
                type="text"
                inputMode="numeric"
                value={batchRankInput}
                onChange={(ev) => setBatchRankInput(ev.target.value.replace(/[^0-9]/g, ""))}
                placeholder="Rang #"
                className="w-16 rounded-xl border border-white/20 bg-black/70 px-2 py-1.5 text-xs tabular-nums text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1.5 font-bold text-cyan-200 hover:bg-cyan-500/35"
              >
                Déplacer
              </button>
            </form>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1.5 font-semibold text-white/75 hover:text-white"
            >
              Vider
            </button>
          </div>
        </div>
      )}

      {/* Interactive Scaling Chains & Contradiction Detector */}
      <ScalingChainsPanel
        entries={entries}
        links={scalingLinks}
        contradictions={contradictions}
        isAdmin={isAdmin}
        editMode={editMode}
        onAddLink={handleAddScalingLink}
        onDeleteLink={handleDeleteScalingLink}
        onFixContradiction={handleFixContradiction}
      />

      {/* Primary Mode Switcher + Scope Filter + Search */}
      <div className="space-y-3 rounded-2xl border border-white/12 bg-gradient-to-r from-white/[0.04] via-white/[0.025] to-white/[0.04] p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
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
              Classement Général · Liste ({visibleRoster.length})
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-xl border border-white/12 bg-black/45 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setScopeFilter("all")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  scopeFilter === "all" ? "bg-white text-black" : "text-white/65 hover:text-white"
                }`}
              >
                Tout ({visibleRoster.length})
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

        {/* Continuity + Tier Filters */}
        <div className="flex flex-col gap-2 border-t border-white/10 pt-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Filtrer par continuité"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-white/50">
              Continuité :
            </span>
            {POWER_CONSENSUS_CONTINUITIES.map((cont) => {
              const active = continuityFilter === cont.id;
              return (
                <button
                  key={cont.id}
                  type="button"
                  onClick={() => {
                    setContinuityFilter(cont.id);
                    setActiveSaga("ALL");
                  }}
                  aria-pressed={active}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border-cyan-300 bg-cyan-400 text-black shadow-sm"
                      : "border-white/12 bg-white/[0.03] text-white/75 hover:border-white/30 hover:text-white"
                  }`}
                >
                  {cont.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/50">
              Palier :
            </span>
            <select
              value={tierFilter}
              onChange={(ev) => setTierFilter(ev.target.value as TierFilter)}
              aria-label="Filtrer par palier de puissance"
              className="rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1 text-[11px] font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="ALL">Tous les Paliers (T0–T6)</option>
              {POWER_CONSENSUS_TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Colorful Saga Filter Strip (wrapped so ALL sagas are always visible & clickable) */}
        <div
          role="group"
          aria-label="Filtrer par saga"
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          <button
            type="button"
            onClick={() => setActiveSaga("ALL")}
            aria-pressed={activeSaga === "ALL"}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition ${
              activeSaga === "ALL"
                ? "border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 text-black shadow-sm"
                : "border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white"
            }`}
          >
            Toutes les Sagas ({visibleSagas.length})
          </button>
          {visibleSagas.map((saga) => {
            const count = visibleRoster.filter((e) => e.sagaId === saga.id).length;
            const active = activeSaga === saga.id;
            return (
              <button
                key={saga.id}
                type="button"
                onClick={() => {
                  setActiveSaga(saga.id);
                  setExpandedSagas((prev) => ({ ...prev, [saga.id]: true }));
                }}
                aria-pressed={active}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? `${saga.pillCls} border-transparent shadow-sm`
                    : "border-white/12 bg-white/[0.03] text-white/75 hover:border-white/30 hover:text-white"
                }`}
              >
                {!active && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: saga.accentHex }}
                    aria-hidden="true"
                  />
                )}
                <span>{saga.shortLabel}</span>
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
              setContinuityFilter("all");
              setTierFilter("ALL");
              setScopeFilter("all");
              setSearch("");
            }}
            className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : displayMode === "general_list" ? (
        /* ── UNIFIED GENERAL RANKING LIST ── */
        <div className="overflow-hidden rounded-3xl border border-cyan-400/35 bg-black/45 shadow-2xl">
          <div className="flex flex-col gap-3 border-b border-white/12 bg-gradient-to-r from-cyan-500/20 via-violet-500/15 to-amber-500/15 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-black text-white sm:text-lg">
                Classement Général Unifié — Tous les personnages &amp; versions ({filteredEntries.length})
              </h2>
              <p className="text-xs text-white/75">
                Liste globale continue pré-classée du rang #1 au rang #{maxRank} ({visibleRoster.length} combattants, égalités ex-æquo incluses). Prends
                l&apos;ordre des Sagas comme modèle en un clic, puis retouche librement en mode Admin.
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
                  Modifier tout
                </button>
              )}
            </div>
          </div>

          <ol className="divide-y divide-white/8">
            {filteredEntries
              .slice(0, isSearchingOrFiltered ? filteredEntries.length : listLimit)
              .map((entry) => {
                const saga = sagaMap.get(entry.sagaId) ?? sagas[0];
                const isDragOver = dragOverEntryId === entry.id && dragEntryId !== entry.id;
                const isTied = (rankCounts.get(entry.rank) ?? 0) > 1;
                const tier = getTierMeta(entry.tierId ?? deriveDefaultTierId(entry));
                const isSelected = selectedIds.has(entry.id);
                return (
                  <li
                    key={entry.id}
                    draggable={isAdmin && editMode}
                    onDragStart={() => setDragEntryId(entry.id)}
                    onDragOver={(ev) => {
                      if (!isAdmin || !editMode || !dragEntryId) return;
                      ev.preventDefault();
                      setDragOverEntryId(entry.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverEntryId === entry.id) setDragOverEntryId(null);
                    }}
                    onDrop={(ev) => {
                      ev.preventDefault();
                      if (dragEntryId) dropEntryOnto(dragEntryId, entry.id);
                      setDragEntryId(null);
                      setDragOverEntryId(null);
                    }}
                    onDragEnd={() => {
                      setDragEntryId(null);
                      setDragOverEntryId(null);
                    }}
                    className={`pws-list-row group flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5 ${
                      entry.hidden ? "opacity-45" : ""
                    } ${isSelected ? "bg-cyan-500/12" : ""} ${
                      isDragOver ? "ring-2 ring-inset ring-cyan-400 bg-cyan-400/15" : ""
                    }`}
                    style={{ borderLeft: `4px solid ${saga.accentHex}` }}
                  >
                    <div className="flex items-center gap-3 sm:w-80 sm:shrink-0">
                      {isAdmin && editMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleSelectId(entry.id)}
                            title="Sélectionner pour action groupée"
                            className={`shrink-0 rounded p-0.5 transition ${
                              isSelected ? "text-cyan-300" : "text-white/35 hover:text-white/80"
                            }`}
                          >
                            {isSelected ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                          <GripVertical
                            className="h-4 w-4 shrink-0 cursor-grab text-white/40 hover:text-cyan-300 active:cursor-grabbing"
                            aria-hidden="true"
                          />
                        </>
                      )}
                      <RankMedallion rank={entry.rank} isTied={isTied} />
                      <ConsensusPortrait entry={entry} saga={saga} size="row" isTied={isTied} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-white group-hover:text-amber-300 sm:text-[0.95rem]">
                          {entry.name}
                        </p>
                        <p className="truncate text-xs font-medium text-white/70">
                          {entry.formLabel}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-black ${tier.badgeCls}`}
                            title={tier.label}
                          >
                            {tier.shortLabel}
                          </span>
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

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="line-clamp-2 text-xs leading-relaxed text-white/80">
                        {entry.justification}
                      </p>
                      <p className="flex items-center gap-1.5 text-[11px] text-white/50">
                        <BookOpen className="h-3 w-3 shrink-0 text-amber-300/85" />
                        <span className="truncate">{entry.source}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end sm:shrink-0">
                      {isAdmin && editMode ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingEntry(entry)}
                            title="Modifier tous les détails de cette entrée"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                          >
                            <Pencil className="h-3 w-3" />
                            Éditer
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEntryTied(entry.id)}
                            title={
                              entry.tiedWithPrev
                                ? "Retirer l'ex-æquo avec le rang au-dessus"
                                : "Mettre ex-æquo (=) avec le rang au-dessus"
                            }
                            className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] font-black transition ${
                              entry.tiedWithPrev
                                ? "border-emerald-400 bg-emerald-500/30 text-emerald-100"
                                : "border-white/15 bg-white/[0.06] text-white/75 hover:border-emerald-400 hover:text-emerald-200"
                            }`}
                          >
                            <Equal className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDuelChallenger(entry)}
                            title="Placer rapidement par duels A vs B"
                            className="rounded-lg border border-amber-400/40 bg-amber-500/15 p-1.5 text-amber-200 hover:bg-amber-500/30"
                          >
                            <Swords className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEntryHidden(entry.id)}
                            title="Mettre hors classement (Pas encore classé)"
                            className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/75 hover:border-amber-400 hover:text-amber-300"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => jumpEntryToRank(entry.id, 1)}
                            title="Monter tout en haut (#1)"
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
                          <button
                            type="button"
                            onClick={() => jumpEntryToRank(entry.id, visibleRoster.length)}
                            title={`Descendre tout en bas (#${visibleRoster.length})`}
                            className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-rose-400 hover:text-rose-300"
                          >
                            <ChevronsDown className="h-3.5 w-3.5" />
                          </button>
                          <form
                            draggable={false}
                            onMouseDown={(ev) => ev.stopPropagation()}
                            onPointerDown={(ev) => ev.stopPropagation()}
                            onDragStart={(ev) => {
                              ev.preventDefault();
                              ev.stopPropagation();
                            }}
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              const raw = (rankJumpInputs[entry.id] ?? "").replace(/[^0-9]/g, "");
                              const n = Number.parseInt(raw, 10);
                              if (Number.isFinite(n) && n >= 1) {
                                jumpEntryToRank(entry.id, n);
                                setRankJumpInputs((p) => ({ ...p, [entry.id]: "" }));
                              }
                            }}
                            className="inline-flex items-center gap-1"
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              draggable={false}
                              onMouseDown={(ev) => ev.stopPropagation()}
                              onPointerDown={(ev) => ev.stopPropagation()}
                              value={rankJumpInputs[entry.id] ?? ""}
                              onChange={(ev) => {
                                const cleaned = ev.target.value.replace(/[^0-9]/g, "");
                                setRankJumpInputs((p) => ({ ...p, [entry.id]: cleaned }));
                              }}
                              placeholder={`#${entry.rank}`}
                              title="Taper un rang exact puis cliquer OK ou Entrée"
                              className="w-14 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-xs tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                              title="Appliquer le rang exact"
                            >
                              OK
                            </button>
                          </form>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const partner =
                                visibleRoster.find((e) => e.id !== entry.id)?.id ?? entry.id;
                              setComparePair({ leftId: entry.id, rightId: partner });
                            }}
                            title={`Comparer ${entry.name} en 1v1`}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                          >
                            <GitCompareArrows className="h-3 w-3" />
                            1v1
                          </button>
                          <Link
                            href={`/wiki/characters/${entry.wikiSlug}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                          >
                            Fiche Wiki
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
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
        /* ── STRATA BY SAGA (DRAG-AND-DROP & FULL EDITABLE CARDS) ── */
        <div className="space-y-8">
          {groupedBySaga.map(({ saga, items }, sagaIdx) => {
            const isExpanded =
              isSearchingOrFiltered ||
              Boolean(expandedSagas[saga.id]) ||
              items.length <= INITIAL_SAGA_PREVIEW;
            const visibleItems = isExpanded ? items : items.slice(0, INITIAL_SAGA_PREVIEW);
            const isSagaDragOver = dragOverSagaId === saga.id && dragSagaId !== saga.id;

            return (
              <div key={saga.id} className="space-y-4">
                {/* Vibrant Saga Banner (draggable in editMode) */}
                <div
                  draggable={isAdmin && editMode}
                  onDragStart={() => setDragSagaId(saga.id)}
                  onDragOver={(ev) => {
                    if (!isAdmin || !editMode || !dragSagaId) return;
                    ev.preventDefault();
                    setDragOverSagaId(saga.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverSagaId === saga.id) setDragOverSagaId(null);
                  }}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    if (dragSagaId) dropSagaOnto(dragSagaId, saga.id);
                    setDragSagaId(null);
                    setDragOverSagaId(null);
                  }}
                  onDragEnd={() => {
                    setDragSagaId(null);
                    setDragOverSagaId(null);
                  }}
                  className={`flex flex-col gap-2 rounded-2xl border bg-gradient-to-r px-5 py-3.5 transition sm:flex-row sm:items-center sm:justify-between ${saga.bannerCls} ${
                    isSagaDragOver ? "ring-2 ring-amber-300 scale-[1.01]" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isAdmin && editMode && (
                      <GripVertical
                        className="h-4 w-4 shrink-0 cursor-grab text-white/60 hover:text-white active:cursor-grabbing"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className="inline-flex shrink-0 items-center rounded-xl px-3 py-1 text-xs font-black uppercase tracking-wider text-black"
                      style={{ backgroundColor: saga.accentHex }}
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
                          onClick={() => setEditingSaga(saga)}
                          title="Modifier le titre, sous-titre ou la couleur de cette Saga"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-white/10"
                        >
                          <Palette className="h-3.5 w-3.5" />
                          Éditer Saga
                        </button>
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
                  {visibleItems.map((entry) => {
                    const isCardDragOver =
                      dragOverEntryId === entry.id && dragEntryId !== entry.id;
                    const isTied = (rankCounts.get(entry.rank) ?? 0) > 1;
                    const tier = getTierMeta(entry.tierId ?? deriveDefaultTierId(entry));
                    const isSelected = selectedIds.has(entry.id);
                    return (
                      <article
                        key={entry.id}
                        draggable={isAdmin && editMode}
                        onDragStart={() => setDragEntryId(entry.id)}
                        onDragOver={(ev) => {
                          if (!isAdmin || !editMode || !dragEntryId) return;
                          ev.preventDefault();
                          setDragOverEntryId(entry.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverEntryId === entry.id) setDragOverEntryId(null);
                        }}
                        onDrop={(ev) => {
                          ev.preventDefault();
                          if (dragEntryId) dropEntryOnto(dragEntryId, entry.id);
                          setDragEntryId(null);
                          setDragOverEntryId(null);
                        }}
                        onDragEnd={() => {
                          setDragEntryId(null);
                          setDragOverEntryId(null);
                        }}
                        className={`pws-card group flex flex-col justify-between overflow-hidden rounded-2xl border p-4 hover:border-white/30 ${
                          isSelected
                            ? "border-cyan-400/70 bg-cyan-500/10"
                            : "border-white/12"
                        } ${entry.hidden ? "opacity-45" : ""} ${
                          isCardDragOver ? "ring-2 ring-cyan-400 scale-[1.01]" : ""
                        }`}
                        style={{ borderTop: `3px solid ${saga.accentHex}` }}
                      >
                        <div className="flex items-start gap-3.5">
                          <ConsensusPortrait
                            entry={entry}
                            saga={saga}
                            size="card"
                            isTied={isTied}
                          />

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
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
                              {isAdmin && editMode && (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => toggleSelectId(entry.id)}
                                    title="Sélectionner pour action groupée"
                                    className={`rounded p-0.5 transition ${
                                      isSelected
                                        ? "text-cyan-300"
                                        : "text-white/35 hover:text-white/80"
                                    }`}
                                  >
                                    {isSelected ? (
                                      <CheckSquare className="h-4 w-4" />
                                    ) : (
                                      <Square className="h-4 w-4" />
                                    )}
                                  </button>
                                  <GripVertical
                                    className="h-4 w-4 shrink-0 cursor-grab text-white/40 hover:text-cyan-300 active:cursor-grabbing"
                                    aria-hidden="true"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-black ${tier.badgeCls}`}
                                title={tier.label}
                              >
                                {tier.shortLabel}
                              </span>
                              {isTied && (
                                <span className="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-black text-emerald-200">
                                  Ex-æquo #{entry.rank}
                                </span>
                              )}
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
                            <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingEntry(entry)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Éditer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleEntryTied(entry.id)}
                                  title={
                                    entry.tiedWithPrev
                                      ? "Retirer l'ex-æquo"
                                      : "Mettre ex-æquo (=) avec le rang au-dessus"
                                  }
                                  className={`rounded-lg border p-1 transition ${
                                    entry.tiedWithPrev
                                      ? "border-emerald-400 bg-emerald-500/30 text-emerald-100"
                                      : "border-white/15 bg-white/[0.06] text-white/75 hover:border-emerald-400 hover:text-emerald-200"
                                  }`}
                                >
                                  <Equal className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDuelChallenger(entry)}
                                  title="Duel rapide A vs B"
                                  className="rounded-lg border border-amber-400/40 bg-amber-500/15 p-1 text-amber-200 hover:bg-amber-500/30"
                                >
                                  <Swords className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleEntryHidden(entry.id)}
                                  title="Mettre hors classement (Pas encore classé)"
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/75 hover:border-amber-400 hover:text-amber-300"
                                >
                                  <EyeOff className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => jumpEntryToRank(entry.id, 1)}
                                  title="Tout en haut (#1)"
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-amber-400 hover:text-amber-300"
                                >
                                  <ChevronsUp className="h-3 w-3" />
                                </button>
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
                                <button
                                  type="button"
                                  onClick={() => jumpEntryToRank(entry.id, visibleRoster.length)}
                                  title={`Tout en bas (#${visibleRoster.length})`}
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-rose-400 hover:text-rose-300"
                                >
                                  <ChevronsDown className="h-3 w-3" />
                                </button>
                                <form
                                  draggable={false}
                                  onMouseDown={(ev) => ev.stopPropagation()}
                                  onPointerDown={(ev) => ev.stopPropagation()}
                                  onDragStart={(ev) => {
                                    ev.preventDefault();
                                    ev.stopPropagation();
                                  }}
                                  onSubmit={(ev) => {
                                    ev.preventDefault();
                                    const raw = (rankJumpInputs[entry.id] ?? "").replace(/[^0-9]/g, "");
                                    const n = Number.parseInt(raw, 10);
                                    if (Number.isFinite(n) && n >= 1) {
                                      jumpEntryToRank(entry.id, n);
                                      setRankJumpInputs((p) => ({ ...p, [entry.id]: "" }));
                                    }
                                  }}
                                  className="inline-flex items-center gap-1"
                                >
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    draggable={false}
                                    onMouseDown={(ev) => ev.stopPropagation()}
                                    onPointerDown={(ev) => ev.stopPropagation()}
                                    value={rankJumpInputs[entry.id] ?? ""}
                                    onChange={(ev) => {
                                      const cleaned = ev.target.value.replace(/[^0-9]/g, "");
                                      setRankJumpInputs((p) => ({ ...p, [entry.id]: cleaned }));
                                    }}
                                    placeholder={`#${entry.rank}`}
                                    title="Rang exact + OK"
                                    className="w-12 rounded-lg border border-white/20 bg-black/70 px-1.5 py-0.5 text-[11px] tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                                  />
                                  <button
                                    type="submit"
                                    className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                                  >
                                    OK
                                  </button>
                                </form>
                              </div>
                              <select
                                value={entry.sagaId}
                                onChange={(ev) =>
                                  changeEntrySaga(entry.id, ev.target.value as PowerConsensusSagaId)
                                }
                                aria-label={`Changer la saga de ${entry.name}`}
                                className="max-w-[9.5rem] rounded-lg border border-white/20 bg-[#10121c] px-2 py-1 text-[11px] text-white focus:border-amber-400 focus:outline-none"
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
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const partner =
                                      visibleRoster.find((e) => e.id !== entry.id)?.id ?? entry.id;
                                    setComparePair({ leftId: entry.id, rightId: partner });
                                  }}
                                  title={`Comparer ${entry.name} en 1v1`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                                >
                                  <GitCompareArrows className="h-3 w-3" />
                                  1v1
                                </button>
                                <Link
                                  href={`/wiki/characters/${entry.wikiSlug}`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                                >
                                  Fiche Wiki
                                  <ArrowUpRight className="h-3 w-3" />
                                </Link>
                              </div>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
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

      {/* ── COMPARTIMENT HORS CLASSEMENT ("PAS ENCORE CLASSÉ") ── */}
      {unrankedRoster.length > 0 && (
        <div className="rounded-3xl border border-amber-400/35 bg-gradient-to-br from-amber-500/[0.08] via-black/60 to-slate-900/70 p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-amber-300 sm:text-base">
                <EyeOff className="h-4 w-4" />
                Hors classement — Pas encore classé ({unrankedRoster.length})
              </h3>
              <p className="mt-0.5 text-xs text-white/70">
                Ces personnages sont visibles ici à part sans compter dans la numérotation du
                classement (#1 à #{maxRank}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHidden((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
            >
              {showHidden ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showHidden ? "Replier" : `Afficher les ${unrankedRoster.length} fiches`}
            </button>
          </div>

          {showHidden && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {unrankedRoster.map((entry) => {
                const saga = sagaMap.get(entry.sagaId) ?? sagas[0];
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-black/55 p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <ConsensusPortrait entry={entry} saga={saga} size="row" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-amber-400/40 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                            Hors classement
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                          >
                            {saga.shortLabel}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-black text-white">{entry.name}</p>
                        <p className="truncate text-[11px] text-white/65">{entry.formLabel}</p>
                      </div>
                    </div>

                    {isAdmin && editMode && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <form
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            const raw = (rankJumpInputs[entry.id] ?? "").replace(/[^0-9]/g, "");
                            const n = Number.parseInt(raw, 10);
                            if (Number.isFinite(n) && n >= 1) {
                              jumpEntryToRank(entry.id, n);
                              setRankJumpInputs((p) => ({ ...p, [entry.id]: "" }));
                            }
                          }}
                          className="inline-flex items-center gap-1"
                        >
                          <input
                            type="text"
                            inputMode="numeric"
                            value={rankJumpInputs[entry.id] ?? ""}
                            onChange={(ev) => {
                              const cleaned = ev.target.value.replace(/[^0-9]/g, "");
                              setRankJumpInputs((p) => ({ ...p, [entry.id]: cleaned }));
                            }}
                            placeholder="Rang #"
                            className="w-16 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-xs tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                          >
                            Classer
                          </button>
                        </form>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDuelChallenger(entry)}
                            title="Placer automatiquement par duels A vs B"
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-black text-amber-200 hover:bg-amber-500/30"
                          >
                            <Swords className="h-3 w-3" />
                            Duel A vs B
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEntryHidden(entry.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <Eye className="h-3 w-3" />
                            Réintégrer
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── MODAL 1: EDIT ENTRY (ALL FIELDS) ── */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Modifier une entrée du classement"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10121c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">
                Modifier : {editingEntry.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                applyEntryEdit(editingEntry);
              }}
              className="mt-4 space-y-3.5 text-xs"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Nom du personnage</span>
                  <input
                    required
                    value={editingEntry.name}
                    onChange={(ev) =>
                      setEditingEntry({ ...editingEntry, name: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Forme / Version</span>
                  <input
                    value={editingEntry.formLabel}
                    onChange={(ev) =>
                      setEditingEntry({ ...editingEntry, formLabel: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Saga</span>
                  <select
                    value={editingEntry.sagaId}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        sagaId: ev.target.value as PowerConsensusSagaId,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {sagas.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Puissance officielle (optionnel)</span>
                  <input
                    value={editingEntry.officialPowerNote ?? ""}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        officialPowerNote: ev.target.value || undefined,
                      })
                    }
                    placeholder="ex. 150 000 000 (Daizenshuu 7)"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Palier de Puissance (Tier)</span>
                  <select
                    value={editingEntry.tierId ?? deriveDefaultTierId(editingEntry)}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        tierId: ev.target.value as PowerConsensusTierId,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {POWER_CONSENSUS_TIERS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2.5 self-end rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2.5 font-semibold text-emerald-200">
                  <input
                    type="checkbox"
                    checked={Boolean(editingEntry.tiedWithPrev)}
                    onChange={(ev) =>
                      setEditingEntry({ ...editingEntry, tiedWithPrev: ev.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-400"
                  />
                  <span>Ex-æquo (=) avec le rang au-dessus</span>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_5rem] sm:items-end">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">URL de l&apos;image (Wiki, Dokkan, Legends ou perso)</span>
                  <input
                    value={editingEntry.imageUrl ?? ""}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        imageUrl: ev.target.value || null,
                        imageOrigin: ev.target.value ? "custom" : editingEntry.imageOrigin,
                      })
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
                  />
                </label>
                <div className="h-14 w-14 overflow-hidden rounded-xl border border-white/15 bg-black/60">
                  {editingEntry.imageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={editingEntry.imageUrl}
                      alt="Aperçu"
                      className="h-full w-full object-cover object-top"
                    />
                  )}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">Justification canonique</span>
                <textarea
                  rows={3}
                  value={editingEntry.justification}
                  onChange={(ev) =>
                    setEditingEntry({ ...editingEntry, justification: ev.target.value })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Source</span>
                  <input
                    value={editingEntry.source}
                    onChange={(ev) =>
                      setEditingEntry({ ...editingEntry, source: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Slug Fiche Wiki</span>
                  <input
                    value={editingEntry.wikiSlug}
                    onChange={(ev) =>
                      setEditingEntry({ ...editingEntry, wikiSlug: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-4">
                {editingEntry.isCustom ? (
                  <button
                    type="button"
                    onClick={() => deleteCustomEntry(editingEntry.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 font-bold text-rose-200 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Supprimer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingEntry({ ...editingEntry, hidden: !editingEntry.hidden })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 font-semibold text-white/80 hover:border-amber-400"
                  >
                    {editingEntry.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {editingEntry.hidden ? "Réafficher" : "Masquer"}
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEntry(null)}
                    className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-white/75 hover:text-white"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 font-black text-black hover:brightness-110"
                  >
                    Appliquer
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: EDIT SAGA (TITLE, SUBTITLE, COLOR) ── */}
      {editingSaga && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Modifier une Saga"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#10121c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">
                Modifier la Saga : {editingSaga.shortLabel}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSaga(null)}
                className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                applySagaEdit(editingSaga);
              }}
              className="mt-4 space-y-3.5 text-xs"
            >
              <label className="block space-y-1">
                <span className="font-semibold text-white/80">Badge court</span>
                <input
                  required
                  value={editingSaga.shortLabel}
                  onChange={(ev) =>
                    setEditingSaga({ ...editingSaga, shortLabel: ev.target.value })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">Titre complet</span>
                <input
                  required
                  value={editingSaga.title}
                  onChange={(ev) =>
                    setEditingSaga({ ...editingSaga, title: ev.target.value })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">Sous-titre</span>
                <textarea
                  rows={2}
                  value={editingSaga.subtitle}
                  onChange={(ev) =>
                    setEditingSaga({ ...editingSaga, subtitle: ev.target.value })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <div className="space-y-2">
                <span className="font-semibold text-white/80">Couleur d&apos;accent</span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={editingSaga.accentHex}
                    onChange={(ev) =>
                      setEditingSaga({ ...editingSaga, accentHex: ev.target.value })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-white/20 bg-transparent"
                  />
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setEditingSaga({ ...editingSaga, accentHex: hex })}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        editingSaga.accentHex === hex ? "border-white scale-110" : "border-transparent"
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Choisir la couleur ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingSaga(null)}
                  className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-white/75 hover:text-white"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2 font-black text-black hover:brightness-110"
                >
                  Appliquer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 3: ADD CUSTOM ENTRY ── */}
      {addingCustom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Ajouter un personnage ou une forme au classement"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10121c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">
                Ajouter un personnage / une forme au Consensus
              </h3>
              <button
                type="button"
                onClick={() => setAddingCustom(false)}
                className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomEntry} className="mt-4 space-y-3.5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Nom *</span>
                  <input
                    required
                    value={newEntryForm.name}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, name: ev.target.value })
                    }
                    placeholder="ex. Son Goku Super Saiyan God"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Forme / Version</span>
                  <input
                    value={newEntryForm.formLabel}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, formLabel: ev.target.value })
                    }
                    placeholder="ex. Battle of Gods · Rituel"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Saga</span>
                  <select
                    value={newEntryForm.sagaId}
                    onChange={(ev) =>
                      setNewEntryForm({
                        ...newEntryForm,
                        sagaId: ev.target.value as PowerConsensusSagaId,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  >
                    {sagas.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Puissance officielle (optionnel)</span>
                  <input
                    value={newEntryForm.officialPowerNote}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, officialPowerNote: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">URL d&apos;image</span>
                <input
                  value={newEntryForm.imageUrl}
                  onChange={(ev) =>
                    setNewEntryForm({ ...newEntryForm, imageUrl: ev.target.value })
                  }
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">Justification</span>
                <textarea
                  rows={3}
                  value={newEntryForm.justification}
                  onChange={(ev) =>
                    setNewEntryForm({ ...newEntryForm, justification: ev.target.value })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Source</span>
                  <input
                    value={newEntryForm.source}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, source: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">Slug Fiche Wiki</span>
                  <input
                    value={newEntryForm.wikiSlug}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, wikiSlug: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setAddingCustom(false)}
                  className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-white/75 hover:text-white"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-fuchsia-400 to-cyan-400 px-4 py-2 font-black text-black hover:brightness-110"
                >
                  Ajouter au classement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── MODAL 4: BINARY DUEL SORTER (A vs B) ── */}
      {duelChallenger && (
        <DuelSorterModal
          challenger={duelChallenger}
          rankedPool={visibleRoster}
          sagaMap={sagaMap}
          onPlace={handleDuelPlace}
          onClose={() => setDuelChallenger(null)}
        />
      )}

      {/* ── MODAL 5: SIDE-BY-SIDE 1V1 COMPARATOR ── */}
      {comparePair && (
        <CompareModal
          entries={entries}
          sagaMap={sagaMap}
          links={scalingLinks}
          initialLeftId={comparePair.leftId}
          initialRightId={comparePair.rightId}
          onClose={() => setComparePair(null)}
        />
      )}
    </section>
  );
}
