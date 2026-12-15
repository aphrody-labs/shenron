// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Equal,
  GitCompareArrows,
  Link2,
  Plus,
  Swords,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import type {
  PowerConsensusSagaMeta,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import {
  SCALING_OP_LABELS,
  getTierMeta,
  type PowerConsensusScalingLink,
  type PowerConsensusScalingOp,
  type ScalingContradiction,
} from "@/lib/power-consensus-shared";

/* ── 1. SCALING CHAINS & CONTRADICTION DETECTOR PANEL ── */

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
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [op, setOp] = useState<PowerConsensusScalingOp>(">");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const contradictionIds = useMemo(
    () => new Set(contradictions.map((c) => c.link.id)),
    [contradictions],
  );

  const visibleLinks = useMemo(
    () => links.filter((l) => entryMap.has(l.fromId) && entryMap.has(l.toId)),
    [links, entryMap],
  );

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
    });
    setSource("");
    setNote("");
  }

  return (
    <div className="rounded-2xl border border-white/12 bg-gradient-to-r from-violet-500/[0.08] via-black/55 to-cyan-500/[0.08] p-4 backdrop-blur-md">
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

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-bold text-white/85 transition hover:border-violet-400/50 hover:text-white"
        >
          {open ? "Masquer les chaînes" : "Inspecter les chaînes & preuves"}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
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
              );
            })}
          </div>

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

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={source}
                  onChange={(ev) => setSource(ev.target.value)}
                  placeholder="Source (ex. DBS Manga Ch. 87, Daizenshuu 7...)"
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(ev) => setNote(ev.target.value)}
                  placeholder="Note courte (optionnel)"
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
    // Place right after benchmark and tie ex-aequo with it
    onPlace(mid + 1, true);
  }

  if (!benchmark) {
    return null;
  }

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
          {/* Challenger */}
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

          {/* Benchmark */}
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

/* ── 3. SIDE-BY-SIDE 1V1 COMPARATOR MODAL ── */

export function CompareModal({
  entries,
  sagaMap,
  links,
  initialLeftId,
  initialRightId,
  onClose,
}: {
  entries: ResolvedPowerConsensusEntry[];
  sagaMap: Map<string, PowerConsensusSagaMeta>;
  links: PowerConsensusScalingLink[];
  initialLeftId: string;
  initialRightId: string;
  onClose: () => void;
}) {
  const [leftId, setLeftId] = useState(initialLeftId);
  const [rightId, setRightId] = useState(initialRightId);
  const [leftQuery, setLeftQuery] = useState("");
  const [rightQuery, setRightQuery] = useState("");

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const left = entryMap.get(leftId) ?? entries[0];
  const right = entryMap.get(rightId) ?? entries[1] ?? entries[0];

  const leftOptions = useMemo(() => {
    const q = leftQuery.trim().toLowerCase();
    return entries
      .filter((e) => !q || `${e.name} ${e.formLabel}`.toLowerCase().includes(q))
      .slice(0, 80);
  }, [entries, leftQuery]);

  const rightOptions = useMemo(() => {
    const q = rightQuery.trim().toLowerCase();
    return entries
      .filter((e) => !q || `${e.name} ${e.formLabel}`.toLowerCase().includes(q))
      .slice(0, 80);
  }, [entries, rightQuery]);

  const directLinks = useMemo(() => {
    if (!left || !right) return [];
    return links.filter(
      (l) =>
        (l.fromId === left.id && l.toId === right.id) ||
        (l.fromId === right.id && l.toId === left.id),
    );
  }, [links, left, right]);

  const verdict = useMemo(() => {
    if (!left || !right) return null;
    if (left.hidden || right.hidden) return "L'un des combattants est actuellement hors classement.";
    if (left.rank === right.rank) {
      return `Égalité ex-æquo au rang #${left.rank} !`;
    }
    const winner = left.rank < right.rank ? left : right;
    const diff = Math.abs(left.rank - right.rank);
    return `${winner.name} devance son adversaire de ${diff} ${diff > 1 ? "rangs" : "rang"} dans le classement PWS DBFR.`;
  }, [left, right]);

  function renderFighterCard(
    entry: ResolvedPowerConsensusEntry | undefined,
    side: "left" | "right",
    query: string,
    setQuery: (v: string) => void,
    selectedId: string,
    setSelectedId: (v: string) => void,
    options: ResolvedPowerConsensusEntry[],
  ) {
    if (!entry) return null;
    const saga = sagaMap.get(entry.sagaId);
    const tier = entry.tierId ? getTierMeta(entry.tierId) : null;
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-black/55 p-4">
        <div className="space-y-1.5">
          <input
            type="text"
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
            placeholder={side === "left" ? "Chercher Combattant A..." : "Chercher Combattant B..."}
            className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
          />
          <select
            value={selectedId}
            onChange={(ev) => setSelectedId(ev.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
          >
            {options.map((e) => (
              <option key={e.id} value={e.id}>
                {e.hidden ? "(Hors cl.)" : `#${e.rank}`} · {e.name} — {e.formLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-start gap-3">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/70">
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
                  {tier.label}
                </span>
              )}
            </div>
            <h4 className="truncate text-base font-black text-white">{entry.name}</h4>
            <p className="truncate text-xs font-semibold text-cyan-200">{entry.formLabel}</p>
            {saga && (
              <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}>
                {saga.shortLabel}
              </span>
            )}
          </div>
        </div>

        {entry.officialPowerNote && (
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-200">
            Puissance officielle : {entry.officialPowerNote}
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
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Comparateur 1v1"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-cyan-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <GitCompareArrows className="h-4 w-4 text-cyan-300" />
            Comparateur 1v1 — Face-à-face DBFR
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLeftId(rightId);
                setRightId(leftId);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:text-white"
            >
              <ArrowLeftRight className="h-3 w-3" />
              Inverser
            </button>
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

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {renderFighterCard(left, "left", leftQuery, setLeftQuery, leftId, setLeftId, leftOptions)}
          {renderFighterCard(
            right,
            "right",
            rightQuery,
            setRightQuery,
            rightId,
            setRightId,
            rightOptions,
          )}
        </div>

        {directLinks.length > 0 && (
          <div className="mt-4 space-y-2 rounded-2xl border border-violet-400/35 bg-violet-500/10 p-3.5 text-xs">
            <p className="font-black text-violet-200">Preuves directes entre ces deux combattants</p>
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
