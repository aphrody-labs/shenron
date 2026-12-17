// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  History,
  Pencil,
  RotateCcw,
  Save,
  ShieldAlert,
  TrendingUp,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  PowerConsensusSagaMeta,
  PowerConsensusSnapshot,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import {
  computeHypotheticalLogPowers,
  deriveDefaultTierId,
  detectOfficialMultiplier,
  DRAGON_BALL_COSMOLOGY_LAYERS,
  formatHypotheticalBp,
  formatPowerGapRatio,
  getTierMeta,
  PWS_SPEED_TIERS,
  PWS_TIERING_CORE_RULES,
  PWS_TIERING_SYSTEM,
  type PowerConsensusSagaId,
  type PwsAuditIssue,
} from "@/lib/power-consensus-shared";

/* ── CANVAS PNG EXPORTERS (#14) ── */

function triggerPngDownload(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function exportTop10Png(
  entries: ResolvedPowerConsensusEntry[],
  sagaMap: Map<string, PowerConsensusSagaMeta>,
  title = "TOP 10 CLASSEMENT PWS — DRAGONBALLFR.COM",
) {
  const top = entries.filter((e) => !e.hidden && e.rank > 0).slice(0, 10);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 820;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Cosmic background
  const bg = ctx.createLinearGradient(0, 0, 1200, 820);
  bg.addColorStop(0, "#0b0d17");
  bg.addColorStop(0.5, "#151226");
  bg.addColorStop(1, "#09131d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 820);

  // Header bar
  const accent = ctx.createLinearGradient(40, 0, 1160, 0);
  accent.addColorStop(0, "#fbbf24");
  accent.addColorStop(0.5, "#e879f9");
  accent.addColorStop(1, "#22d3ee");
  ctx.fillStyle = accent;
  ctx.fillRect(40, 36, 1120, 4);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px system-ui, -apple-system, sans-serif";
  ctx.fillText(title, 40, 82);

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("Référentiel officiel Dragon Ball FR · https://dragonballfr.com/pws", 40, 108);

  top.forEach((e, idx) => {
    const y = 135 + idx * 64;
    const saga = sagaMap.get(e.sagaId);
    const tier = getTierMeta(e.tierId ?? deriveDefaultTierId(e));

    ctx.fillStyle = idx < 3 ? "rgba(251, 191, 36, 0.12)" : "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(40, y, 1120, 54);
    ctx.fillStyle = saga?.accentHex ?? "#22d3ee";
    ctx.fillRect(40, y, 6, 54);

    // Rank
    ctx.fillStyle =
      idx === 0 ? "#fbbf24" : idx === 1 ? "#67e8f9" : idx === 2 ? "#fb923c" : "#e2e8f0";
    ctx.font = "900 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(`#${e.rank}${e.tiedWithPrev ? " =" : ""}`, 62, y + 35);

    // Tier pill
    ctx.fillStyle = tier.accentHex;
    ctx.font = "800 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(tier.shortLabel, 145, y + 33);

    // Name & Form
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 19px system-ui, -apple-system, sans-serif";
    ctx.fillText(e.name.slice(0, 36), 195, y + 25);

    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${e.formLabel.slice(0, 55)} · ${saga?.shortLabel ?? ""}`, 195, y + 44);

    // BP or Source on right
    const rightText = e.officialPowerNote || e.source.slice(0, 34);
    ctx.fillStyle = e.officialPowerNote ? "#6ee7b7" : "rgba(255,255,255,0.5)";
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(rightText, 1140, y + 33);
    ctx.textAlign = "left";
  });

  triggerPngDownload(canvas, "dragonballfr-pws-top10.png");
}

export function exportDuelPng(
  left: ResolvedPowerConsensusEntry,
  right: ResolvedPowerConsensusEntry,
  sagaMap: Map<string, PowerConsensusSagaMeta>,
  verdict: string,
  pillarMetrics?: {
    leftPct?: number;
    rightPct?: number;
    leftPowerLabel?: string;
    rightPowerLabel?: string;
    ratioLabel?: string;
    scaleLabel?: string;
    winProbSummary?: string;
  },
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 1280, 720);
  bg.addColorStop(0, "#090d18");
  bg.addColorStop(0.5, "#111626");
  bg.addColorStop(1, "#0a0e19");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);

  // Top centered title (classic DB Power Levels comparison header)
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 34px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${left.name.toUpperCase()}  VS  ${right.name.toUpperCase()}`, 640, 58);

  ctx.fillStyle = "#fbbf24";
  ctx.font = "800 15px system-ui, -apple-system, sans-serif";
  const subHeader = [pillarMetrics?.ratioLabel, pillarMetrics?.scaleLabel, "DRAGONBALLFR.COM/PWS"]
    .filter(Boolean)
    .join("  ·  ");
  ctx.fillText(subHeader, 640, 86);

  // Left & Right fighter cards flanking the central vertical pillars
  const drawFighterCard = (
    entry: ResolvedPowerConsensusEntry,
    x: number,
    accent: string,
    bgTint: string,
  ) => {
    const saga = sagaMap.get(entry.sagaId);
    const tier = getTierMeta(entry.tierId ?? deriveDefaultTierId(entry));

    ctx.textAlign = "left";
    ctx.fillStyle = bgTint;
    ctx.fillRect(x, 120, 310, 500);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 120, 310, 500);

    ctx.fillStyle = accent;
    ctx.font = "900 30px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      entry.hidden ? "HORS CL." : `#${entry.rank}${entry.tiedWithPrev ? " =" : ""}`,
      x + 20,
      166,
    );

    ctx.fillStyle = tier.accentHex;
    ctx.font = "800 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(tier.label.slice(0, 32), x + 20, 194);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(entry.name.slice(0, 22), x + 20, 236);

    ctx.fillStyle = accent;
    ctx.font = "700 15px system-ui, -apple-system, sans-serif";
    ctx.fillText(entry.formLabel.slice(0, 30), x + 20, 264);

    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Saga : ${saga?.shortLabel ?? entry.sagaId}`, x + 20, 294);

    if (entry.officialPowerNote) {
      ctx.fillStyle = "#6ee7b7";
      ctx.font = "800 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(`BP : ${entry.officialPowerNote.slice(0, 28)}`, x + 20, 326);
    }

    // Wrapped justification excerpt
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = "500 13px system-ui, -apple-system, sans-serif";
    const words = entry.justification.split(" ");
    let line = "";
    let ly = 368;
    for (const w of words) {
      if ((line + w).length > 34) {
        ctx.fillText(line.trim(), x + 20, ly);
        line = `${w} `;
        ly += 20;
        if (ly > 560) break;
      } else {
        line += `${w} `;
      }
    }
    if (line.trim() && ly <= 560) ctx.fillText(line.trim(), x + 20, ly);

    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Source : ${entry.source.slice(0, 34)}`, x + 20, 600);
  };

  drawFighterCard(left, 36, "#fb923c", "rgba(249, 115, 22, 0.08)");
  drawFighterCard(right, 934, "#38bdf8", "rgba(14, 165, 233, 0.08)");

  // Center Vertical Pillars Arena (Orange left, Blue right, crisp horizontal baseline)
  const baselineY = 568;
  const maxBarH = 420;
  const leftPct = Math.max(0, Math.min(100, pillarMetrics?.leftPct ?? 100));
  const rightPct = Math.max(0, Math.min(100, pillarMetrics?.rightPct ?? 78));
  // Strictly proportional heights (3px baseline sliver for massive/dimensional chasms)
  const leftH = Math.max(3, Math.round((leftPct / 100) * maxBarH));
  const rightH = Math.max(3, Math.round((rightPct / 100) * maxBarH));

  // Subtle horizontal reference lines
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const gy = baselineY - Math.round((maxBarH / 4) * i);
    ctx.beginPath();
    ctx.moveTo(384, gy);
    ctx.lineTo(896, gy);
    ctx.stroke();
  }

  // Left Orange/Gold vertical column
  const leftGrad = ctx.createLinearGradient(0, baselineY - leftH, 0, baselineY);
  leftGrad.addColorStop(0, "#b45309");
  leftGrad.addColorStop(0.5, "#f97316");
  leftGrad.addColorStop(1, "#fb923c");
  ctx.fillStyle = leftGrad;
  ctx.fillRect(424, baselineY - leftH, 196, leftH);

  // Right Royal Blue/Cyan vertical column
  const rightGrad = ctx.createLinearGradient(0, baselineY - rightH, 0, baselineY);
  rightGrad.addColorStop(0, "#0c4a6e");
  rightGrad.addColorStop(0.5, "#0284c7");
  rightGrad.addColorStop(1, "#38bdf8");
  ctx.fillStyle = rightGrad;
  ctx.fillRect(660, baselineY - rightH, 196, rightH);

  // Power values printed inside tall pillars or neatly floating above crushed chasm slivers
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 17px system-ui, -apple-system, sans-serif";
  const leftVal = (
    pillarMetrics?.leftPowerLabel ||
    left.officialPowerNote ||
    `#${left.rank}`
  ).slice(0, 22);
  const rightVal = (
    pillarMetrics?.rightPowerLabel ||
    right.officialPowerNote ||
    `#${right.rank}`
  ).slice(0, 22);
  ctx.fillText(
    leftVal,
    522,
    leftH >= 70 ? baselineY - Math.round(leftH / 2) : baselineY - leftH - 16,
  );
  ctx.fillText(
    rightVal,
    758,
    rightH >= 70 ? baselineY - Math.round(rightH / 2) : baselineY - rightH - 16,
  );

  // Crisp horizontal baseline
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(388, baselineY, 504, 3);

  // Bold names centered beneath baseline
  ctx.fillStyle = "#fdba74";
  ctx.font = "900 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(left.name.toUpperCase().slice(0, 16), 522, baselineY + 34);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(left.formLabel.slice(0, 22), 522, baselineY + 54);

  ctx.fillStyle = "#7dd3fc";
  ctx.font = "900 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(right.name.toUpperCase().slice(0, 16), 758, baselineY + 34);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(right.formLabel.slice(0, 22), 758, baselineY + 54);

  // Bottom verdict & probability strip
  ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
  ctx.fillRect(36, 650, 1208, 44);
  ctx.fillStyle = "#fde68a";
  ctx.font = "800 15px system-ui, -apple-system, sans-serif";
  ctx.fillText((pillarMetrics?.winProbSummary || verdict).slice(0, 118), 640, 678);
  ctx.textAlign = "left";

  triggerPngDownload(canvas, `duel-${left.wikiSlug}-vs-${right.wikiSlug}.png`);
}

/* ── 1. CONSISTENCY AUDIT MODAL (#2) ── */

export function AuditModal({
  issues,
  entries,
  isAdmin,
  onEditEntry,
  onClose,
}: {
  issues: PwsAuditIssue[];
  entries: ResolvedPowerConsensusEntry[];
  isAdmin: boolean;
  onEditEntry: (entry: ResolvedPowerConsensusEntry) => void;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [filter, setFilter] = useState<"all" | PwsAuditIssue["kind"]>("all");
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const filtered = useMemo(
    () => (filter === "all" ? issues : issues.filter((i) => i.kind === filter)),
    [issues, filter],
  );

  const counts = useMemo(
    () => ({
      form_inversion: issues.filter((i) => i.kind === "form_inversion").length,
      bp_inversion: issues.filter((i) => i.kind === "bp_inversion").length,
      multiplier_violation: issues.filter((i) => i.kind === "multiplier_violation").length,
      missing_image: issues.filter((i) => i.kind === "missing_image").length,
      missing_source: issues.filter((i) => i.kind === "missing_source").length,
    }),
    [issues],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("audit_d_incoherences_pws_vnac0md")}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-amber-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <ShieldAlert className="h-4 w-4 text-amber-300" />
            {tUi("audit_automatique_d_incohe_1l2l57c")}
            {issues.length})
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              filter === "all"
                ? "border-amber-400 bg-amber-400 text-black"
                : "border-white/15 bg-white/[0.04] text-white/75"
            }`}
          >
            {tUi("tout_3o6uown")}
            {issues.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("form_inversion")}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              filter === "form_inversion"
                ? "border-rose-400 bg-rose-400 text-black"
                : "border-rose-400/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {tUi("inversions_de_formes_1aj06rk")}
            {counts.form_inversion})
          </button>
          <button
            type="button"
            onClick={() => setFilter("bp_inversion")}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              filter === "bp_inversion"
                ? "border-orange-400 bg-orange-400 text-black"
                : "border-orange-400/35 bg-orange-500/10 text-orange-200"
            }`}
          >
            {tUi("inversions_de_bp_3m3zmss")}
            {counts.bp_inversion})
          </button>
          <button
            type="button"
            onClick={() => setFilter("multiplier_violation")}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              filter === "multiplier_violation"
                ? "border-fuchsia-400 bg-fuchsia-400 text-black"
                : "border-fuchsia-400/35 bg-fuchsia-500/10 text-fuchsia-200"
            }`}
          >
            {tUi("multiplicateurs_1dbxixj")}
            {counts.multiplier_violation})
          </button>
          <button
            type="button"
            onClick={() => setFilter("missing_image")}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              filter === "missing_image"
                ? "border-cyan-400 bg-cyan-400 text-black"
                : "border-cyan-400/35 bg-cyan-500/10 text-cyan-200"
            }`}
          >
            {tUi("sans_image_2aqis1d")}
            {counts.missing_image})
          </button>
          <button
            type="button"
            onClick={() => setFilter("missing_source")}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              filter === "missing_source"
                ? "border-violet-400 bg-violet-400 text-black"
                : "border-violet-400/35 bg-violet-500/10 text-violet-200"
            }`}
          >
            {tUi("sans_source_10zggae")}
            {counts.missing_source})
          </button>
        </div>

        <div className="mt-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-xs font-bold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {tUi("aucune_incoherence_detecte_3tdjh0l")}
            </div>
          ) : (
            filtered.map((issue) => {
              const target = entryMap.get(issue.entryId);
              return (
                <div
                  key={issue.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        issue.severity === "high"
                          ? "text-rose-400"
                          : issue.severity === "medium"
                            ? "text-amber-300"
                            : "text-cyan-300"
                      }`}
                    />
                    <span className="text-white/85">{issue.message}</span>
                  </div>
                  {isAdmin && target && (
                    <button
                      type="button"
                      onClick={() => {
                        onEditEntry(target);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      <Pencil className="h-3 w-3" />
                      {tUi("editer_3em9qwq")}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ── 2. SNAPSHOTS & VERSIONING MODAL (#4) ── */

export function SnapshotsModal({
  snapshots,
  entries,
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onImportJson,
  onClose,
}: {
  snapshots: PowerConsensusSnapshot[];
  entries: ResolvedPowerConsensusEntry[];
  onSaveSnapshot: (label: string) => void;
  onRestoreSnapshot: (snap: PowerConsensusSnapshot) => void;
  onDeleteSnapshot: (snapId: string) => void;
  onImportJson: (order: string[], tiedIds: string[]) => void;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [label, setLabel] = useState("");
  const [diffSnapId, setDiffSnapId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const diffSnap = useMemo(
    () => snapshots.find((s) => s.id === diffSnapId) ?? null,
    [snapshots, diffSnapId],
  );

  const diffItems = useMemo(() => {
    if (!diffSnap) return [];
    const oldPos = new Map(diffSnap.generalOrder.map((id, i) => [id, i + 1]));
    const active = entries.filter((e) => !e.hidden);
    const changes: Array<{
      entry: ResolvedPowerConsensusEntry;
      oldRank: number;
      newRank: number;
      delta: number;
    }> = [];
    active.forEach((e, idx) => {
      const oldR = oldPos.get(e.id);
      if (oldR !== undefined && oldR !== idx + 1) {
        changes.push({ entry: e, oldRank: oldR, newRank: idx + 1, delta: oldR - (idx + 1) });
      }
    });
    return changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 30);
  }, [diffSnap, entries]);

  function handleExportJson() {
    const data = {
      exportedAt: new Date().toISOString(),
      generalOrder: entries.map((e) => e.id),
      tiedEntryIds: entries.filter((e) => e.tiedWithPrev).map((e) => e.id),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pws-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFileImport(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as {
          generalOrder?: unknown;
          tiedEntryIds?: unknown;
        };
        if (!Array.isArray(parsed.generalOrder)) {
          setImportError("Fichier JSON invalide (champ generalOrder manquant).");
          return;
        }
        const order = parsed.generalOrder.filter((x): x is string => typeof x === "string");
        const tied = Array.isArray(parsed.tiedEntryIds)
          ? parsed.tiedEntryIds.filter((x): x is string => typeof x === "string")
          : [];
        onImportJson(order, tied);
        setImportError(null);
        onClose();
      } catch {
        setImportError("Impossible de lire ce fichier JSON.");
      }
    };
    reader.readAsText(file);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("snapshots_et_historique_du_36waftu")}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-cyan-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <History className="h-4 w-4 text-cyan-300" />
            {tUi("snapshots_versions_3rcrm6o")}
            {snapshots.length}/15)
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!label.trim()) return;
            onSaveSnapshot(label.trim());
            setLabel("");
          }}
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          <input
            aria-label={tUi("nom_de_la_sauvegarde_ex_v1_87s39lw")}
            type="text"
            value={label}
            onChange={(ev) => setLabel(ev.target.value)}
            placeholder={tUi("nom_de_la_sauvegarde_ex_v1_87s39lw")}
            className="flex-1 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!label.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-2 text-xs font-black text-black disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            {tUi("creer_snapshot_wdaa5vc")}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4 text-xs">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 font-bold text-white/85 hover:border-cyan-400"
          >
            <Download className="h-3.5 w-3.5" />
            {tUi("exporter_json_3887bej")}
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 font-bold text-white/85 hover:border-amber-400">
            <Upload className="h-3.5 w-3.5" />
            {tUi("importer_json_1egzjsz")}
            <input
              type="file"
              accept="application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </label>
          {importError && <span className="text-rose-300">{importError}</span>}
        </div>

        <div className="mt-4 space-y-2">
          {snapshots.length === 0 ? (
            <p className="text-xs text-white/55">{tUi("aucun_snapshot_enregistre__mg469yy")}</p>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-black text-white">{snap.label}</p>
                  <p className="text-[11px] text-white/55">
                    {new Date(snap.createdAt).toLocaleString()} · {snap.entryCount}{" "}
                    {tUi("entrees_2wfqlc4")}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDiffSnapId(diffSnapId === snap.id ? null : snap.id)}
                    className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                  >
                    {diffSnapId === snap.id ? tUi("masquer_diff_w0qi1xh") : tUi("comparer_2z9puyq")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreSnapshot(snap);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {tUi("restaurer_p3koi2w")}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnapshot(snap.id)}
                    className="rounded-lg p-1 text-white/50 hover:bg-rose-500/20 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {diffSnap && (
          <div className="mt-4 space-y-2 rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-4 text-xs">
            <p className="font-black text-cyan-200">
              {tUi("differences_depuis_2g4326x")} {diffSnap.label} » ({diffItems.length}{" "}
              {tUi("mouvements_majeurs_2dt2atz")}
            </p>
            {diffItems.length === 0 ? (
              <p className="text-white/70">{tUi("ordre_identique_a_ce_snaps_k0n4of6")}</p>
            ) : (
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {diffItems.map((d) => (
                  <div
                    key={d.entry.id}
                    className="flex items-center justify-between rounded-lg bg-black/45 px-2.5 py-1.5"
                  >
                    <span className="truncate font-bold text-white">
                      {entryMap.get(d.entry.id)?.name ?? d.entry.name}{" "}
                      <span className="font-normal text-white/55">({d.entry.formLabel})</span>
                    </span>
                    <span
                      className={`shrink-0 font-black tabular-nums ${
                        d.delta > 0 ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      #{d.oldRank} → #{d.newRank} ({d.delta > 0 ? `+${d.delta}` : d.delta})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 3. CHARACTER PROGRESSION CURVE MODAL (#8) ── */

export function CharacterProgressionModal({
  initialSlug,
  entries,
  sagas,
  sagaMap,
  onClose,
}: {
  initialSlug: string;
  entries: ResolvedPowerConsensusEntry[];
  sagas: PowerConsensusSagaMeta[];
  sagaMap: Map<string, PowerConsensusSagaMeta>;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [slug, setSlug] = useState(initialSlug);

  const multiVersionChars = useMemo(() => {
    const counts = new Map<string, { slug: string; name: string; count: number }>();
    for (const e of entries) {
      if (e.hidden) continue;
      const cur = counts.get(e.wikiSlug);
      if (cur) cur.count += 1;
      else counts.set(e.wikiSlug, { slug: e.wikiSlug, name: e.name.split(" (")[0]!, count: 1 });
    }
    return [...counts.values()].filter((c) => c.count >= 2).sort((a, b) => b.count - a.count);
  }, [entries]);

  const sagaOrderIdx = useMemo(() => new Map(sagas.map((s, i) => [s.id, i])), [sagas]);
  const maxRank = useMemo(
    () => entries.reduce((acc, e) => (!e.hidden && e.rank > acc ? e.rank : acc), 1),
    [entries],
  );

  const timeline = useMemo(() => {
    return entries
      .filter((e) => !e.hidden && e.wikiSlug === slug)
      .sort((a, b) => {
        const sa = sagaOrderIdx.get(a.sagaId) ?? 99;
        const sb = sagaOrderIdx.get(b.sagaId) ?? 99;
        if (sa !== sb) return sa - sb;
        return b.rank - a.rank; // weakest to strongest inside same saga
      });
  }, [entries, slug, sagaOrderIdx]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("courbe_d_evolution_d_un_pe_2lfpmrt")}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-fuchsia-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <TrendingUp className="h-4 w-4 text-fuchsia-300" />
            {tUi("courbe_d_evolution_par_sag_23soaag")}
            {timeline.length} {tUi("versions_3vxo8gm")}
          </h3>
          <div className="flex items-center gap-2">
            <select
              aria-label={tUi("a11y_select_field")}
              value={slug}
              onChange={(ev) => setSlug(ev.target.value)}
              className="rounded-xl border border-white/15 bg-[#0b0d14] px-3 py-1.5 text-xs font-bold text-white focus:border-fuchsia-400 focus:outline-none"
            >
              {multiVersionChars.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} ({c.count} {tUi("versions_3vxo8gm")}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {timeline.map((e) => {
            const saga = sagaMap.get(e.sagaId);
            const tier = getTierMeta(e.tierId ?? deriveDefaultTierId(e));
            const pct = Math.max(6, Math.round(((maxRank - e.rank + 1) / maxRank) * 100));
            return (
              <div
                key={e.id}
                className="rounded-2xl border border-white/10 bg-black/45 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-lg bg-white/10 px-2 py-0.5 font-black tabular-nums text-amber-300">
                      #{e.rank}
                      {e.tiedWithPrev ? " =" : ""}
                    </span>
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-black ${tier.badgeCls}`}
                    >
                      {tier.shortLabel}
                    </span>
                    <span className="font-black text-white">{e.name}</span>
                    <span className="text-white/65">— {e.formLabel}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {e.officialPowerNote && (
                      <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        {e.officialPowerNote}
                      </span>
                    )}
                    {saga && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                      >
                        {saga.shortLabel}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      background: `linear-gradient(90deg, ${saga?.accentHex ?? "#22d3ee"}, ${tier.accentHex})`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
          <ClientGatedWrap
            access={null}
            href={`/wiki/characters/${slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/45 bg-fuchsia-500/15 px-3.5 py-2 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
          >
            {tUi("ouvrir_la_fiche_wiki_compl_3spxeri")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </ClientGatedWrap>
        </div>
      </div>
    </div>
  );
}

/* ── 4. GLOBAL / SAGA LOGARITHMIC POWER CURVE MODAL (#5) ── */

export function GlobalCurveModal({
  entries,
  sagas,
  sagaMap,
  onClose,
}: {
  entries: ResolvedPowerConsensusEntry[];
  sagas: PowerConsensusSagaMeta[];
  sagaMap: Map<string, PowerConsensusSagaMeta>;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const [scope, setScope] = useState<"top50" | "top100" | PowerConsensusSagaId>("top50");

  const { logPowerById, effectiveGapById, isOfficialAnchorById } = useMemo(
    () => computeHypotheticalLogPowers(entries),
    [entries],
  );

  const curveData = useMemo(() => {
    const active = entries.filter((e) => !e.hidden && e.rank > 0);
    let subset: ResolvedPowerConsensusEntry[];
    if (scope === "top50") subset = active.slice(0, 50);
    else if (scope === "top100") subset = active.slice(0, 100);
    else subset = active.filter((e) => e.sagaId === scope).slice(0, 60);

    const ordered = [...subset].reverse(); // weakest -> strongest
    if (ordered.length === 0) return { points: [], powerWalls: [] };

    const logs = ordered.map((e) => logPowerById.get(e.id) ?? 1);
    const minL = Math.min(...logs);
    const maxL = Math.max(...logs);
    const span = Math.max(0.01, maxL - minL);

    const points = ordered.map((e, i) => {
      const lp = logs[i]!;
      const prevLp = i > 0 ? logs[i - 1]! : lp;
      const stepRatio = i === 0 ? 1 : Math.min(1e12, 10 ** Math.max(0, lp - prevLp));
      return {
        entry: e,
        logPower: lp,
        heightPct: Math.max(8, Math.round(((lp - minL) / span) * 92 + 8)),
        stepRatio,
        isOfficial: Boolean(isOfficialAnchorById.get(e.id)),
        gap: effectiveGapById.get(e.id) ?? 1,
      };
    });

    const powerWalls = [...points]
      .filter((_, idx) => idx > 0)
      .sort((a, b) => b.stepRatio - a.stepRatio)
      .slice(0, 4);

    return { points, powerWalls };
  }, [entries, scope, logPowerById, effectiveGapById, isOfficialAnchorById]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("courbe_globale_logarithmiq_234rhz1")}
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-amber-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-black text-white">
              <TrendingUp className="h-4 w-4 text-amber-300" />
              {tUi("courbe_logarithmique_murs__2ekpxh5")}
              {curveData.points.length} {tUi("combattants_2cfz8h1")}
            </h3>
            <p className="text-[11px] text-white/60">{tUi("vert_emeraude_bp_officiel__1u5fk8i")}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label={tUi("a11y_select_field")}
              value={scope}
              onChange={(ev) => setScope(ev.target.value as typeof scope)}
              className="rounded-xl border border-white/15 bg-[#0b0d14] px-3 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="top50">{tUi("top_50_general_atl41um")}</option>
              <option value="top100">{tUi("top_100_general_2r39d6g")}</option>
              {sagas.map((s) => (
                <option key={s.id} value={s.id}>
                  {tUi("saga_2axrrmn")} {s.shortLabel}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Biggest Power Walls */}
        {curveData.powerWalls.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {curveData.powerWalls.map((w) => (
              <div
                key={w.entry.id}
                className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 text-xs"
              >
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {tUi("mur_de_puissance_186jqle")} {formatPowerGapRatio(w.stepRatio)}
                </p>
                <p className="mt-0.5 truncate font-black text-white">
                  #{w.entry.rank} {w.entry.name}
                </p>
                <p className="truncate text-[10px] text-white/60">{w.entry.formLabel}</p>
              </div>
            ))}
          </div>
        )}

        {/* Logarithmic Bar Chart */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/55 p-4">
          <div className="flex h-56 items-end gap-1 overflow-x-auto pb-2">
            {curveData.points.map((pt) => {
              const saga = sagaMap.get(pt.entry.sagaId);
              return (
                <div
                  key={pt.entry.id}
                  className="group relative flex h-full min-w-[1.25rem] flex-1 flex-col items-center justify-end"
                  title={`#${pt.entry.rank} ${pt.entry.name} (${pt.entry.formLabel}) — ${pt.isOfficial ? `BP officiel : ${pt.entry.officialPowerNote}` : `Est. hypoth. ~${formatHypotheticalBp(pt.logPower)}`}`}
                >
                  <div
                    className={`w-full rounded-t-md transition-all group-hover:brightness-125 ${
                      pt.isOfficial
                        ? "bg-gradient-to-t from-emerald-600 to-emerald-300"
                        : "bg-gradient-to-t from-cyan-700 via-sky-400 to-amber-300"
                    }`}
                    style={{
                      height: `${pt.heightPct}%`,
                      borderTop: saga ? `2px solid ${saga.accentHex}` : undefined,
                    }}
                  />
                  <span className="mt-1 text-[8px] font-bold tabular-nums text-white/50">
                    #{pt.entry.rank}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 5. COMPLETE TIERING SYSTEM, SPEED & COSMOLOGY GUIDE MODAL ── */

export function TieringGuideModal({ onClose }: { onClose: () => void }) {
  const tUi = useTranslations("uiInline");
  const [tab, setTab] = useState<"tiers" | "rules" | "cosmology" | "speed">("tiers");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tUi("guide_du_tiering_system_et_o7pawwq")}
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-amber-400/45 bg-[#0d1019] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="text-base font-black text-white">
              {tUi("systeme_de_tiering_pws_tie_1fnjhs5")}
            </h3>
            <p className="text-xs text-slate-300">{tUi("definitions_detaillees_d_a_qytxdzp")}</p>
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
          <button
            type="button"
            onClick={() => setTab("tiers")}
            className={`rounded-xl border px-3.5 py-1.5 transition ${
              tab === "tiers"
                ? "border-amber-300 bg-amber-400 text-black"
                : "border-white/15 bg-white/[0.04] text-white/80 hover:text-white"
            }`}
          >
            {tUi("tiering_system_0_11_c_4viqfp1")}
          </button>
          <button
            type="button"
            onClick={() => setTab("rules")}
            className={`rounded-xl border px-3.5 py-1.5 transition ${
              tab === "rules"
                ? "border-emerald-300 bg-emerald-400 text-black"
                : "border-white/15 bg-white/[0.04] text-white/80 hover:text-white"
            }`}
          >
            {tUi("regles_methode_pws_3piu6ct")}
          </button>
          <button
            type="button"
            onClick={() => setTab("cosmology")}
            className={`rounded-xl border px-3.5 py-1.5 transition ${
              tab === "cosmology"
                ? "border-cyan-300 bg-cyan-400 text-black"
                : "border-white/15 bg-white/[0.04] text-white/80 hover:text-white"
            }`}
          >
            {tUi("cosmologie_dragon_ball_3t56ou8")}
          </button>
          <button
            type="button"
            onClick={() => setTab("speed")}
            className={`rounded-xl border px-3.5 py-1.5 transition ${
              tab === "speed"
                ? "border-fuchsia-300 bg-fuchsia-400 text-black"
                : "border-white/15 bg-white/[0.04] text-white/80 hover:text-white"
            }`}
          >
            {tUi("echelle_de_vitesse_japa55o")}
          </button>
        </div>

        {tab === "tiers" && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {PWS_TIERING_SYSTEM.map((t) => (
              <div
                key={t.code}
                className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-black/55 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-black ${t.badgeCls}`}
                    >
                      {t.code}
                    </span>
                    <span className="font-black text-white">{t.nameFr}</span>
                  </div>
                  {(t.dimension || t.energyRange) && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                      {t.dimension ?? t.energyRange}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-200">{t.summary}</p>
                <p className="text-[11px] leading-snug text-slate-400">
                  <strong className="text-white/80">{tUi("critere_22ftfzm")}</strong> {t.criteria}
                </p>
                {t.exampleDb && (
                  <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                    {tUi("reperes_db_mrfuux6")} {t.exampleDb}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "rules" && (
          <div className="mt-4 space-y-2.5">
            {PWS_TIERING_CORE_RULES.map((rule) => (
              <div
                key={rule.title}
                className="rounded-xl border border-emerald-400/25 bg-black/55 p-4 text-xs"
              >
                <h4 className="text-sm font-black text-emerald-200">{rule.title}</h4>
                <p className="mt-1.5 leading-relaxed text-slate-200">{rule.body}</p>
              </div>
            ))}
          </div>
        )}

        {tab === "cosmology" && (
          <div className="mt-4 space-y-2.5">
            {DRAGON_BALL_COSMOLOGY_LAYERS.map((layer) => (
              <div
                key={layer.layer}
                className="rounded-xl border border-cyan-400/25 bg-black/55 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-black text-white">{layer.layer}</span>
                  <span className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px] font-black text-amber-200">
                    {layer.tier}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{layer.desc}</p>
              </div>
            ))}
          </div>
        )}

        {tab === "speed" && (
          <div className="mt-4 space-y-2">
            {PWS_SPEED_TIERS.map((s) => (
              <div
                key={s.tier}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-black text-fuchsia-200">{s.tier}</span>
                  <p className="text-[11px] text-slate-300">{s.note}</p>
                </div>
                <span className="rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold tabular-nums text-cyan-200">
                  {s.range}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
