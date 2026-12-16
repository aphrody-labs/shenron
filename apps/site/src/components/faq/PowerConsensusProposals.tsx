// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  HardDriveDownload,
  ImagePlus,
  Inbox,
  Lock,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import type {
  PowerConsensusFeatTag,
  PowerConsensusSagaId,
  PowerConsensusSagaMeta,
  PowerConsensusTierId,
  PwsSpeedTier,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import {
  deriveDefaultTierId,
  formatIntuitiveGapBadge,
  formatPowerGapRatio,
  getGapConfidenceMeta,
  hasOfficialNumericBp,
  parsePowerGapInputWithDirection,
  POWER_CONSENSUS_FEAT_CATEGORIES,
  POWER_CONSENSUS_FEATS,
  POWER_GAP_CONFIDENCE_OPTIONS,
  POWER_GAP_PRESETS,
  POWER_GAP_WEAKER_PRESETS,
  PWS_SPEED_TIERS,
  PWS_TIERING_SYSTEM,
  type PowerGapConfidence,
  type PowerGapDirection,
} from "@/lib/power-consensus-shared";
import {
  dataUrlToFile,
  transcodeEvidenceImageClient,
  type PwsChangeProposal,
  type PwsProposalImage,
  type PwsProposedChanges,
} from "@/lib/pws-proposals-types";
import { assetUrl } from "@/lib/assets";

/* ── 1. PUBLIC CONTRIBUTION / PROPOSAL MODAL (SAME BLOCK AS EDIT MODAL) ── */

export function ProposalFormModal({
  initialEntry,
  allEntries,
  sagas,
  onSubmitted,
  onClose,
}: {
  initialEntry: ResolvedPowerConsensusEntry;
  allEntries: ResolvedPowerConsensusEntry[];
  sagas: PowerConsensusSagaMeta[];
  onSubmitted: (msg: string) => void;
  onClose: () => void;
}) {
  const [selectedEntryId, setSelectedEntryId] = useState(initialEntry.id);
  const [charSearch, setCharSearch] = useState("");
  const currentEntry = useMemo(
    () => allEntries.find((e) => e.id === selectedEntryId) ?? initialEntry,
    [allEntries, selectedEntryId, initialEntry],
  );

  const [targetScope, setTargetScope] = useState<"general" | "saga">("general");
  const [proposedRank, setProposedRank] = useState<string>(String(currentEntry.rank || 1));
  const [tiedWithPrev, setTiedWithPrev] = useState<boolean>(Boolean(currentEntry.tiedWithPrev));
  const [sagaId, setSagaId] = useState<PowerConsensusSagaId>(currentEntry.sagaId);
  const [name, setName] = useState(currentEntry.name);
  const [formLabel, setFormLabel] = useState(currentEntry.formLabel);
  const [tierId, setTierId] = useState<PowerConsensusTierId>(
    currentEntry.tierId ?? deriveDefaultTierId(currentEntry),
  );
  const [speedTier, setSpeedTier] = useState<PwsSpeedTier>(currentEntry.speedTier ?? "MFTL+");
  const [officialPowerNote, setOfficialPowerNote] = useState(currentEntry.officialPowerNote ?? "");
  const [gapOverNext, setGapOverNext] = useState<number | undefined>(currentEntry.gapOverNext);
  const [gapTargetId, setGapTargetId] = useState<string | undefined>(currentEntry.gapTargetId);
  const [gapTargetQuery, setGapTargetQuery] = useState("");
  const [gapDirection, setGapDirection] = useState<PowerGapDirection>(
    currentEntry.gapDirection ?? "stronger",
  );
  const [gapConfidence, setGapConfidence] = useState<PowerGapConfidence | undefined>(
    currentEntry.gapConfidence,
  );
  const [gapNote, setGapNote] = useState(currentEntry.gapNote ?? "");
  const [justification, setJustification] = useState(currentEntry.justification);
  const [source, setSource] = useState(currentEntry.source);
  const [feats, setFeats] = useState<PowerConsensusFeatTag[]>(currentEntry.feats ?? []);
  const [featSearch, setFeatSearch] = useState("");

  // Private admin-only justification & ephemeral evidence images (unlimited upload size)
  const [authorName, setAuthorName] = useState("");
  const [privateArgument, setPrivateArgument] = useState("");
  const [evidenceImages, setEvidenceImages] = useState<PwsProposalImage[]>([]);
  const [processingImages, setProcessingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const charOptions = useMemo(() => {
    const q = charSearch.trim().toLowerCase();
    return allEntries
      .filter((e) => !e.hidden)
      .filter((e) => !q || `${e.name} ${e.formLabel} #${e.rank}`.toLowerCase().includes(q));
  }, [allEntries, charSearch]);

  function switchTargetEntry(nextId: string) {
    const next = allEntries.find((e) => e.id === nextId);
    if (!next) return;
    setSelectedEntryId(next.id);
    setProposedRank(String(next.rank || 1));
    setTiedWithPrev(Boolean(next.tiedWithPrev));
    setSagaId(next.sagaId);
    setName(next.name);
    setFormLabel(next.formLabel);
    setTierId(next.tierId ?? deriveDefaultTierId(next));
    setSpeedTier(next.speedTier ?? "MFTL+");
    setOfficialPowerNote(next.officialPowerNote ?? "");
    setGapOverNext(next.gapOverNext);
    setGapTargetId(next.gapTargetId);
    setGapDirection(next.gapDirection ?? "stronger");
    setGapConfidence(next.gapConfidence);
    setGapNote(next.gapNote ?? "");
    setJustification(next.justification);
    setSource(next.source);
    setFeats(next.feats ?? []);
  }

  async function handleAddEvidenceFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setProcessingImages(true);
    setError(null);
    try {
      const processed: PwsProposalImage[] = [];
      for (const file of Array.from(files)) {
        try {
          const img = await transcodeEvidenceImageClient(file);
          processed.push(img);
        } catch {
          setError(`Impossible de lire l'image « ${file.name} ».`);
        }
      }
      if (processed.length > 0) {
        setEvidenceImages((prev) => [...prev, ...processed]);
      }
    } finally {
      setProcessingImages(false);
    }
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (privateArgument.trim().length < 10) {
      setError(
        "Merci de rédiger une justification argumentée d'au moins 10 caractères pour l'administrateur.",
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const parsedRank = Number.parseInt(proposedRank.replace(/[^0-9]/g, ""), 10);
      const changes: PwsProposedChanges = {
        targetScope,
        ...(Number.isFinite(parsedRank) && parsedRank >= 1 && parsedRank !== currentEntry.rank
          ? { proposedRank: parsedRank }
          : {}),
        ...(tiedWithPrev !== Boolean(currentEntry.tiedWithPrev) ? { tiedWithPrev } : {}),
        ...(sagaId !== currentEntry.sagaId ? { sagaId } : {}),
        ...(name.trim() !== currentEntry.name ? { name: name.trim() } : {}),
        ...(formLabel.trim() !== currentEntry.formLabel ? { formLabel: formLabel.trim() } : {}),
        ...(tierId !== (currentEntry.tierId ?? deriveDefaultTierId(currentEntry))
          ? { tierId }
          : {}),
        ...(speedTier !== (currentEntry.speedTier ?? "MFTL+") ? { speedTier } : {}),
        ...(officialPowerNote.trim() !== (currentEntry.officialPowerNote ?? "")
          ? { officialPowerNote: officialPowerNote.trim() }
          : {}),
        ...(!hasOfficialNumericBp(officialPowerNote) && gapOverNext !== currentEntry.gapOverNext
          ? { gapOverNext }
          : {}),
        ...(!hasOfficialNumericBp(officialPowerNote) && gapTargetId !== currentEntry.gapTargetId
          ? { gapTargetId }
          : {}),
        ...(!hasOfficialNumericBp(officialPowerNote) &&
        gapDirection !== (currentEntry.gapDirection ?? "stronger")
          ? { gapDirection }
          : {}),
        ...(!hasOfficialNumericBp(officialPowerNote) && gapConfidence !== currentEntry.gapConfidence
          ? { gapConfidence }
          : {}),
        ...(!hasOfficialNumericBp(officialPowerNote) &&
        gapNote.trim() !== (currentEntry.gapNote ?? "")
          ? { gapNote: gapNote.trim() }
          : {}),
        ...(justification.trim() !== currentEntry.justification
          ? { justification: justification.trim() }
          : {}),
        ...(source.trim() !== currentEntry.source ? { source: source.trim() } : {}),
        ...(JSON.stringify(feats) !== JSON.stringify(currentEntry.feats ?? []) ? { feats } : {}),
      };

      const res = await fetch("/api/pws/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: currentEntry.id,
          entryName: currentEntry.name,
          entryCurrentRank: currentEntry.rank,
          entryCurrentSagaId: currentEntry.sagaId,
          authorName: authorName.trim() || undefined,
          privateArgument: privateArgument.trim(),
          changes,
          evidenceImages,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Impossible d'envoyer la proposition.");
        return;
      }
      onSubmitted(
        `Ta proposition pour « ${currentEntry.name} » a bien été transmise à l'administrateur (justification privée + ${evidenceImages.length} image(s)).`,
      );
      onClose();
    } catch {
      setError("Erreur réseau lors de l'envoi de ta proposition.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Proposer une contribution PWS"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-amber-400/45 bg-[#0e111b] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-black text-white">
              <MessageSquarePlus className="h-4 w-4 text-amber-300" />
              Proposer une modification : {currentEntry.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-300">
              Ajuste le rang, le tier ou les infos ci-dessous, puis explique ton raisonnement à
              l&apos;admin.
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {/* Character switcher (if user opened from header) */}
          <div className="grid gap-2 rounded-xl border border-white/10 bg-black/40 p-3 sm:grid-cols-2">
            <input
              type="text"
              value={charSearch}
              onChange={(ev) => setCharSearch(ev.target.value)}
              placeholder="Changer de personnage ciblé..."
              className="rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
            />
            <select
              value={selectedEntryId}
              onChange={(ev) => switchTargetEntry(ev.target.value)}
              className="rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              {charOptions.map((e) => (
                <option key={e.id} value={e.id}>
                  #{e.rank} · {e.name} ({e.formLabel})
                </option>
              ))}
            </select>
          </div>

          {/* Position & Scope block */}
          <div className="grid gap-3 rounded-xl border border-cyan-400/30 bg-cyan-500/[0.06] p-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="font-bold text-cyan-200">Classement visé</span>
              <select
                value={targetScope}
                onChange={(ev) => setTargetScope(ev.target.value as "general" | "saga")}
                className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2.5 py-1.5 font-bold text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="general">Classement Général</option>
                <option value="saga">Classement de Saga</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-bold text-cyan-200">
                Rang proposé (actuel : #{currentEntry.rank})
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={proposedRank}
                onChange={(ev) => setProposedRank(ev.target.value.replace(/[^0-9]/g, ""))}
                className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 font-black tabular-nums text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 self-end rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 font-bold text-emerald-200">
              <input
                type="checkbox"
                checked={tiedWithPrev}
                onChange={(ev) => setTiedWithPrev(ev.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
              <span>Ex-æquo (=)</span>
            </label>
          </div>

          {/* Same edit block as Admin Modal */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold text-white/80">Nom du personnage</span>
              <input
                value={name}
                onChange={(ev) => setName(ev.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-white/80">Forme / Version</span>
              <input
                value={formLabel}
                onChange={(ev) => setFormLabel(ev.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="font-semibold text-white/80">Saga</span>
              <select
                value={sagaId}
                onChange={(ev) => setSagaId(ev.target.value as PowerConsensusSagaId)}
                className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-2.5 py-2 text-white focus:border-amber-400 focus:outline-none"
              >
                {sagas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortLabel}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-white/80">Tier PWS (0 → 11-C)</span>
              <select
                value={tierId}
                onChange={(ev) => setTierId(ev.target.value as PowerConsensusTierId)}
                className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-2.5 py-2 text-white focus:border-amber-400 focus:outline-none"
              >
                {PWS_TIERING_SYSTEM.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.code} · {t.nameFr}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-white/80">Vitesse</span>
              <select
                value={speedTier}
                onChange={(ev) => setSpeedTier(ev.target.value as PwsSpeedTier)}
                className="w-full rounded-xl border border-white/15 bg-[#0b0d14] px-2.5 py-2 text-white focus:border-sky-400 focus:outline-none"
              >
                {PWS_SPEED_TIERS.map((s) => (
                  <option key={s.tier} value={s.tier}>
                    {s.tier}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold text-white/80">
                Battle Power officiel (Manga/Anime/Databook)
              </span>
              <input
                value={officialPowerNote}
                onChange={(ev) => setOfficialPowerNote(ev.target.value)}
                placeholder="Laisser vide s'il n'y a pas de BP officiel"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-white/80">Source proposée</span>
              <input
                value={source}
                onChange={(ev) => setSource(ev.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
          </div>

          {!hasOfficialNumericBp(officialPowerNote) && (
            <div className="space-y-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.05] p-3">
              {(() => {
                const targetEntry = gapTargetId
                  ? allEntries.find((e) => e.id === gapTargetId)
                  : undefined;
                const presets =
                  gapDirection === "weaker" ? POWER_GAP_WEAKER_PRESETS : POWER_GAP_PRESETS;
                const tq = gapTargetQuery.trim().toLowerCase();
                const mentionList = allEntries.filter(
                  (e) =>
                    !e.hidden &&
                    e.id !== currentEntry.id &&
                    (!tq || `${e.name} ${e.formLabel} #${e.rank}`.toLowerCase().includes(tq)),
                );
                const preview = gapOverNext
                  ? formatIntuitiveGapBadge(gapOverNext, targetEntry?.name, gapNote, gapDirection)
                  : null;
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-amber-200">
                        Comparaison de puissance proposée (optionnel)
                      </span>
                      {preview && (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${preview.cls}`}
                        >
                          {preview.label}
                        </span>
                      )}
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={gapTargetQuery}
                        onChange={(ev) => setGapTargetQuery(ev.target.value)}
                        placeholder="@ Mentionner un perso (ex. Goku Base, Freezer…)"
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
                      />
                      <select
                        value={gapTargetId ?? ""}
                        onChange={(ev) => setGapTargetId(ev.target.value || undefined)}
                        className="w-full rounded-lg border border-white/15 bg-[#0b0d14] px-2 py-1 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                      >
                        <option value="">Par défaut : personnage juste en dessous</option>
                        {mentionList.map((e) => (
                          <option key={e.id} value={e.id}>
                            #{e.rank} · {e.name} — {e.formLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGapDirection("stronger")}
                        className={`rounded-md border px-2 py-1 text-[10px] font-black ${
                          gapDirection === "stronger"
                            ? "border-amber-300 bg-amber-400 text-black"
                            : "border-white/15 bg-black/50 text-white/75"
                        }`}
                      >
                        ▲ Plus fort que {targetEntry ? targetEntry.name : "la cible"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGapDirection("weaker")}
                        className={`rounded-md border px-2 py-1 text-[10px] font-black ${
                          gapDirection === "weaker"
                            ? "border-sky-300 bg-sky-400 text-black"
                            : "border-white/15 bg-black/50 text-white/75"
                        }`}
                      >
                        ▼ Moins fort que {targetEntry ? targetEntry.name : "la cible"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {presets.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setGapOverNext(Math.round(p.ratio * 1000) / 1000)}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                            gapOverNext && Math.abs(gapOverNext - p.ratio) < 0.008
                              ? gapDirection === "weaker"
                                ? "border-sky-300 bg-sky-400 text-black"
                                : "border-amber-300 bg-amber-400 text-black"
                              : "border-white/15 bg-black/50 text-white/80"
                          }`}
                        >
                          {p.shortLabel}
                        </button>
                      ))}
                      <input
                        type="text"
                        placeholder="Libre : +8%, -25%, ×2, ÷3"
                        onBlur={(ev) => {
                          const parsed = parsePowerGapInputWithDirection(
                            ev.target.value,
                            gapDirection,
                          );
                          if (parsed !== null) {
                            setGapOverNext(parsed.ratio);
                            setGapDirection(parsed.direction);
                          }
                        }}
                        className="w-36 rounded-md border border-white/15 bg-black/60 px-2 py-0.5 text-[10px] text-white"
                      />
                    </div>
                    <div className="space-y-1 pt-1">
                      <span className="block text-[10px] font-bold text-white/75">
                        Degré de certitude de ton estimation :
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {POWER_GAP_CONFIDENCE_OPTIONS.map((c) => {
                          const active = gapConfidence === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setGapConfidence(active ? undefined : c.id)}
                              title={c.desc}
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-black transition ${
                                active
                                  ? c.activeBtnCls
                                  : "border-white/15 bg-black/50 text-white/75 hover:border-white/40"
                              }`}
                            >
                              {c.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={gapNote}
                      onChange={(ev) => setGapNote(ev.target.value)}
                      placeholder="Note sur l'écart (optionnel)"
                      className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-white placeholder:text-white/35 focus:border-amber-400 focus:outline-none"
                    />
                  </>
                );
              })()}
            </div>
          )}

          <label className="block space-y-1">
            <span className="font-semibold text-white/80">
              Texte de description publique proposé
            </span>
            <textarea
              rows={2}
              value={justification}
              onChange={(ev) => setJustification(ev.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
            />
          </label>

          {/* Categorized Feats & Attributes Checklist */}
          <div className="space-y-2 rounded-xl border border-white/12 bg-black/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-white/85">
                Exploits &amp; Attributs proposés ({feats.length} coché{feats.length > 1 ? "s" : ""}
                )
              </span>
              <input
                type="text"
                value={featSearch}
                onChange={(ev) => setFeatSearch(ev.target.value)}
                placeholder="Filtrer les attributs..."
                className="w-36 rounded-lg border border-white/15 bg-black/60 px-2 py-1 text-[11px] text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="max-h-40 space-y-2.5 overflow-y-auto pr-1">
              {POWER_CONSENSUS_FEAT_CATEGORIES.map((cat) => {
                const q = featSearch.trim().toLowerCase();
                const items = POWER_CONSENSUS_FEATS.filter(
                  (f) =>
                    f.category === cat &&
                    (!q ||
                      f.label.toLowerCase().includes(q) ||
                      f.shortLabel.toLowerCase().includes(q)),
                );
                if (items.length === 0) return null;
                return (
                  <div key={cat} className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-300/80">
                      {cat}
                    </p>
                    <div className="grid gap-1 sm:grid-cols-2">
                      {items.map((f) => {
                        const checked = feats.includes(f.id);
                        return (
                          <label
                            key={f.id}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1 text-[11px] ${
                              checked
                                ? `${f.cls} font-bold`
                                : "border-white/10 bg-white/[0.02] text-slate-300"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setFeats((prev) =>
                                  checked ? prev.filter((x) => x !== f.id) : [...prev, f.id],
                                )
                              }
                              className="h-3.5 w-3.5 shrink-0 accent-amber-400"
                            />
                            <span className="truncate">{f.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PRIVATE ADMIN-ONLY ARGUMENT + UNLIMITED EPHEMERAL EVIDENCE IMAGES */}
          <div className="space-y-3 rounded-2xl border border-fuchsia-400/45 bg-fuchsia-500/[0.08] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-black text-fuchsia-200">
                <Lock className="h-3.5 w-3.5" />
                Argumentaire &amp; Preuves privés (visibles UNIQUEMENT par l&apos;administrateur)
              </p>
              <input
                type="text"
                value={authorName}
                onChange={(ev) => setAuthorName(ev.target.value)}
                placeholder="Ton pseudo (optionnel)"
                className="w-40 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] text-white placeholder:text-white/40 focus:border-fuchsia-400 focus:outline-none"
              />
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-white">
                Justification détaillée de ta proposition *
              </span>
              <textarea
                required
                rows={4}
                value={privateArgument}
                onChange={(ev) => setPrivateArgument(ev.target.value)}
                placeholder="Explique précisément pourquoi ce personnage devrait être déplacé ou réévalué (citations de tomes, chapitres, épisodes, databooks, calculs...)."
                className="w-full rounded-xl border border-fuchsia-400/35 bg-black/65 px-3 py-2 text-white placeholder:text-white/40 focus:border-fuchsia-400 focus:outline-none"
              />
            </label>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-white">
                    Images d&apos;arguments (scans, planches, captures — sans limite de taille)
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Ces images ne sont pas enregistrées dans le stockage du site sauf si
                    l&apos;admin le choisit.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-fuchsia-400/60 bg-fuchsia-500/25 px-3 py-2 text-xs font-black text-fuchsia-100 transition hover:bg-fuchsia-500/40">
                  <ImagePlus className="h-4 w-4" />
                  {processingImages ? "Traitement..." : "Ajouter des images"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={processingImages}
                    onChange={(ev) => {
                      void handleAddEvidenceFiles(ev.target.files);
                      ev.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {evidenceImages.length > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
                  {evidenceImages.map((img) => (
                    <div
                      key={img.id}
                      className="group relative overflow-hidden rounded-xl border border-white/15 bg-black/70"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.dataUrl} alt={img.name} className="h-24 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEvidenceImages((prev) => prev.filter((x) => x.id !== img.id))
                        }
                        title="Retirer cette image"
                        className="absolute right-1 top-1 rounded-full bg-black/80 p-1 text-rose-300 hover:bg-rose-500 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <p className="truncate bg-black/75 px-2 py-1 text-[10px] text-white/75">
                        {img.name}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2 font-semibold text-white/75 hover:text-white"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting || processingImages}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-fuchsia-400 px-5 py-2 font-black text-black shadow-md transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Envoi..." : "Envoyer ma proposition"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── 2. ADMIN-ONLY PROPOSALS INBOX MODAL ── */

export function ProposalsInboxModal({
  proposals,
  sagas,
  onApplyAndApprove,
  onStatusAction,
  onUseImageAsPortrait,
  onRefresh,
  onClose,
}: {
  proposals: PwsChangeProposal[];
  sagas: PowerConsensusSagaMeta[];
  onApplyAndApprove: (proposal: PwsChangeProposal) => Promise<void>;
  onStatusAction: (id: string, action: "reject" | "delete") => Promise<void>;
  onUseImageAsPortrait: (entryId: string, siteUrl: string) => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [savingImageId, setSavingImageId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sagaMap = useMemo(() => new Map(sagas.map((s) => [s.id, s.shortLabel])), [sagas]);
  const filtered = useMemo(() => proposals.filter((p) => p.status === tab), [proposals, tab]);

  async function saveImageToSiteR2(
    proposalId: string,
    img: PwsProposalImage,
    alsoSetPortraitEntryId?: string,
  ) {
    setSavingImageId(img.id);
    try {
      const file = dataUrlToFile(img.dataUrl, img.name);
      const form = new FormData();
      form.append("file", file, file.name);
      form.append("subdir", "pws");
      const up = await fetch("/api/admin/upload", { method: "POST", body: form });
      const data = (await up.json().catch(() => ({}))) as { path?: string };
      if (!up.ok || !data.path) return;
      const siteUrl = assetUrl(data.path) ?? data.path;

      await fetch("/api/pws/proposals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: proposalId,
          action: "save_image_ref",
          imageId: img.id,
          savedSiteUrl: siteUrl,
        }),
      });
      if (alsoSetPortraitEntryId) {
        onUseImageAsPortrait(alsoSetPortraitEntryId, siteUrl);
      }
      await onRefresh();
    } finally {
      setSavingImageId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Boîte de réception des propositions PWS"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-fuchsia-400/50 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-black text-white">
              <Inbox className="h-4 w-4 text-fuchsia-300" />
              Propositions communautaires PWS (Privé Admin)
            </h3>
            <p className="text-xs text-slate-300">
              Les images jointes sont temporaires et purgées automatiquement à l&apos;approbation ou
              au refus, sauf si tu cliques sur « Enregistrer sur le site ».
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

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          {(
            [
              ["pending", "En attente", proposals.filter((p) => p.status === "pending").length],
              ["approved", "Approuvées", proposals.filter((p) => p.status === "approved").length],
              ["rejected", "Refusées", proposals.filter((p) => p.status === "rejected").length],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl border px-3 py-1.5 transition ${
                tab === key
                  ? "border-fuchsia-300 bg-fuchsia-400 text-black"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:text-white"
              }`}
            >
              {label} ({count})
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-white/60">
              Aucune proposition dans cet onglet.
            </p>
          ) : (
            filtered.map((prop) => {
              const c = prop.changes;
              return (
                <div
                  key={prop.id}
                  className="space-y-3 rounded-2xl border border-white/12 bg-black/55 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div>
                      <p className="text-sm font-black text-white">
                        {prop.entryName}{" "}
                        <span className="text-xs font-bold text-amber-300">
                          (Actuel #{prop.entryCurrentRank}
                          {c.proposedRank ? ` → Proposé #${c.proposedRank}` : ""})
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Par <strong className="text-white">{prop.authorName}</strong> ·{" "}
                        {new Date(prop.createdAt).toLocaleString("fr-FR")} · Portée :{" "}
                        {c.targetScope === "saga" ? "Classement de Saga" : "Classement Général"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === prop.id}
                      onClick={async () => {
                        setBusyId(prop.id);
                        await onStatusAction(prop.id, "delete");
                        setBusyId(null);
                      }}
                      title="Supprimer définitivement"
                      className="rounded-lg p-1.5 text-white/45 hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Proposed field diffs */}
                  <div className="flex flex-wrap gap-1.5">
                    {c.proposedRank && (
                      <span className="rounded-md border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-200">
                        Rang : #{prop.entryCurrentRank} → #{c.proposedRank}
                      </span>
                    )}
                    {c.tiedWithPrev !== undefined && (
                      <span className="rounded-md border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-200">
                        Ex-æquo : {c.tiedWithPrev ? "Oui (=)" : "Non"}
                      </span>
                    )}
                    {c.sagaId && (
                      <span className="rounded-md border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
                        Saga → {sagaMap.get(c.sagaId) ?? c.sagaId}
                      </span>
                    )}
                    {c.tierId && (
                      <span className="rounded-md border border-fuchsia-400/45 bg-fuchsia-500/15 px-2 py-0.5 font-bold text-fuchsia-200">
                        Tier → {c.tierId}
                      </span>
                    )}
                    {c.speedTier && (
                      <span className="rounded-md border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 font-bold text-sky-200">
                        Vitesse → {c.speedTier}
                      </span>
                    )}
                    {c.officialPowerNote !== undefined && (
                      <span className="rounded-md border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-200">
                        BP → {c.officialPowerNote || "(retiré)"}
                      </span>
                    )}
                    {c.gapOverNext &&
                      (() => {
                        const badge = formatIntuitiveGapBadge(
                          c.gapOverNext,
                          c.gapTargetId ? `#${c.gapTargetId}` : undefined,
                          c.gapNote,
                          c.gapDirection ?? "stronger",
                        );
                        return (
                          <span className={`rounded-md border px-2 py-0.5 font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        );
                      })()}
                    {c.gapConfidence &&
                      (() => {
                        const conf = getGapConfidenceMeta(c.gapConfidence);
                        return conf ? (
                          <span
                            className={`rounded-md border px-2 py-0.5 font-bold ${conf.badgeCls}`}
                          >
                            Certitude → {conf.shortLabel}
                          </span>
                        ) : null;
                      })()}
                    {c.feats && (
                      <span className="rounded-md border border-violet-400/45 bg-violet-500/15 px-2 py-0.5 font-bold text-violet-200">
                        Exploits : {c.feats.length} sélectionné(s)
                      </span>
                    )}
                  </div>

                  {c.justification && (
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-200">
                      <span className="font-bold text-white">Description publique proposée :</span>{" "}
                      {c.justification}
                    </div>
                  )}

                  {/* Private Argument */}
                  <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 p-3">
                    <p className="mb-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-fuchsia-200">
                      <Lock className="h-3 w-3" />
                      Justification privée de l&apos;auteur
                    </p>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-white">
                      {prop.privateArgument}
                    </p>
                  </div>

                  {/* Ephemeral evidence images */}
                  {prop.evidenceImages.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-slate-300">
                        Preuves jointes ({prop.evidenceImages.length}) — cliquer pour agrandir :
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {prop.evidenceImages.map((img) => {
                          const src = img.savedSiteUrl || img.dataUrl;
                          return (
                            <div
                              key={img.id}
                              className="overflow-hidden rounded-xl border border-white/15 bg-black/70"
                            >
                              <button
                                type="button"
                                onClick={() => setLightboxSrc(src)}
                                className="group relative block w-full"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={src}
                                  alt={img.name}
                                  className="h-36 w-full object-cover transition group-hover:brightness-110"
                                />
                                <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  <Eye className="h-3 w-3" />
                                  Zoom
                                </span>
                              </button>
                              <div className="flex flex-wrap items-center justify-between gap-1 p-2">
                                {img.savedSiteUrl ? (
                                  <span className="text-[10px] font-bold text-emerald-300">
                                    ✓ Enregistrée sur le site
                                  </span>
                                ) : (
                                  <div className="flex flex-wrap gap-1">
                                    <button
                                      type="button"
                                      disabled={savingImageId === img.id}
                                      onClick={() => void saveImageToSiteR2(prop.id, img)}
                                      className="inline-flex items-center gap-1 rounded-md border border-cyan-400/50 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                                    >
                                      <HardDriveDownload className="h-3 w-3" />
                                      {savingImageId === img.id ? "..." : "Garder sur le site"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingImageId === img.id}
                                      onClick={() =>
                                        void saveImageToSiteR2(prop.id, img, prop.entryId)
                                      }
                                      className="rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
                                    >
                                      Utiliser en portrait
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {prop.status === "pending" && (
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={async () => {
                          setBusyId(prop.id);
                          await onStatusAction(prop.id, "reject");
                          setBusyId(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2 font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-40"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Refuser &amp; Purger images
                      </button>
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={async () => {
                          setBusyId(prop.id);
                          await onApplyAndApprove(prop);
                          setBusyId(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 font-black text-black hover:brightness-110 disabled:opacity-40"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Appliquer au classement &amp; Approuver
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute right-4 top-4 rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxSrc}
            alt="Preuve agrandie"
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
