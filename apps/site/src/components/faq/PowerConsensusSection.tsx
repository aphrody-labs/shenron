// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ClientGatedWrap } from "@/components/GatedClientLink";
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
  Download,
  Equal,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Flame,
  GitCompareArrows,
  GripVertical,
  History,
  Inbox,
  Info,
  LayoutGrid,
  Layers,
  ListOrdered,
  MessageSquarePlus,
  MonitorPlay,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Swords,
  Table2,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Trophy,
  Undo2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { ImageCropDialog } from "@/components/admin/ImageCropDialog";
import { assetUrl } from "@/lib/assets";
import { ADMIN_IMAGE_ACCEPT } from "@/lib/admin-image-upload";
import type {
  PowerConsensusCustomEntry,
  PowerConsensusEntryOverride,
  PowerConsensusFeatTag,
  PowerConsensusSagaId,
  PowerConsensusSagaMeta,
  PowerConsensusSagaMetaOverride,
  PowerConsensusSavedConfig,
  PowerConsensusScalingLink,
  PowerConsensusSnapshot,
  PowerConsensusTierId,
  PwsSpeedTier,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import {
  applyDenseTiedRanks,
  DEFAULT_POWER_SCALING_LINKS,
  deriveDefaultFeats,
  deriveDefaultTierId,
  detectScalingContradictions,
  getTierMeta,
  POWER_CONSENSUS_FEAT_CATEGORIES,
  POWER_CONSENSUS_FEATS,
  POWER_GAP_CONFIDENCE_OPTIONS,
  POWER_GAP_PRESETS,
  POWER_GAP_WEAKER_PRESETS,
  PWS_MAJOR_TIER_GROUPS,
  PWS_SPEED_TIERS,
  PWS_TIERING_SYSTEM,
  computeConfidenceBounds,
  formatIntuitiveGapBadge,
  formatPowerGapRatio,
  getGapConfidenceMeta,
  hasOfficialNumericBp,
  parsePowerGapInput,
  parsePowerGapInputWithDirection,
  runPwsConsistencyAudit,
  type PowerGapConfidence,
  type PowerGapDirection,
  type PwsMajorTierGroup,
  type ScalingContradiction,
} from "@/lib/power-consensus-shared";
import {
  CompareModal,
  DuelSorterModal,
  ScalingChainsPanel,
} from "@/components/faq/PowerConsensusStudioTools";
import {
  AuditModal,
  CharacterProgressionModal,
  exportTop10Png,
  GlobalCurveModal,
  SnapshotsModal,
  TieringGuideModal,
} from "@/components/faq/PowerConsensusAdvancedPanels";
import { ProposalFormModal, ProposalsInboxModal } from "@/components/faq/PowerConsensusProposals";
import type { PwsChangeProposal } from "@/lib/pws-proposals-types";

type SagaFilter = "ALL" | PowerConsensusSagaId;
type TierFilter = "ALL" | PwsMajorTierGroup | PowerConsensusTierId;
type FeatFilter = "ALL" | PowerConsensusFeatTag;
type DisplayMode = "general_list" | "by_saga" | "compact_table" | "tier_list";
type ScopeFilter =
  | "all"
  | "curated"
  | "variants"
  | "official_bp"
  | "tied"
  | "hot_debates"
  | "needs_review";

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
        className="inline-flex h-9 min-w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-amber-400/40"
      >
        {label}
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
        className="inline-flex h-9 min-w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-200 via-sky-300 to-indigo-300 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-cyan-400/35"
      >
        {label}
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
        className="inline-flex h-9 min-w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-300 via-amber-400 to-rose-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-orange-400/35"
      >
        {label}
      </span>
    );
  }
  return (
    <span
      title={isTied ? `Rang #${rank} (Ex-æquo)` : `Rang #${rank}`}
      className={`inline-flex h-9 min-w-11 items-center justify-center rounded-xl border px-2 text-xs font-black tabular-nums ${
        isTied
          ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
          : "border-white/20 bg-white/[0.08] text-white"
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
      ? "h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem] rounded-xl shadow-lg shadow-black/50"
      : "h-20 w-20 sm:h-24 sm:w-24 rounded-xl shadow-lg shadow-black/50";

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
  const tUi = useTranslations("uiInline");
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
  const [snapshots, setSnapshots] = useState<PowerConsensusSnapshot[]>(
    initialSavedConfig?.snapshots ?? [],
  );

  const [displayMode, setDisplayMode] = useState<DisplayMode>("general_list");
  const [tierFilter, setTierFilter] = useState<TierFilter>("ALL");
  const [featFilter, setFeatFilter] = useState<FeatFilter>("ALL");
  const [charFilter, setCharFilter] = useState<string>("ALL");
  const [activeSaga, setActiveSaga] = useState<SagaFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [search, setSearch] = useState("");
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);
  const [showMethod, setShowMethod] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);

  // Studio tools: Duel Sorter, 1v1 Comparator, Audit, Snapshots, Progression, Tiering Guide, Batch & Undo/Redo
  const [duelChallenger, setDuelChallenger] = useState<ResolvedPowerConsensusEntry | null>(null);
  const [comparePair, setComparePair] = useState<{ leftId: string; rightId: string } | null>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showSnapshotsModal, setShowSnapshotsModal] = useState(false);
  const [showGlobalCurveModal, setShowGlobalCurveModal] = useState(false);
  const [showTieringGuideModal, setShowTieringGuideModal] = useState(false);
  const [proposingEntry, setProposingEntry] = useState<ResolvedPowerConsensusEntry | null>(null);
  const [showProposalsInbox, setShowProposalsInbox] = useState(false);
  const [adminProposals, setAdminProposals] = useState<PwsChangeProposal[]>([]);
  const [pendingProposalsCount, setPendingProposalsCount] = useState(0);
  const [progressionSlug, setProgressionSlug] = useState<string | null>(null);
  const [focusedEntryId, setFocusedEntryId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchRankInput, setBatchRankInput] = useState("");
  const [batchTieLabel, setBatchTieLabel] = useState("");
  const [historyPast, setHistoryPast] = useState<StudioSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioSnapshot[]>([]);

  // Community Agree / Debate votes (#16)
  const [votesMap, setVotesMap] = useState<
    Record<string, { agree: number; debate: number; mine?: "agree" | "debate" }>
  >({});
  const [voteAuthenticated, setVoteAuthenticated] = useState(false);

  // Progressive rendering state
  const [listLimit, setListLimit] = useState(INITIAL_LIST_PAGE);
  const [expandedSagas, setExpandedSagas] = useState<Record<string, boolean>>({});

  // Admin editing state
  const [editMode, setEditMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [rankJumpInputs, setRankJumpInputs] = useState<Record<string, string>>({});
  const [gapCustomInputs, setGapCustomInputs] = useState<Record<string, string>>({});
  const [gapTargetQuery, setGapTargetQuery] = useState("");

  // Drag & Drop state
  const [dragEntryId, setDragEntryId] = useState<string | null>(null);
  const [dragOverEntryId, setDragOverEntryId] = useState<string | null>(null);
  const [dragSagaId, setDragSagaId] = useState<PowerConsensusSagaId | null>(null);
  const [dragOverSagaId, setDragOverSagaId] = useState<PowerConsensusSagaId | null>(null);

  // Modals: Edit Entry, Edit Saga, Add Custom Entry
  const [editingEntry, setEditingEntry] = useState<ResolvedPowerConsensusEntry | null>(null);
  const [featSearch, setFeatSearch] = useState("");
  const [editingSaga, setEditingSaga] = useState<PowerConsensusSagaMeta | null>(null);
  const [addingCustom, setAddingCustom] = useState(false);
  const [cropRequest, setCropRequest] = useState<{
    file: File;
    target: "edit" | "new";
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadImageError, setUploadImageError] = useState<string | null>(null);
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
    source: "Classement PWS DBFR",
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
  const auditIssues = useMemo(() => runPwsConsistencyAudit(entries), [entries]);
  const characterChoices = useMemo(() => {
    const counts = new Map<string, { slug: string; name: string; count: number }>();
    for (const e of visibleRoster) {
      const cur = counts.get(e.wikiSlug);
      if (cur) cur.count += 1;
      else counts.set(e.wikiSlug, { slug: e.wikiSlug, name: e.name.split(" (")[0]!, count: 1 });
    }
    return [...counts.values()].filter((c) => c.count >= 2).sort((a, b) => b.count - a.count);
  }, [visibleRoster]);
  const reviewCount = useMemo(
    () => visibleRoster.filter((e) => e.needsReview).length,
    [visibleRoster],
  );
  const bpCount = useMemo(
    () => visibleRoster.filter((e) => Boolean(e.officialPowerNote)).length,
    [visibleRoster],
  );
  const curatedCount = useMemo(
    () => visibleRoster.filter((e) => e.curated).length,
    [visibleRoster],
  );
  const variantCount = useMemo(
    () => visibleRoster.filter((e) => e.isVariant).length,
    [visibleRoster],
  );
  const wikiCount = useMemo(
    () => visibleRoster.filter((e) => e.imageOrigin === "wiki").length,
    [visibleRoster],
  );
  // Map each active entry to the active character immediately below it so gap badges show real names
  const nextBelowById = useMemo(() => {
    const map = new Map<string, ResolvedPowerConsensusEntry>();
    for (let i = 0; i < visibleRoster.length - 1; i++) {
      map.set(visibleRoster[i]!.id, visibleRoster[i + 1]!);
    }
    return map;
  }, [visibleRoster]);

  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const resolveGapTarget = useCallback(
    (entry: ResolvedPowerConsensusEntry): ResolvedPowerConsensusEntry | undefined => {
      if (entry.gapTargetId) {
        return entryById.get(entry.gapTargetId);
      }
      return nextBelowById.get(entry.id);
    },
    [entryById, nextBelowById],
  );

  const resolveGapTargetLabel = useCallback(
    (entry: ResolvedPowerConsensusEntry): string | undefined => {
      const target = resolveGapTarget(entry);
      if (!target) return undefined;
      if (entry.gapTargetId && target.formLabel) {
        return `${target.name} (${target.formLabel})`;
      }
      return target.name;
    },
    [resolveGapTarget],
  );

  // Sync URL ?vs=id1,id2 or ?char=slug on mount & load community votes
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const vs = params.get("vs");
      if (vs) {
        const parts = vs
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length >= 2) {
          setComparePair({ leftId: parts[0]!, rightId: parts[1]! });
        }
      }
      const ch = params.get("char");
      if (ch) {
        setCharFilter(ch.trim());
        setDisplayMode("general_list");
      }
    }
    fetch("/api/pws/vote")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            ok?: boolean;
            authenticated?: boolean;
            votes?: Record<string, { agree: number; debate: number; mine?: "agree" | "debate" }>;
          } | null,
        ) => {
          if (d?.ok && d.votes) {
            setVotesMap(d.votes);
            setVoteAuthenticated(Boolean(d.authenticated));
          }
        },
      )
      .catch(() => {});
    if (isAdmin) {
      fetch("/api/pws/proposals")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { ok?: boolean; items?: PwsChangeProposal[]; pendingCount?: number } | null) => {
          if (d?.ok && Array.isArray(d.items)) {
            setAdminProposals(d.items);
            setPendingProposalsCount(
              d.pendingCount ?? d.items.filter((x) => x.status === "pending").length,
            );
          }
        })
        .catch(() => {});
    }
  }, [isAdmin]);

  async function refreshAdminProposals() {
    if (!isAdmin) return;
    const res = await fetch("/api/pws/proposals").catch(() => null);
    if (!res?.ok) return;
    const d = (await res.json().catch(() => null)) as {
      ok?: boolean;
      items?: PwsChangeProposal[];
      pendingCount?: number;
    } | null;
    if (d?.ok && Array.isArray(d.items)) {
      setAdminProposals(d.items);
      setPendingProposalsCount(
        d.pendingCount ?? d.items.filter((x) => x.status === "pending").length,
      );
    }
  }

  async function handleProposalStatusAction(id: string, action: "reject" | "delete") {
    const res = await fetch("/api/pws/proposals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const d = (await res.json().catch(() => null)) as {
      ok?: boolean;
      items?: PwsChangeProposal[];
      pendingCount?: number;
    } | null;
    if (d?.ok && Array.isArray(d.items)) {
      setAdminProposals(d.items);
      setPendingProposalsCount(
        d.pendingCount ?? d.items.filter((x) => x.status === "pending").length,
      );
    }
  }

  async function handleApplyAndApproveProposal(prop: PwsChangeProposal) {
    const target = entries.find((e) => e.id === prop.entryId);
    if (target) {
      pushUndoSnapshot();
      const c = prop.changes;
      const updatedEntry: ResolvedPowerConsensusEntry = {
        ...target,
        ...(c.name ? { name: c.name } : {}),
        ...(c.formLabel ? { formLabel: c.formLabel } : {}),
        ...(c.sagaId ? { sagaId: c.sagaId } : {}),
        ...(c.tierId ? { tierId: c.tierId } : {}),
        ...(c.speedTier ? { speedTier: c.speedTier } : {}),
        ...(c.officialPowerNote !== undefined
          ? { officialPowerNote: c.officialPowerNote || undefined }
          : {}),
        ...(c.gapOverNext !== undefined ? { gapOverNext: c.gapOverNext } : {}),
        ...(c.gapTargetId !== undefined ? { gapTargetId: c.gapTargetId || undefined } : {}),
        ...(c.gapDirection !== undefined ? { gapDirection: c.gapDirection } : {}),
        ...(c.gapConfidence !== undefined ? { gapConfidence: c.gapConfidence } : {}),
        ...(c.gapNote !== undefined ? { gapNote: c.gapNote || undefined } : {}),
        ...(c.justification ? { justification: c.justification } : {}),
        ...(c.source ? { source: c.source } : {}),
        ...(c.feats ? { feats: c.feats } : {}),
        ...(c.tiedWithPrev !== undefined ? { tiedWithPrev: c.tiedWithPrev } : {}),
      };

      setEntries((prev) => {
        let next = prev.map((e) => (e.id === target.id ? updatedEntry : e));
        if (c.proposedRank && c.proposedRank >= 1) {
          const ranked = next.filter((e) => !e.hidden && e.id !== target.id);
          const unranked = next.filter((e) => e.hidden && e.id !== target.id);
          const idx = Math.max(0, Math.min(ranked.length, c.proposedRank - 1));
          ranked.splice(idx, 0, { ...updatedEntry, hidden: false });
          next = [...ranked, ...unranked];
        }
        return withSequentialRanks(next);
      });

      if (c.sagaId) {
        setSagaOverrides((prev) => ({ ...prev, [target.id]: c.sagaId! }));
      }
      setEntryOverrides((prev) => ({
        ...prev,
        [target.id]: {
          ...prev[target.id],
          ...(c.name ? { name: c.name } : {}),
          ...(c.formLabel ? { formLabel: c.formLabel } : {}),
          ...(c.sagaId ? { sagaId: c.sagaId } : {}),
          ...(c.tierId ? { tierId: c.tierId } : {}),
          ...(c.speedTier ? { speedTier: c.speedTier } : {}),
          ...(c.officialPowerNote !== undefined ? { officialPowerNote: c.officialPowerNote } : {}),
          ...(c.gapOverNext !== undefined ? { gapOverNext: c.gapOverNext } : {}),
          ...(c.gapTargetId !== undefined ? { gapTargetId: c.gapTargetId } : {}),
          ...(c.gapDirection !== undefined ? { gapDirection: c.gapDirection } : {}),
          ...(c.gapConfidence !== undefined ? { gapConfidence: c.gapConfidence } : {}),
          ...(c.gapNote !== undefined ? { gapNote: c.gapNote } : {}),
          ...(c.justification ? { justification: c.justification } : {}),
          ...(c.source ? { source: c.source } : {}),
          ...(c.feats ? { feats: c.feats } : {}),
          ...(c.tiedWithPrev !== undefined ? { tiedWithPrev: c.tiedWithPrev } : {}),
        },
      }));
      setDirty(true);
      setEditMode(true);
    }

    const res = await fetch("/api/pws/proposals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prop.id, action: "approve" }),
    });
    const d = (await res.json().catch(() => null)) as {
      ok?: boolean;
      items?: PwsChangeProposal[];
      pendingCount?: number;
    } | null;
    if (d?.ok && Array.isArray(d.items)) {
      setAdminProposals(d.items);
      setPendingProposalsCount(
        d.pendingCount ?? d.items.filter((x) => x.status === "pending").length,
      );
    }
    setSaveNotice({
      ok: true,
      text: `Proposition de ${prop.authorName} appliquée sur « ${prop.entryName} » (images temporaires purgées). Clique sur Enregistrer pour publier !`,
    });
  }

  function handleUseProposalImageAsPortrait(entryId: string, siteUrl: string) {
    pushUndoSnapshot();
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId ? { ...e, imageUrl: siteUrl, imageOrigin: "custom" as const } : e,
      ),
    );
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: { ...prev[entryId], imageUrl: siteUrl },
    }));
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: "Image enregistrée sur le site et appliquée comme portrait ! Clique sur Enregistrer pour publier.",
    });
  }

  async function handleCommunityVote(entryId: string, vote: "agree" | "debate") {
    if (!voteAuthenticated) {
      setSaveNotice({
        ok: false,
        text: "Connecte-toi à ton compte Dragon Ball FR pour voter D'accord / Débat sur un placement.",
      });
      return;
    }
    try {
      const res = await fetch("/api/pws/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId, vote }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        votes?: Record<string, { agree: number; debate: number; mine?: "agree" | "debate" }>;
        error?: string;
      } | null;
      if (data?.ok && data.votes) {
        setVotesMap(data.votes);
      } else if (data?.error) {
        setSaveNotice({ ok: false, text: data.error });
      }
    } catch {
      // silent network failure
    }
  }

  function handleSaveSnapshot(label: string) {
    const snap: PowerConsensusSnapshot = {
      id: `snap-${Date.now().toString(36)}`,
      label,
      createdAt: new Date().toISOString(),
      generalOrder: entries.map((e) => e.id),
      tiedEntryIds: entries.filter((e) => e.tiedWithPrev).map((e) => e.id),
      entryCount: visibleRoster.length,
    };
    setSnapshots((prev) => [snap, ...prev].slice(0, 15));
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: `Snapshot « ${label} » créé ! Clique sur Enregistrer pour le conserver en base.`,
    });
  }

  function handleRestoreSnapshot(snap: PowerConsensusSnapshot) {
    pushUndoSnapshot();
    const orderMap = new Map(snap.generalOrder.map((id, idx) => [id, idx]));
    const tiedSet = new Set(snap.tiedEntryIds);
    setEntries((prev) => {
      const ordered = [...prev].sort((a, b) => {
        const ia = orderMap.get(a.id) ?? 99999;
        const ib = orderMap.get(b.id) ?? 99999;
        return ia - ib;
      });
      return withSequentialRanks(
        ordered.map((e) => ({ ...e, tiedWithPrev: e.hidden ? false : tiedSet.has(e.id) })),
      );
    });
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: `Snapshot « ${snap.label} » restauré ! Vérifie puis clique sur Enregistrer.`,
    });
  }

  function handleDeleteSnapshot(snapId: string) {
    setSnapshots((prev) => prev.filter((s) => s.id !== snapId));
    setDirty(true);
  }

  function handleImportJson(order: string[], tiedIds: string[]) {
    handleRestoreSnapshot({
      id: "import",
      label: "Import JSON",
      createdAt: new Date().toISOString(),
      generalOrder: order,
      tiedEntryIds: tiedIds,
      entryCount: order.length,
    });
  }

  function toggleEntryNeedsReview(entryId: string) {
    pushUndoSnapshot();
    const cur = entries.find((e) => e.id === entryId);
    const nextVal = !(cur?.needsReview ?? false);
    setEntries((prev) => prev.map((e) => (e.id === entryId ? { ...e, needsReview: nextVal } : e)));
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: { ...prev[entryId], needsReview: nextVal },
    }));
    setDirty(true);
  }

  function setEntryGapOverNext(
    entryId: string,
    ratio: number | undefined,
    note?: string,
    direction?: PowerGapDirection,
  ) {
    pushUndoSnapshot();
    const cleanRatio =
      typeof ratio === "number" && Number.isFinite(ratio) && ratio >= 1
        ? Math.min(1e9, Math.round(ratio * 1000) / 1000)
        : undefined;
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== entryId) return e;
        const bounds =
          cleanRatio && e.gapConfidence
            ? computeConfidenceBounds(cleanRatio, e.gapConfidence)
            : { gapMin: undefined, gapMax: undefined };
        return {
          ...e,
          gapOverNext: cleanRatio,
          ...(direction !== undefined ? { gapDirection: direction } : {}),
          ...(cleanRatio && e.gapConfidence ? bounds : {}),
          ...(note !== undefined ? { gapNote: note || undefined } : {}),
        };
      }),
    );
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: {
        ...prev[entryId],
        gapOverNext: cleanRatio,
        ...(direction !== undefined ? { gapDirection: direction } : {}),
        ...(note !== undefined ? { gapNote: note } : {}),
      },
    }));
    setDirty(true);
  }

  function setEntryGapConfidence(entryId: string, confidence: PowerGapConfidence | undefined) {
    pushUndoSnapshot();
    const current = entries.find((e) => e.id === entryId);
    const bounds =
      current?.gapOverNext && confidence
        ? computeConfidenceBounds(current.gapOverNext, confidence)
        : { gapMin: undefined, gapMax: undefined };
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              gapConfidence: confidence,
              gapMin: bounds.gapMin,
              gapMax: bounds.gapMax,
            }
          : e,
      ),
    );
    setEntryOverrides((prev) => ({
      ...prev,
      [entryId]: {
        ...prev[entryId],
        gapConfidence: confidence,
        gapMin: bounds.gapMin,
        gapMax: bounds.gapMax,
      },
    }));
    setDirty(true);
  }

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
      } else if (focusedEntryId && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        if (ev.key === "ArrowUp") {
          ev.preventDefault();
          moveEntry(focusedEntryId, -1);
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          moveEntry(focusedEntryId, 1);
        } else if (ev.key.toLowerCase() === "e") {
          ev.preventDefault();
          toggleEntryTied(focusedEntryId);
        } else if (ev.key.toLowerCase() === "h") {
          ev.preventDefault();
          toggleEntryHidden(focusedEntryId);
        } else if (ev.key.toLowerCase() === "d") {
          ev.preventDefault();
          const targetEntry = entries.find((e) => e.id === focusedEntryId);
          if (targetEntry) setDuelChallenger(targetEntry);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, editMode, handleUndo, handleRedo, focusedEntryId, entries]);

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
    const groupName = batchTieLabel.trim() || undefined;
    setEntries((prev) => {
      const ranked = prev.filter((e) => !e.hidden);
      const unranked = prev.filter((e) => e.hidden);
      const anchorIdx = ranked.findIndex((e) => e.id === firstId);
      if (anchorIdx < 0) return prev;
      const withoutFollowers = ranked.filter((e) => !followerIds.has(e.id));
      const newAnchorIdx = withoutFollowers.findIndex((e) => e.id === firstId);
      if (groupName && withoutFollowers[newAnchorIdx]) {
        withoutFollowers[newAnchorIdx] = {
          ...withoutFollowers[newAnchorIdx]!,
          tieGroupLabel: groupName,
        };
      }
      const followers = chosen.slice(1).map((e) => ({
        ...e,
        tiedWithPrev: true,
        ...(groupName ? { tieGroupLabel: groupName } : {}),
      }));
      withoutFollowers.splice(newAnchorIdx + 1, 0, ...followers);
      return withSequentialRanks([...withoutFollowers, ...unranked]);
    });
    setEntryOverrides((prev) => {
      const next = { ...prev };
      if (groupName) {
        next[firstId] = { ...next[firstId], tieGroupLabel: groupName };
      }
      for (const fid of followerIds) {
        next[fid] = {
          ...next[fid],
          tiedWithPrev: true,
          ...(groupName ? { tieGroupLabel: groupName } : {}),
        };
      }
      return next;
    });
    setSelectedIds(new Set());
    setBatchTieLabel("");
    setDirty(true);
    setSaveNotice({
      ok: true,
      text: `${chosen.length} personnages groupés ex-æquo (=)${groupName ? ` sous « ${groupName} »` : ""} !`,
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
    setEntries((prev) => prev.map((e) => (ids.has(e.id) ? { ...e, sagaId: newSagaId } : e)));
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
      const moving = prev.filter((e) => ids.has(e.id)).map((e) => ({ ...e, hidden: false }));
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
    const orderedForPower = sagas[0]?.id === "db-classique" ? [...sagas].reverse() : sagas;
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
    setEntries((prev) => prev.map((e) => (e.id === entryId ? { ...e, sagaId: newSagaId } : e)));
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
    setEntries((prev) => withSequentialRanks(prev.map((e) => (e.id === updated.id ? updated : e))));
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
        tieGroupLabel: updated.tieGroupLabel ?? "",
        tierId: updated.tierId,
        speedTier: updated.speedTier,
        feats: updated.feats,
        reviewNote: updated.reviewNote ?? "",
        needsReview: updated.needsReview ?? false,
        faqSlug: updated.faqSlug ?? "",
        gapOverNext: hasOfficialNumericBp(updated.officialPowerNote)
          ? undefined
          : updated.gapOverNext,
        gapTargetId: hasOfficialNumericBp(updated.officialPowerNote)
          ? undefined
          : updated.gapTargetId,
        gapDirection: hasOfficialNumericBp(updated.officialPowerNote)
          ? undefined
          : updated.gapDirection,
        gapConfidence: hasOfficialNumericBp(updated.officialPowerNote)
          ? undefined
          : updated.gapConfidence,
        gapMin: hasOfficialNumericBp(updated.officialPowerNote) ? undefined : updated.gapMin,
        gapMax: hasOfficialNumericBp(updated.officialPowerNote) ? undefined : updated.gapMax,
        gapNote: hasOfficialNumericBp(updated.officialPowerNote) ? "" : (updated.gapNote ?? ""),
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

  async function handleCroppedImageUpload(cropped: File, target: "edit" | "new") {
    setCropRequest(null);
    setUploadingImage(true);
    setUploadImageError(null);
    try {
      const form = new FormData();
      form.append("file", cropped, cropped.name);
      form.append("subdir", "pws");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        setUploadImageError(
          data.error === "forbidden"
            ? "Session admin requise pour envoyer une image."
            : "Impossible d'envoyer l'image rognée. Réessaie.",
        );
        return;
      }
      const resolvedUrl = assetUrl(data.path) ?? data.path;
      if (target === "edit") {
        setEditingEntry((prev) =>
          prev ? { ...prev, imageUrl: resolvedUrl, imageOrigin: "custom" } : prev,
        );
      } else {
        setNewEntryForm((prev) => ({ ...prev, imageUrl: resolvedUrl }));
      }
    } catch {
      setUploadImageError("Erreur réseau lors de l'envoi de l'image.");
    } finally {
      setUploadingImage(false);
    }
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
      justification: newEntryForm.justification.trim() || "Entrée ajoutée au classement PWS DBFR.",
      source: newEntryForm.source.trim() || "Classement PWS DBFR",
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
      source: "Classement PWS DBFR",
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
          snapshots,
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
        text: "Classement enregistré ! Tous les visiteurs voient désormais ton classement officiel.",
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

  const visibleSagas = sagas;

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleRoster.filter((entry) => {
      if (activeSaga !== "ALL" && entry.sagaId !== activeSaga) return false;
      if (charFilter !== "ALL" && entry.wikiSlug !== charFilter) return false;
      if (tierFilter !== "ALL") {
        const effectiveTier = entry.tierId ?? deriveDefaultTierId(entry);
        const meta = getTierMeta(effectiveTier);
        if (effectiveTier !== tierFilter && meta.group !== tierFilter) return false;
      }
      if (featFilter !== "ALL") {
        const effectiveFeats = entry.feats ?? deriveDefaultFeats(entry);
        if (!effectiveFeats.includes(featFilter)) return false;
      }
      if (scopeFilter === "curated" && !entry.curated) return false;
      if (scopeFilter === "variants" && !entry.isVariant) return false;
      if (scopeFilter === "official_bp" && !entry.officialPowerNote) return false;
      if (scopeFilter === "tied" && (rankCounts.get(entry.rank) ?? 0) <= 1) return false;
      if (scopeFilter === "hot_debates" && (votesMap[entry.id]?.debate ?? 0) === 0) return false;
      if (scopeFilter === "needs_review" && !entry.needsReview) return false;
      if (!q) return true;
      const saga = sagaMap.get(entry.sagaId);
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.formLabel.toLowerCase().includes(q) ||
        entry.justification.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        (entry.tierId?.toLowerCase().includes(q) ?? false) ||
        (saga?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    visibleRoster,
    activeSaga,
    charFilter,
    tierFilter,
    featFilter,
    scopeFilter,
    rankCounts,
    votesMap,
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

  const groupedByTier = useMemo(() => {
    return PWS_MAJOR_TIER_GROUPS.map((tier) => ({
      tier,
      items: filteredEntries.filter((e) => {
        const code = e.tierId ?? deriveDefaultTierId(e);
        return getTierMeta(code).group === tier.id;
      }),
    })).filter((g) => g.items.length > 0);
  }, [filteredEntries]);

  const activeAdvancedFilterCount =
    (tierFilter !== "ALL" ? 1 : 0) +
    (featFilter !== "ALL" ? 1 : 0) +
    (charFilter !== "ALL" ? 1 : 0) +
    (scopeFilter !== "all" ? 1 : 0);

  const isSearchingOrFiltered =
    Boolean(search.trim()) || activeSaga !== "ALL" || activeAdvancedFilterCount > 0;

  return (
    <section id="power-consensus" aria-labelledby="power-consensus-heading" className="space-y-3.5">
      {/* Compact Editorial PWS Header */}
      <div className="pws-hero-panel rounded-2xl border border-amber-400/30 p-4 sm:p-5">
        <div className="relative z-10 flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-gradient-to-r from-amber-400/25 to-orange-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200">
                <Trophy className="h-3 w-3 text-amber-300" />
                {tUi("classement_officiel_dbfr_p_1jyknk1")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                <ShieldCheck className="h-3 w-3" />
                {visibleRoster.length} {tUi("classes_jv7p8vy")} {sagas.length}{" "}
                {tUi("sagas_1qus74d")} {bpCount} {tUi("bp_officiels_c2965ly")}
              </span>
            </div>

            <h1
              id="power-consensus-heading"
              className="text-[clamp(1.35rem,1rem+1.6vw,2.1rem)] font-[900] leading-tight tracking-tight text-white"
            >
              {tUi("classement_de_puissance_2iqjnaq")}{" "}
              <span className="bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                Dragon Ball
              </span>
            </h1>

            <p className="text-xs leading-relaxed text-slate-200">
              {tUi("classement_general_unifie__237eh5k")}{" "}
              <strong className="text-amber-200">{tUi("0_11_c_10rbrzw")}</strong>
              {tUi("vitesse_cosmologie_dragon__3ldcfp7")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void refreshAdminProposals();
                    setShowProposalsInbox(true);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                    pendingProposalsCount > 0
                      ? "border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-100 shadow-md shadow-fuchsia-500/25 hover:bg-fuchsia-500/35"
                      : "border-white/15 bg-white/[0.06] text-white/80 hover:border-fuchsia-400/50 hover:text-fuchsia-200"
                  }`}
                >
                  <Inbox className="h-3.5 w-3.5" />
                  {tUi("propositions_3vdcswr")}
                  {pendingProposalsCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditMode((v) => !v);
                    setSaveNotice(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                    editMode
                      ? "border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                      : "border-emerald-400/50 bg-gradient-to-r from-emerald-400 to-cyan-400 text-black shadow-md shadow-emerald-500/20 hover:brightness-110"
                  }`}
                >
                  {editMode ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                  {editMode ? tUi("quitter_admin_1dflccf") : tUi("atelier_admin_38sg3lc")}
                </button>
              </>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const first = visibleRoster[0] ?? entries[0];
                  if (first) setProposingEntry(first);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/55 bg-gradient-to-r from-fuchsia-500/25 to-amber-500/20 px-2.5 py-1.5 text-[11px] font-black text-white transition hover:brightness-120"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-amber-300" />
                {tUi("proposer_une_modif_3vn1qbc")}
              </button>
              <button
                type="button"
                onClick={() => setShowTieringGuideModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-black text-amber-100 transition hover:bg-amber-500/30"
              >
                <Scale className="h-3.5 w-3.5" />
                {tUi("tiering_cosmologie_1gafiul")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = visibleRoster[0]?.id ?? entries[0]?.id ?? "";
                  const second = visibleRoster[1]?.id ?? entries[1]?.id ?? first;
                  if (first) setComparePair({ leftId: first, rightId: second });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                {tUi("comparer_1v1_9fsjfd2")}
              </button>
              <button
                type="button"
                onClick={() => setProgressionSlug(characterChoices[0]?.slug ?? "son-goku")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/15 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                {tUi("courbe_perso_2n5qh0z")}
              </button>
              <button
                type="button"
                onClick={() => setShowGlobalCurveModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/45 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-bold text-violet-200 transition hover:bg-violet-500/25"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                {tUi("courbe_saga_top_23birhy")}
              </button>
              <button
                type="button"
                onClick={() => exportTop10Png(entries, sagaMap)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-bold text-white/85 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                <Download className="h-3.5 w-3.5" />
                {tUi("top_10_png_1q38b4t")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPresentationMode((v) => !v);
                  if (!presentationMode) setEditMode(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  presentationMode
                    ? "border-emerald-400 bg-emerald-400 text-black"
                    : "border-white/15 bg-white/[0.05] text-white/80 hover:border-white/35 hover:text-white"
                }`}
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                {presentationMode ? tUi("quitter_live_2o4ychh") : tUi("live_279zgow")}
              </button>
              <Link
                href="/faq"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-bold text-white/75 transition hover:border-fuchsia-400/50 hover:text-fuchsia-200"
              >
                {tUi("faq_2vbzcma")}
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* Compact Telemetry Strip */}
        <div className="relative z-10 mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5 sm:grid-cols-4">
          <div className="flex items-baseline justify-between rounded-lg border border-amber-400/20 bg-black/40 px-2.5 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/75">
              {tUi("classes_1e7rm9p")}
            </span>
            <span className="text-sm font-black tabular-nums text-white">
              {visibleRoster.length}
            </span>
          </div>
          <div className="flex items-baseline justify-between rounded-lg border border-cyan-400/20 bg-black/40 px-2.5 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-200/75">
              {tUi("sources_3547kkr")}
            </span>
            <span className="text-sm font-black tabular-nums text-cyan-300">{curatedCount}</span>
          </div>
          <div className="flex items-baseline justify-between rounded-lg border border-fuchsia-400/20 bg-black/40 px-2.5 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-fuchsia-200/75">
              {tUi("versions_3qcbuni")}
            </span>
            <span className="text-sm font-black tabular-nums text-fuchsia-300">{variantCount}</span>
          </div>
          <div className="flex items-baseline justify-between rounded-lg border border-emerald-400/20 bg-black/40 px-2.5 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/75">
              {tUi("portraits_wiki_2gpy7ik")}
            </span>
            <span className="text-sm font-black tabular-nums text-emerald-300">{wikiCount}</span>
          </div>
        </div>

        {/* Collapsible Methodology */}
        {showMethod && (
          <div className="relative z-10 mt-5 grid gap-4 rounded-2xl border border-white/15 bg-black/60 p-5 text-xs leading-relaxed text-white/80 backdrop-blur-md md:grid-cols-3">
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                {tUi("1_integralite_officielle_d_38lfknk")}
              </p>
              <p>
                {tUi("sur_dragon_ball_fr_2fjqlx9")}{" "}
                <strong className="text-white">{tUi("toutes_les_continuites_off_og9wo00")}</strong>{" "}
                {tUi("sont_integrees_au_classeme_3gl71qx")}{" "}
                <em>{tUi("dragon_ball_super_102ke3o")}</em> {tUi("manga_films_21mg2z1")}{" "}
                <em>{tUi("dragon_ball_daima_1i1g37x")}</em>,{" "}
                <em>{tUi("dragon_ball_gt_14h4ykk")}</em>
                {tUi("films_dbz_22u9g2u")} <em>{tUi("super_dragon_ball_heroes_pt2s0m4")}</em>{" "}
                {tUi("et_prue5up")} <em>{tUi("xenoverse_lwoury0")}</em>.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-cyan-300">
                <Scale className="h-3.5 w-3.5" />
                {tUi("2_modele_saga_vers_classem_19j1sou")}
              </p>
              <p>
                {tUi("le_bouton_1xn8c9i")}{" "}
                <strong className="text-white">{tUi("adapter_a_l_ordre_des_saga_2pmzllq")}</strong>{" "}
                {tUi("prend_l_ordre_exact_des_st_3nysn4a")}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Info className="h-3.5 w-3.5" />
                {tUi("3_portraits_wiki_visuels_t_esow1iq")}
              </p>
              <p>
                {tUi("tous_les_personnages_et_le_3vucy0x")} <em>{tUi("dokkan_battle_u0o6iqb")}</em>{" "}
                / <em>{tUi("db_legends_1b5bjpk")}</em> {tUi("en_repere_temporaire_pour__115q26o")}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Admin Studio Bar */}
      {isAdmin && editMode && !presentationMode && (
        <div className="sticky top-16 z-30 flex flex-col gap-3 rounded-2xl border border-emerald-400/55 bg-[#0b1018]/95 p-4 shadow-2xl shadow-emerald-500/20 backdrop-blur-md xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-0.5">
            <p className="flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
              <Pencil className="h-3.5 w-3.5" />
              {tUi("atelier_admin_glisser_depo_1s4o81y")}
              {dirty && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">
                  {tUi("modifications_non_enregist_1csc43n")}
                </span>
              )}
            </p>
            <p className="text-xs text-white/70">
              {tUi("glisse_ou_clique_sur_une_l_2fi3l23")}{" "}
              <kbd className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-white">↑/↓</kbd>{" "}
              {tUi("deplacer_1ljp4h1")}{" "}
              <kbd className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-white">
                {tUi("e_3jd8pbz")}
              </kbd>{" "}
              {tUi("ex_quo_1xv103x")}{" "}
              <kbd className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-white">
                {tUi("h_24r0tkc")}
              </kbd>{" "}
              {tUi("hors_cl_1adaqtb")}{" "}
              <kbd className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-white">
                {tUi("d_80q2n04")}
              </kbd>{" "}
              {tUi("duel_v0nfffq")}{" "}
              <kbd className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-white">
                {tUi("ctrl_z_f9lp3xk")}
              </kbd>{" "}
              {tUi("annuler_3grl3du")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/50 p-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title={tUi("annuler_ctrl_z_31fscui")}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
                {tUi("annuler_3e4yvwb")}
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title={tUi("retablir_ctrl_y_21gwd25")}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAuditModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                auditIssues.length > 0
                  ? "border-amber-400/55 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                  : "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {tUi("audit_w0we7n9")}
              {auditIssues.length})
            </button>

            <button
              type="button"
              onClick={() => setShowSnapshotsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <History className="h-3.5 w-3.5" />
              {tUi("snapshots_3qg48nz")}
              {snapshots.length})
            </button>

            <button
              type="button"
              onClick={() => setAddingCustom(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/20 px-3 py-2 text-xs font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
            >
              <Plus className="h-3.5 w-3.5" />
              {tUi("ajouter_une_entree_1sxrjxh")}
            </button>

            <button
              type="button"
              onClick={adaptGeneralToSagaOrder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-400/15 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {tUi("adapter_le_general_aux_sag_1zcuj7x")}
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
                {tUi("pas_encore_classe_1uqv051")}
                {hiddenCount})
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveConsensus}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-black text-black shadow-md transition hover:brightness-110 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? tUi("enregistrement_2l1xh4w") : tUi("enregistrer_3d1lzuc")}
            </button>

            <button
              type="button"
              onClick={handleResetConsensus}
              disabled={saving}
              title={tUi("reinitialiser_le_classemen_lcbxwsj")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white/75 transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tUi("reset_15tfx5m")}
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
            aria-label={tUi("fermer_la_notification_1zggdye")}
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
            {selectedIds.size > 1
              ? tUi("personnages_selectionnes_1887bxd")
              : tUi("personnage_selectionne_u7tqvs3")}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.size >= 2 && (
              <div className="inline-flex items-center gap-1">
                <input
                  aria-label={tUi("nom_bloc_ex_palier_anges_205gctf")}
                  type="text"
                  value={batchTieLabel}
                  onChange={(ev) => setBatchTieLabel(ev.target.value)}
                  placeholder={tUi("nom_bloc_ex_palier_anges_205gctf")}
                  className="w-40 rounded-xl border border-emerald-400/40 bg-black/70 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={batchTieExAequo}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/55 bg-emerald-500/20 px-3 py-1.5 font-black text-emerald-200 hover:bg-emerald-500/35"
                >
                  <Equal className="h-3.5 w-3.5" />
                  {tUi("grouper_ex_quo_ao89427")}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={batchHideSelected}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/30"
            >
              <EyeOff className="h-3.5 w-3.5" />
              {tUi("hors_classement_35qcq27")}
            </button>
            <select
              defaultValue=""
              onChange={(ev) => {
                if (ev.target.value) {
                  batchChangeSaga(ev.target.value as PowerConsensusSagaId);
                  ev.target.value = "";
                }
              }}
              aria-label={tUi("changer_la_saga_de_la_sele_37zfkav")}
              className="rounded-xl border border-white/20 bg-[#0b0d14] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="">{tUi("changer_de_saga_22h8s5c")}</option>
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
                aria-label={tUi("rang_65ksemx")}
                type="text"
                inputMode="numeric"
                value={batchRankInput}
                onChange={(ev) => setBatchRankInput(ev.target.value.replace(/[^0-9]/g, ""))}
                placeholder={tUi("rang_65ksemx")}
                className="w-16 rounded-xl border border-white/20 bg-black/70 px-2 py-1.5 text-xs tabular-nums text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1.5 font-bold text-cyan-200 hover:bg-cyan-500/35"
              >
                {tUi("deplacer_3bs4z5j")}
              </button>
            </form>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1.5 font-semibold text-white/75 hover:text-white"
            >
              {tUi("vider_1pz2xhv")}
            </button>
          </div>
        </div>
      )}

      {/* Interactive Scaling Chains, Contradiction Detector & Admin Scale Proposals */}
      {!presentationMode && (
        <ScalingChainsPanel
          entries={entries}
          links={scalingLinks}
          contradictions={contradictions}
          isAdmin={isAdmin}
          editMode={editMode}
          proposals={adminProposals}
          pendingProposalsCount={pendingProposalsCount}
          onOpenProposalsInbox={() => {
            void refreshAdminProposals();
            setShowProposalsInbox(true);
          }}
          onApplyAndApproveProposal={handleApplyAndApproveProposal}
          onStatusActionProposal={handleProposalStatusAction}
          onRefreshProposals={refreshAdminProposals}
          onAddLink={handleAddScalingLink}
          onDeleteLink={handleDeleteScalingLink}
          onFixContradiction={handleFixContradiction}
        />
      )}

      {/* Ultra-Compact Single-Bar Filter & View Switcher (No Continuity filter) */}
      {!presentationMode && (
        <div className="space-y-2 rounded-2xl border border-white/12 bg-[#0d1019]/90 px-3 py-2.5 backdrop-blur-md">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            {/* 4 View Mode Tabs */}
            <div className="inline-flex w-full flex-wrap rounded-xl border border-white/15 bg-black/55 p-0.5 lg:w-auto">
              <button
                type="button"
                onClick={() => setDisplayMode("general_list")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition lg:flex-initial ${
                  displayMode === "general_list"
                    ? "bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 text-black shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <ListOrdered className="h-3.5 w-3.5" />
                {tUi("general_3s4bsfk")}
                {visibleRoster.length})
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("by_saga")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition lg:flex-initial ${
                  displayMode === "by_saga"
                    ? "bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-black shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                {tUi("par_saga_36a1vng")}
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("tier_list")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition lg:flex-initial ${
                  displayMode === "tier_list"
                    ? "bg-gradient-to-r from-fuchsia-400 via-purple-400 to-amber-300 text-black shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                {tUi("tier_list_0_11_3umbcxi")}
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("compact_table")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition lg:flex-initial ${
                  displayMode === "compact_table"
                    ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-black shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                {tUi("tableau_2zghk6w")}
              </button>
            </div>

            {/* Compact Search + Saga Select + Advanced Filters Toggle */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative min-w-[11rem] flex-1 sm:w-52 sm:flex-initial">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/50" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tUi("rechercher_perso_tier_2_c__30eiac4")}
                  aria-label={tUi("filtrer_le_classement_de_p_8o1sg1i")}
                  className="w-full rounded-lg border border-white/15 bg-black/60 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-white/45 focus:border-cyan-400/70 focus:outline-none"
                />
              </div>

              <select
                value={activeSaga}
                onChange={(ev) => {
                  const v = ev.target.value as SagaFilter;
                  setActiveSaga(v);
                  if (v !== "ALL") setExpandedSagas((prev) => ({ ...prev, [v]: true }));
                }}
                aria-label={tUi("filtrer_par_saga_2dgth61")}
                className="rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="ALL">
                  {tUi("toutes_les_sagas_l167zlq")}
                  {visibleSagas.length})
                </option>
                {visibleSagas.map((saga) => (
                  <option key={saga.id} value={saga.id}>
                    {saga.shortLabel} ({visibleRoster.filter((e) => e.sagaId === saga.id).length})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowFiltersDrawer((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                  showFiltersDrawer || activeAdvancedFilterCount > 0
                    ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                    : "border-white/15 bg-white/[0.05] text-white/80 hover:border-white/35 hover:text-white"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {tUi("filtres_a0qzksq")}
                {activeAdvancedFilterCount > 0 && (
                  <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-black">
                    {activeAdvancedFilterCount}
                  </span>
                )}
              </button>

              {isSearchingOrFiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveSaga("ALL");
                    setTierFilter("ALL");
                    setFeatFilter("ALL");
                    setCharFilter("ALL");
                    setScopeFilter("all");
                    setSearch("");
                  }}
                  title={tUi("reinitialiser_tous_les_fil_3ekbtt9")}
                  className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Advanced Filters Drawer (only takes space when opened!) */}
          {showFiltersDrawer && (
            <div className="space-y-2.5 border-t border-white/10 pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={tierFilter}
                  onChange={(ev) => setTierFilter(ev.target.value as TierFilter)}
                  aria-label={tUi("filtrer_par_tier_pws_2jaepxs")}
                  className="rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="ALL">{tUi("tous_les_tiers_0_11_c_3s0sh2l")}</option>
                  <optgroup label={tUi("grands_paliers_tier_0_11_103et1q")}>
                    {PWS_MAJOR_TIER_GROUPS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={tUi("tiers_exacts_16ikyh2")}>
                    {PWS_TIERING_SYSTEM.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.code} — {t.nameFr}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <select
                  value={featFilter}
                  onChange={(ev) => setFeatFilter(ev.target.value as FeatFilter)}
                  aria-label={tUi("filtrer_par_exploit_ou_att_bwz2dk9")}
                  className="max-w-[14rem] rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1 text-xs font-bold text-white focus:border-fuchsia-400 focus:outline-none"
                >
                  <option value="ALL">{tUi("tous_les_exploits_attribut_zszsp4g")}</option>
                  {POWER_CONSENSUS_FEAT_CATEGORIES.map((cat) => (
                    <optgroup key={cat} label={cat}>
                      {POWER_CONSENSUS_FEATS.filter((f) => f.category === cat).map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                <select
                  value={charFilter}
                  onChange={(ev) => setCharFilter(ev.target.value)}
                  aria-label={tUi("filtrer_toutes_les_version_3pz963k")}
                  className="max-w-[13rem] rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="ALL">{tUi("tous_les_personnages_2n73p32")}</option>
                  {characterChoices.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name} ({c.count} {tUi("versions_3vxo8gm")}
                    </option>
                  ))}
                </select>

                <div className="inline-flex flex-wrap rounded-lg border border-white/12 bg-black/50 p-0.5 text-[11px] font-bold">
                  {(
                    [
                      ["all", "Tout"],
                      ["curated", `Sourcés (${curatedCount})`],
                      ["official_bp", `BP officiels (${bpCount})`],
                      ["tied", "Ex-æquo (=)"],
                      ["hot_debates", "Débats"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setScopeFilter(k)}
                      className={`rounded-md px-2 py-1 transition ${
                        scopeFilter === k
                          ? "bg-amber-400 text-black"
                          : "text-white/70 hover:text-white"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setScopeFilter("needs_review")}
                      className={`rounded-md px-2 py-1 transition ${
                        scopeFilter === "needs_review"
                          ? "bg-rose-400 text-black"
                          : "text-white/70 hover:text-white"
                      }`}
                    >
                      {tUi("a_reverifier_1qcstld")}
                      {reviewCount})
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results Area */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            {tUi("aucun_personnage_ou_versio_11hxees")}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveSaga("ALL");
              setTierFilter("ALL");
              setFeatFilter("ALL");
              setCharFilter("ALL");
              setScopeFilter("all");
              setSearch("");
            }}
            className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25"
          >
            {tUi("reinitialiser_les_filtres_3f984rh")}
          </button>
        </div>
      ) : displayMode === "tier_list" ? (
        /* ── VISUAL TIER LIST VIEW (T0 - T6) (#7) ── */
        <div className="space-y-4">
          {groupedByTier.map(({ tier, items }) => (
            <div
              key={tier.id}
              id={`pws-tier-${tier.id}`}
              className="overflow-hidden rounded-2xl border border-white/12 bg-black/50 shadow-xl"
            >
              <div
                className="flex items-center justify-between px-4 py-2.5"
                style={{
                  background: `linear-gradient(90deg, ${tier.accentHex}33, rgba(0,0,0,0.6))`,
                  borderBottom: `1px solid ${tier.accentHex}44`,
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="rounded-lg px-2.5 py-1 text-xs font-black text-black"
                    style={{ backgroundColor: tier.accentHex }}
                  >
                    {tier.shortLabel}
                  </span>
                  <h2 className="text-sm font-black text-white sm:text-base">{tier.label}</h2>
                </div>
                <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-xs font-bold tabular-nums text-white/80">
                  {items.length}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-11">
                {items.slice(0, isSearchingOrFiltered ? items.length : 55).map((entry) => {
                  const isTied = (rankCounts.get(entry.rank) ?? 0) > 1;
                  const saga = sagaMap.get(entry.sagaId) ?? sagas[0];
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        if (isAdmin && editMode) setEditingEntry(entry);
                        else {
                          const partner =
                            visibleRoster.find((e) => e.id !== entry.id)?.id ?? entry.id;
                          setComparePair({ leftId: entry.id, rightId: partner });
                        }
                      }}
                      title={`#${entry.rank}${isTied ? " =" : ""} ${entry.name} — ${entry.formLabel} (${saga.shortLabel})`}
                      className="group relative flex flex-col items-center rounded-xl border border-white/10 bg-white/[0.03] p-1.5 text-center transition hover:border-amber-400/60 hover:bg-white/[0.08]"
                    >
                      <div className="relative h-14 w-14 overflow-hidden rounded-lg bg-black/70 ring-1 ring-white/15">
                        {entry.imageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={entry.imageUrl}
                            alt={entry.name}
                            loading="lazy"
                            className="h-full w-full object-cover object-top transition group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-black text-white/70">
                            {entry.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span
                          className={`absolute left-0.5 top-0.5 rounded px-1 text-[9px] font-black tabular-nums ${
                            isTied ? "bg-emerald-400 text-black" : "bg-black/80 text-white"
                          }`}
                        >
                          #{entry.rank}
                          {isTied ? "=" : ""}
                        </span>
                      </div>
                      <span className="mt-1 line-clamp-1 w-full text-[10px] font-bold text-white group-hover:text-amber-200">
                        {entry.name}
                      </span>
                      <span className="line-clamp-1 w-full text-[9px] text-white/55">
                        {entry.formLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : displayMode === "compact_table" ? (
        /* ── ULTRA-COMPACT TABLE MODE (#1) ── */
        <div className="overflow-x-auto rounded-2xl border border-emerald-400/35 bg-black/55 shadow-2xl">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-white/12 bg-white/[0.04] text-[10px] font-black uppercase tracking-wider text-white/60">
              <tr>
                {isAdmin && editMode && <th className="w-8 px-2 py-2.5" />}
                <th className="w-16 px-2.5 py-2.5">{tUi("rang_mxrkjhc")}</th>
                <th className="px-2.5 py-2.5">{tUi("combattant_forme_u2px2ys")}</th>
                <th className="px-2.5 py-2.5">{tUi("palier_2q8yu01")}</th>
                <th className="px-2.5 py-2.5">{tUi("saga_3562mtn")}</th>
                <th className="px-2.5 py-2.5">{tUi("bp_officiel_942313v")}</th>
                <th className="px-2.5 py-2.5">{tUi("ecart_certitude_b9fx36t")}</th>
                <th className="px-2.5 py-2.5 text-right">{tUi("actions_dap6ohq")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filteredEntries
                .slice(0, isSearchingOrFiltered ? filteredEntries.length : listLimit)
                .map((entry) => {
                  const saga = sagaMap.get(entry.sagaId) ?? sagas[0];
                  const isTied = (rankCounts.get(entry.rank) ?? 0) > 1;
                  const tier = getTierMeta(entry.tierId ?? deriveDefaultTierId(entry));
                  const isSelected = selectedIds.has(entry.id);
                  const isFocused = focusedEntryId === entry.id;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => isAdmin && editMode && setFocusedEntryId(entry.id)}
                      className={`transition hover:bg-white/[0.05] ${
                        isFocused ? "bg-emerald-500/15 ring-1 ring-inset ring-emerald-400/50" : ""
                      } ${isSelected ? "bg-cyan-500/12" : ""}`}
                    >
                      {isAdmin && editMode && (
                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              toggleSelectId(entry.id);
                            }}
                            className={
                              isSelected ? "text-cyan-300" : "text-white/35 hover:text-white"
                            }
                          >
                            {isSelected ? (
                              <CheckSquare className="h-3.5 w-3.5" />
                            ) : (
                              <Square className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      )}
                      <td className="px-2.5 py-1.5 font-black tabular-nums text-amber-300">
                        #{entry.rank}
                        {isTied ? " =" : ""}
                      </td>
                      <td className="px-2.5 py-1.5">
                        <div className="flex items-center gap-2">
                          {entry.imageUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={entry.imageUrl}
                              alt=""
                              loading="lazy"
                              className="h-7 w-7 shrink-0 rounded-md object-cover object-top"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="font-bold text-white">{entry.name}</span>{" "}
                            <span className="text-[11px] text-white/55">· {entry.formLabel}</span>
                            {entry.tieGroupLabel && isTied && (
                              <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200">
                                {entry.tieGroupLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${tier.badgeCls}`}
                        >
                          {tier.shortLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                        >
                          {saga.shortLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-emerald-200">
                        {entry.officialPowerNote ?? "—"}
                      </td>
                      <td
                        className="min-w-[220px] px-2.5 py-1.5"
                        onClick={(ev) => ev.stopPropagation()}
                      >
                        {hasOfficialNumericBp(entry.officialPowerNote) ? (
                          <span
                            title={tUi("puissance_officielle_verif_56zaswr")}
                            className="inline-flex rounded-md border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
                          >
                            {tUi("bp_officiel_verrouille_24lun6h")}
                          </span>
                        ) : isAdmin && editMode ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <select
                              value={
                                entry.gapOverNext
                                  ? String(
                                      POWER_GAP_PRESETS.find(
                                        (p) => Math.abs(p.ratio - entry.gapOverNext!) < 0.005,
                                      )?.ratio ?? "custom",
                                    )
                                  : ""
                              }
                              onChange={(ev) => {
                                if (!ev.target.value) setEntryGapOverNext(entry.id, undefined);
                                else if (ev.target.value !== "custom") {
                                  setEntryGapOverNext(entry.id, Number(ev.target.value));
                                }
                              }}
                              title={tUi("ecart_par_rapport_a_p0_22qvuv6", {
                                p0: nextBelowById.get(entry.id)?.name ?? "le rang juste en dessous",
                              })}
                              className="w-40 rounded-md border border-white/15 bg-[#0b0d14] px-2 py-1 text-[11px] font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
                            >
                              <option value="">{tUi("auto_1j0atc9")}</option>
                              {POWER_GAP_PRESETS.map((p) => (
                                <option key={p.id} value={String(p.ratio)}>
                                  {p.shortLabel}
                                </option>
                              ))}
                              {entry.gapOverNext &&
                                !POWER_GAP_PRESETS.some(
                                  (p) => Math.abs(p.ratio - entry.gapOverNext!) < 0.005,
                                ) && (
                                  <option value="custom">
                                    {formatPowerGapRatio(entry.gapOverNext)}
                                  </option>
                                )}
                            </select>
                            <select
                              value={entry.gapConfidence ?? ""}
                              onChange={(ev) =>
                                setEntryGapConfidence(
                                  entry.id,
                                  (ev.target.value || undefined) as PowerGapConfidence | undefined,
                                )
                              }
                              title={tUi("niveau_de_certitude_affich_22evgr2")}
                              className="w-32 rounded-md border border-white/15 bg-[#0b0d14] px-2 py-1 text-[11px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
                            >
                              <option value="">{tUi("certitude_16mizvn")}</option>
                              {POWER_GAP_CONFIDENCE_OPTIONS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.shortLabel}
                                </option>
                              ))}
                            </select>
                            <form
                              onSubmit={(ev) => {
                                ev.preventDefault();
                                const parsed = parsePowerGapInputWithDirection(
                                  gapCustomInputs[entry.id] ?? "",
                                  entry.gapDirection ?? "stronger",
                                );
                                if (parsed !== null) {
                                  setEntryGapOverNext(
                                    entry.id,
                                    parsed.ratio,
                                    undefined,
                                    parsed.direction,
                                  );
                                  setGapCustomInputs((p) => ({ ...p, [entry.id]: "" }));
                                }
                              }}
                              className="inline-flex items-center gap-0.5"
                            >
                              <input
                                type="text"
                                value={gapCustomInputs[entry.id] ?? ""}
                                onChange={(ev) =>
                                  setGapCustomInputs((p) => ({ ...p, [entry.id]: ev.target.value }))
                                }
                                placeholder="+8% / -25% / ÷2"
                                title={tUi("saisir_un_ecart_libre_8_25_1vnj1lp")}
                                className="w-20 rounded-md border border-white/15 bg-black/70 px-1.5 py-0.5 text-[10px] text-white placeholder:text-white/35 focus:border-cyan-400 focus:outline-none"
                              />
                            </form>
                          </div>
                        ) : entry.gapOverNext || entry.gapConfidence ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.gapOverNext &&
                              (() => {
                                const badge = formatIntuitiveGapBadge(
                                  entry.gapOverNext,
                                  resolveGapTargetLabel(entry),
                                  entry.gapNote,
                                  entry.gapDirection ?? "stronger",
                                );
                                return (
                                  <span
                                    title={badge.tooltip}
                                    className={`inline-flex whitespace-normal break-words rounded-md border px-2 py-0.5 text-[11px] font-bold leading-snug ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                );
                              })()}
                            {entry.gapConfidence &&
                              (() => {
                                const conf = getGapConfidenceMeta(entry.gapConfidence);
                                return conf ? (
                                  <span
                                    title={conf.desc}
                                    className={`inline-flex whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-extrabold leading-snug ${conf.badgeCls}`}
                                  >
                                    {conf.shortLabel}
                                  </span>
                                ) : null;
                              })()}
                          </div>
                        ) : (
                          <span className="text-[10px] text-white/35">{tUi("auto_1j0atc9")}</span>
                        )}
                      </td>
                      <td className="px-2.5 py-1.5 text-right">
                        {isAdmin && editMode ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleEntryTied(entry.id)}
                              title={tUi("ex_quo_2kkfj20")}
                              className={`rounded border p-1 ${
                                entry.tiedWithPrev
                                  ? "border-emerald-400 bg-emerald-500/30 text-emerald-100"
                                  : "border-white/15 text-white/70 hover:text-emerald-200"
                              }`}
                            >
                              <Equal className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveEntry(entry.id, -1)}
                              className="rounded border border-white/15 p-1 text-white/75 hover:text-cyan-300"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveEntry(entry.id, 1)}
                              className="rounded border border-white/15 p-1 text-white/75 hover:text-cyan-300"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDuelChallenger(entry)}
                              title={tUi("duel_a_vs_b_sl0ebgq")}
                              className="rounded border border-amber-400/40 p-1 text-amber-200"
                            >
                              <Swords className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEntryNeedsReview(entry.id)}
                              title={tUi("marquer_a_reverifier_hrx3ir6")}
                              className={`rounded border p-1 ${
                                entry.needsReview
                                  ? "border-rose-400 bg-rose-500/25 text-rose-200"
                                  : "border-white/15 text-white/60 hover:text-rose-200"
                              }`}
                            >
                              <Flag className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEntry(entry)}
                              className="rounded border border-emerald-400/45 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200"
                            >
                              {tUi("editer_3em9qwq")}
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setProposingEntry(entry)}
                              title={tUi("proposer_un_changement_pou_frl1mnj", { p0: entry.name })}
                              className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30"
                            >
                              <MessageSquarePlus className="h-3 w-3" />
                              {tUi("proposer_3lja6sh")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const partner =
                                  visibleRoster.find((e) => e.id !== entry.id)?.id ?? entry.id;
                                setComparePair({ leftId: entry.id, rightId: partner });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200"
                            >
                              <GitCompareArrows className="h-3 w-3" />
                              {tUi("1v1_34thfpa")}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          {!isSearchingOrFiltered && filteredEntries.length > listLimit && (
            <div className="flex justify-center gap-2 border-t border-white/10 p-3">
              <button
                type="button"
                onClick={() => setListLimit((n) => n + 100)}
                className="rounded-xl border border-cyan-400/45 bg-cyan-400/15 px-4 py-1.5 text-xs font-bold text-cyan-200"
              >
                {tUi("afficher_100_17114fp")}
                {listLimit} / {filteredEntries.length})
              </button>
            </div>
          )}
        </div>
      ) : displayMode === "general_list" ? (
        /* ── UNIFIED GENERAL RANKING LIST (CONDENSED & CRISP) ── */
        <div className="overflow-hidden rounded-2xl border border-cyan-400/30 bg-black/50 shadow-2xl">
          <div className="flex flex-col gap-2 border-b border-white/10 bg-gradient-to-r from-cyan-500/15 via-violet-500/10 to-amber-500/10 px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-black text-white sm:text-base">
                {tUi("classement_general_unifie__2rsgru9")}
                {filteredEntries.length})
              </h2>
              <p className="text-[11px] text-white/70">
                {tUi("du_rang_1_au_rang_1yvjrtw")}
                {maxRank} ({visibleRoster.length} {tUi("combattants_egalites_ex_qu_15vl5ry")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={adaptGeneralToSagaOrder}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/60 bg-gradient-to-r from-cyan-400/25 to-violet-400/25 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:brightness-125"
              >
                <RefreshCw className="h-3.5 w-3.5 text-cyan-300" />
                {tUi("adapter_a_l_ordre_des_saga_3r17w8j")}
              </button>
              {isAdmin && !editMode && (
                <button
                  type="button"
                  onClick={() => setEditMode(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-black text-black transition hover:brightness-110"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {tUi("modifier_tout_20lup69")}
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
                    className={`pws-list-row group flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-5 ${
                      entry.hidden ? "opacity-45" : ""
                    } ${isSelected ? "bg-cyan-500/12" : ""} ${
                      isDragOver ? "ring-2 ring-inset ring-cyan-400 bg-cyan-400/15" : ""
                    }`}
                    style={{ borderLeft: `4px solid ${saga.accentHex}` }}
                  >
                    <div className="flex items-center gap-3.5 sm:w-[25rem] sm:shrink-0">
                      {isAdmin && editMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleSelectId(entry.id)}
                            title={tUi("selectionner_pour_action_g_3utqli7")}
                            className={`shrink-0 rounded p-0.5 transition ${
                              isSelected ? "text-cyan-300" : "text-white/40 hover:text-white/90"
                            }`}
                          >
                            {isSelected ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                          <GripVertical
                            className="h-4 w-4 shrink-0 cursor-grab text-white/45 hover:text-cyan-300 active:cursor-grabbing"
                            aria-hidden="true"
                          />
                        </>
                      )}
                      <RankMedallion rank={entry.rank} isTied={isTied} />
                      <ConsensusPortrait entry={entry} saga={saga} size="row" isTied={isTied} />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate text-[15px] font-black leading-snug text-white group-hover:text-amber-300 sm:text-base">
                          {entry.name}
                        </p>
                        <p
                          className="truncate text-xs font-bold sm:text-[13px]"
                          style={{ color: saga.accentHex }}
                        >
                          {entry.formLabel}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-black tracking-tight ${tier.badgeCls}`}
                            title={tier.label}
                          >
                            {tier.shortLabel}
                          </span>
                          {entry.speedTier && (
                            <span
                              className="inline-flex items-center gap-0.5 rounded-md border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200"
                              title={tUi("vitesse_de_combat_p0_8u0pw1x", { p0: entry.speedTier })}
                            >
                              <Zap className="h-2.5 w-2.5" />
                              {entry.speedTier}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                          >
                            {saga.shortLabel}
                          </span>
                          {entry.tieGroupLabel && isTied && (
                            <span className="inline-flex items-center rounded-md border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-200">
                              {entry.tieGroupLabel}
                            </span>
                          )}
                          {(entry.feats ?? []).slice(0, 2).map((fid) => {
                            const fm = POWER_CONSENSUS_FEATS.find((f) => f.id === fid);
                            return fm ? (
                              <span
                                key={fid}
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${fm.cls}`}
                                title={fm.label}
                              >
                                {fm.shortLabel}
                              </span>
                            ) : null;
                          })}
                          {isAdmin && entry.needsReview && (
                            <span
                              title={entry.reviewNote || "Marqué à revérifier"}
                              className="inline-flex items-center gap-0.5 rounded-md border border-rose-400/55 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-black text-rose-200"
                            >
                              <Flag className="h-2.5 w-2.5" />
                              {tUi("a_reverifier_3hwwvdg")}
                            </span>
                          )}
                          {entry.curated && (
                            <span className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              {tUi("source_k29ll5v")}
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

                    <div className="min-w-0 flex-1 space-y-1.5">
                      {!hasOfficialNumericBp(entry.officialPowerNote) &&
                        (entry.gapOverNext || entry.gapConfidence) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.gapOverNext &&
                              (() => {
                                const badge = formatIntuitiveGapBadge(
                                  entry.gapOverNext,
                                  resolveGapTargetLabel(entry),
                                  entry.gapNote,
                                  entry.gapDirection ?? "stronger",
                                );
                                return (
                                  <span
                                    title={badge.tooltip}
                                    className={`inline-flex items-center whitespace-normal break-words rounded-lg border px-2.5 py-1 text-[11px] font-bold leading-snug sm:text-xs ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                );
                              })()}
                            {entry.gapConfidence &&
                              (() => {
                                const conf = getGapConfidenceMeta(entry.gapConfidence);
                                return conf ? (
                                  <span
                                    title={conf.desc}
                                    className={`inline-flex items-center whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-extrabold leading-snug sm:text-xs ${conf.badgeCls}`}
                                  >
                                    {conf.shortLabel}
                                  </span>
                                ) : null;
                              })()}
                            {entry.gapNote && (
                              <span className="text-[11px] italic text-white/60">
                                — {entry.gapNote}
                              </span>
                            )}
                          </div>
                        )}
                      <p className="line-clamp-2 text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                        {entry.justification}
                      </p>
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                        <BookOpen className="h-3 w-3 shrink-0 text-amber-300/90" />
                        <span className="truncate">{entry.source}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end sm:shrink-0">
                      {isAdmin && editMode ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingEntry(entry)}
                            title={tUi("modifier_tous_les_details__2gtwwku")}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                          >
                            <Pencil className="h-3 w-3" />
                            {tUi("editer_3em9qwq")}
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
                            title={tUi("placer_rapidement_par_duel_udoq4bi")}
                            className="rounded-lg border border-amber-400/40 bg-amber-500/15 p-1.5 text-amber-200 hover:bg-amber-500/30"
                          >
                            <Swords className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEntryHidden(entry.id)}
                            title={tUi("mettre_hors_classement_pas_agu0kew")}
                            className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/75 hover:border-amber-400 hover:text-amber-300"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => jumpEntryToRank(entry.id, 1)}
                            title={tUi("monter_tout_en_haut_1_fbez0q5")}
                            className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-amber-400 hover:text-amber-300"
                          >
                            <ChevronsUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveEntry(entry.id, -1)}
                            title={tUi("monter_d_un_rang_dcg2om0")}
                            className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveEntry(entry.id, 1)}
                            title={tUi("descendre_d_un_rang_2of3fb2")}
                            className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => jumpEntryToRank(entry.id, visibleRoster.length)}
                            title={tUi("descendre_tout_en_bas_p0_2w2wn4n", {
                              p0: visibleRoster.length,
                            })}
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
                              title={tUi("taper_un_rang_exact_puis_c_3657v33")}
                              className="w-14 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-xs tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                              title={tUi("appliquer_le_rang_exact_1beu1cn")}
                            >
                              {tUi("ok_3kgms7g")}
                            </button>
                          </form>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCommunityVote(entry.id, "agree")}
                            title={tUi("d_accord_avec_ce_placement_n9a8bn5")}
                            className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition ${
                              votesMap[entry.id]?.mine === "agree"
                                ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                                : "border-white/12 bg-white/[0.04] text-white/65 hover:border-emerald-400/50 hover:text-emerald-200"
                            }`}
                          >
                            <ThumbsUp className="h-3 w-3" />
                            <span>{votesMap[entry.id]?.agree ?? 0}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCommunityVote(entry.id, "debate")}
                            title={tUi("signaler_un_debat_sur_ce_p_1s44fn4")}
                            className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition ${
                              votesMap[entry.id]?.mine === "debate"
                                ? "border-orange-400 bg-orange-500/25 text-orange-200"
                                : "border-white/12 bg-white/[0.04] text-white/65 hover:border-orange-400/50 hover:text-orange-200"
                            }`}
                          >
                            <Flame className="h-3 w-3" />
                            <span>{votesMap[entry.id]?.debate ?? 0}</span>
                          </button>
                          {entry.faqSlug && (
                            <Link
                              href={`/faq/${entry.faqSlug}`}
                              title={tUi("lire_le_dossier_faq_associ_3f3w5ny")}
                              className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-1 text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30"
                            >
                              <FileText className="h-3 w-3" />
                              {tUi("faq_2vbzcma")}
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => setProposingEntry(entry)}
                            title={tUi("proposer_une_modification__22vg23v", { p0: entry.name })}
                            className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-1 text-[11px] font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
                          >
                            <MessageSquarePlus className="h-3 w-3" />
                            {tUi("proposer_3lja6sh")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const partner =
                                visibleRoster.find((e) => e.id !== entry.id)?.id ?? entry.id;
                              setComparePair({ leftId: entry.id, rightId: partner });
                            }}
                            title={tUi("comparer_p0_en_1v1_lx4u19b", { p0: entry.name })}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                          >
                            <GitCompareArrows className="h-3 w-3" />
                            {tUi("1v1_34thfpa")}
                          </button>
                          <ClientGatedWrap
                            access={null}
                            href={`/wiki/characters/${entry.wikiSlug}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                          >
                            {tUi("fiche_wiki_ze9em26")}
                            <ArrowUpRight className="h-3 w-3" />
                          </ClientGatedWrap>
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
                {tUi("afficher_100_17114fp")}
                {listLimit} / {filteredEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setListLimit(filteredEntries.length)}
                className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                {tUi("tout_afficher_15cp699")}
                {filteredEntries.length})
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ── STRATA BY SAGA (CONDENSED GRID) ── */
        <div className="space-y-5">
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
                          title={tUi("modifier_le_titre_sous_tit_2uiylah")}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-white/10"
                        >
                          <Palette className="h-3.5 w-3.5" />
                          {tUi("editer_saga_3ud902l")}
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSaga(saga.id, -1)}
                          disabled={sagaIdx === 0}
                          title={tUi("monter_cette_saga_173zkc6")}
                          className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-amber-300 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSaga(saga.id, 1)}
                          disabled={sagaIdx === groupedBySaga.length - 1}
                          title={tUi("descendre_cette_saga_bhwyp7x")}
                          className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-amber-300 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <span className="shrink-0 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-xs font-bold tabular-nums text-white/85">
                      {items.length}{" "}
                      {items.length > 1 ? tUi("entrees_2wfqlc4") : tUi("entree_aa15doy")}
                    </span>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleItems.map((entry) => {
                    const isCardDragOver = dragOverEntryId === entry.id && dragEntryId !== entry.id;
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
                          isSelected ? "border-cyan-400/70 bg-cyan-500/10" : "border-white/12"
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
                                    title={tUi("selectionner_pour_action_g_3utqli7")}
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
                                  {entry.tieGroupLabel
                                    ? `${entry.tieGroupLabel} (#${entry.rank})`
                                    : `Ex-æquo #${entry.rank}`}
                                </span>
                              )}
                              {(entry.feats ?? []).slice(0, 2).map((fid) => {
                                const fm = POWER_CONSENSUS_FEATS.find((f) => f.id === fid);
                                return fm ? (
                                  <span
                                    key={fid}
                                    className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${fm.cls}`}
                                    title={fm.label}
                                  >
                                    {fm.shortLabel}
                                  </span>
                                ) : null;
                              })}
                              {isAdmin && entry.needsReview && (
                                <span
                                  title={entry.reviewNote || "Marqué à revérifier"}
                                  className="inline-flex items-center gap-0.5 rounded-md border border-rose-400/55 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-black text-rose-200"
                                >
                                  <Flag className="h-2.5 w-2.5" />
                                  {tUi("a_reverifier_3hwwvdg")}
                                </span>
                              )}
                              {entry.tieGroupLabel && isTied && (
                                <span className="inline-flex items-center rounded-md border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-200">
                                  {entry.tieGroupLabel}
                                </span>
                              )}
                              {(entry.feats ?? []).slice(0, 2).map((fid) => {
                                const fm = POWER_CONSENSUS_FEATS.find((f) => f.id === fid);
                                return fm ? (
                                  <span
                                    key={fid}
                                    className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${fm.cls}`}
                                    title={fm.label}
                                  >
                                    {fm.shortLabel}
                                  </span>
                                ) : null;
                              })}
                              {isAdmin && entry.needsReview && (
                                <span
                                  title={entry.reviewNote || "Marqué à revérifier"}
                                  className="inline-flex items-center gap-0.5 rounded-md border border-rose-400/55 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-black text-rose-200"
                                >
                                  <Flag className="h-2.5 w-2.5" />
                                  {tUi("a_reverifier_3hwwvdg")}
                                </span>
                              )}
                              {entry.curated && (
                                <span className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                  {tUi("palier_source_3fpdtv9")}
                                </span>
                              )}
                              {entry.officialPowerNote && (
                                <span className="inline-flex items-center rounded-md border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-emerald-200">
                                  {entry.officialPowerNote}
                                </span>
                              )}
                              {!hasOfficialNumericBp(entry.officialPowerNote) &&
                                entry.gapOverNext &&
                                (() => {
                                  const badge = formatIntuitiveGapBadge(
                                    entry.gapOverNext,
                                    resolveGapTargetLabel(entry),
                                    entry.gapNote,
                                    entry.gapDirection ?? "stronger",
                                  );
                                  return (
                                    <span
                                      title={badge.tooltip}
                                      className={`inline-flex items-center whitespace-normal break-words rounded-lg border px-2.5 py-0.5 text-[11px] font-bold leading-snug ${badge.cls}`}
                                    >
                                      {badge.label}
                                    </span>
                                  );
                                })()}
                              {!hasOfficialNumericBp(entry.officialPowerNote) &&
                                entry.gapConfidence &&
                                (() => {
                                  const conf = getGapConfidenceMeta(entry.gapConfidence);
                                  return conf ? (
                                    <span
                                      title={conf.desc}
                                      className={`inline-flex items-center whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-extrabold leading-snug ${conf.badgeCls}`}
                                    >
                                      {conf.shortLabel}
                                    </span>
                                  ) : null;
                                })()}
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
                                  {tUi("editer_3em9qwq")}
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
                                  title={tUi("duel_rapide_a_vs_b_1ih82v3")}
                                  className="rounded-lg border border-amber-400/40 bg-amber-500/15 p-1 text-amber-200 hover:bg-amber-500/30"
                                >
                                  <Swords className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleEntryHidden(entry.id)}
                                  title={tUi("mettre_hors_classement_pas_agu0kew")}
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/75 hover:border-amber-400 hover:text-amber-300"
                                >
                                  <EyeOff className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => jumpEntryToRank(entry.id, 1)}
                                  title={tUi("tout_en_haut_1_fmctpbm")}
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-amber-400 hover:text-amber-300"
                                >
                                  <ChevronsUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveEntry(entry.id, -1)}
                                  title={tUi("monter_1ayntvz")}
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveEntry(entry.id, 1)}
                                  title={tUi("descendre_2lvls75")}
                                  className="rounded-lg border border-white/15 bg-white/[0.06] p-1 text-white/80 hover:border-cyan-400 hover:text-cyan-300"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => jumpEntryToRank(entry.id, visibleRoster.length)}
                                  title={tUi("tout_en_bas_p0_27wnf64", {
                                    p0: visibleRoster.length,
                                  })}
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
                                    const raw = (rankJumpInputs[entry.id] ?? "").replace(
                                      /[^0-9]/g,
                                      "",
                                    );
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
                                    title={tUi("rang_exact_ok_24p7bsa")}
                                    className="w-12 rounded-lg border border-white/20 bg-black/70 px-1.5 py-0.5 text-[11px] tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                                  />
                                  <button
                                    type="submit"
                                    className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                                  >
                                    {tUi("ok_3kgms7g")}
                                  </button>
                                </form>
                              </div>
                              <select
                                value={entry.sagaId}
                                onChange={(ev) =>
                                  changeEntrySaga(entry.id, ev.target.value as PowerConsensusSagaId)
                                }
                                aria-label={tUi("changer_la_saga_de_p0_3d3ndpu", {
                                  p0: entry.name,
                                })}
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
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleCommunityVote(entry.id, "agree")}
                                  title={tUi("d_accord_avec_ce_placement_n9a8bn5")}
                                  className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition ${
                                    votesMap[entry.id]?.mine === "agree"
                                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                                      : "border-white/12 bg-white/[0.04] text-white/60 hover:text-emerald-200"
                                  }`}
                                >
                                  <ThumbsUp className="h-2.5 w-2.5" />
                                  {votesMap[entry.id]?.agree ?? 0}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCommunityVote(entry.id, "debate")}
                                  title={tUi("debat_sur_ce_placement_1pcamqy")}
                                  className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition ${
                                    votesMap[entry.id]?.mine === "debate"
                                      ? "border-orange-400 bg-orange-500/25 text-orange-200"
                                      : "border-white/12 bg-white/[0.04] text-white/60 hover:text-orange-200"
                                  }`}
                                >
                                  <Flame className="h-2.5 w-2.5" />
                                  {votesMap[entry.id]?.debate ?? 0}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setProposingEntry(entry)}
                                  title={tUi("proposer_une_modification__22vg23v", {
                                    p0: entry.name,
                                  })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-1.5 py-1 text-[10px] font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
                                >
                                  <MessageSquarePlus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const partner =
                                      visibleRoster.find((e) => e.id !== entry.id)?.id ?? entry.id;
                                    setComparePair({ leftId: entry.id, rightId: partner });
                                  }}
                                  title={tUi("comparer_p0_en_1v1_lx4u19b", { p0: entry.name })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-1 text-[10px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                                >
                                  <GitCompareArrows className="h-3 w-3" />
                                  {tUi("1v1_34thfpa")}
                                </button>
                                <ClientGatedWrap
                                  access={null}
                                  href={`/wiki/characters/${entry.wikiSlug}`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[10px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                                >
                                  {tUi("wiki_3joqxix")}
                                  <ArrowUpRight className="h-3 w-3" />
                                </ClientGatedWrap>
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
                      onClick={() => setExpandedSagas((prev) => ({ ...prev, [saga.id]: true }))}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2 text-xs font-bold text-white transition hover:border-amber-400/50 hover:bg-amber-400/15 hover:text-amber-200"
                    >
                      <ChevronDown className="h-4 w-4" />
                      {tUi("voir_tous_les_354uqso")} {items.length}{" "}
                      {tUi("personnages_versions_de_yshjdzw")} {saga.shortLabel}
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
                {tUi("hors_classement_pas_encore_80wymhu")}
                {unrankedRoster.length})
              </h3>
              <p className="mt-0.5 text-xs text-white/70">
                {tUi("ces_personnages_sont_visib_1vyfp7c")}
                {maxRank}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHidden((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
            >
              {showHidden ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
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
                            {tUi("hors_classement_35qcq27")}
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
                            aria-label={tUi("rang_65ksemx")}
                            type="text"
                            inputMode="numeric"
                            value={rankJumpInputs[entry.id] ?? ""}
                            onChange={(ev) => {
                              const cleaned = ev.target.value.replace(/[^0-9]/g, "");
                              setRankJumpInputs((p) => ({ ...p, [entry.id]: cleaned }));
                            }}
                            placeholder={tUi("rang_65ksemx")}
                            className="w-16 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-xs tabular-nums text-white focus:border-emerald-400 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                          >
                            {tUi("classer_12dy9ad")}
                          </button>
                        </form>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDuelChallenger(entry)}
                            title={tUi("placer_automatiquement_par_q04yqg3")}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-black text-amber-200 hover:bg-amber-500/30"
                          >
                            <Swords className="h-3 w-3" />
                            {tUi("duel_a_vs_b_sl0ebgq")}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEntryHidden(entry.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <Eye className="h-3 w-3" />
                            {tUi("reintegrer_2fy30cx")}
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
          aria-label={tUi("modifier_une_entree_du_cla_3sknxcu")}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10121c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">
                {tUi("modifier_2349hpd")} {editingEntry.name}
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
                  <span className="font-semibold text-white/80">
                    {tUi("nom_du_personnage_2f5tzoz")}
                  </span>
                  <input
                    required
                    value={editingEntry.name}
                    onChange={(ev) => setEditingEntry({ ...editingEntry, name: ev.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("forme_version_7g6bgl3")}
                  </span>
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
                  <span className="font-semibold text-white/80">{tUi("saga_3562mtn")}</span>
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
                  <span className="font-semibold text-white/80">
                    {tUi("puissance_officielle_optio_1eo9x37")}
                  </span>
                  <input
                    value={editingEntry.officialPowerNote ?? ""}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        officialPowerNote: ev.target.value || undefined,
                      })
                    }
                    placeholder={tUi("ex_150_000_000_daizenshuu__1rwi0od")}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("tier_pws_0_11_c_17izhl3")}
                  </span>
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
                    {PWS_TIERING_SYSTEM.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.code} · {t.nameFr}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("vitesse_de_combat_1ychjp4")}
                  </span>
                  <select
                    value={editingEntry.speedTier ?? "MFTL+"}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        speedTier: ev.target.value as PwsSpeedTier,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-3 py-2 text-white focus:border-sky-400 focus:outline-none"
                  >
                    {PWS_SPEED_TIERS.map((s) => (
                      <option key={s.tier} value={s.tier}>
                        {s.tier} ({s.range})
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
                  <span>{tUi("ex_quo_2kkfj20")}</span>
                </label>
              </div>

              {hasOfficialNumericBp(editingEntry.officialPowerNote) ? (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                  <strong>
                    {tUi("bp_officiel_verrouille_2utnb3m")}
                    {editingEntry.officialPowerNote}) :
                  </strong>{" "}
                  {tUi("la_fonction_d_ecart_relati_1dhq0m2")}
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-500/[0.06] p-3">
                  {(() => {
                    const nextBelow = nextBelowById.get(editingEntry.id);
                    const activeTarget = editingEntry.gapTargetId
                      ? entryById.get(editingEntry.gapTargetId)
                      : nextBelow;
                    const direction: PowerGapDirection = editingEntry.gapDirection ?? "stronger";
                    const activePresets =
                      direction === "weaker" ? POWER_GAP_WEAKER_PRESETS : POWER_GAP_PRESETS;
                    const normQ = gapTargetQuery
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .trim()
                      .toLowerCase();
                    const mentionOptions = entries.filter((e) => {
                      if (e.id === editingEntry.id || e.hidden) return false;
                      if (!normQ) return true;
                      const sMeta = sagaMap.get(e.sagaId);
                      const hay = `#${e.rank} ${e.name} ${e.formLabel} ${sMeta?.shortLabel ?? ""}`
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")
                        .toLowerCase();
                      return normQ.split(/\s+/).every((tok) => hay.includes(tok));
                    });
                    const previewBadge = editingEntry.gapOverNext
                      ? formatIntuitiveGapBadge(
                          editingEntry.gapOverNext,
                          activeTarget?.name,
                          editingEntry.gapNote,
                          direction,
                        )
                      : null;
                    const previewConf = getGapConfidenceMeta(editingEntry.gapConfidence);

                    return (
                      <>
                        {/* Live preview header */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-amber-200">
                            {tUi("comparaison_de_puissance_12f005t")}{" "}
                            {activeTarget
                              ? `par rapport à ${activeTarget.name} (#${activeTarget.rank})`
                              : "(sans BP officiel)"}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {previewBadge && (
                              <span
                                className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-black ${previewBadge.cls}`}
                              >
                                {previewBadge.label}
                              </span>
                            )}
                            {previewConf && (
                              <span
                                className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${previewConf.badgeCls}`}
                              >
                                {previewConf.shortLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Direct Character Mention Picker (any fighter in the entire roster!) */}
                        <div className="space-y-1.5 rounded-lg border border-cyan-400/25 bg-black/45 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-cyan-200">
                              {tUi("personnage_compare_juste_e_22empdp")}
                            </span>
                            {editingEntry.gapTargetId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEntry({
                                    ...editingEntry,
                                    gapTargetId: undefined,
                                    gapDirection: "stronger",
                                  });
                                  setGapTargetQuery("");
                                }}
                                className="rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold text-white/75 hover:text-white"
                              >
                                {tUi("revenir_au_rang_en_dessous_ksp03q3")}
                              </button>
                            )}
                          </div>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            <input
                              aria-label={tUi("mentionner_un_perso_ex_gok_3jl90n5")}
                              type="text"
                              value={gapTargetQuery}
                              onChange={(ev) => setGapTargetQuery(ev.target.value)}
                              placeholder={tUi("mentionner_un_perso_ex_gok_3jl90n5")}
                              className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
                            />
                            <select
                              aria-label={tUi("a11y_select_field")}
                              value={editingEntry.gapTargetId ?? ""}
                              onChange={(ev) =>
                                setEditingEntry({
                                  ...editingEntry,
                                  gapTargetId: ev.target.value || undefined,
                                })
                              }
                              className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] font-semibold text-white focus:border-cyan-400 focus:outline-none"
                            >
                              <option value="">
                                {nextBelow
                                  ? `Par défaut : juste en dessous (${nextBelow.name} #${nextBelow.rank})`
                                  : "Par défaut : personnage juste en dessous"}
                              </option>
                              {mentionOptions.map((e) => (
                                <option key={e.id} value={e.id}>
                                  #{e.rank} · {e.name} — {e.formLabel}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Direction Toggle: Stronger vs Weaker */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingEntry({
                                ...editingEntry,
                                gapDirection: "stronger",
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition ${
                              direction === "stronger"
                                ? "border-amber-300 bg-amber-400 text-black shadow"
                                : "border-white/15 bg-black/50 text-white/75 hover:border-amber-400/50"
                            }`}
                          >
                            {tUi("plus_fort_que_hpxj4hh")}{" "}
                            {activeTarget ? activeTarget.name : "la cible"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingEntry({
                                ...editingEntry,
                                gapDirection: "weaker",
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition ${
                              direction === "weaker"
                                ? "border-sky-300 bg-sky-400 text-black shadow"
                                : "border-white/15 bg-black/50 text-white/75 hover:border-sky-400/50"
                            }`}
                          >
                            {tUi("moins_fort_que_3v1v1f0")}{" "}
                            {activeTarget ? activeTarget.name : "la cible"}
                          </button>
                        </div>

                        {/* Preset Multiplier & Percentage Buttons */}
                        <div className="flex flex-wrap gap-1.5">
                          {activePresets.map((p) => {
                            const active =
                              typeof editingEntry.gapOverNext === "number" &&
                              Math.abs(editingEntry.gapOverNext - p.ratio) < 0.008;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  const bounds = editingEntry.gapConfidence
                                    ? computeConfidenceBounds(p.ratio, editingEntry.gapConfidence)
                                    : { gapMin: undefined, gapMax: undefined };
                                  setEditingEntry({
                                    ...editingEntry,
                                    gapOverNext: Math.round(p.ratio * 1000) / 1000,
                                    gapDirection: direction,
                                    gapMin: bounds.gapMin,
                                    gapMax: bounds.gapMax,
                                  });
                                }}
                                title={p.desc}
                                className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                                  active
                                    ? direction === "weaker"
                                      ? "border-sky-300 bg-sky-400 text-black"
                                      : "border-amber-300 bg-amber-400 text-black"
                                    : "border-white/15 bg-black/50 text-white/80 hover:border-amber-400/60"
                                }`}
                              >
                                {p.shortLabel}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() =>
                              setEditingEntry({
                                ...editingEntry,
                                gapOverNext: undefined,
                                gapTargetId: undefined,
                                gapDirection: undefined,
                                gapConfidence: undefined,
                                gapMin: undefined,
                                gapMax: undefined,
                              })
                            }
                            className="rounded-lg border border-white/15 bg-white/[0.04] px-2 py-1 text-[10px] text-white/60 hover:text-white"
                          >
                            {tUi("reinitialiser_auto_v6v4y7c")}
                          </button>
                        </div>

                        {/* Intuitive Certainty Buttons */}
                        <div className="space-y-1.5 rounded-lg border border-white/10 bg-black/40 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-white/85">
                              {tUi("niveau_de_certitude_affich_d55g58d")}
                            </span>
                            {previewConf && (
                              <span className="text-[10px] text-white/55">{previewConf.desc}</span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {POWER_GAP_CONFIDENCE_OPTIONS.map((c) => {
                              const active = editingEntry.gapConfidence === c.id;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    const nextConf = active ? undefined : c.id;
                                    const bounds =
                                      editingEntry.gapOverNext && nextConf
                                        ? computeConfidenceBounds(
                                            editingEntry.gapOverNext,
                                            nextConf,
                                          )
                                        : { gapMin: undefined, gapMax: undefined };
                                    setEditingEntry({
                                      ...editingEntry,
                                      gapConfidence: nextConf,
                                      gapMin: bounds.gapMin,
                                      gapMax: bounds.gapMax,
                                    });
                                  }}
                                  title={c.desc}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                                    active
                                      ? c.activeBtnCls
                                      : "border-white/15 bg-black/55 text-white/80 hover:border-white/40"
                                  }`}
                                >
                                  {c.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            aria-label={tUi("libre_12_2_5_25_3_0_5_37dqshg")}
                            type="text"
                            key={`gap-free-${editingEntry.id}-${direction}-${editingEntry.gapOverNext ?? ""}`}
                            placeholder={tUi("libre_12_2_5_25_3_0_5_37dqshg")}
                            defaultValue={
                              editingEntry.gapOverNext
                                ? direction === "weaker"
                                  ? editingEntry.gapOverNext < 1.95
                                    ? `-${Math.round((1 - 1 / editingEntry.gapOverNext) * 1000) / 10}%`
                                    : `÷${formatPowerGapRatio(editingEntry.gapOverNext).replace(/^×/, "")}`
                                  : formatPowerGapRatio(editingEntry.gapOverNext)
                                : ""
                            }
                            onBlur={(ev) => {
                              const parsed = parsePowerGapInputWithDirection(
                                ev.target.value,
                                direction,
                              );
                              if (parsed !== null) {
                                const bounds = editingEntry.gapConfidence
                                  ? computeConfidenceBounds(
                                      parsed.ratio,
                                      editingEntry.gapConfidence,
                                    )
                                  : { gapMin: undefined, gapMax: undefined };
                                setEditingEntry({
                                  ...editingEntry,
                                  gapOverNext: parsed.ratio,
                                  gapDirection: parsed.direction,
                                  gapMin: bounds.gapMin,
                                  gapMax: bounds.gapMax,
                                });
                              }
                            }}
                            className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-white placeholder:text-white/35 focus:border-amber-400 focus:outline-none"
                          />
                          <input
                            aria-label={tUi("precision_courte_ex_multip_1rlotvw")}
                            type="text"
                            value={editingEntry.gapNote ?? ""}
                            onChange={(ev) =>
                              setEditingEntry({
                                ...editingEntry,
                                gapNote: ev.target.value || undefined,
                              })
                            }
                            placeholder={tUi("precision_courte_ex_multip_1rlotvw")}
                            className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-white placeholder:text-white/35 focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("nom_du_bloc_ex_quo_optionn_eu1accj")}
                  </span>
                  <input
                    value={editingEntry.tieGroupLabel ?? ""}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        tieGroupLabel: ev.target.value || undefined,
                      })
                    }
                    placeholder={tUi("ex_palier_des_12_anges_ejxnq6n")}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("slug_dossier_faq_associe_o_sny81ze")}
                  </span>
                  <input
                    value={editingEntry.faqSlug ?? ""}
                    onChange={(ev) =>
                      setEditingEntry({
                        ...editingEntry,
                        faqSlug: ev.target.value || undefined,
                      })
                    }
                    placeholder={tUi("ex_kid_buu_ennemi_plus_ter_m2n99aj")}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-white/12 bg-black/45 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white/90">
                    {tUi("exploits_attributs_liste_a_2ibr5sm")} {(editingEntry.feats ?? []).length}{" "}
                    {tUi("coche_3he4biu")}
                    {(editingEntry.feats ?? []).length > 1 ? tUi("s_nvxhlyt") : ""})
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={tUi("filtrer_la_liste_2bd8yqj")}
                      type="text"
                      value={featSearch}
                      onChange={(ev) => setFeatSearch(ev.target.value)}
                      placeholder={tUi("filtrer_la_liste_2bd8yqj")}
                      className="w-36 rounded-lg border border-white/15 bg-black/60 px-2 py-1 text-[11px] text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
                    />
                    {(editingEntry.feats ?? []).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEditingEntry({ ...editingEntry, feats: [] })}
                        className="rounded-lg border border-white/15 bg-white/[0.05] px-2 py-1 text-[10px] font-bold text-white/70 hover:text-rose-200"
                      >
                        {tUi("tout_decocher_3a0vejh")}
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
                  {POWER_CONSENSUS_FEAT_CATEGORIES.map((cat) => {
                    const q = featSearch.trim().toLowerCase();
                    const catItems = POWER_CONSENSUS_FEATS.filter(
                      (f) =>
                        f.category === cat &&
                        (!q ||
                          f.label.toLowerCase().includes(q) ||
                          f.shortLabel.toLowerCase().includes(q)),
                    );
                    if (catItems.length === 0) return null;
                    return (
                      <div key={cat} className="space-y-1.5">
                        <p className="text-[10px] font-black uppercase tracking-wider text-amber-300/85">
                          {cat}
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {catItems.map((f) => {
                            const currentFeats = editingEntry.feats ?? [];
                            const checked = currentFeats.includes(f.id);
                            return (
                              <label
                                key={f.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                                  checked
                                    ? `${f.cls} font-bold`
                                    : "border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25 hover:text-white"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const next = checked
                                      ? currentFeats.filter((x) => x !== f.id)
                                      : [...currentFeats, f.id];
                                    setEditingEntry({ ...editingEntry, feats: next });
                                  }}
                                  className="h-3.5 w-3.5 shrink-0 accent-amber-400"
                                />
                                <span className="truncate" title={f.label}>
                                  {f.label}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 rounded-xl border border-rose-400/25 bg-rose-500/[0.06] p-3 sm:grid-cols-[auto_1fr] sm:items-center">
                <label className="flex items-center gap-2 font-semibold text-rose-200">
                  <input
                    type="checkbox"
                    checked={Boolean(editingEntry.needsReview)}
                    onChange={(ev) =>
                      setEditingEntry({ ...editingEntry, needsReview: ev.target.checked })
                    }
                    className="h-4 w-4 accent-rose-400"
                  />
                  <span>{tUi("a_reverifier_prive_2p8df9d")}</span>
                </label>
                <input
                  aria-label={tUi("note_privee_admin_visible__1a1r312")}
                  value={editingEntry.reviewNote ?? ""}
                  onChange={(ev) =>
                    setEditingEntry({ ...editingEntry, reviewNote: ev.target.value || undefined })
                  }
                  placeholder={tUi("note_privee_admin_visible__1a1r312")}
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-white placeholder:text-white/35 focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.05] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-cyan-200">
                    {tUi("illustration_du_personnage_61o2j81")}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/55 bg-cyan-500/20 px-3 py-1.5 text-[11px] font-black text-cyan-100 transition hover:bg-cyan-500/35">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImage
                      ? tUi("envoi_en_cours_1xlz5pk")
                      : tUi("importer_rogner_q4jeggd")}
                    <input
                      type="file"
                      accept={ADMIN_IMAGE_ACCEPT}
                      disabled={uploadingImage}
                      onChange={(ev) => {
                        const file = ev.target.files?.[0];
                        ev.target.value = "";
                        if (!file) return;
                        setUploadImageError(null);
                        setCropRequest({ file, target: "edit" });
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {uploadImageError && (
                  <p className="text-[11px] font-semibold text-rose-300">{uploadImageError}</p>
                )}
                <div className="grid gap-3 sm:grid-cols-[1fr_5rem] sm:items-end">
                  <label className="block space-y-1">
                    <span className="font-semibold text-white/75">
                      {tUi("ou_url_directe_wiki_dokkan_vnaxou8")}
                    </span>
                    <input
                      value={editingEntry.imageUrl ?? ""}
                      onChange={(ev) =>
                        setEditingEntry({
                          ...editingEntry,
                          imageUrl: ev.target.value || null,
                          imageOrigin: ev.target.value ? "custom" : editingEntry.imageOrigin,
                        })
                      }
                      placeholder={tUi("https_2xg8pym")}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
                    />
                  </label>
                  <div className="h-16 w-16 overflow-hidden rounded-xl border border-white/20 bg-black/60">
                    {editingEntry.imageUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={editingEntry.imageUrl}
                        alt={tUi("apercu_3d65ibd")}
                        className="h-full w-full object-cover object-top"
                      />
                    )}
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">{tUi("justification_11sepfq")}</span>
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
                  <span className="font-semibold text-white/80">{tUi("source_rj3u93j")}</span>
                  <input
                    value={editingEntry.source}
                    onChange={(ev) => setEditingEntry({ ...editingEntry, source: ev.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("slug_fiche_wiki_278eays")}
                  </span>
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
                    {tUi("supprimer_1zrb1qp")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingEntry({ ...editingEntry, hidden: !editingEntry.hidden })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 font-semibold text-white/80 hover:border-amber-400"
                  >
                    {editingEntry.hidden ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    {editingEntry.hidden ? tUi("reafficher_1z140mg") : tUi("masquer_2u1g7j4")}
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEntry(null)}
                    className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-white/75 hover:text-white"
                  >
                    {tUi("annuler_3e4yvwb")}
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 font-black text-black hover:brightness-110"
                  >
                    {tUi("appliquer_hxnuckm")}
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
          aria-label={tUi("modifier_une_saga_3mdvc7h")}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#10121c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">
                {tUi("modifier_la_saga_1yjixn2")} {editingSaga.shortLabel}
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
                <span className="font-semibold text-white/80">{tUi("badge_court_3b7mi0b")}</span>
                <input
                  required
                  value={editingSaga.shortLabel}
                  onChange={(ev) => setEditingSaga({ ...editingSaga, shortLabel: ev.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">{tUi("titre_complet_13jrcsr")}</span>
                <input
                  required
                  value={editingSaga.title}
                  onChange={(ev) => setEditingSaga({ ...editingSaga, title: ev.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">{tUi("sous_titre_k1odez7")}</span>
                <textarea
                  rows={2}
                  value={editingSaga.subtitle}
                  onChange={(ev) => setEditingSaga({ ...editingSaga, subtitle: ev.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <div className="space-y-2">
                <span className="font-semibold text-white/80">
                  {tUi("couleur_d_accent_dgbytbf")}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    aria-label={tUi("a11y_input_field")}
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
                        editingSaga.accentHex === hex
                          ? "border-white scale-110"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={tUi("choisir_la_couleur_p0_19450bh", { p0: hex })}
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
                  {tUi("annuler_3e4yvwb")}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2 font-black text-black hover:brightness-110"
                >
                  {tUi("appliquer_hxnuckm")}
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
          aria-label={tUi("ajouter_un_personnage_ou_u_1lox9gl")}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10121c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">
                {tUi("ajouter_un_personnage_une__2qly5iv")}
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
                  <span className="font-semibold text-white/80">{tUi("nom_2dvmtqp")}</span>
                  <input
                    required
                    value={newEntryForm.name}
                    onChange={(ev) => setNewEntryForm({ ...newEntryForm, name: ev.target.value })}
                    placeholder={tUi("ex_son_goku_super_saiyan_g_1lgxbwt")}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("forme_version_7g6bgl3")}
                  </span>
                  <input
                    value={newEntryForm.formLabel}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, formLabel: ev.target.value })
                    }
                    placeholder={tUi("ex_battle_of_gods_rituel_2fccq8r")}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">{tUi("saga_3562mtn")}</span>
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
                  <span className="font-semibold text-white/80">
                    {tUi("puissance_officielle_optio_1eo9x37")}
                  </span>
                  <input
                    value={newEntryForm.officialPowerNote}
                    onChange={(ev) =>
                      setNewEntryForm({ ...newEntryForm, officialPowerNote: ev.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/[0.05] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-fuchsia-200">
                    {tUi("illustration_import_sans_l_uebj6b4")}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-fuchsia-400/55 bg-fuchsia-500/20 px-3 py-1.5 text-[11px] font-black text-fuchsia-100 transition hover:bg-fuchsia-500/35">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImage
                      ? tUi("envoi_en_cours_1xlz5pk")
                      : tUi("importer_rogner_q4jeggd")}
                    <input
                      type="file"
                      accept={ADMIN_IMAGE_ACCEPT}
                      disabled={uploadingImage}
                      onChange={(ev) => {
                        const file = ev.target.files?.[0];
                        ev.target.value = "";
                        if (!file) return;
                        setUploadImageError(null);
                        setCropRequest({ file, target: "new" });
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {uploadImageError && (
                  <p className="text-[11px] font-semibold text-rose-300">{uploadImageError}</p>
                )}
                <div className="grid gap-3 sm:grid-cols-[1fr_4.5rem] sm:items-end">
                  <label className="block space-y-1">
                    <span className="font-semibold text-white/75">
                      {tUi("ou_url_d_image_eiprpfk")}
                    </span>
                    <input
                      value={newEntryForm.imageUrl}
                      onChange={(ev) =>
                        setNewEntryForm({ ...newEntryForm, imageUrl: ev.target.value })
                      }
                      placeholder={tUi("https_2xg8pym")}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                    />
                  </label>
                  <div className="h-14 w-14 overflow-hidden rounded-xl border border-white/20 bg-black/60">
                    {newEntryForm.imageUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={newEntryForm.imageUrl}
                        alt={tUi("apercu_3d65ibd")}
                        className="h-full w-full object-cover object-top"
                      />
                    )}
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-white/80">{tUi("justification_11sepfq")}</span>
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
                  <span className="font-semibold text-white/80">{tUi("source_rj3u93j")}</span>
                  <input
                    value={newEntryForm.source}
                    onChange={(ev) => setNewEntryForm({ ...newEntryForm, source: ev.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-white/80">
                    {tUi("slug_fiche_wiki_278eays")}
                  </span>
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
                  {tUi("annuler_3e4yvwb")}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-fuchsia-400 to-cyan-400 px-4 py-2 font-black text-black hover:brightness-110"
                >
                  {tUi("ajouter_au_classement_2mbiqyf")}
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
          isAdmin={isAdmin}
          editMode={editMode}
          onQuickGapChange={(id, r) => setEntryGapOverNext(id, r)}
          onClose={() => setComparePair(null)}
        />
      )}
      {/* ── FLOATING QUICK-JUMP RAIL (#19) ── */}
      {!presentationMode && (
        <nav
          aria-label={tUi("navigation_rapide_paliers_yefa0v7")}
          className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-1 rounded-2xl border border-white/12 bg-[#0b0d17]/90 p-1.5 shadow-2xl backdrop-blur-md 2xl:flex"
        >
          <a
            href="#power-consensus"
            title={tUi("haut_de_page_1npljer")}
            className="rounded-lg px-2 py-1 text-center text-[10px] font-black text-white/70 hover:bg-white/10 hover:text-white"
          >
            {tUi("top_1sqdc6p")}
          </a>
          {PWS_MAJOR_TIER_GROUPS.slice(1, 10).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTierFilter(tierFilter === t.id ? "ALL" : t.id);
                window.scrollTo({ top: 240, behavior: "smooth" });
              }}
              title={t.label}
              className={`rounded-lg px-1.5 py-1 text-[10px] font-black transition ${
                tierFilter === t.id
                  ? "bg-amber-400 text-black"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
              style={tierFilter === t.id ? undefined : { color: t.accentHex }}
            >
              {t.shortLabel.replace("Tier ", "T")}
            </button>
          ))}
        </nav>
      )}

      {/* ── MODAL 6: CONSISTENCY AUDIT (#2) ── */}
      {showAuditModal && (
        <AuditModal
          issues={auditIssues}
          entries={entries}
          isAdmin={isAdmin}
          onEditEntry={(entry) => setEditingEntry(entry)}
          onClose={() => setShowAuditModal(false)}
        />
      )}

      {/* ── MODAL 7: SNAPSHOTS & VERSIONING (#4) ── */}
      {showSnapshotsModal && (
        <SnapshotsModal
          snapshots={snapshots}
          entries={entries}
          onSaveSnapshot={handleSaveSnapshot}
          onRestoreSnapshot={handleRestoreSnapshot}
          onDeleteSnapshot={handleDeleteSnapshot}
          onImportJson={handleImportJson}
          onClose={() => setShowSnapshotsModal(false)}
        />
      )}

      {/* ── MODAL 8: CHARACTER PROGRESSION CURVE (#8) ── */}
      {progressionSlug && (
        <CharacterProgressionModal
          initialSlug={progressionSlug}
          entries={entries}
          sagas={sagas}
          sagaMap={sagaMap}
          onClose={() => setProgressionSlug(null)}
        />
      )}

      {/* ── MODAL 9: GLOBAL / SAGA LOGARITHMIC POWER CURVE (#5) ── */}
      {showGlobalCurveModal && (
        <GlobalCurveModal
          entries={entries}
          sagas={sagas}
          sagaMap={sagaMap}
          onClose={() => setShowGlobalCurveModal(false)}
        />
      )}

      {/* ── MODAL 10: COMPLETE TIERING SYSTEM, SPEED & COSMOLOGY GUIDE ── */}
      {showTieringGuideModal && (
        <TieringGuideModal onClose={() => setShowTieringGuideModal(false)} />
      )}

      {/* ── MODAL 11: UNLIMITED-SIZE IMAGE CROPPER & R2 UPLOAD ── */}
      {cropRequest && (
        <ImageCropDialog
          file={cropRequest.file}
          defaultAspect="square"
          aspectBadges={{ square: "Recommandé PWS" }}
          onCancel={() => setCropRequest(null)}
          onConfirm={(cropped) => void handleCroppedImageUpload(cropped, cropRequest.target)}
        />
      )}

      {/* ── MODAL 12: PUBLIC CONTRIBUTION / CHANGE PROPOSAL ── */}
      {proposingEntry && (
        <ProposalFormModal
          initialEntry={proposingEntry}
          allEntries={entries}
          sagas={sagas}
          onSubmitted={(msg) => setSaveNotice({ ok: true, text: msg })}
          onClose={() => setProposingEntry(null)}
        />
      )}

      {/* ── MODAL 13: ADMIN-ONLY PROPOSALS INBOX ── */}
      {isAdmin && showProposalsInbox && (
        <ProposalsInboxModal
          proposals={adminProposals}
          sagas={sagas}
          onApplyAndApprove={handleApplyAndApproveProposal}
          onStatusAction={handleProposalStatusAction}
          onUseImageAsPortrait={handleUseProposalImageAsPortrait}
          onRefresh={refreshAdminProposals}
          onClose={() => setShowProposalsInbox(false)}
        />
      )}
    </section>
  );
}
