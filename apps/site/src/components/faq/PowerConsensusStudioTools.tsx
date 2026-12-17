// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Equal,
  ExternalLink,
  GitCompareArrows,
  Image as ImageIcon,
  Inbox,
  Link2,
  Network,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Wand2,
  X,
} from "lucide-react";
import type { PowerConsensusSagaMeta, ResolvedPowerConsensusEntry } from "@/lib/power-consensus";
import {
  POWER_GAP_PRESETS,
  SCALING_OP_LABELS,
  comparePwsTiers,
  computeDuelWinProbability,
  computeHypotheticalLogPowers,
  describeCombatGap,
  detectOfficialMultiplier,
  formatHypotheticalBp,
  formatPowerGapRatio,
  getTierMeta,
  hasOfficialNumericBp,
  type PowerConsensusScalingLink,
  type PowerConsensusScalingOp,
  type ScalingContradiction,
} from "@/lib/power-consensus-shared";
import type { PwsChangeProposal } from "@/lib/pws-proposals-types";
import { exportDuelPng } from "@/components/faq/PowerConsensusAdvancedPanels";

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/* ── 1. SCALING CHAINS, INTERACTIVE GRAPH & CONTRADICTION DETECTOR PANEL (#9 & #10) ── */

export function ScalingChainsPanel({
  entries,
  links,
  contradictions,
  isAdmin,
  editMode,
  proposals = [],
  pendingProposalsCount = 0,
  onOpenProposalsInbox,
  onApplyAndApproveProposal,
  onStatusActionProposal,
  onRefreshProposals,
  onAddLink,
  onDeleteLink,
  onFixContradiction,
}: {
  entries: ResolvedPowerConsensusEntry[];
  links: PowerConsensusScalingLink[];
  contradictions: ScalingContradiction[];
  isAdmin: boolean;
  editMode: boolean;
  proposals?: PwsChangeProposal[];
  pendingProposalsCount?: number;
  onOpenProposalsInbox?: () => void;
  onApplyAndApproveProposal?: (prop: PwsChangeProposal) => Promise<void>;
  onStatusActionProposal?: (id: string, action: "reject" | "delete") => Promise<void>;
  onRefreshProposals?: () => Promise<void>;
  onAddLink: (link: PowerConsensusScalingLink) => void;
  onDeleteLink: (linkId: string) => void;
  onFixContradiction: (contradiction: ScalingContradiction) => void;
}) {
  const tUi = useTranslations("uiInline");
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "graph" | "proposals">("list");
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null);
  const [showResolvedProposals, setShowResolvedProposals] = useState(false);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [op, setOp] = useState<PowerConsensusScalingOp>(">");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  const visibleProposals = useMemo(
    () => (showResolvedProposals ? proposals : proposals.filter((p) => p.status === "pending")),
    [proposals, showResolvedProposals],
  );

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const contradictionIds = useMemo(
    () => new Set(contradictions.map((c) => c.link.id)),
    [contradictions],
  );

  const visibleLinks = useMemo(
    () => links.filter((l) => entryMap.has(l.fromId) && entryMap.has(l.toId)),
    [links, entryMap],
  );

  const graphNodes = useMemo(() => {
    const nodeIds = new Set<string>();
    for (const l of visibleLinks) {
      nodeIds.add(l.fromId);
      nodeIds.add(l.toId);
    }
    return [...nodeIds]
      .map((id) => entryMap.get(id))
      .filter((e): e is ResolvedPowerConsensusEntry => Boolean(e))
      .sort((a, b) => (a.rank || 9999) - (b.rank || 9999));
  }, [visibleLinks, entryMap]);

  const focusedLinks = useMemo(() => {
    if (!focusedNodeId) return visibleLinks;
    return visibleLinks.filter((l) => l.fromId === focusedNodeId || l.toId === focusedNodeId);
  }, [visibleLinks, focusedNodeId]);

  const fromOptions = useMemo(() => {
    const q = normalizeSearchText(fromQuery.trim());
    return entries
      .filter((e) => !e.hidden)
      .filter((e) => !q || normalizeSearchText(`#${e.rank} ${e.name} ${e.formLabel}`).includes(q));
  }, [entries, fromQuery]);

  const toOptions = useMemo(() => {
    const q = normalizeSearchText(toQuery.trim());
    return entries
      .filter((e) => !e.hidden)
      .filter((e) => !q || normalizeSearchText(`#${e.rank} ${e.name} ${e.formLabel}`).includes(q));
  }, [entries, toQuery]);

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!fromId || !toId || fromId === toId) return;
    onAddLink({
      id: `link-${Date.now().toString(36)}`,
      fromId,
      toId,
      op,
      source: source.trim() || "Classement PWS DBFR",
      note: note.trim() || undefined,
      evidenceUrl: evidenceUrl.trim() || undefined,
    });
    setSource("");
    setNote("");
    setEvidenceUrl("");
  }

  return (
    <div className="rounded-xl border border-white/12 bg-gradient-to-r from-violet-500/[0.08] via-black/55 to-cyan-500/[0.08] px-3.5 py-2.5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/45 bg-violet-500/20 px-2.5 py-1 text-xs font-black text-violet-200">
            <Link2 className="h-3.5 w-3.5" />
            {tUi("chaines_de_scaling_1fx04x6")}
            {visibleLinks.length})
          </span>
          {contradictions.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-rose-500/20 px-2.5 py-1 text-[11px] font-black text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {contradictions.length}{" "}
              {contradictions.length > 1
                ? tUi("contradictions_detectees_2rsdb2d")
                : tUi("contradiction_detectee_2fbgm3a")}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {tUi("0_contradiction_classement_s1za6b2")}
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setViewMode("proposals");
                setOpen(true);
                void onRefreshProposals?.();
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-black transition ${
                pendingProposalsCount > 0
                  ? "border-amber-400/75 bg-amber-500/25 text-amber-100 shadow-sm shadow-amber-500/20 hover:bg-amber-400 hover:text-black"
                  : "border-white/20 bg-white/[0.06] text-white/80 hover:border-amber-400/50 hover:text-amber-100"
              }`}
              title={tUi("voir_les_propositions_de_s_chobex1")}
            >
              <Inbox className="h-3.5 w-3.5" />
              {tUi("propositions_de_scale_3k2qsxb")}
              {pendingProposalsCount})
              {pendingProposalsCount > 0 && (
                <span className="h-2 w-2 rounded-full bg-amber-300 animate-pulse" />
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {open && (
            <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-lg px-2.5 py-1 ${
                  viewMode === "list"
                    ? "bg-violet-400 text-black"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {tUi("cartes_39mdjo2")}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("graph")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  viewMode === "graph" ? "bg-cyan-400 text-black" : "text-white/70 hover:text-white"
                }`}
              >
                <Network className="h-3 w-3" />
                {tUi("graphe_kidmha8")}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setViewMode("proposals");
                    void onRefreshProposals?.();
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                    viewMode === "proposals"
                      ? "bg-amber-400 text-black"
                      : pendingProposalsCount > 0
                        ? "text-amber-200 hover:text-white"
                        : "text-white/70 hover:text-white"
                  }`}
                >
                  <Inbox className="h-3 w-3" />
                  {tUi("propositions_3vdcswr")}
                  {pendingProposalsCount})
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-bold text-white/85 transition hover:border-violet-400/50 hover:text-white"
          >
            {open ? tUi("masquer_les_chaines_391tfg6") : tUi("inspecter_les_chaines_preu_mxz87hc")}
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
          {contradictions.length > 0 && (
            <div className="space-y-2 rounded-xl border border-rose-400/45 bg-rose-500/10 p-3">
              <p className="text-xs font-black uppercase tracking-wider text-rose-200">
                {tUi("contradictions_a_resoudre_1d9v0c7")}
              </p>
              <div className="space-y-1.5">
                {contradictions.map((c) => (
                  <div
                    key={c.link.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-400/30 bg-black/45 px-3 py-2 text-xs"
                  >
                    <span className="text-rose-100">{c.reason}</span>
                    {isAdmin && editMode && (
                      <button
                        type="button"
                        onClick={() => onFixContradiction(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-black text-emerald-200 hover:bg-emerald-500/35"
                      >
                        <Wand2 className="h-3 w-3" />
                        {tUi("corriger_automatiquement_a9e0pc9")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {isAdmin && pendingProposalsCount > 0 && viewMode !== "proposals" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-500/12 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-bold text-amber-100">
                <Inbox className="h-4 w-4 text-amber-300" />
                {pendingProposalsCount}{" "}
                {pendingProposalsCount > 1
                  ? tUi("propositions_de_scale_en_a_1ppqv4y")
                  : tUi("proposition_de_scale_en_at_2ao86hw")}
              </span>
              <button
                type="button"
                onClick={() => setViewMode("proposals")}
                className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-black hover:brightness-110"
              >
                {tUi("voir_ici_28b8v08")}
              </button>
            </div>
          )}

          {viewMode === "proposals" && isAdmin ? (
            <div className="space-y-3 rounded-2xl border border-amber-400/35 bg-black/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-200">
                    <ShieldCheck className="h-4 w-4 text-amber-300" />
                    {tUi("propositions_de_scale_modi_3p6yav3")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/60">
                    {tUi("les_justifications_et_preu_3fg0ab2")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowResolvedProposals((v) => !v)}
                    className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:text-white"
                  >
                    {showResolvedProposals
                      ? `Masquer traitées (${proposals.length - pendingProposalsCount})`
                      : `Afficher tout (${proposals.length})`}
                  </button>
                  {onRefreshProposals && (
                    <button
                      type="button"
                      onClick={() => void onRefreshProposals()}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:text-white"
                    >
                      <RefreshCw className="h-3 w-3" />
                      {tUi("actualiser_nnm6xj0")}
                    </button>
                  )}
                  {onOpenProposalsInbox && (
                    <button
                      type="button"
                      onClick={onOpenProposalsInbox}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-black text-cyan-100 hover:bg-cyan-400 hover:text-black"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {tUi("boite_complete_images_2iy1ixu")}
                    </button>
                  )}
                </div>
              </div>

              {visibleProposals.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-white/60">
                  {tUi("aucune_proposition_126vowp")}{" "}
                  {showResolvedProposals ? "" : tUi("en_attente_2faczia")}
                  {tUi("pour_le_moment_o2znrek")}
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {visibleProposals.map((prop) => {
                    const isBusy = busyProposalId === prop.id;
                    const ch = prop.changes;
                    const diffBadges: string[] = [];
                    if (ch.proposedRank && ch.proposedRank !== prop.entryCurrentRank) {
                      diffBadges.push(
                        `Rang #${prop.entryCurrentRank} → #${ch.proposedRank}${ch.tiedWithPrev ? " (ex-æquo)" : ""}`,
                      );
                    }
                    if (ch.tierId) diffBadges.push(`Tier → ${ch.tierId}`);
                    if (ch.speedTier) diffBadges.push(`Vitesse → ${ch.speedTier}`);
                    if (ch.officialPowerNote) diffBadges.push(`BP → ${ch.officialPowerNote}`);
                    if (typeof ch.gapOverNext === "number") {
                      diffBadges.push(`Écart → ${formatPowerGapRatio(ch.gapOverNext)}`);
                    }
                    if (ch.formLabel) diffBadges.push(`Forme → ${ch.formLabel}`);
                    if (ch.source) diffBadges.push(`Source modifiée`);
                    if (ch.justification) diffBadges.push(`Justification fiche modifiée`);

                    return (
                      <div
                        key={prop.id}
                        className={`flex flex-col gap-2.5 rounded-xl border p-3 text-xs ${
                          prop.status === "pending"
                            ? "border-amber-400/45 bg-amber-500/[0.07]"
                            : prop.status === "approved"
                              ? "border-emerald-400/30 bg-emerald-500/[0.05] opacity-80"
                              : "border-white/10 bg-white/[0.03] opacity-70"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-black text-white">{prop.entryName}</span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/75">
                                {ch.targetScope === "saga"
                                  ? tUi("saga_3562mtn")
                                  : tUi("general_sx98i0m")}{" "}
                                · #{prop.entryCurrentRank}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                  prop.status === "pending"
                                    ? "bg-amber-400/25 text-amber-200"
                                    : prop.status === "approved"
                                      ? "bg-emerald-400/25 text-emerald-200"
                                      : "bg-rose-400/25 text-rose-200"
                                }`}
                              >
                                {prop.status === "pending"
                                  ? "En attente"
                                  : prop.status === "approved"
                                    ? "Approuvée"
                                    : "Refusée"}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-white/55">
                              {tUi("par_dmrpcuh")}{" "}
                              <span className="font-bold text-white/80">{prop.authorName}</span> ·{" "}
                              {new Date(prop.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {diffBadges.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {diffBadges.map((b, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-100"
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="rounded-lg border border-white/10 bg-black/55 p-2.5">
                          <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                            {tUi("argumentaire_prive_admin_u_1eyypti")}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-white/85">
                            {prop.privateArgument}
                          </p>
                        </div>

                        {prop.evidenceImages.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-fuchsia-200">
                              <ImageIcon className="h-3 w-3" />
                              {prop.evidenceImages.length}{" "}
                              {prop.evidenceImages.length > 1
                                ? tUi("preuves_visuelles_2w0j22u")
                                : tUi("preuve_visuelle_1n8j3l1")}{" "}
                              {tUi("non_stockees_r2_2hwxznf")}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {prop.evidenceImages.slice(0, 4).map((img) => (
                                <button
                                  key={img.id}
                                  type="button"
                                  onClick={() => onOpenProposalsInbox?.()}
                                  className="h-11 w-16 overflow-hidden rounded-md border border-white/20 bg-black/70 hover:border-amber-400"
                                  title={tUi("ouvrir_en_grand_dans_la_bo_192yfkn")}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={img.savedSiteUrl || img.dataUrl}
                                    alt={img.name}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                          {prop.status === "pending" ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {onApplyAndApproveProposal && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyProposalId(prop.id);
                                    try {
                                      await onApplyAndApproveProposal(prop);
                                    } finally {
                                      setBusyProposalId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-black text-black hover:brightness-110 disabled:opacity-50"
                                >
                                  <Check className="h-3 w-3" />
                                  {tUi("appliquer_approuver_2wf94s8")}
                                </button>
                              )}
                              {onStatusActionProposal && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyProposalId(prop.id);
                                    try {
                                      await onStatusActionProposal(prop.id, "reject");
                                    } finally {
                                      setBusyProposalId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35 disabled:opacity-50"
                                >
                                  <X className="h-3 w-3" />
                                  {tUi("refuser_11undvs")}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-white/50">
                              {tUi("deja_traitee_1kczg3r")}
                            </span>
                          )}
                          {onOpenProposalsInbox && (
                            <button
                              type="button"
                              onClick={onOpenProposalsInbox}
                              className="text-[11px] font-bold text-cyan-300 hover:underline"
                            >
                              {tUi("ouvrir_en_grand_231t8pl")}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : viewMode === "graph" ? (
            <div className="space-y-3 rounded-2xl border border-cyan-400/25 bg-black/55 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="font-bold text-cyan-200">
                  {tUi("clique_sur_un_combattant_p_729fg9q")}
                </p>
                {focusedNodeId && (
                  <button
                    type="button"
                    onClick={() => setFocusedNodeId(null)}
                    className="rounded-lg border border-white/15 px-2 py-0.5 text-[11px] text-white/75 hover:text-white"
                  >
                    {tUi("tout_afficher_o1n35yo")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {graphNodes.map((node) => {
                  const active = focusedNodeId === node.id;
                  const relatedCount = visibleLinks.filter(
                    (l) => l.fromId === node.id || l.toId === node.id,
                  ).length;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setFocusedNodeId(active ? null : node.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "border-cyan-300 bg-cyan-400 text-black shadow-md"
                          : "border-white/15 bg-white/[0.04] text-white/85 hover:border-cyan-400/60"
                      }`}
                    >
                      <span className="tabular-nums opacity-75">#{node.rank}</span>
                      <span>{node.name}</span>
                      <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">
                        {relatedCount}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-2 pt-2 sm:grid-cols-2">
                {focusedLinks.map((link) => {
                  const a = entryMap.get(link.fromId);
                  const b = entryMap.get(link.toId);
                  if (!a || !b) return null;
                  const opMeta = SCALING_OP_LABELS[link.op];
                  return (
                    <div
                      key={link.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-black text-cyan-200">
                          #{a.rank} {a.name}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${opMeta.cls}`}
                        >
                          {opMeta.symbol}
                        </span>
                        <span className="font-black text-amber-200">
                          #{b.rank} {b.name}
                        </span>
                      </div>
                      {link.evidenceUrl && (
                        <a
                          href={link.evidenceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-cyan-300 hover:text-cyan-200"
                          title={tUi("ouvrir_la_preuve_liee_24612mq")}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visibleLinks.map((link) => {
                const a = entryMap.get(link.fromId);
                const b = entryMap.get(link.toId);
                if (!a || !b) return null;
                const opMeta = SCALING_OP_LABELS[link.op];
                const isViolated = contradictionIds.has(link.id);
                return (
                  <div
                    key={link.id}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-xs ${
                      isViolated
                        ? "border-rose-400/60 bg-rose-500/10"
                        : "border-white/12 bg-black/45"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-black text-white">
                        {a.name}{" "}
                        <span className="text-[11px] font-bold text-cyan-300">
                          {a.hidden ? "(Hors cl.)" : `#${a.rank}`}
                        </span>
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-black ${opMeta.cls}`}
                        title={opMeta.label}
                      >
                        {opMeta.symbol}
                      </span>
                      <span className="font-black text-white">
                        {b.name}{" "}
                        <span className="text-[11px] font-bold text-amber-300">
                          {b.hidden ? "(Hors cl.)" : `#${b.rank}`}
                        </span>
                      </span>
                    </div>
                    {link.note && <p className="text-[11px] text-white/75">{link.note}</p>}
                    <div className="flex items-center justify-between gap-2 text-[10px] text-white/55">
                      <span className="flex items-center gap-1 truncate">
                        <BookOpen className="h-3 w-3 shrink-0 text-amber-300/80" />
                        <span className="truncate">{link.source}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {link.evidenceUrl && (
                          <Link
                            href={link.evidenceUrl}
                            className="inline-flex items-center gap-0.5 rounded bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-200 hover:bg-cyan-500/30"
                          >
                            {tUi("preuve_2k9nmyi")} <ExternalLink className="h-2.5 w-2.5" />
                          </Link>
                        )}
                        {isAdmin && editMode && (
                          <button
                            type="button"
                            onClick={() => onDeleteLink(link.id)}
                            title={tUi("supprimer_cette_relation_2sm9twh")}
                            className="rounded p-1 text-white/50 hover:bg-rose-500/20 hover:text-rose-200"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {isAdmin && editMode && (
            <form
              onSubmit={handleSubmit}
              className="space-y-3 rounded-xl border border-emerald-400/35 bg-black/55 p-3.5 text-xs"
            >
              <p className="font-black text-emerald-300">
                {tUi("ajouter_une_chaine_de_scal_1ehglzj")}
              </p>
              <div className="grid gap-2.5 md:grid-cols-3">
                <div className="space-y-1">
                  <input
                    aria-label={tUi("filtrer_personnage_a_1aqiupc")}
                    type="text"
                    value={fromQuery}
                    onChange={(ev) => setFromQuery(ev.target.value)}
                    placeholder={tUi("filtrer_personnage_a_1aqiupc")}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    aria-label={tUi("a11y_select_field")}
                    required
                    value={fromId}
                    onChange={(ev) => setFromId(ev.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="">{tUi("choisir_personnage_a_venvs5y")}</option>
                    {fromOptions.map((e) => (
                      <option key={e.id} value={e.id}>
                        #{e.rank} · {e.name} ({e.formLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-white/70">
                    {tUi("relation_13mj9sv")}
                  </span>
                  <select
                    aria-label={tUi("a11y_select_field")}
                    value={op}
                    onChange={(ev) => setOp(ev.target.value as PowerConsensusScalingOp)}
                    className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] font-bold text-amber-200 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value=">">{tUi("superieur_a_kn06otf")}</option>
                    <option value="≫">{tUi("tres_superieur_a_1n6ir4g")}</option>
                    <option value="one-shot">{tUi("one_shot_ecrase_en_1_coup_1tgj97d")}</option>
                    <option value=">=">{tUi("superieur_ou_egal_1p20ptg")}</option>
                    <option value="≈">{tUi("egal_ex_quo_2h28smr")}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <input
                    aria-label={tUi("filtrer_personnage_b_3ty1ffi")}
                    type="text"
                    value={toQuery}
                    onChange={(ev) => setToQuery(ev.target.value)}
                    placeholder={tUi("filtrer_personnage_b_3ty1ffi")}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    aria-label={tUi("a11y_select_field")}
                    required
                    value={toId}
                    onChange={(ev) => setToId(ev.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="">{tUi("choisir_personnage_b_3b75ent")}</option>
                    {toOptions.map((e) => (
                      <option key={e.id} value={e.id}>
                        #{e.rank} · {e.name} ({e.formLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  aria-label={tUi("source_ex_dbs_manga_ch_87_3ujtdqg")}
                  type="text"
                  value={source}
                  onChange={(ev) => setSource(ev.target.value)}
                  placeholder={tUi("source_ex_dbs_manga_ch_87_3ujtdqg")}
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
                <input
                  aria-label={tUi("note_courte_optionnel_g3rlvtb")}
                  type="text"
                  value={note}
                  onChange={(ev) => setNote(ev.target.value)}
                  placeholder={tUi("note_courte_optionnel_g3rlvtb")}
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
                <input
                  aria-label={tUi("lien_preuve_wiki_manga_faq_17uijgo")}
                  type="text"
                  value={evidenceUrl}
                  onChange={(ev) => setEvidenceUrl(ev.target.value)}
                  placeholder={tUi("lien_preuve_wiki_manga_faq_17uijgo")}
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!fromId || !toId || fromId === toId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-1.5 text-xs font-black text-black transition hover:brightness-110 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                {tUi("ajouter_la_preuve_3p8kmnm")}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

/* ── 2. BINARY DUEL SORTER MODAL (A vs B RAPID PLACEMENT) ── */

export function DuelSorterModal({
  challenger,
  rankedPool,
  sagaMap,
  onPlace,
  onClose,
}: {
  challenger: ResolvedPowerConsensusEntry;
  rankedPool: ResolvedPowerConsensusEntry[];
  sagaMap: Map<string, PowerConsensusSagaMeta>;
  onPlace: (insertIndex: number, tiedWithPrev: boolean) => void;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const pool = useMemo(
    () => rankedPool.filter((e) => e.id !== challenger.id && !e.hidden),
    [rankedPool, challenger.id],
  );
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(Math.max(0, pool.length - 1));
  const [round, setRound] = useState(1);

  const mid = Math.floor((low + high) / 2);
  const benchmark = pool[mid] ?? null;
  const maxSteps = Math.max(1, Math.ceil(Math.log2(pool.length + 1)));

  function pickStronger() {
    const nextHigh = mid - 1;
    if (low > nextHigh) {
      onPlace(low, false);
      return;
    }
    setHigh(nextHigh);
    setRound((r) => r + 1);
  }

  function pickWeaker() {
    const nextLow = mid + 1;
    if (nextLow > high) {
      onPlace(nextLow, false);
      return;
    }
    setLow(nextLow);
    setRound((r) => r + 1);
  }

  function pickEqual() {
    onPlace(mid + 1, true);
  }

  if (!benchmark) return null;

  const challengerSaga = sagaMap.get(challenger.sagaId);
  const benchmarkSaga = sagaMap.get(benchmark.sagaId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("duel_de_tri_rapide_a_vs_b_1norxnc")}
    >
      <div className="w-full max-w-2xl rounded-3xl border border-amber-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
              <Swords className="h-4 w-4" />
              {tUi("mode_duel_rapide_tri_dicho_11tk2ue")}
              {round} / ~{maxSteps}
            </p>
            <p className="mt-0.5 text-[11px] text-white/65">
              {tUi("zone_de_recherche_actuelle_22r1ywm")}
              {low + 1} {tUi("a_2eaarag")}
              {high + 1} {tUi("sur_3p91pvx")} {pool.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-cyan-400/45 bg-cyan-500/10 p-4 text-center">
            <span className="inline-flex rounded-full border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-200">
              {tUi("a_classer_1kwxw2r")}
            </span>
            <div className="mx-auto mt-3 h-24 w-24 overflow-hidden rounded-2xl border-2 border-cyan-400/60 bg-black/70">
              {challenger.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={challenger.imageUrl}
                  alt={challenger.name}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-black text-white/70">
                  {challenger.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <h4 className="mt-3 text-base font-black text-white">{challenger.name}</h4>
            <p className="text-xs font-semibold text-cyan-200">{challenger.formLabel}</p>
            {challengerSaga && (
              <p className="mt-1 text-[11px] text-white/60">{challengerSaga.shortLabel}</p>
            )}
            {challenger.officialPowerNote && (
              <p className="mt-1.5 inline-block rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                {challenger.officialPowerNote}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-amber-400/45 bg-amber-500/10 p-4 text-center">
            <span className="inline-flex rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
              {tUi("repere_actuel_rang_3ahgalf")}
              {benchmark.rank}
            </span>
            <div className="mx-auto mt-3 h-24 w-24 overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-black/70">
              {benchmark.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={benchmark.imageUrl}
                  alt={benchmark.name}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-black text-white/70">
                  {benchmark.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <h4 className="mt-3 text-base font-black text-white">{benchmark.name}</h4>
            <p className="text-xs font-semibold text-amber-200">{benchmark.formLabel}</p>
            {benchmarkSaga && (
              <p className="mt-1 text-[11px] text-white/60">{benchmarkSaga.shortLabel}</p>
            )}
            {benchmark.officialPowerNote && (
              <p className="mt-1.5 inline-block rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                {benchmark.officialPowerNote}
              </p>
            )}
          </div>
        </div>

        <p className="mt-5 text-center text-xs font-bold text-white/85">
          {tUi("qui_est_le_plus_fort_yu5em2z")}{" "}
          <span className="text-cyan-300">{challenger.name}</span> {tUi("ou_2vrxg37")}{" "}
          <span className="text-amber-300">{benchmark.name}</span> ?
        </p>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={pickStronger}
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-2.5 text-xs font-black text-black shadow-md transition hover:brightness-110"
          >
            {challenger.name} {tUi("est_plus_fort_wyvdavg")}
          </button>
          <button
            type="button"
            onClick={pickEqual}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-3 py-2.5 text-xs font-black text-emerald-200 transition hover:bg-emerald-500/35"
          >
            <Equal className="h-4 w-4" />
            {tUi("egal_ex_quo_1bh9d6l")}
            {benchmark.rank})
          </button>
          <button
            type="button"
            onClick={pickWeaker}
            className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-2.5 text-xs font-black text-black shadow-md transition hover:brightness-110"
          >
            {benchmark.name} {tUi("est_plus_fort_wyvdavg")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 3. SIDE-BY-SIDE 1V1 & MULTI-FIGHTER COMPARATOR MODAL (#12 & #14) ── */

export function CompareModal({
  entries,
  sagaMap,
  links,
  initialLeftId,
  initialRightId,
  isAdmin = false,
  editMode = false,
  onQuickGapChange,
  onClose,
}: {
  entries: ResolvedPowerConsensusEntry[];
  sagaMap: Map<string, PowerConsensusSagaMeta>;
  links: PowerConsensusScalingLink[];
  initialLeftId: string;
  initialRightId: string;
  isAdmin?: boolean;
  editMode?: boolean;
  onQuickGapChange?: (entryId: string, ratio: number) => void;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [slotIds, setSlotIds] = useState<string[]>([initialLeftId, initialRightId]);
  const [queries, setQueries] = useState<Record<number, string>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [chartScale, setChartScale] = useState<"linear" | "log">("linear");
  const [showLadder, setShowLadder] = useState(false);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const { logPowerById, logMinById, logMaxById, effectiveGapById, isOfficialAnchorById } = useMemo(
    () => computeHypotheticalLogPowers(entries),
    [entries],
  );
  const selectedEntries = useMemo(
    () =>
      slotIds
        .map((id, i) => entryMap.get(id) ?? entries[i] ?? entries[0])
        .filter(Boolean) as ResolvedPowerConsensusEntry[],
    [slotIds, entryMap, entries],
  );

  const left = selectedEntries[0];
  const right = selectedEntries[1] ?? selectedEntries[0];

  const duelPowerAnalysis = useMemo(() => {
    const active = selectedEntries.filter((e) => !e.hidden && e.rank > 0);
    if (active.length < 2) return null;
    const sorted = [...active].sort((a, b) => a.rank - b.rank);
    const strongest = sorted[0]!;
    const weakest = sorted[sorted.length - 1]!;
    const maxLog = logPowerById.get(strongest.id) ?? 1;
    const minLog = logPowerById.get(weakest.id) ?? 1;
    const logDiff = Math.max(0, maxLog - minLog);
    const topVsBottomRatio = logDiff > 300 ? Infinity : 10 ** logDiff;

    const minRangeDiff = Math.max(
      0,
      (logMinById.get(strongest.id) ?? maxLog) - (logMinById.get(weakest.id) ?? minLog),
    );
    const maxRangeDiff = Math.max(
      logDiff,
      (logMaxById.get(strongest.id) ?? maxLog) - (logMaxById.get(weakest.id) ?? minLog),
    );
    const minRatio = minRangeDiff > 300 ? Infinity : 10 ** minRangeDiff;
    const maxRatio = maxRangeDiff > 300 ? Infinity : 10 ** maxRangeDiff;
    const hasUncertaintyRange =
      Number.isFinite(topVsBottomRatio) &&
      Number.isFinite(minRatio) &&
      Number.isFinite(maxRatio) &&
      Math.abs(maxRatio - minRatio) / Math.max(1, topVsBottomRatio) > 0.03;

    const topTierComp =
      strongest.tierId && weakest.tierId ? comparePwsTiers(strongest.tierId, weakest.tierId) : null;

    // Align win probability strictly with visual Left vs Right in 1v1 (or Top 1 vs #2 in Battle Royale)
    const probLeftFighter = selectedEntries.length === 2 && left ? left : strongest;
    const probRightFighter = selectedEntries.length === 2 && right ? right : (sorted[1] ?? weakest);
    const leftLp = logPowerById.get(probLeftFighter.id) ?? 1;
    const rightLp = logPowerById.get(probRightFighter.id) ?? 1;
    const leftVsRightLogDiff = leftLp - rightLp;
    const leftOverRightRatio =
      leftVsRightLogDiff > 300
        ? Infinity
        : leftVsRightLogDiff < -300
          ? 0
          : 10 ** leftVsRightLogDiff;

    const winProb = computeDuelWinProbability(
      probLeftFighter,
      probRightFighter,
      leftOverRightRatio,
    );

    const effectiveScale: "linear" | "log" = chartScale;
    const absMaxLog = Math.max(1, maxLog);

    // Keep slot order (Fighter 1 left -> Fighter 2 right, etc.) for the vertical pillar stage
    const pillars = selectedEntries.map((e, slotIndex) => {
      const lp = logPowerById.get(e.id) ?? 1;
      const isRanked = !e.hidden && e.rank > 0;
      const logGapBelowTop = Math.max(0, maxLog - lp);
      const ratioToWeakest = isRanked
        ? logDiff > 300
          ? e.id === strongest.id
            ? Infinity
            : 1
          : 10 ** Math.max(0, lp - minLog)
        : 1;
      const ratioBelowStrongest = isRanked
        ? logGapBelowTop > 300
          ? Infinity
          : 10 ** logGapBelowTop
        : 1;
      const fighterTierComp =
        strongest.tierId && e.tierId && e.id !== strongest.id
          ? comparePwsTiers(strongest.tierId, e.tierId)
          : null;
      const isDimensionallyCrushed = Boolean(fighterTierComp?.isInfiniteDimensionalGap);

      // True mathematical share (0..100%) relative to the strongest fighter — NO artificial inflation!
      const trueRelativePct = !isRanked
        ? 0
        : isDimensionallyCrushed
          ? 0
          : e.id === strongest.id
            ? 100
            : !Number.isFinite(ratioBelowStrongest)
              ? 0
              : Math.min(100, (1 / Math.max(1, ratioBelowStrongest)) * 100);

      let pct = 100;
      if (!isRanked) {
        pct = 0;
      } else if (effectiveScale === "linear") {
        // Exact true proportion (0% -> tiny 3px baseline sliver on chasms)
        pct = trueRelativePct;
      } else {
        // True absolute log10 scale from 10^0 so orders of magnitude stay genuinely proportional
        pct = isDimensionallyCrushed
          ? Math.max(2, Math.min(18, (lp / (absMaxLog + 6)) * 100))
          : Math.max(2, Math.min(100, (Math.max(0, lp) / absMaxLog) * 100));
      }

      const relativePctLabel = !isRanked
        ? "Hors cl."
        : isDimensionallyCrushed
          ? "0 % (Dim. inf.)"
          : trueRelativePct >= 99.95
            ? "100 %"
            : trueRelativePct >= 10
              ? `${trueRelativePct.toFixed(1).replace(/\.0$/, "")} %`
              : trueRelativePct >= 0.1
                ? `${trueRelativePct.toFixed(2).replace(/0$/, "")} %`
                : trueRelativePct >= 0.01
                  ? `${trueRelativePct.toFixed(2)} %`
                  : "< 0,01 %";

      const isOfficial = Boolean(isOfficialAnchorById.get(e.id));
      const powerDisplay =
        isOfficial && e.officialPowerNote ? e.officialPowerNote : `~${formatHypotheticalBp(lp)}`;

      return {
        entry: e,
        slotIndex,
        logPower: lp,
        logGapBelowTop,
        isOfficial,
        powerDisplay,
        ratioToWeakest,
        ratioBelowStrongest,
        isDimensionallyCrushed,
        trueRelativePct,
        relativePctLabel,
        isStrongest: e.id === strongest.id,
        pct,
      };
    });

    const bars = [...pillars].sort((a, b) => a.entry.rank - b.entry.rank);

    // Build step-by-step ladder between weakest and strongest (from lower to higher power)
    const activeAll = entries.filter((e) => !e.hidden && e.rank > 0);
    const idxStrong = activeAll.findIndex((e) => e.id === strongest.id);
    const idxWeak = activeAll.findIndex((e) => e.id === weakest.id);
    const ladderEntries: ResolvedPowerConsensusEntry[] = [];
    if (idxStrong >= 0 && idxWeak >= 0 && idxWeak >= idxStrong) {
      const slice = activeAll.slice(idxStrong, idxWeak + 1).reverse(); // weakest -> strongest
      if (slice.length <= 12) {
        ladderEntries.push(...slice);
      } else {
        // Sample 10 evenly spaced milestones including exact endpoints
        const step = (slice.length - 1) / 9;
        for (let k = 0; k < 10; k++) {
          const item = slice[Math.round(k * step)];
          if (item && !ladderEntries.some((x) => x.id === item.id)) {
            ladderEntries.push(item);
          }
        }
      }
    }

    const ladderSteps = ladderEntries.map((e, i) => {
      const lp = logPowerById.get(e.id) ?? 1;
      const prev = i > 0 ? ladderEntries[i - 1]! : null;
      const prevLp = prev ? (logPowerById.get(prev.id) ?? 1) : lp;
      const stepRatio = i === 0 ? 1 : Math.min(1e12, 10 ** Math.max(0, lp - prevLp));
      const heightPct =
        logDiff > 0.0001 ? Math.max(14, Math.round(((lp - minLog) / logDiff) * 86 + 14)) : 100;
      const directGap = effectiveGapById.get(e.id) ?? 1;
      return {
        entry: e,
        stepRatio,
        directGap,
        heightPct,
        isSelected: selectedEntries.some((s) => s.id === e.id),
      };
    });

    const combat = describeCombatGap(topVsBottomRatio, topTierComp);
    return {
      strongest,
      weakest,
      probLeftFighter,
      probRightFighter,
      topVsBottomRatio,
      logDiff,
      absMaxLog,
      topTierComp,
      minRatio,
      maxRatio,
      hasUncertaintyRange,
      winProb,
      effectiveScale,
      pillars,
      bars,
      ladderSteps,
      isSampled: idxWeak - idxStrong + 1 > 12,
      totalSpan: Math.max(0, idxWeak - idxStrong),
      combat,
    };
  }, [
    selectedEntries,
    left,
    right,
    entries,
    logPowerById,
    logMinById,
    logMaxById,
    effectiveGapById,
    isOfficialAnchorById,
    chartScale,
  ]);

  const directLinks = useMemo(() => {
    const idSet = new Set(selectedEntries.map((e) => e.id));
    return links.filter((l) => idSet.has(l.fromId) && idSet.has(l.toId));
  }, [links, selectedEntries]);

  const verdict = useMemo(() => {
    if (selectedEntries.length < 2) return "";
    const active = selectedEntries.filter((e) => !e.hidden && e.rank > 0);
    if (active.length < selectedEntries.length) {
      return "L'un des combattants est actuellement hors classement.";
    }
    const sorted = [...active].sort((a, b) => a.rank - b.rank);
    const best = sorted[0]!;
    const second = sorted[1]!;
    if (best.rank === second.rank) {
      return `Égalité ex-æquo au sommet au rang #${best.rank} !`;
    }
    const diff = second.rank - best.rank;
    return `${best.name} domine ce face-à-face (#${best.rank}, ${diff} ${diff > 1 ? "rangs" : "rang"} d'avance sur ${second.name}) dans le classement PWS DBFR.`;
  }, [selectedEntries]);

  function copyShareUrl() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/pws?vs=${encodeURIComponent(slotIds.join(","))}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("comparateur_pws_1v1_et_mul_u7gqier")}
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-cyan-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <GitCompareArrows className="h-4 w-4 text-cyan-300" />
            {tUi("comparateur_2413mtl")}{" "}
            {slotIds.length === 2 ? "1v1" : `Battle Royale (${slotIds.length})`}{" "}
            {tUi("face_a_face_dbfr_1rctmd4")}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {slotIds.length === 2 && (
              <button
                type="button"
                onClick={() => setSlotIds([slotIds[1]!, slotIds[0]!])}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:text-white"
              >
                <ArrowLeftRight className="h-3 w-3" />
                {tUi("inverser_mpm4sst")}
              </button>
            )}
            {slotIds.length < 4 && (
              <button
                type="button"
                onClick={() => {
                  const next = entries.find((e) => !slotIds.includes(e.id) && !e.hidden);
                  if (next) setSlotIds((prev) => [...prev, next.id]);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30"
              >
                <Users className="h-3 w-3" />
                {tUi("combattant_2gtuv0m")}
              </button>
            )}
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30"
            >
              {copiedLink ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}
              {copiedLink ? tUi("lien_copie_3o8iimo") : tUi("partager_h4r95bv")}
            </button>
            {left && right && (
              <button
                type="button"
                onClick={() => {
                  const leftPillar = duelPowerAnalysis?.pillars[0];
                  const rightPillar = duelPowerAnalysis?.pillars[1];
                  exportDuelPng(left, right, sagaMap, verdict, {
                    leftPct: leftPillar?.pct ?? 100,
                    rightPct: rightPillar?.pct ?? 75,
                    leftPowerLabel: leftPillar?.powerDisplay ?? left.officialPowerNote ?? "",
                    rightPowerLabel: rightPillar?.powerDisplay ?? right.officialPowerNote ?? "",
                    ratioLabel: duelPowerAnalysis
                      ? duelPowerAnalysis.topTierComp?.isInfiniteDimensionalGap
                        ? `∞× · ${duelPowerAnalysis.combat.label}`
                        : `${formatPowerGapRatio(duelPowerAnalysis.topVsBottomRatio)} · ${duelPowerAnalysis.combat.label}`
                      : undefined,
                    scaleLabel:
                      duelPowerAnalysis?.effectiveScale === "log"
                        ? "Échelle Log (10ⁿ)"
                        : "Échelle réelle (proportionnelle)",
                    winProbSummary: duelPowerAnalysis
                      ? `${duelPowerAnalysis.probLeftFighter.name} ${duelPowerAnalysis.winProb.leftPct}% vs ${duelPowerAnalysis.winProb.rightPct}% ${duelPowerAnalysis.probRightFighter.name} — ${duelPowerAnalysis.winProb.verdictLabel}`
                      : undefined,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
              >
                <Download className="h-3 w-3" />
                {tUi("affiche_png_ygxctbe")}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {verdict && (
          <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-400/12 px-4 py-2.5 text-center text-xs font-black text-amber-200">
            {verdict}
          </div>
        )}

        {/* ── INTERACTIVE 1V1 VERTICAL PILLAR DUEL GRAPH (DB POWER LEVELS STYLE) ── */}
        {duelPowerAnalysis && (
          <div className="mt-4 space-y-4 rounded-2xl border border-amber-400/30 bg-gradient-to-b from-[#0b0e18] via-[#101524] to-[#0a0d15] p-4 sm:p-5 shadow-xl">
            {/* Top controls + centered duel headline */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-black ${duelPowerAnalysis.combat.cls}`}
                >
                  {duelPowerAnalysis.topTierComp?.isInfiniteDimensionalGap
                    ? `∞× · ${duelPowerAnalysis.combat.label}`
                    : `${formatPowerGapRatio(duelPowerAnalysis.topVsBottomRatio)} · ${duelPowerAnalysis.combat.label}`}
                </span>
                {duelPowerAnalysis.logDiff >= 1 &&
                  !duelPowerAnalysis.topTierComp?.isInfiniteDimensionalGap && (
                    <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-200">
                      +{duelPowerAnalysis.logDiff.toFixed(1)} {tUi("ordres_de_grandeur_10_15h39mc")}
                      {duelPowerAnalysis.logDiff.toFixed(1)})
                    </span>
                  )}
                {duelPowerAnalysis.hasUncertaintyRange && (
                  <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                    {tUi("fourchette_3b4xcis")} {formatPowerGapRatio(duelPowerAnalysis.minRatio)} –{" "}
                    {formatPowerGapRatio(duelPowerAnalysis.maxRatio)}
                  </span>
                )}
              </div>
              <div className="inline-flex rounded-lg border border-white/15 bg-black/60 p-0.5 text-[10px] font-bold">
                {(
                  [
                    { id: "linear", label: "Réel (Proportionnel)" },
                    { id: "log", label: "Log (Ordres 10ⁿ)" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartScale(m.id)}
                    className={`rounded-md px-2.5 py-0.5 transition ${
                      chartScale === m.id
                        ? "bg-amber-400 text-black"
                        : "text-white/65 hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bold centered VS title like classic DB Power Levels comparison */}
            <div className="text-center">
              <h4 className="text-lg font-black uppercase tracking-wider text-white sm:text-2xl">
                {selectedEntries.length === 2 ? (
                  <>
                    <span className="text-amber-300">{left?.name}</span>
                    <span className="mx-2.5 text-white/45">{tUi("vs_100572x")}</span>
                    <span className="text-sky-300">{right?.name}</span>
                  </>
                ) : (
                  <span className="text-amber-200">
                    {tUi("battle_royale_pws_kc3r7ka")} {selectedEntries.length}{" "}
                    {tUi("combattants_2o69c6s")}
                  </span>
                )}
              </h4>
              <p className="mt-1 text-[11px] text-white/65">
                {duelPowerAnalysis.combat.detail}{" "}
                <span className="text-white/45">
                  ·{" "}
                  {duelPowerAnalysis.effectiveScale === "linear"
                    ? "Hauteur 100 % proportionnelle aux chiffres (un gouffre écrase réellement la barre au sol)"
                    : `Échelle logarithmique absolue (10⁰ → 10^${Math.ceil(duelPowerAnalysis.absMaxLog)})`}
                </span>
              </p>
            </div>

            {/* Explicit Chasm Banner whenever a huge or dimensional gap exists */}
            {duelPowerAnalysis.combat.isChasm && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/45 bg-rose-500/12 px-3.5 py-2 text-[11px]">
                <span className="font-black text-rose-100">
                  {duelPowerAnalysis.topTierComp?.isInfiniteDimensionalGap
                    ? `GOUFFRE DIMENSIONNEL : ${duelPowerAnalysis.topTierComp.chasmLabel} — écart infini (∞×)`
                    : `GOUFFRE DE PUISSANCE : ${duelPowerAnalysis.strongest.name} surclasse ${duelPowerAnalysis.weakest.name} d'un facteur ${formatPowerGapRatio(duelPowerAnalysis.topVsBottomRatio)}`}
                </span>
                {duelPowerAnalysis.effectiveScale === "linear" &&
                  duelPowerAnalysis.logDiff >= 1.5 && (
                    <button
                      type="button"
                      onClick={() => setChartScale("log")}
                      className="rounded-lg border border-amber-400/50 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-black text-amber-100 hover:bg-amber-400 hover:text-black"
                    >
                      {tUi("voir_en_echelle_log_10_s6dxw2l")}
                    </button>
                  )}
              </div>
            )}

            {/* ── VERTICAL PILLAR STAGE: [LEFT FIGHTER] [ORANGE & BLUE VERTICAL PILLARS] [RIGHT FIGHTER] ── */}
            {selectedEntries.length === 2 && left && right ? (
              <div className="grid items-end gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.03] via-black/40 to-black/70 p-4 md:grid-cols-[200px_minmax(0,1fr)_200px] lg:grid-cols-[230px_minmax(0,1fr)_230px]">
                {/* Left fighter tall portrait */}
                <div className="flex flex-col items-center text-center">
                  <div className="relative h-56 w-full max-w-[210px] overflow-hidden rounded-2xl border-2 border-orange-400/60 bg-gradient-to-b from-orange-500/20 via-black/70 to-black/90 shadow-lg shadow-orange-500/15 sm:h-72">
                    {left.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={left.imageUrl}
                        alt={left.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-4xl font-black text-orange-200/80">
                        {left.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                    <span className="absolute left-2 top-2 rounded-lg bg-orange-400 px-2 py-0.5 text-xs font-black tabular-nums text-black shadow">
                      {left.hidden ? "Hors cl." : `#${left.rank}${left.tiedWithPrev ? " =" : ""}`}
                    </span>
                    {left.tierId && (
                      <span className="absolute right-2 top-2 rounded-md border border-white/25 bg-black/75 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
                        {getTierMeta(left.tierId).shortLabel}
                      </span>
                    )}
                    <div className="absolute inset-x-2 bottom-2 text-left">
                      <p className="truncate text-xs font-black text-white">{left.name}</p>
                      <p className="truncate text-[10px] font-bold text-orange-200">
                        {left.formLabel}
                      </p>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-white/55">
                    {sagaMap.get(left.sagaId)?.shortLabel}
                  </p>
                </div>

                {/* Center Dual Vertical Pillars rising from crisp horizontal baseline */}
                <div className="flex flex-col">
                  <div className="relative flex h-64 items-end justify-center gap-4 px-2 pt-10 sm:h-80 sm:gap-7 sm:px-6">
                    {/* Calibrated horizontal guide lines (100%, 75%, 50%, 25% or 10^n) */}
                    <div className="pointer-events-none absolute inset-x-1 bottom-0 top-10 flex flex-col justify-between">
                      {[1, 0.75, 0.5, 0.25].map((frac) => (
                        <div
                          key={frac}
                          className="relative border-t border-dashed border-white/[0.10]"
                        >
                          <span className="absolute -top-2.5 right-0 text-[9px] font-bold tabular-nums text-white/35">
                            {duelPowerAnalysis.effectiveScale === "linear"
                              ? `${Math.round(frac * 100)}%`
                              : `10^${Math.round(duelPowerAnalysis.absMaxLog * frac)}`}
                          </span>
                        </div>
                      ))}
                    </div>

                    {duelPowerAnalysis.pillars.map((p, idx) => {
                      const isLeft = idx === 0;
                      const pillarGrad = isLeft
                        ? "from-[#ea580c] via-[#f97316] to-[#b45309]"
                        : "from-[#0284c7] via-[#0369a1] to-[#0c4a6e]";
                      const borderCls = isLeft
                        ? "border-orange-300/60 shadow-orange-500/25"
                        : "border-sky-300/60 shadow-sky-500/25";
                      const badgeText = p.isDimensionallyCrushed
                        ? "∞× · Dim. inf."
                        : p.isStrongest
                          ? duelPowerAnalysis.topTierComp?.isInfiniteDimensionalGap
                            ? `∞× · Tier ${p.entry.tierId ?? ""}`
                            : duelPowerAnalysis.topVsBottomRatio <= 1.005
                              ? "= Égal"
                              : formatPowerGapRatio(duelPowerAnalysis.topVsBottomRatio)
                          : p.ratioBelowStrongest <= 1.005
                            ? "= Égal"
                            : `÷${formatPowerGapRatio(p.ratioBelowStrongest).replace(/^×/, "")}`;
                      const showValueInside = p.pct >= 26;
                      const isCrushed = duelPowerAnalysis.effectiveScale === "linear" && p.pct < 2;

                      return (
                        <div
                          key={`${idx}-${p.entry.id}`}
                          className="relative z-10 flex h-full flex-1 max-w-[175px] flex-col items-center justify-end"
                        >
                          {/* Ratio + relative share callout floating above pillar */}
                          <span
                            className={`mb-1 rounded-full border px-2 py-0.5 text-[10px] font-black tabular-nums shadow ${
                              p.isDimensionallyCrushed || isCrushed
                                ? "border-rose-400/60 bg-rose-500/25 text-rose-100"
                                : isLeft
                                  ? "border-orange-300/50 bg-orange-500/20 text-orange-100"
                                  : "border-sky-300/50 bg-sky-500/20 text-sky-100"
                            }`}
                          >
                            {badgeText}
                          </span>
                          {!showValueInside && (
                            <div className="mb-1.5 flex flex-col items-center text-center">
                              <span className="text-[11px] font-black tabular-nums text-white drop-shadow">
                                {p.powerDisplay}
                              </span>
                              <span className="text-[9px] font-bold text-rose-200/90">
                                {p.relativePctLabel}{" "}
                                {p.isOfficial ? tUi("bp_officiel_3alekdp") : tUi("est_pws_1bbztz8")}
                              </span>
                            </div>
                          )}
                          {/* Vertical solid/gradient power column — strictly proportional, 3px hairline if crushed */}
                          <div
                            className={`relative flex w-full items-center justify-center rounded-t-md border-x border-t bg-gradient-to-t px-2 shadow-xl transition-all duration-500 ${pillarGrad} ${borderCls}`}
                            style={{
                              height: p.pct < 1 ? "3px" : `${p.pct}%`,
                              minHeight: "3px",
                            }}
                            title={`${p.entry.name} (${p.entry.formLabel}) — ${p.powerDisplay} (${p.relativePctLabel})`}
                          >
                            {showValueInside && (
                              <div className="flex flex-col items-center text-center">
                                <span className="break-all text-xs font-black tabular-nums leading-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] sm:text-sm">
                                  {p.powerDisplay}
                                </span>
                                <span className="mt-1 rounded bg-black/35 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90">
                                  {p.isOfficial
                                    ? tUi("bp_officiel_942313v")
                                    : tUi("est_pws_1djn8f9")}{" "}
                                  · {p.relativePctLabel}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Crisp horizontal baseline + bold fighter names underneath (matching reference image) */}
                  <div className="border-t-2 border-white/85 pt-2.5">
                    <div className="flex items-start justify-center gap-4 px-2 sm:gap-7 sm:px-6">
                      {duelPowerAnalysis.pillars.map((p, idx) => (
                        <div
                          key={`lbl-${idx}-${p.entry.id}`}
                          className="flex-1 max-w-[175px] text-center"
                        >
                          <p
                            className={`truncate text-sm font-black uppercase tracking-wide sm:text-base ${
                              idx === 0 ? "text-orange-300" : "text-sky-300"
                            }`}
                          >
                            {p.entry.name}
                          </p>
                          <p className="truncate text-[10px] font-semibold text-white/60">
                            {p.entry.formLabel}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right fighter tall portrait */}
                <div className="flex flex-col items-center text-center">
                  <div className="relative h-56 w-full max-w-[210px] overflow-hidden rounded-2xl border-2 border-sky-400/60 bg-gradient-to-b from-sky-500/20 via-black/70 to-black/90 shadow-lg shadow-sky-500/15 sm:h-72">
                    {right.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={right.imageUrl}
                        alt={right.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-4xl font-black text-sky-200/80">
                        {right.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                    <span className="absolute left-2 top-2 rounded-lg bg-sky-400 px-2 py-0.5 text-xs font-black tabular-nums text-black shadow">
                      {right.hidden
                        ? "Hors cl."
                        : `#${right.rank}${right.tiedWithPrev ? " =" : ""}`}
                    </span>
                    {right.tierId && (
                      <span className="absolute right-2 top-2 rounded-md border border-white/25 bg-black/75 px-1.5 py-0.5 text-[10px] font-black text-sky-200">
                        {getTierMeta(right.tierId).shortLabel}
                      </span>
                    )}
                    <div className="absolute inset-x-2 bottom-2 text-left">
                      <p className="truncate text-xs font-black text-white">{right.name}</p>
                      <p className="truncate text-[10px] font-bold text-sky-200">
                        {right.formLabel}
                      </p>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-white/55">
                    {sagaMap.get(right.sagaId)?.shortLabel}
                  </p>
                </div>
              </div>
            ) : (
              /* Battle Royale 3–4 Fighters Vertical Pillars */
              <div className="rounded-2xl border border-white/10 bg-black/50 p-4">
                <div className="relative flex h-64 items-end justify-center gap-3 px-2 pt-8 sm:h-72 sm:gap-5">
                  {duelPowerAnalysis.pillars.map((p, idx) => {
                    const palette = [
                      "from-[#ea580c] via-[#f97316] to-[#b45309] border-orange-300/60",
                      "from-[#0284c7] via-[#0369a1] to-[#0c4a6e] border-sky-300/60",
                      "from-[#059669] via-[#10b981] to-[#047857] border-emerald-300/60",
                      "from-[#9333ea] via-[#a855f7] to-[#6b21a8] border-fuchsia-300/60",
                    ][idx % 4]!;
                    return (
                      <div
                        key={`${idx}-${p.entry.id}`}
                        className="flex h-full flex-1 max-w-[165px] flex-col items-center justify-end"
                      >
                        <span className="mb-0.5 text-[10px] font-black text-amber-200">
                          {p.isStrongest
                            ? "Leader"
                            : p.isDimensionallyCrushed
                              ? "∞× Dim. inf."
                              : `÷${formatPowerGapRatio(p.ratioBelowStrongest).replace(/^×/, "")}`}
                        </span>
                        {p.pct < 26 && (
                          <span className="mb-1 text-[10px] font-bold text-white/85">
                            {p.powerDisplay} ({p.relativePctLabel})
                          </span>
                        )}
                        <div
                          className={`flex w-full items-center justify-center rounded-t-md border-x border-t bg-gradient-to-t px-1.5 shadow-lg transition-all duration-500 ${palette}`}
                          style={{ height: p.pct < 1 ? "3px" : `${p.pct}%`, minHeight: "3px" }}
                        >
                          {p.pct >= 26 && (
                            <span className="break-all text-center text-[11px] font-black tabular-nums text-white drop-shadow">
                              {p.powerDisplay}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-center gap-3 border-t-2 border-white/85 pt-2.5 sm:gap-5">
                  {duelPowerAnalysis.pillars.map((p, idx) => (
                    <div
                      key={`br-lbl-${idx}-${p.entry.id}`}
                      className="flex-1 max-w-[165px] text-center"
                    >
                      <p className="truncate text-xs font-black uppercase text-white">
                        {p.entry.name}
                      </p>
                      <p className="truncate text-[10px] text-white/60">
                        #{p.entry.rank} · {p.entry.formLabel}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Win probability bar — aligned Left (Orange) vs Right (Blue), explicit 100% / 0% "Aucune chance" */}
            <div
              className={`rounded-xl border p-3 ${
                duelPowerAnalysis.winProb.noChanceSide
                  ? "border-rose-400/45 bg-rose-500/[0.08]"
                  : "border-white/10 bg-black/45"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                <span className="flex items-center gap-1.5 text-orange-300">
                  {duelPowerAnalysis.probLeftFighter.name} · {duelPowerAnalysis.winProb.leftPct} %
                  {duelPowerAnalysis.winProb.noChanceSide === "left" && (
                    <span className="rounded-md border border-rose-400/60 bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-black uppercase text-rose-100">
                      {tUi("aucune_chance_h340ejx")}
                    </span>
                  )}
                  {duelPowerAnalysis.winProb.noChanceSide === "right" && (
                    <span className="rounded-md border border-emerald-400/60 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black uppercase text-emerald-100">
                      {tUi("victoire_certaine_l6vd1xi")}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/65">
                  {duelPowerAnalysis.winProb.verdictLabel}
                </span>
                <span className="flex items-center gap-1.5 text-sky-300">
                  {duelPowerAnalysis.winProb.noChanceSide === "right" && (
                    <span className="rounded-md border border-rose-400/60 bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-black uppercase text-rose-100">
                      {tUi("aucune_chance_h340ejx")}
                    </span>
                  )}
                  {duelPowerAnalysis.winProb.noChanceSide === "left" && (
                    <span className="rounded-md border border-emerald-400/60 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black uppercase text-emerald-100">
                      {tUi("victoire_certaine_l6vd1xi")}
                    </span>
                  )}
                  {duelPowerAnalysis.winProb.rightPct} % · {duelPowerAnalysis.probRightFighter.name}
                </span>
              </div>
              <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-white/10">
                {duelPowerAnalysis.winProb.leftPct > 0 && (
                  <div
                    className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-500"
                    style={{ width: `${duelPowerAnalysis.winProb.leftPct}%` }}
                  />
                )}
                {duelPowerAnalysis.winProb.rightPct > 0 && (
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-blue-600 transition-all duration-500"
                    style={{ width: `${duelPowerAnalysis.winProb.rightPct}%` }}
                  />
                )}
              </div>
              {duelPowerAnalysis.winProb.noChanceReason && (
                <p className="mt-2 text-[11px] font-bold text-rose-200">
                  {duelPowerAnalysis.winProb.noChanceReason}
                </p>
              )}
              {duelPowerAnalysis.winProb.factors.length > 0 && (
                <p className="mt-1.5 text-[10px] text-white/65">
                  {tUi("facteurs_pris_en_compte_7hrldk4")}{" "}
                  <span className="text-fuchsia-200">
                    {duelPowerAnalysis.winProb.factors.join(" · ")}
                  </span>
                </p>
              )}
            </div>

            {/* Collapsible step-by-step ladder (keeps the vertical pillar chart front-and-center) */}
            {duelPowerAnalysis.ladderSteps.length >= 2 && (
              <div className="border-t border-white/10 pt-2.5">
                <button
                  type="button"
                  onClick={() => setShowLadder((v) => !v)}
                  className="flex w-full items-center justify-between text-[11px] font-bold text-white/75 hover:text-white"
                >
                  <span>
                    {tUi("progression_palier_par_pal_1hezj8h")}
                    {duelPowerAnalysis.weakest.name} → {duelPowerAnalysis.strongest.name})
                    {duelPowerAnalysis.isSampled &&
                      ` · 10 repères sur ${duelPowerAnalysis.totalSpan} rangs`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-cyan-300">
                    {showLadder
                      ? tUi("masquer_les_paliers_13sd4qj")
                      : tUi("voir_les_paliers_intermedi_1vcbive")}
                    {showLadder ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </span>
                </button>

                {showLadder && (
                  <>
                    <div className="mt-2 flex items-end gap-1.5 overflow-x-auto pb-1 pt-5">
                      {duelPowerAnalysis.ladderSteps.map((step, idx) => {
                        const canEditGap =
                          isAdmin &&
                          editMode &&
                          idx > 0 &&
                          !hasOfficialNumericBp(step.entry.officialPowerNote) &&
                          Boolean(onQuickGapChange);
                        return (
                          <div
                            key={step.entry.id}
                            className="flex min-w-[4.6rem] flex-1 flex-col items-center gap-1"
                          >
                            {canEditGap ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingStepId(
                                    editingStepId === step.entry.id ? null : step.entry.id,
                                  )
                                }
                                className="rounded-md border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black tabular-nums text-amber-200 hover:bg-amber-400 hover:text-black"
                                title={tUi("cliquer_pour_ajuster_l_eca_1b8mzxz")}
                              >
                                {formatPowerGapRatio(step.stepRatio)} ✎
                              </button>
                            ) : (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[9px] font-black tabular-nums ${
                                  idx === 0
                                    ? "bg-white/10 text-white/65"
                                    : hasOfficialNumericBp(step.entry.officialPowerNote)
                                      ? "bg-emerald-500/25 text-emerald-200"
                                      : step.stepRatio <= 1.005
                                        ? "bg-emerald-500/20 text-emerald-200"
                                        : step.stepRatio < 1.25
                                          ? "bg-cyan-500/20 text-cyan-200"
                                          : "bg-amber-500/25 text-amber-200"
                                }`}
                                title={
                                  idx === 0
                                    ? "Point de départ"
                                    : hasOfficialNumericBp(step.entry.officialPowerNote)
                                      ? `BP officiel verrouillé : ${step.entry.officialPowerNote}`
                                      : `${step.entry.name} est ${formatPowerGapRatio(step.stepRatio)} par rapport au palier précédent${step.entry.gapNote ? ` (${step.entry.gapNote})` : ""}`
                                }
                              >
                                {idx === 0 ? "Base" : formatPowerGapRatio(step.stepRatio)}
                              </span>
                            )}
                            <div className="flex h-24 w-full items-end justify-center rounded-lg bg-white/[0.04] p-1">
                              <div
                                className={`w-full rounded-md transition-all ${
                                  step.isSelected
                                    ? "bg-gradient-to-t from-amber-500 via-orange-400 to-yellow-300 shadow-md shadow-amber-500/30"
                                    : "bg-gradient-to-t from-cyan-600/70 to-sky-400/80"
                                }`}
                                style={{ height: `${step.heightPct}%` }}
                              />
                            </div>
                            <span
                              className={`line-clamp-1 w-full text-center text-[10px] font-bold ${
                                step.isSelected ? "text-amber-200" : "text-white/75"
                              }`}
                              title={`#${step.entry.rank} ${step.entry.name} (${step.entry.formLabel})`}
                            >
                              {step.entry.name}
                            </span>
                            <span className="text-[9px] tabular-nums text-white/45">
                              #{step.entry.rank}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Live inline step-gap adjuster inside 1v1 chart */}
                    {editingStepId && onQuickGapChange && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-black/70 px-3 py-2 text-[11px]">
                        <span className="font-bold text-amber-200">
                          {tUi("ajuster_l_ecart_de_12c8qe0")} {entryMap.get(editingStepId)?.name}{" "}
                          {tUi("en_direct_333y18k")}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {POWER_GAP_PRESETS.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                onQuickGapChange(editingStepId, p.ratio);
                                setEditingStepId(null);
                              }}
                              className="rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold text-white hover:border-amber-400 hover:bg-amber-400 hover:text-black"
                            >
                              {p.shortLabel}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setEditingStepId(null)}
                            className="rounded-md px-1.5 py-0.5 text-white/50 hover:text-white"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <div
          className={`mt-4 grid gap-4 ${
            slotIds.length <= 2 ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4"
          }`}
        >
          {selectedEntries.map((entry, idx) => {
            const q = normalizeSearchText((queries[idx] ?? "").trim());
            const options = entries.filter((e) => {
              if (!q) return true;
              const sMeta = sagaMap.get(e.sagaId);
              const haystack = normalizeSearchText(
                `#${e.rank} ${e.name} ${e.formLabel} ${sMeta?.shortLabel ?? ""} ${sMeta?.title ?? ""} ${e.officialPowerNote ?? ""}`,
              );
              return q.split(/\s+/).every((tok) => haystack.includes(tok));
            });
            // Ensure currently selected entry always remains visible in the dropdown
            const selectOptions = options.some((e) => e.id === entry.id)
              ? options
              : [entry, ...options];
            const saga = sagaMap.get(entry.sagaId);
            const tier = entry.tierId ? getTierMeta(entry.tierId) : null;
            const mult = detectOfficialMultiplier(entry);

            return (
              <div
                key={`${idx}-${entry.id}`}
                className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-black/55 p-4"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    aria-label={tUi("rechercher_parmi_p0_persos_1c76wej", { p0: entries.length })}
                    type="text"
                    value={queries[idx] ?? ""}
                    onChange={(ev) => setQueries((p) => ({ ...p, [idx]: ev.target.value }))}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" && options.length > 0) {
                        ev.preventDefault();
                        const first = options[0]!;
                        setSlotIds((prev) => prev.map((v, i) => (i === idx ? first.id : v)));
                      }
                    }}
                    placeholder={tUi("rechercher_parmi_p0_persos_1c76wej", { p0: entries.length })}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
                  />
                  <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-1 text-[10px] font-bold tabular-nums text-white/70">
                    {options.length}
                  </span>
                  {slotIds.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setSlotIds((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1.5 text-white/50 hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <select
                  aria-label={tUi("a11y_select_field")}
                  value={slotIds[idx]}
                  onChange={(ev) =>
                    setSlotIds((prev) => prev.map((v, i) => (i === idx ? ev.target.value : v)))
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
                >
                  {selectOptions.map((e) => {
                    const eSaga = sagaMap.get(e.sagaId);
                    return (
                      <option key={e.id} value={e.id}>
                        {e.hidden ? "(Hors cl.)" : `#${e.rank}`} · {e.name} — {e.formLabel}
                        {eSaga ? ` [${eSaga.shortLabel}]` : ""}
                      </option>
                    );
                  })}
                </select>

                <div className="flex items-start gap-3">
                  <div className="h-18 w-18 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/70">
                    {entry.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={entry.imageUrl}
                        alt={entry.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-black text-white/70">
                        {entry.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-amber-400 px-2 py-0.5 text-xs font-black tabular-nums text-black">
                        {entry.hidden
                          ? "Hors cl."
                          : `#${entry.rank}${entry.tiedWithPrev ? " =" : ""}`}
                      </span>
                      {tier && (
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${tier.badgeCls}`}
                        >
                          {tier.shortLabel}
                        </span>
                      )}
                    </div>
                    <h4 className="truncate text-sm font-black text-white">{entry.name}</h4>
                    <p className="truncate text-[11px] font-semibold text-cyan-200">
                      {entry.formLabel}
                    </p>
                    {saga && (
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                      >
                        {saga.shortLabel}
                      </span>
                    )}
                  </div>
                </div>

                {entry.officialPowerNote && (
                  <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200">
                    {tUi("bp_officiel_1hab6oe")} {entry.officialPowerNote}
                  </div>
                )}

                {mult && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/10 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-200">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>
                      {mult.label} : {mult.factor} ({mult.source})
                    </span>
                  </div>
                )}

                <p className="text-xs leading-relaxed text-white/80">{entry.justification}</p>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-white/55">
                  <span className="flex items-center gap-1 truncate">
                    <BookOpen className="h-3 w-3 shrink-0 text-amber-300" />
                    <span className="truncate">{entry.source}</span>
                  </span>
                  <ClientGatedWrap
                    access={null}
                    href={`/wiki/characters/${entry.wikiSlug}`}
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-amber-200 hover:underline"
                  >
                    {tUi("wiki_3joqxix")} <ArrowUpRight className="h-3 w-3" />
                  </ClientGatedWrap>
                </div>
              </div>
            );
          })}
        </div>

        {directLinks.length > 0 && (
          <div className="mt-4 space-y-2 rounded-2xl border border-violet-400/35 bg-violet-500/10 p-3.5 text-xs">
            <p className="font-black text-violet-200">
              {tUi("preuves_directes_entre_ces_2gk0o1n")}
            </p>
            {directLinks.map((l) => {
              const a = entryMap.get(l.fromId);
              const b = entryMap.get(l.toId);
              const opMeta = SCALING_OP_LABELS[l.op];
              return (
                <div key={l.id} className="flex flex-wrap items-center gap-2 text-white/85">
                  <span className="font-bold">{a?.name}</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${opMeta.cls}`}
                  >
                    {opMeta.symbol}
                  </span>
                  <span className="font-bold">{b?.name}</span>
                  <span className="text-[11px] text-white/55">({l.source})</span>
                  {l.note && <span className="text-[11px] text-white/75">— {l.note}</span>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
