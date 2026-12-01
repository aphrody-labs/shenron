// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Cpu,
  Database,
  FileArchive,
  Gamepad2,
  HardDrive,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  formatBytesCompact,
  inspectGameBinary,
  type BinaryInspectionResult,
  type GamesFrameworkSnapshot,
} from "@/lib/games-framework";

export function ShenronGamesFramework({
  initialSnapshot,
}: {
  initialSnapshot: GamesFrameworkSnapshot;
}) {
  const [snapshot, setSnapshot] = useState<GamesFrameworkSnapshot>(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);
  const [inspection, setInspection] = useState<BinaryInspectionResult | null>(null);

  async function refreshSnapshot() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/games/framework", { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as GamesFrameworkSnapshot;
        setSnapshot(next);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleFileInspect(file: File | null | undefined) {
    if (!file) return;
    const slice = file.slice(0, Math.min(file.size, 65_536));
    const buffer = await slice.arrayBuffer();
    const result = inspectGameBinary(file.name, buffer);
    setInspection({ ...result, byteLength: file.size });
  }

  return (
    <section
      aria-label="Shenron Games Framework Unifié"
      className="mx-auto mb-10 max-w-7xl rounded-2xl border border-white/10 bg-[#0d1018]/90 p-5 text-slate-100 shadow-xl backdrop-blur"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-amber-400 uppercase">
            <Gamepad2 className="h-4 w-4" />
            <span>Shenron Games Framework · Bun + Cloudflare Workers + PostgreSQL + R2 CDN</span>
          </div>
          <h2 className="mt-1 text-xl font-black tracking-tight text-white">
            Moteur Unifié : Banque d&apos;Assets, Formats Natifs, Codecs &amp; Profils SQL
          </h2>
        </div>
        <button
          type="button"
          onClick={refreshSnapshot}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Synchroniser DB / CDN</span>
        </button>
      </div>

      {/* Live DB + CDN + Codec Telemetry */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            <span>PostgreSQL</span>
          </div>
          <div className="mt-1 text-lg font-black text-white">
            {snapshot.storage.postgres ? "Connecté" : "Cache"}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <FileArchive className="h-3.5 w-3.5 text-amber-400" />
            <span>Archives CDN</span>
          </div>
          <div className="mt-1 text-lg font-black text-white">{snapshot.totals.archives} jeux</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <HardDrive className="h-3.5 w-3.5 text-sky-400" />
            <span>Volume Indexé</span>
          </div>
          <div className="mt-1 text-lg font-black text-white">
            {formatBytesCompact(snapshot.totals.indexedBytes)}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Layers className="h-3.5 w-3.5 text-violet-400" />
            <span>Cartes SQL</span>
          </div>
          <div className="mt-1 text-lg font-black text-white">
            {snapshot.totals.cardCount.toLocaleString("fr-FR")}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-rose-400" />
            <span>Profils Crystal</span>
          </div>
          <div className="mt-1 text-lg font-black text-white">{snapshot.totals.playerProfiles}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Cpu className="h-3.5 w-3.5 text-cyan-400" />
            <span>Codecs Natifs</span>
          </div>
          <div className="mt-1 text-lg font-black text-white">{snapshot.totals.codecs}</div>
        </div>
      </div>

      {/* Unified Launchers */}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/games/dragon-pixel"
          className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
        >
          Dragon Pixel / World
        </Link>
        <Link
          href="/games/dragon-pixel/arena"
          className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
        >
          Arène PvP Temps Réel
        </Link>
        <Link
          href="/games/xenoverse-2"
          className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
        >
          Explorateur Xenoverse 2 (CPK/EMB/EMD)
        </Link>
        <Link
          href="/games/budokai-tenkaichi-3"
          className="rounded-lg border border-violet-400/40 bg-violet-500/15 px-3 py-1.5 text-xs font-bold text-violet-200 hover:bg-violet-500/25"
        >
          Budokai Tenkaichi 3 WebGPU
        </Link>
      </div>

      {/* Archive Bank + Zero-Copy Codec Inspector */}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/30 p-4">
          <h3 className="text-sm font-bold text-white">Banque d&apos;Archives CDN (PostgreSQL)</h3>
          <div className="mt-3 space-y-2">
            {snapshot.archives.map((entry) => (
              <div
                key={entry.slug}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-100">{entry.title}</div>
                  <div className="font-mono text-[11px] text-slate-400">
                    {entry.archiveFormat} · {entry.cdnPrefix}
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono">
                  <div className="text-amber-300">{formatBytesCompact(entry.totalBytes)}</div>
                  <div className="text-[11px] text-slate-400">
                    {entry.fileCount} fichiers · {entry.status}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/30 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Inspecteur Binaire Zero-Copy (Codecs &amp; Formats)
            </h3>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Analyse locale instantanée (CPK, PAK, EMB, EMD, GLB, DDS, HCA/AWB, WebP) sans upload
            serveur.
          </p>
          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400/40 bg-amber-500/5 px-4 py-4 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/10">
            <Upload className="h-4 w-4" />
            <span>
              Sélectionner un fichier binaire (.cpk, .pak, .emb, .emd, .glb, .dds, .awb, .webp)
            </span>
            <input
              type="file"
              className="sr-only"
              onChange={(e) => void handleFileInspect(e.target.files?.[0])}
            />
          </label>
          {inspection ? (
            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-3 font-mono text-xs">
              <div className="font-bold text-emerald-300">
                {inspection.codecLabel} ({inspection.codecId})
              </div>
              <div className="mt-1 text-slate-300">
                {inspection.fileName} · {formatBytesCompact(inspection.byteLength)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Magic: {inspection.magicHex} ({inspection.magicAscii})
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {snapshot.codecs.map((codec) => (
                <span
                  key={codec.id}
                  className="rounded-md border border-white/10 bg-white/5 px-2 py-1 font-mono text-[11px] text-slate-300"
                >
                  {codec.extensions.join("/")} · {codec.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
