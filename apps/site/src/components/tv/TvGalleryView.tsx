// SPDX-License-Identifier: Apache-2.0
"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  FileCode2,
  Film,
  Image as ImageIcon,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { TvPageFrame } from "./TvPageFrame";
import type {
  GalleryItem,
  GalleryMediaKind,
  GallerySearchResponse,
  GallerySort,
} from "@/lib/gallery-fuzzy";

export interface TvGalleryViewProps {
  initialData: GallerySearchResponse;
}

const KIND_FILTERS: Array<{
  id: "all" | GalleryMediaKind;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "all", label: "Tout", Icon: Sparkles },
  { id: "image", label: "Images", Icon: ImageIcon },
  { id: "video", label: "Vidéos & GIFs", Icon: Film },
  { id: "svg", label: "SVG Toriyama", Icon: FileCode2 },
  { id: "community", label: "Communauté", Icon: Users },
];

const SERIES_FILTERS = [
  { id: "all", label: "Toutes séries" },
  { id: "DB", label: "Dragon Ball" },
  { id: "DBZ", label: "DBZ" },
  { id: "DBGT", label: "DB GT" },
  { id: "DBKAI", label: "DB Kai" },
  { id: "DBS", label: "DB Super" },
  { id: "DB_DAIMA", label: "Daima" },
] as const;

const SORT_OPTIONS: Array<{ id: GallerySort; label: string }> = [
  { id: "relevance", label: "Pertinence (Fuzzy)" },
  { id: "newest", label: "Plus récents" },
  { id: "oldest", label: "Plus anciens" },
  { id: "title_asc", label: "Titre A → Z" },
  { id: "title_desc", label: "Titre Z → A" },
];

export function TvGalleryView({ initialData }: TvGalleryViewProps) {
  const [data, setData] = useState<GallerySearchResponse>(initialData);
  const [query, setQuery] = useState(initialData.query || "");
  const [kind, setKind] = useState<"all" | GalleryMediaKind>("all");
  const [series, setSeries] = useState<string>("all");
  const [sort, setSort] = useState<GallerySort>(initialData.sort || "newest");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<GalleryItem | null>(null);

  // Public upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadSeries, setUploadSeries] = useState("DBZ");
  const [uploadAuthor, setUploadAuthor] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const fetchGallery = useCallback(
    async (opts: { q: string; kind: string; series: string; sort: GallerySort }) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams({
          q: opts.q,
          kind: opts.kind,
          series: opts.series,
          sort: opts.sort,
          limit: "60",
        });
        const res = await fetch(`/api/gallery?${sp.toString()}`, { cache: "no-store" });
        if (res.ok) {
          setData((await res.json()) as GallerySearchResponse);
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchGallery({ q: query, kind, series, sort });
    }, 180);
    return () => clearTimeout(timer);
  }, [query, kind, series, sort, fetchGallery]);

  const handlePublicUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setUploadStatus("Sélectionnez une image PNG, JPEG, WebP ou GIF.");
      return;
    }
    setUploading(true);
    setUploadStatus(null);
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("title", uploadTitle || uploadFile.name);
      form.append("series", uploadSeries);
      form.append("author", uploadAuthor || "Communauté DBFR");
      form.append("tags", uploadTags);

      const res = await fetch("/api/gallery/upload", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) {
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      setUploadStatus("Image publiée dans la galerie publique !");
      setUploadFile(null);
      setUploadTitle("");
      setUploadTags("");
      setKind("community");
      await fetchGallery({ q: "", kind: "community", series: "all", sort: "newest" });
      setTimeout(() => setUploadOpen(false), 900);
    } catch (err) {
      setUploadStatus(`Erreur : ${err instanceof Error ? err.message : "échec upload"}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <TvPageFrame
      active="gallery"
      headerAction={
        <button
          type="button"
          onClick={() => {
            setUploadStatus(null);
            setUploadOpen(true);
          }}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#FF850D] px-4 text-sm font-bold text-[#0F0F0F] shadow-sm transition hover:brightness-110"
        >
          <Upload className="h-4 w-4" />
          <span>Uploader un média</span>
        </button>
      }
    >
      {/* Search, Fuzzy & Sort Toolbar */}
      <section className="rounded-2xl border border-white/10 bg-[#141210]/90 p-4 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-white/50" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (next.trim() && sort !== "relevance") setSort("relevance");
              }}
              placeholder="Recherche intelligente & fuzzy (ex: gokou, vegta, namek, kinto-un, dbz, tome 1)..."
              className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-white/45 focus:border-[#FF850D] focus:outline-hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Effacer la recherche"
                className="absolute right-2.5 top-2.5 rounded-md p-1 text-white/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white/80">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#FF850D]" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as GallerySort)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-hidden"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#141210] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {KIND_FILTERS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setKind(id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  kind === id
                    ? "bg-[#FF850D] text-[#0F0F0F]"
                    : "border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                <span className="font-mono text-[11px] opacity-75">{data.counts[id]}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SERIES_FILTERS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSeries(s.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  series === s.id
                    ? "bg-white text-black"
                    : "border border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-white/55">
          <span>
            {loading ? "Recherche en cours..." : `${data.total} médias trouvés`}
            {query ? ` pour « ${query} » (fuzzy actif)` : ""}
          </span>
          <a
            href="/api/gallery"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[11px] text-[#FF850D] hover:underline"
          >
            API JSON /api/gallery
          </a>
        </div>
      </section>

      {/* Gallery Grid */}
      {data.items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#141210]/80 p-12 text-center text-sm text-white/65">
          Aucun média trouvé pour ce filtre. Essayez un autre terme ou uploadez un média !
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.items.map((item) => (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141210]/90 transition hover:border-[#FF850D]/60"
            >
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-black/50 text-left"
              >
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute left-2.5 top-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FF850D]">
                  {item.kind === "video" ? "VIDÉO / GIF" : item.kind.toUpperCase()}
                </span>
                <span className="absolute right-2.5 top-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] text-white/90">
                  {item.series}
                </span>
              </button>

              <div className="flex flex-1 flex-col gap-2 p-3.5">
                <div className="line-clamp-1 text-sm font-bold text-white" title={item.title}>
                  {item.title}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono uppercase">
                    {item.entityType}
                  </span>
                  {item.author && <span>par {item.author}</span>}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                  <a
                    href={item.downloadUrl}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#FF850D] px-3 py-1.5 text-xs font-bold text-[#0F0F0F] hover:brightness-110"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Télécharger
                  </a>
                  <a
                    href={item.composeUrl}
                    download={`${item.id}-card.svg`}
                    target="_blank"
                    rel="noreferrer"
                    title="Télécharger la carte contextuelle SVG autonome"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/10"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FF850D]" />
                    Carte
                  </a>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Lightbox Modal with Context & Download */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-[#141210] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">{selected.title}</h2>
                <p className="mt-0.5 font-mono text-xs text-[#FF850D]">
                  {selected.entityType.toUpperCase()} · {selected.series} · {selected.mimeType}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Fermer"
                className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/60">
              {selected.kind === "video" ? (
                <video
                  src={selected.url}
                  poster={selected.thumbnailUrl}
                  controls
                  className="max-h-[52vh] w-full"
                />
              ) : (
                <img
                  src={selected.url}
                  alt={selected.title}
                  className="mx-auto max-h-[52vh] object-contain"
                />
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={selected.downloadUrl}
                download
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF850D] px-4 py-2 text-xs font-bold text-[#0F0F0F]"
              >
                <Download className="h-4 w-4" />
                Télécharger le média
              </a>
              <a
                href={selected.composeUrl}
                download={`${selected.id}-card.svg`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Sparkles className="h-4 w-4 text-[#FF850D]" />
                Télécharger la fiche SVG (hors-ligne)
              </a>
              <a
                href={selected.contextUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-white/85 hover:bg-white/10"
              >
                <ExternalLink className="h-4 w-4" />
                JSON Contexte &amp; Assets liés
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Public Upload Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setUploadOpen(false)}
        >
          <form
            onSubmit={(e) => void handlePublicUpload(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-white/15 bg-[#141210] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Uploader un média dans la galerie</h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-lg p-1 text-white/70 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-white/65">
              Formats vérifiés par signature binaire : PNG, JPEG, WebP, GIF. Stocké directement sur
              le CDN R2 et lié automatiquement à l&apos;API contextuelle.
            </p>

            <div className="space-y-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                required
                className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
              />
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Titre (ex: Son Goku Super Saiyan Namek)"
                required
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={uploadSeries}
                  onChange={(e) => setUploadSeries(e.target.value)}
                  className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                >
                  <option value="DB">Dragon Ball</option>
                  <option value="DBZ">Dragon Ball Z</option>
                  <option value="DBGT">Dragon Ball GT</option>
                  <option value="DBKAI">Dragon Ball Kai</option>
                  <option value="DBS">Dragon Ball Super</option>
                  <option value="DB_DAIMA">Dragon Ball Daima</option>
                </select>
                <input
                  type="text"
                  value={uploadAuthor}
                  onChange={(e) => setUploadAuthor(e.target.value)}
                  placeholder="Pseudo / Crédit"
                  className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                type="text"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="Tags séparés par virgules (ex: goku, namek, fanart)"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
            </div>

            {uploadStatus && <p className="font-mono text-xs text-[#FF850D]">{uploadStatus}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white/80"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF850D] px-4 py-2 text-xs font-bold text-[#0F0F0F] disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {uploading ? "Envoi..." : "Publier"}
              </button>
            </div>
          </form>
        </div>
      )}
    </TvPageFrame>
  );
}
