// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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
  Link2,
  Network,
  Plus,
  Share2,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Wand2,
  X,
} from "lucide-react";
import type {
  PowerConsensusSagaMeta,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import {
  POWER_GAP_PRESETS,
  SCALING_OP_LABELS,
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
import { exportDuelPng } from "@/components/faq/PowerConsensusAdvancedPanels";

/* ── 1. SCALING CHAINS, INTERACTIVE GRAPH & CONTRADICTION DETECTOR PANEL (#9 & #10) ── */

export function ScalingChainsPanel({
  entries,
  links,
  contradictions,
  isAdmin,
  editMode,
  onAddLink,
  onDeleteLink,
  onFixContradiction,
}: {
  entries: ResolvedPowerConsensusEntry[];
  links: PowerConsensusScalingLink[];
  contradictions: ScalingContradiction[];
  isAdmin: boolean;
  editMode: boolean;
  onAddLink: (link: PowerConsensusScalingLink) => void;
  onDeleteLink: (linkId: string) => void;
  onFixContradiction: (contradiction: ScalingContradiction) => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "graph">("list");
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [op, setOp] = useState<PowerConsensusScalingOp>(">");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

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
    const q = fromQuery.trim().toLowerCase();
    return entries
      .filter((e) => !e.hidden)
      .filter((e) => !q || `${e.name} ${e.formLabel}`.toLowerCase().includes(q))
      .slice(0, 60);
  }, [entries, fromQuery]);

  const toOptions = useMemo(() => {
    const q = toQuery.trim().toLowerCase();
    return entries
      .filter((e) => !e.hidden)
      .filter((e) => !q || `${e.name} ${e.formLabel}`.toLowerCase().includes(q))
      .slice(0, 60);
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
            Chaînes de Scaling ({visibleLinks.length})
          </span>
          {contradictions.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-rose-500/20 px-2.5 py-1 text-[11px] font-black text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {contradictions.length}{" "}
              {contradictions.length > 1 ? "contradictions détectées" : "contradiction détectée"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              0 contradiction · Classement cohérent
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {open && (
            <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-lg px-2.5 py-1 ${
                  viewMode === "list" ? "bg-violet-400 text-black" : "text-white/70 hover:text-white"
                }`}
              >
                Cartes
              </button>
              <button
                type="button"
                onClick={() => setViewMode("graph")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  viewMode === "graph" ? "bg-cyan-400 text-black" : "text-white/70 hover:text-white"
                }`}
              >
                <Network className="h-3 w-3" />
                Graphe
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-bold text-white/85 transition hover:border-violet-400/50 hover:text-white"
          >
            {open ? "Masquer les chaînes" : "Inspecter les chaînes & preuves"}
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
          {contradictions.length > 0 && (
            <div className="space-y-2 rounded-xl border border-rose-400/45 bg-rose-500/10 p-3">
              <p className="text-xs font-black uppercase tracking-wider text-rose-200">
                Contradictions à résoudre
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
                        Corriger automatiquement
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {viewMode === "graph" ? (
            <div className="space-y-3 rounded-2xl border border-cyan-400/25 bg-black/55 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="font-bold text-cyan-200">
                  Clique sur un combattant pour isoler toutes ses chaînes entrantes et sortantes :
                </p>
                {focusedNodeId && (
                  <button
                    type="button"
                    onClick={() => setFocusedNodeId(null)}
                    className="rounded-lg border border-white/15 px-2 py-0.5 text-[11px] text-white/75 hover:text-white"
                  >
                    Tout afficher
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
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${opMeta.cls}`}>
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
                          title="Ouvrir la preuve liée"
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
                            Preuve <ExternalLink className="h-2.5 w-2.5" />
                          </Link>
                        )}
                        {isAdmin && editMode && (
                          <button
                            type="button"
                            onClick={() => onDeleteLink(link.id)}
                            title="Supprimer cette relation"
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
                Ajouter une chaîne de scaling (vérifiée automatiquement)
              </p>
              <div className="grid gap-2.5 md:grid-cols-3">
                <div className="space-y-1">
                  <input
                    type="text"
                    value={fromQuery}
                    onChange={(ev) => setFromQuery(ev.target.value)}
                    placeholder="Filtrer Personnage A..."
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    required
                    value={fromId}
                    onChange={(ev) => setFromId(ev.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="">Choisir Personnage A...</option>
                    {fromOptions.map((e) => (
                      <option key={e.id} value={e.id}>
                        #{e.rank} · {e.name} ({e.formLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-white/70">Relation</span>
                  <select
                    value={op}
                    onChange={(ev) => setOp(ev.target.value as PowerConsensusScalingOp)}
                    className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] font-bold text-amber-200 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value=">">&gt; (Supérieur à)</option>
                    <option value="≫">≫ (Très supérieur à)</option>
                    <option value="one-shot">ONE-SHOT (Écrase en 1 coup)</option>
                    <option value=">=">≥ (Supérieur ou égal)</option>
                    <option value="≈">≈ (Égal / Ex-æquo)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <input
                    type="text"
                    value={toQuery}
                    onChange={(ev) => setToQuery(ev.target.value)}
                    placeholder="Filtrer Personnage B..."
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    required
                    value={toId}
                    onChange={(ev) => setToId(ev.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="">Choisir Personnage B...</option>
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
                  type="text"
                  value={source}
                  onChange={(ev) => setSource(ev.target.value)}
                  placeholder="Source (ex. DBS Manga Ch. 87...)"
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(ev) => setNote(ev.target.value)}
                  placeholder="Note courte (optionnel)"
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={evidenceUrl}
                  onChange={(ev) => setEvidenceUrl(ev.target.value)}
                  placeholder="Lien preuve (/wiki/manga/..., /faq/...)"
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!fromId || !toId || fromId === toId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-1.5 text-xs font-black text-black transition hover:brightness-110 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter la preuve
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
      aria-label="Duel de tri rapide A vs B"
    >
      <div className="w-full max-w-2xl rounded-3xl border border-amber-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
              <Swords className="h-4 w-4" />
              Mode Duel Rapide (Tri dichotomique) · Duel #{round} / ~{maxSteps}
            </p>
            <p className="mt-0.5 text-[11px] text-white/65">
              Zone de recherche actuelle : positions #{low + 1} à #{high + 1} sur {pool.length}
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
              À classer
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
              Repère actuel · Rang #{benchmark.rank}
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
          Qui est le plus fort : <span className="text-cyan-300">{challenger.name}</span> ou{" "}
          <span className="text-amber-300">{benchmark.name}</span> ?
        </p>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={pickStronger}
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-2.5 text-xs font-black text-black shadow-md transition hover:brightness-110"
          >
            {challenger.name} est PLUS FORT
          </button>
          <button
            type="button"
            onClick={pickEqual}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-3 py-2.5 text-xs font-black text-emerald-200 transition hover:bg-emerald-500/35"
          >
            <Equal className="h-4 w-4" />
            ÉGAL (Ex-æquo #{benchmark.rank})
          </button>
          <button
            type="button"
            onClick={pickWeaker}
            className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-2.5 text-xs font-black text-black shadow-md transition hover:brightness-110"
          >
            {benchmark.name} est PLUS FORT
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
  const [slotIds, setSlotIds] = useState<string[]>([initialLeftId, initialRightId]);
  const [queries, setQueries] = useState<Record<number, string>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [chartScale, setChartScale] = useState<"auto" | "linear" | "log">("auto");
  const [editingStepId, setEditingStepId] = useState<string | null>(null);

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const { logPowerById, logMinById, logMaxById, effectiveGapById, isOfficialAnchorById } = useMemo(
    () => computeHypotheticalLogPowers(entries),
    [entries],
  );
  const selectedEntries = useMemo(
    () => slotIds.map((id, i) => entryMap.get(id) ?? entries[i] ?? entries[0]).filter(Boolean) as ResolvedPowerConsensusEntry[],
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
    const hasUncertaintyRange = Math.abs(maxRatio - minRatio) / Math.max(1, topVsBottomRatio) > 0.03;

    const winProb = computeDuelWinProbability(strongest, weakest, topVsBottomRatio);

    const effectiveScale: "linear" | "log" =
      chartScale === "auto" ? (topVsBottomRatio > 6 ? "log" : "linear") : chartScale;

    const bars = sorted.map((e) => {
      const lp = logPowerById.get(e.id) ?? 1;
      const ratioToWeakest = Math.min(1e12, 10 ** Math.max(0, lp - minLog));
      const ratioBelowStrongest = Math.min(1e12, 10 ** Math.max(0, maxLog - lp));
      let pct = 100;
      if (effectiveScale === "linear") {
        pct = topVsBottomRatio > 0 && Number.isFinite(topVsBottomRatio)
          ? Math.max(4, Math.round((ratioToWeakest / topVsBottomRatio) * 100))
          : e.id === strongest.id ? 100 : 4;
      } else {
        pct = logDiff > 0.0001
          ? Math.max(12, Math.round(((lp - minLog) / logDiff) * 88 + 12))
          : 100;
      }
      return {
        entry: e,
        logPower: lp,
        isOfficial: Boolean(isOfficialAnchorById.get(e.id)),
        ratioToWeakest,
        ratioBelowStrongest,
        pct,
      };
    });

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

    const combat = describeCombatGap(topVsBottomRatio);
    return {
      strongest,
      weakest,
      topVsBottomRatio,
      minRatio,
      maxRatio,
      hasUncertaintyRange,
      winProb,
      effectiveScale,
      bars,
      ladderSteps,
      isSampled: idxWeak - idxStrong + 1 > 12,
      totalSpan: Math.max(0, idxWeak - idxStrong),
      combat,
    };
  }, [selectedEntries, entries, logPowerById, logMinById, logMaxById, effectiveGapById, isOfficialAnchorById, chartScale]);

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
      aria-label="Comparateur PWS 1v1 et Multi-combattants"
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-cyan-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <GitCompareArrows className="h-4 w-4 text-cyan-300" />
            Comparateur {slotIds.length === 2 ? "1v1" : `Battle Royale (${slotIds.length})`} — Face-à-face DBFR
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {slotIds.length === 2 && (
              <button
                type="button"
                onClick={() => setSlotIds([slotIds[1]!, slotIds[0]!])}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:text-white"
              >
                <ArrowLeftRight className="h-3 w-3" />
                Inverser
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
                + Combattant
              </button>
            )}
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30"
            >
              {copiedLink ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}
              {copiedLink ? "Lien copié !" : "Partager"}
            </button>
            {left && right && (
              <button
                type="button"
                onClick={() => exportDuelPng(left, right, sagaMap, verdict)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
              >
                <Download className="h-3 w-3" />
                Affiche PNG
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

        {/* ── INTERACTIVE 1V1 POWER RATIO & STEP LADDER GRAPH ── */}
        {duelPowerAnalysis && (
          <div className="mt-4 space-y-4 rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/[0.08] via-black/60 to-fuchsia-500/[0.08] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-cyan-200">
                  Graphique de Rapport de Force (Calcul hypothétique cumulé)
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-black ${duelPowerAnalysis.combat.cls}`}
                >
                  {formatPowerGapRatio(duelPowerAnalysis.topVsBottomRatio)} · {duelPowerAnalysis.combat.label}
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-white/15 bg-black/50 p-0.5 text-[10px] font-bold">
                {(["auto", "linear", "log"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setChartScale(m)}
                    className={`rounded-md px-2 py-0.5 transition ${
                      chartScale === m ? "bg-cyan-400 text-black" : "text-white/65 hover:text-white"
                    }`}
                  >
                    {m === "auto" ? "Auto" : m === "linear" ? "Linéaire" : "Log"}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-white/70">
              {duelPowerAnalysis.combat.detail}{" "}
              {duelPowerAnalysis.hasUncertaintyRange && (
                <span className="font-bold text-amber-200">
                  · Fourchette estimée : {formatPowerGapRatio(duelPowerAnalysis.minRatio)} à{" "}
                  {formatPowerGapRatio(duelPowerAnalysis.maxRatio)}{" "}
                </span>
              )}
              <span className="text-white/45">
                (Échelle {duelPowerAnalysis.effectiveScale === "log" ? "logarithmique" : "linéaire"} · calibrée sur les BP officiels verrouillés)
              </span>
            </p>

            {/* Win probability bar + non-raw-power combat factors (#2) */}
            <div className="rounded-xl border border-white/10 bg-black/45 p-2.5">
              <div className="flex items-center justify-between text-[11px] font-black">
                <span className="text-amber-300">
                  {duelPowerAnalysis.strongest.name} · {duelPowerAnalysis.winProb.leftPct} %
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                  Probabilité de victoire estimée
                </span>
                <span className="text-cyan-300">
                  {duelPowerAnalysis.winProb.rightPct} % · {duelPowerAnalysis.weakest.name}
                </span>
              </div>
              <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${duelPowerAnalysis.winProb.leftPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all duration-500"
                  style={{ width: `${duelPowerAnalysis.winProb.rightPct}%` }}
                />
              </div>
              {duelPowerAnalysis.winProb.factors.length > 0 && (
                <p className="mt-1.5 text-[10px] text-white/65">
                  Facteurs hors force brute pris en compte :{" "}
                  <span className="text-fuchsia-200">
                    {duelPowerAnalysis.winProb.factors.join(" · ")}
                  </span>
                </p>
              )}
            </div>

            {/* Horizontal comparative bars */}
            <div className="space-y-2">
              {duelPowerAnalysis.bars.map((b, i) => (
                <div key={b.entry.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="truncate font-black text-white">
                      #{b.entry.rank} {b.entry.name}{" "}
                      <span className="font-normal text-white/55">({b.entry.formLabel})</span>{" "}
                      <span
                        className={`ml-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          b.isOfficial
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "bg-white/10 text-white/60"
                        }`}
                      >
                        {b.isOfficial
                          ? `BP officiel`
                          : `Est. hypoth. ~${formatHypotheticalBp(b.logPower)}`}
                      </span>
                    </span>
                    <span className="shrink-0 font-black tabular-nums text-amber-300">
                      {i === 0
                        ? duelPowerAnalysis.topVsBottomRatio <= 1.005
                          ? "= Référence"
                          : `${formatPowerGapRatio(duelPowerAnalysis.topVsBottomRatio)} vs ${duelPowerAnalysis.weakest.name}`
                        : b.ratioBelowStrongest <= 1.005
                          ? "= Ex-æquo"
                          : `÷${b.ratioBelowStrongest < 10 ? b.ratioBelowStrongest.toFixed(2).replace(/\.?0+$/, "") : Math.round(b.ratioBelowStrongest)} sous #${duelPowerAnalysis.strongest.rank}`}
                    </span>
                  </div>
                  <div className="h-3.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${b.pct}%`,
                        background:
                          i === 0
                            ? "linear-gradient(90deg, #fbbf24, #f97316, #ec4899)"
                            : "linear-gradient(90deg, #38bdf8, #818cf8)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Step-by-step ladder chart showing how each character surpasses the previous one */}
            {duelPowerAnalysis.ladderSteps.length >= 2 && (
              <div className="border-t border-white/10 pt-3">
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-white/80">
                    Progression palier par palier ({duelPowerAnalysis.weakest.name} → {duelPowerAnalysis.strongest.name})
                  </span>
                  {duelPowerAnalysis.isSampled && (
                    <span className="text-white/50">
                      Échantillon de 10 paliers sur {duelPowerAnalysis.totalSpan} rangs d&apos;écart
                    </span>
                  )}
                </div>

                <div className="flex items-end gap-1.5 overflow-x-auto pb-1 pt-5">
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
                            title="Cliquer pour ajuster l'écart en direct"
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

                {/* Live inline step-gap adjuster inside 1v1 chart (#6) */}
                {editingStepId && onQuickGapChange && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-black/70 px-3 py-2 text-[11px]">
                    <span className="font-bold text-amber-200">
                      Ajuster l&apos;écart de {entryMap.get(editingStepId)?.name} en direct :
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
            const q = (queries[idx] ?? "").trim().toLowerCase();
            const options = entries
              .filter((e) => !q || `${e.name} ${e.formLabel}`.toLowerCase().includes(q))
              .slice(0, 80);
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
                    type="text"
                    value={queries[idx] ?? ""}
                    onChange={(ev) => setQueries((p) => ({ ...p, [idx]: ev.target.value }))}
                    placeholder={`Chercher Combattant ${idx + 1}...`}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
                  />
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
                  value={slotIds[idx]}
                  onChange={(ev) =>
                    setSlotIds((prev) => prev.map((v, i) => (i === idx ? ev.target.value : v)))
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
                >
                  {options.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.hidden ? "(Hors cl.)" : `#${e.rank}`} · {e.name} — {e.formLabel}
                    </option>
                  ))}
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
                        {entry.hidden ? "Hors cl." : `#${entry.rank}${entry.tiedWithPrev ? " =" : ""}`}
                      </span>
                      {tier && (
                        <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${tier.badgeCls}`}>
                          {tier.shortLabel}
                        </span>
                      )}
                    </div>
                    <h4 className="truncate text-sm font-black text-white">{entry.name}</h4>
                    <p className="truncate text-[11px] font-semibold text-cyan-200">{entry.formLabel}</p>
                    {saga && (
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}>
                        {saga.shortLabel}
                      </span>
                    )}
                  </div>
                </div>

                {entry.officialPowerNote && (
                  <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200">
                    BP officiel : {entry.officialPowerNote}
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
                  <Link
                    href={`/wiki/characters/${entry.wikiSlug}`}
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-amber-200 hover:underline"
                  >
                    Wiki <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {directLinks.length > 0 && (
          <div className="mt-4 space-y-2 rounded-2xl border border-violet-400/35 bg-violet-500/10 p-3.5 text-xs">
            <p className="font-black text-violet-200">Preuves directes entre ces combattants</p>
            {directLinks.map((l) => {
              const a = entryMap.get(l.fromId);
              const b = entryMap.get(l.toId);
              const opMeta = SCALING_OP_LABELS[l.op];
              return (
                <div key={l.id} className="flex flex-wrap items-center gap-2 text-white/85">
                  <span className="font-bold">{a?.name}</span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${opMeta.cls}`}>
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
