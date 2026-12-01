// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  Database,
  FileArchive,
  Gamepad2,
  HardDrive,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  Upload,
} from "lucide-react";
import type { Game } from "@/lib/db-universe";
import {
  formatBytesCompact,
  inspectGameBinary,
  type BinaryInspectionResult,
  type GamesFrameworkSnapshot,
} from "@/lib/games-framework";

export function ShenronGamesFramework({
  initialSnapshot,
  initialGames,
}: {
  initialSnapshot: GamesFrameworkSnapshot;
  initialGames: readonly Game[];
}) {
  const [snapshot, setSnapshot] = useState<GamesFrameworkSnapshot>(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);
  const [inspection, setInspection] = useState<BinaryInspectionResult | null>(null);
  const [query, setQuery] = useState("");
  const [duelPair, setDuelPair] = useState<[number, number]>([0, 1]);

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

  function rollCardDuel() {
    const n = snapshot.cards.length;
    if (n < 2) return;
    const a = Math.floor(Math.random() * n);
    let b = Math.floor(Math.random() * n);
    if (b === a) b = (a + 1) % n;
    setDuelPair([a, b]);
  }

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initialGames;
    return initialGames.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        (g.platforms ?? "").toLowerCase().includes(q) ||
        (g.developer ?? "").toLowerCase().includes(q),
    );
  }, [initialGames, query]);

  const cardA = snapshot.cards[duelPair[0]];
  const cardB = snapshot.cards[duelPair[1]];

  return (
    <div className="space-y-8 text-slate-100">
      {/* Header + Live Telemetry */}
      <section className="rounded-2xl border border-white/10 bg-[#0d1018]/95 p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-amber-400 uppercase">
              <Gamepad2 className="h-4 w-4" />
              <span>
                Shenron Games Framework · Full Bun + Cloudflare Workers + PostgreSQL + R2 CDN
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-white">
              Jeux Dragon Ball, Cartes SQL, Archives CDN &amp; Codecs Natifs
            </h1>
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
            <div className="mt-1 text-lg font-black text-white">
              {snapshot.totals.archives} packs
            </div>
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
              <span>Catalogue Jeux</span>
            </div>
            <div className="mt-1 text-lg font-black text-white">{initialGames.length}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              <span>Codecs Natifs</span>
            </div>
            <div className="mt-1 text-lg font-black text-white">{snapshot.totals.codecs}</div>
          </div>
        </div>
      </section>

      {/* Interactive SQL Card Duel */}
      {cardA && cardB && (
        <section className="rounded-2xl border border-white/10 bg-[#0d1018]/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Swords className="h-5 w-5 text-amber-400" />
              <h2 className="text-lg font-black text-white">
                Duel de Cartes SQL (Base réelle :{" "}
                {snapshot.totals.cardCount.toLocaleString("fr-FR")} cartes)
              </h2>
            </div>
            <button
              type="button"
              onClick={rollCardDuel}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black text-black transition hover:bg-amber-400"
            >
              Tirer un nouveau duel
            </button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[cardA, cardB].map((card, idx) => {
              const opponent = idx === 0 ? cardB : cardA;
              const winner = card.power >= opponent.power;
              return (
                <div
                  key={`${card.id}-${idx}`}
                  className={`flex items-center gap-4 rounded-xl border p-4 ${
                    winner
                      ? "border-amber-400/60 bg-amber-500/10"
                      : "border-white/10 bg-white/[0.02]"
                  }`}
                >
                  <img
                    src={card.frontImageUrl}
                    alt={card.name}
                    className="h-28 w-20 shrink-0 rounded-lg object-cover shadow"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-amber-300">
                      {card.cardNumber} · {card.rarity}
                    </div>
                    <div className="truncate text-base font-black text-white">{card.name}</div>
                    <div className="mt-2 font-mono text-sm font-bold text-emerald-300">
                      Puissance : {card.power.toLocaleString("fr-FR")} {winner ? "· VAINQUEUR" : ""}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Archive Bank + Zero-Copy Codec Inspector */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#0d1018]/90 p-5">
          <h2 className="text-base font-black text-white">
            Banque d&apos;Archives CDN (PostgreSQL)
          </h2>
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
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0d1018]/90 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-white">
              Inspecteur Binaire Zero-Copy (Codecs &amp; Formats)
            </h2>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Décodage d&apos;en-têtes local instantané (CPK, PAK, EMB, EMD, GLB, DDS, HCA/AWB, WebP)
            sans upload serveur.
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
        </section>
      </div>

      {/* Exhaustive Games Catalogue */}
      <section className="rounded-2xl border border-white/10 bg-[#0d1018]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black text-white">
            Catalogue Exhaustif des Jeux Dragon Ball ({filteredGames.length})
          </h2>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer par titre, plateforme, studio..."
              className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredGames.map((game) => (
            <Link
              key={game.id}
              href={`/wiki/games/${game.slug}`}
              className="group rounded-xl border border-white/10 bg-white/[0.02] p-3 transition hover:border-amber-400/50 hover:bg-white/[0.05] [content-visibility:auto]"
            >
              <div className="truncate text-sm font-bold text-white group-hover:text-amber-300">
                {game.title}
              </div>
              {game.platforms && (
                <div className="mt-1 truncate text-[11px] text-slate-400">{game.platforms}</div>
              )}
              {game.developer && (
                <div className="mt-0.5 truncate text-[11px] text-slate-500">{game.developer}</div>
              )}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
