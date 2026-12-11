// SPDX-License-Identifier: Apache-2.0
"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge, Button } from "@cloudflare/kumo";
import { Toaster, toast } from "sonner";
import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Film,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Paintbrush,
  RotateCcw,
  Search,
  Sparkles,
  Unlink2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { GalleryCanvasEditor } from "./GalleryCanvasEditor";
import { TvPageFrame } from "./TvPageFrame";
import type {
  GalleryEntityType,
  GalleryItem,
  GalleryLinkedFilter,
  GalleryMediaKind,
  GallerySearchResponse,
  GallerySort,
} from "@/lib/gallery-fuzzy";

export interface TvGalleryViewProps {
  initialData: GallerySearchResponse;
}

type ViewMode = "grid" | "list" | "mosaic";
type EntityFilter = "all" | GalleryEntityType;
type QuickFormat = "png" | "webp" | "jpeg";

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

const BUCKET_LABELS: Record<string, string> = {
  wiki: "Wiki",
  tv: "TV & Épisodes",
  manga: "Tomes Manga",
  databooks: "Databooks & Interviews",
  games: "Jeux vidéo",
  news: "Actualités",
  "toriyama-svg": "SVG Toriyama",
  community: "Communauté",
  assets: "Assets CDN",
  orphan: "Non servis / Orphelins",
};

const BUCKET_ORDER = [
  "wiki",
  "tv",
  "manga",
  "databooks",
  "games",
  "news",
  "toriyama-svg",
  "community",
  "assets",
  "orphan",
] as const;

const ENTITY_LABELS: Record<string, string> = {
  character: "Personnages",
  episode: "Épisodes",
  movie: "Films & OAV",
  manga: "Tomes Manga",
  databook: "Databooks",
  interview: "Interviews",
  transformation: "Transformations",
  saga: "Sagas",
  game: "Jeux vidéo",
  item: "Objets",
  dragon: "Dragons",
  location: "Lieux",
  voice_actor: "Seiyū / Voix",
  news: "Actualités",
  asset: "Assets CDN",
  orphan: "Orphelins (non servis)",
  svg: "SVG Toriyama",
  community: "Communauté",
};

const ENTITY_ORDER: GalleryEntityType[] = [
  "character",
  "episode",
  "movie",
  "manga",
  "databook",
  "interview",
  "transformation",
  "saga",
  "game",
  "item",
  "dragon",
  "location",
  "voice_actor",
  "news",
  "svg",
  "community",
  "asset",
  "orphan",
];

const SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball",
  DBZ: "DBZ",
  DBGT: "DB GT",
  DBKAI: "DB Kai",
  DBS: "DB Super",
  DB_DAIMA: "Daima",
};

const SORT_OPTIONS: Array<{ id: GallerySort; label: string }> = [
  { id: "relevance", label: "Pertinence (Fuzzy)" },
  { id: "newest", label: "Plus récents" },
  { id: "oldest", label: "Plus anciens" },
  { id: "title_asc", label: "Titre A → Z" },
  { id: "title_desc", label: "Titre Z → A" },
  { id: "series", label: "Par série" },
  { id: "entity", label: "Par type" },
];

const LIMIT_OPTIONS = [48, 60, 96, 120] as const;

const QUICK_CHIPS = [
  "Son Goku",
  "Vegeta",
  "Namek",
  "Tome",
  "Databook",
  "Interview",
  "Toriyama SVG",
  "DBZ",
] as const;

function entityLabel(entityType: string): string {
  return ENTITY_LABELS[entityType] ?? entityType;
}

function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

async function quickConvertImage(item: GalleryItem, target: QuickFormat): Promise<void> {
  const mime = target === "png" ? "image/png" : target === "webp" ? "image/webp" : "image/jpeg";
  const ext = target === "jpeg" ? "jpg" : target;
  const src = item.kind === "video" ? item.thumbnailUrl : item.url;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.addEventListener("load", () => resolve(el), { once: true });
    el.addEventListener(
      "error",
      () => reject(new Error("Chargement CORS impossible pour ce média")),
      { once: true },
    );
    el.src = src;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || 1200;
  canvas.height = img.naturalHeight || 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Contexte canvas indisponible");
  if (target === "jpeg") {
    ctx.fillStyle = "#0F0F0F";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Échec de conversion"))),
      mime,
      target === "png" ? undefined : 0.92,
    );
  });

  const slug = item.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || item.id}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function TvGalleryView({ initialData }: TvGalleryViewProps) {
  const idPrefix = useId();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const didMountRef = useRef(false);

  const [data, setData] = useState<GallerySearchResponse>(initialData);
  const [query, setQuery] = useState(initialData.query || "");
  const [kind, setKind] = useState<"all" | GalleryMediaKind>("all");
  const [entity, setEntity] = useState<EntityFilter>("all");
  const [series, setSeries] = useState<string>("all");
  const [linked, setLinked] = useState<GalleryLinkedFilter>("all");
  const [bucket, setBucket] = useState<string>("all");
  const [sort, setSort] = useState<GallerySort>(initialData.sort || "newest");
  const [page, setPage] = useState<number>(initialData.page || 1);
  const [limit, setLimit] = useState<number>(initialData.limit || 60);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [loading, setLoading] = useState(false);

  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [editorItem, setEditorItem] = useState<GalleryItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // Public upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
  const [uploadDragActive, setUploadDragActive] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadSeries, setUploadSeries] = useState("DBZ");
  const [uploadAuthor, setUploadAuthor] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const fetchGallery = useCallback(
    async (opts: {
      q: string;
      kind: string;
      entity: string;
      series: string;
      linked: GalleryLinkedFilter;
      bucket: string;
      sort: GallerySort;
      page: number;
      limit: number;
    }) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams({
          q: opts.q,
          kind: opts.kind,
          series: opts.series,
          linked: opts.linked,
          bucket: opts.bucket,
          sort: opts.sort,
          page: String(opts.page),
          limit: String(opts.limit),
        });
        if (opts.entity !== "all") sp.set("entity", opts.entity);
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
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchGallery({ q: query, kind, entity, series, linked, bucket, sort, page, limit });
    }, 160);
    return () => clearTimeout(timer);
  }, [query, kind, entity, series, linked, bucket, sort, page, limit, fetchGallery]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const displayedItems = data.items;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !inField && !editorItem && !uploadOpen && !lightboxItem) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (lightboxItem && !editorItem) {
        if (e.key === "Escape") {
          setLightboxItem(null);
        } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const idx = displayedItems.findIndex((x) => x.id === lightboxItem.id);
          if (idx === -1) return;
          const nextIdx =
            e.key === "ArrowRight"
              ? (idx + 1) % displayedItems.length
              : (idx - 1 + displayedItems.length) % displayedItems.length;
          const next = displayedItems[nextIdx];
          if (next) setLightboxItem(next);
        }
      } else if (uploadOpen && e.key === "Escape") {
        setUploadOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [displayedItems, editorItem, lightboxItem, uploadOpen]);

  const seriesEntries = useMemo(() => {
    const known = ["DB", "DBZ", "DBGT", "DBKAI", "DBS", "DB_DAIMA"];
    const bySeries = data.facets?.bySeries ?? {};
    const extras = Object.keys(bySeries)
      .filter((k) => k !== "all" && !known.includes(k) && (bySeries[k] ?? 0) > 0)
      .sort();
    return [...known, ...extras].map((id) => ({
      id,
      label: SERIES_LABELS[id] ?? id,
      count: bySeries[id] ?? 0,
    }));
  }, [data.facets?.bySeries]);

  const bucketEntries = useMemo(() => {
    const byBucket = data.facets?.byBucket ?? {};
    const known: string[] = [...BUCKET_ORDER];
    const extras = Object.keys(byBucket)
      .filter((k) => k !== "all" && !known.includes(k) && (byBucket[k] ?? 0) > 0)
      .sort();
    return [...known, ...extras]
      .map((id) => ({
        id,
        label: BUCKET_LABELS[id] ?? id,
        count: byBucket[id] ?? 0,
      }))
      .filter((entry) => entry.count > 0 || bucket === entry.id);
  }, [data.facets?.byBucket, bucket]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    kind !== "all" ||
    entity !== "all" ||
    series !== "all" ||
    linked !== "all" ||
    bucket !== "all" ||
    sort !== "newest";

  const resetAllFilters = () => {
    setQuery("");
    setKind("all");
    setEntity("all");
    setSeries("all");
    setLinked("all");
    setBucket("all");
    setSort("newest");
    setPage(1);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectedItems = useMemo(
    () => displayedItems.filter((item) => selectedIds.includes(item.id)),
    [displayedItems, selectedIds],
  );

  const handleCopyUrl = async (url: string, label = "URL CDN copiée") => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(label);
    } catch {
      toast.error("Impossible d'accéder au presse-papiers");
    }
  };

  const handleQuickConvert = async (item: GalleryItem, format: QuickFormat) => {
    const token = `${item.id}:${format}`;
    setConvertingId(token);
    try {
      await quickConvertImage(item, format);
      toast.success(`${item.title} converti en ${format.toUpperCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Conversion impossible");
    } finally {
      setConvertingId(null);
    }
  };

  const handleUploadFilePick = (file: File | null) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setUploadFile(file);
    if (file) {
      const nextUrl = URL.createObjectURL(file);
      previewUrlRef.current = nextUrl;
      setUploadPreviewUrl(nextUrl);
      if (!uploadTitle.trim()) {
        setUploadTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 80));
      }
    } else {
      setUploadPreviewUrl(null);
    }
  };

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
      toast.success("Image publiée dans la galerie publique !");
      handleUploadFilePick(null);
      setUploadTitle("");
      setUploadTags("");
      setKind("community");
      setBucket("all");
      setEntity("all");
      setLinked("all");
      setPage(1);
      setUploadOpen(false);
      await fetchGallery({
        q: "",
        kind: "community",
        entity: "all",
        series: "all",
        linked: "all",
        bucket: "all",
        sort: "newest",
        page: 1,
        limit,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "échec upload";
      setUploadStatus(`Erreur : ${msg}`);
      toast.error(`Upload échoué : ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  const lightboxIndex = lightboxItem
    ? displayedItems.findIndex((x) => x.id === lightboxItem.id)
    : -1;
  const totalPages = Math.max(1, data.totalPages || 1);
  const currentPage = Math.min(page, totalPages);
  const pageNumbers = buildPageNumbers(currentPage, totalPages);
  const linkedCounts = data.facets?.byLinked ?? { all: data.total, linked: data.total, orphan: 0 };
  const entityCounts = data.facets?.byEntity ?? {};

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <TvPageFrame
      active="gallery"
      headerAction={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{data.total} médias</Badge>
          {linkedCounts.orphan > 0 && (
            <Badge variant="secondary">{linkedCounts.orphan} orphelins</Badge>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setUploadStatus(null);
              setUploadOpen(true);
            }}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Uploader un média</span>
          </Button>
        </div>
      }
    >
      <Toaster position="bottom-right" theme="dark" richColors />

      {/* Cinema Studio Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/10 bg-[#141210]/90 px-5 py-4 shadow-lg">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Galerie &amp; Studio Média Dragon Ball
            </h1>
            <Badge variant="secondary">Corpus complet · Canvas · PNG / WebP / JPEG</Badge>
          </div>
          <p className="text-xs text-white/65 sm:text-sm">
            Couvre 100 % des tomes manga, databooks, interviews, épisodes, fiches wiki, icônes SVG
            Toriyama et assets CDN non servis ailleurs — avec filtres à facettes dynamiques et
            studio Canvas intégré.
          </p>
        </div>

        {/* View Mode Switcher */}
        <fieldset
          aria-label="Mode d'affichage de la galerie"
          className="inline-flex items-center rounded-xl border border-white/15 bg-black/50 p-1"
        >
          {(
            [
              { id: "grid", label: "Grille", Icon: LayoutGrid },
              { id: "list", label: "Liste", Icon: List },
              { id: "mosaic", label: "Mosaïque", Icon: Grid2x2 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              aria-pressed={viewMode === id}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === id
                  ? "bg-[#FF850D] text-[#0F0F0F]"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </fieldset>
      </header>

      {/* Smart Search, Dynamic Facets & Complete Sort Toolbar */}
      <section
        aria-label="Recherche, filtres à facettes et tri de la galerie"
        className="space-y-3 rounded-2xl border border-white/10 bg-[#141210]/90 p-4 shadow-lg"
      >
        {/* Row 1: Smart Fuzzy Search + Entity Facet + Sort + Per-page */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[260px] flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-white/50"
              aria-hidden="true"
            />
            <label htmlFor={`${idPrefix}-search`} className="sr-only">
              Recherche intelligente dans la galerie Dragon Ball
            </label>
            <input
              ref={searchInputRef}
              id={`${idPrefix}-search`}
              type="search"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                setPage(1);
                if (next.trim() && sort !== "relevance") setSort("relevance");
              }}
              placeholder="Recherche fuzzy (raccourci / : gokou, tome 1, databook, interview, namek, scouter)..."
              aria-label="Recherche intelligente dans la galerie Dragon Ball"
              className="w-full rounded-xl border border-white/15 bg-black/55 py-2.5 pl-10 pr-16 text-sm text-white placeholder:text-white/45 focus:border-[#FF850D] focus:outline-hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="Effacer la recherche"
                className="absolute right-2.5 top-2 rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-2.5 hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-white/50 sm:inline">
                /
              </kbd>
            )}
          </div>

          <label className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-xs text-white/80">
            <span className="text-white/55">Entité</span>
            <select
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value as EntityFilter);
                setPage(1);
              }}
              aria-label="Filtrer par type d'entité"
              className="bg-transparent text-xs font-semibold text-white focus:outline-hidden"
            >
              <option value="all" className="bg-[#141210] text-white">
                Tous ({data.total})
              </option>
              {ENTITY_ORDER.map((id) => {
                const count = entityCounts[id] ?? 0;
                if (count === 0 && entity !== id) return null;
                return (
                  <option key={id} value={id} className="bg-[#141210] text-white">
                    {entityLabel(id)} ({count})
                  </option>
                );
              })}
            </select>
          </label>

          <label className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-xs text-white/80">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as GallerySort);
                setPage(1);
              }}
              aria-label="Trier les médias"
              className="bg-transparent text-xs font-semibold text-white focus:outline-hidden"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#141210] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-xs text-white/80">
            <span className="text-white/55">Par page</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Nombre de médias par page"
              className="bg-transparent font-mono text-xs font-semibold text-white focus:outline-hidden"
            >
              {LIMIT_OPTIONS.map((n) => (
                <option key={n} value={n} className="bg-[#141210] text-white">
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Row 2: Quick Search Suggestion Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 text-white/50">Suggestions :</span>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setQuery(chip);
                setSort("relevance");
                setPage(1);
              }}
              className={`rounded-full border px-2.5 py-0.5 text-xs transition ${
                query.toLowerCase() === chip.toLowerCase()
                  ? "border-[#FF850D] bg-[#FF850D]/20 text-[#FF850D]"
                  : "border-white/10 bg-white/5 text-white/75 hover:border-white/25 hover:text-white"
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Row 3: Dynamic Buckets (Collections) Facets */}
        {bucketEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
            <span className="inline-flex items-center gap-1 pr-1 text-xs text-white/55">
              <Layers className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
              Collections :
            </span>
            <button
              type="button"
              onClick={() => {
                setBucket("all");
                setPage(1);
              }}
              aria-pressed={bucket === "all"}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                bucket === "all"
                  ? "bg-[#FF850D] font-bold text-[#0F0F0F]"
                  : "border border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              Toutes
            </button>
            {bucketEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setBucket(entry.id);
                  setPage(1);
                }}
                aria-pressed={bucket === entry.id}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  bucket === entry.id
                    ? "bg-[#FF850D] font-bold text-[#0F0F0F]"
                    : "border border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
                }`}
              >
                <span>{entry.label}</span>
                <span className="font-mono text-[10px] opacity-75">{entry.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Row 4: Media Kind Pills + Linked/Orphan Filter + Series Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {KIND_FILTERS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setKind(id);
                  setPage(1);
                }}
                aria-pressed={kind === id}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  kind === id
                    ? "bg-[#FF850D] text-[#0F0F0F]"
                    : "border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
                <span className="font-mono text-[11px] opacity-75">
                  {data.facets?.byKind?.[id] ?? data.counts[id]}
                </span>
              </button>
            ))}

            <span className="hidden h-4 w-px bg-white/15 sm:inline-block" aria-hidden="true" />

            {(
              [
                { id: "all", label: "Tous statuts", count: linkedCounts.all, Icon: null },
                { id: "linked", label: "Liés au site", count: linkedCounts.linked, Icon: Link2 },
                {
                  id: "orphan",
                  label: "Non servis / Orphelins",
                  count: linkedCounts.orphan,
                  Icon: Unlink2,
                },
              ] as const
            ).map(({ id, label, count, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setLinked(id);
                  setPage(1);
                }}
                aria-pressed={linked === id}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                  linked === id
                    ? "bg-white font-semibold text-black"
                    : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                }`}
              >
                {Icon && <Icon className="h-3 w-3" aria-hidden="true" />}
                <span>{label}</span>
                <span className="font-mono text-[10px] opacity-75">{count}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSeries("all");
                setPage(1);
              }}
              aria-pressed={series === "all"}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                series === "all"
                  ? "bg-white font-semibold text-black"
                  : "border border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              Toutes séries
            </button>
            {seriesEntries.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSeries(s.id);
                  setPage(1);
                }}
                aria-pressed={series === s.id}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  series === s.id
                    ? "bg-white font-semibold text-black"
                    : "border border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
                }`}
              >
                <span>{s.label}</span>
                {s.count > 0 && <span className="font-mono text-[10px] opacity-70">{s.count}</span>}
              </button>
            ))}
          </div>
        </div>

        {/* Row 5: Live Result Counter, Reset, Page Status & API Link */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs text-white/60">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {loading
                ? "Recherche en cours…"
                : `${displayedItems.length} affichés · ${data.total} résultats (page ${currentPage}/${totalPages})`}
              {query ? ` pour « ${query} » (fuzzy actif)` : ""}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-md border border-[#FF850D]/40 bg-[#FF850D]/10 px-2 py-0.5 text-xs font-semibold text-[#FF850D] hover:bg-[#FF850D]/20"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Réinitialiser les filtres
              </button>
            )}
          </div>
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

      {/* Gallery Content: Empty / Grid / List / Mosaic */}
      {displayedItems.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#141210]/80 p-12 text-center text-sm text-white/70">
          <p>Aucun média trouvé pour ces critères.</p>
          <div className="flex flex-wrap gap-2">
            {hasActiveFilters && (
              <Button variant="secondary" size="sm" onClick={resetAllFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Réinitialiser les filtres
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Uploader un média
            </Button>
          </div>
        </div>
      ) : viewMode === "grid" ? (
        <section
          aria-label="Grille des médias"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {displayedItems.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            const isOrphan = item.linked === false || item.entityType === "orphan";
            return (
              <article
                key={item.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#141210]/90 transition ${
                  isChecked
                    ? "border-[#FF850D] ring-1 ring-[#FF850D]/50"
                    : "border-white/10 hover:border-[#FF850D]/60"
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/60">
                  <button
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    aria-label={`Ouvrir ${item.title} en grand`}
                    className="h-full w-full text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#FF850D]"
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    aria-label={
                      isChecked ? `Désélectionner ${item.title}` : `Sélectionner ${item.title}`
                    }
                    aria-pressed={isChecked}
                    className={`absolute left-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-md border transition ${
                      isChecked
                        ? "border-[#FF850D] bg-[#FF850D] text-[#0F0F0F]"
                        : "border-white/30 bg-black/70 text-transparent hover:border-white"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="pointer-events-none absolute bottom-2 left-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FF850D]">
                    {item.kind === "video" ? "VIDÉO / GIF" : item.kind.toUpperCase()}
                  </span>
                  {isOrphan && (
                    <span className="pointer-events-none absolute bottom-2 right-2.5 rounded-md border border-amber-400/40 bg-black/85 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                      ORPHELIN
                    </span>
                  )}
                  <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] text-white/90">
                    {item.series}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3.5">
                  <div className="line-clamp-1 text-sm font-bold text-white" title={item.title}>
                    {item.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-white/80">
                      {entityLabel(item.entityType)}
                    </span>
                    <span className="font-mono text-[10px] text-white/45">{item.mimeType}</span>
                    {item.author && <span className="truncate">par {item.author}</span>}
                  </div>

                  {/* Quick Convert Strip */}
                  <div className="flex items-center gap-1 pt-0.5 text-[11px]">
                    <span className="text-white/45">Convertir :</span>
                    {(["png", "webp", "jpeg"] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        disabled={convertingId === `${item.id}:${fmt}`}
                        onClick={() => void handleQuickConvert(item, fmt)}
                        className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase text-white/80 hover:border-[#FF850D]/60 hover:text-[#FF850D] disabled:opacity-40"
                      >
                        {fmt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(item.url)}
                      aria-label={`Copier l'URL CDN de ${item.title}`}
                      title="Copier l'URL CDN"
                      className="ml-auto rounded p-1 text-white/55 hover:bg-white/10 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Primary Card Actions */}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditorItem(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#FF850D] px-2.5 py-1.5 text-xs font-bold text-[#0F0F0F] transition hover:brightness-110"
                    >
                      <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                      Éditer / Canvas
                    </button>
                    <a
                      href={item.downloadUrl}
                      download
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Télécharger ${item.title}`}
                      title="Télécharger l'original"
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href={item.composeUrl}
                      download={`${item.id}-card.svg`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Télécharger la carte SVG de ${item.title}`}
                      title="Carte contextuelle SVG autonome"
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/10"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : viewMode === "list" ? (
        <section
          aria-label="Liste détaillée des médias"
          className="overflow-x-auto rounded-2xl border border-white/10 bg-[#141210]/90 shadow-lg"
        >
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/55">
                <th className="w-10 px-3 py-3">
                  <span className="sr-only">Sélection</span>
                </th>
                <th className="px-3 py-3 font-semibold">Média</th>
                <th className="px-3 py-3 font-semibold">Entité</th>
                <th className="px-3 py-3 font-semibold">Série</th>
                <th className="px-3 py-3 font-semibold">Format</th>
                <th className="px-3 py-3 font-semibold">Tags</th>
                <th className="px-3 py-3 text-right font-semibold">Actions Studio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {displayedItems.map((item) => {
                const isChecked = selectedIds.includes(item.id);
                const isOrphan = item.linked === false || item.entityType === "orphan";
                return (
                  <tr
                    key={item.id}
                    className={`transition ${isChecked ? "bg-[#FF850D]/10" : "hover:bg-white/5"}`}
                  >
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        aria-label={
                          isChecked ? `Désélectionner ${item.title}` : `Sélectionner ${item.title}`
                        }
                        aria-pressed={isChecked}
                        className={`inline-flex h-5 w-5 items-center justify-center rounded border ${
                          isChecked
                            ? "border-[#FF850D] bg-[#FF850D] text-[#0F0F0F]"
                            : "border-white/25 bg-black/40 text-transparent hover:border-white"
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className="flex items-center gap-3 text-left hover:text-[#FF850D]"
                      >
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          loading="lazy"
                          className="h-10 w-16 shrink-0 rounded-md border border-white/10 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="max-w-[240px] truncate font-semibold text-white">
                            {item.title}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-white/50">
                            {item.author && <span>par {item.author}</span>}
                            {isOrphan && <span className="text-amber-300">· non servi</span>}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-white/80">{entityLabel(item.entityType)}</td>
                    <td className="px-3 py-2.5 font-mono text-white/85">{item.series}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-white/60">
                      {item.mimeType}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex max-w-[180px] flex-wrap gap-1">
                        {item.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/75"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditorItem(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#FF850D] px-2.5 py-1 text-[11px] font-bold text-[#0F0F0F] hover:brightness-110"
                        >
                          <Paintbrush className="h-3 w-3" aria-hidden="true" />
                          Canvas
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickConvert(item, "webp")}
                          className="rounded-lg border border-white/15 px-2 py-1 font-mono text-[10px] text-white/85 hover:bg-white/10"
                        >
                          WebP
                        </button>
                        <a
                          href={item.downloadUrl}
                          download
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Télécharger ${item.title}`}
                          className="rounded-lg border border-white/15 p-1.5 text-white/85 hover:bg-white/10"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href={item.contextUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Contexte JSON de ${item.title}`}
                          className="rounded-lg border border-white/15 p-1.5 text-white/85 hover:bg-white/10"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : (
        <section
          aria-label="Mosaïque visuelle des médias"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        >
          {displayedItems.map((item) => (
            <div
              key={item.id}
              className="group relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/60"
            >
              <button
                type="button"
                onClick={() => setLightboxItem(item)}
                aria-label={`Ouvrir ${item.title}`}
                className="h-full w-full"
              >
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </button>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-2.5 opacity-0 transition group-hover:opacity-100">
                <div className="line-clamp-1 text-xs font-bold text-white">{item.title}</div>
                <div className="mt-1 flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] text-[#FF850D]">{item.series}</span>
                  <div className="pointer-events-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditorItem(item)}
                      aria-label={`Éditer ${item.title} dans le canvas`}
                      className="rounded bg-[#FF850D] p-1 text-[#0F0F0F]"
                    >
                      <Paintbrush className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <a
                      href={item.downloadUrl}
                      download
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Télécharger ${item.title}`}
                      className="rounded bg-white/15 p-1 text-white hover:bg-white/25"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Real Server-backed Pagination Bar */}
      {totalPages > 1 && (
        <nav
          aria-label="Pagination de la galerie"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141210]/90 px-4 py-3 text-xs text-white/75"
        >
          <span>
            Page <strong className="text-white">{currentPage}</strong> sur{" "}
            <strong className="text-white">{totalPages}</strong> · {data.total} médias
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Précédent
            </button>
            {pageNumbers.map((entry, idx) =>
              entry === "ellipsis" ? (
                <span key={`e-${idx}`} className="px-1.5 text-white/45">
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  onClick={() => goToPage(entry)}
                  aria-current={entry === currentPage ? "page" : undefined}
                  className={`min-w-8 rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold transition ${
                    entry === currentPage
                      ? "bg-[#FF850D] text-[#0F0F0F]"
                      : "border border-white/15 bg-black/40 text-white/80 hover:bg-white/10"
                  }`}
                >
                  {entry}
                </button>
              ),
            )}
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40"
            >
              Suivant
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}

      {/* Multi-select Batch Bar */}
      {selectedItems.length > 0 && (
        <section
          aria-label="Actions groupées sur la sélection"
          className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-2xl border border-[#FF850D]/50 bg-[#141210]/95 px-4 py-2.5 text-xs text-white shadow-2xl backdrop-blur-xs"
        >
          <Badge variant="primary">{selectedItems.length} sélectionnés</Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              void handleCopyUrl(
                selectedItems.map((i) => i.url).join("\n"),
                `${selectedItems.length} URLs CDN copiées`,
              )
            }
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copier URLs CDN
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const first = selectedItems[0];
              if (first) window.open(first.contextUrl, "_blank", "noopener,noreferrer");
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Ouvrir contexte
          </Button>
          <button
            type="button"
            onClick={() => setSelectedIds(displayedItems.map((i) => i.id))}
            className="rounded-lg px-2 py-1 text-white/75 hover:bg-white/10 hover:text-white"
          >
            Tout sélectionner
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            aria-label="Vider la sélection"
            className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Lightbox Modal with Keyboard Navigation, Quick Convert & Canvas Launch */}
      {lightboxItem && (
        <dialog
          open
          aria-modal="true"
          aria-label={lightboxItem.title}
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center bg-transparent p-4 text-white"
        >
          <button
            type="button"
            aria-label="Fermer l'aperçu"
            onClick={() => setLightboxItem(null)}
            className="fixed inset-0 bg-black/85 backdrop-blur-xs"
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/15 bg-[#141210] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-white">{lightboxItem.title}</h2>
                <p className="mt-0.5 font-mono text-xs text-[#FF850D]">
                  {entityLabel(lightboxItem.entityType)} · {lightboxItem.series} ·{" "}
                  {lightboxItem.mimeType}
                  {lightboxItem.linked === false ? " · non servi ailleurs" : ""}
                  {lightboxIndex >= 0 ? ` · ${lightboxIndex + 1}/${displayedItems.length}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {displayedItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const prev =
                          displayedItems[
                            (lightboxIndex - 1 + displayedItems.length) % displayedItems.length
                          ];
                        if (prev) setLightboxItem(prev);
                      }}
                      aria-label="Média précédent"
                      className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
                    >
                      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = displayedItems[(lightboxIndex + 1) % displayedItems.length];
                        if (next) setLightboxItem(next);
                      }}
                      aria-label="Média suivant"
                      className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="Fermer l'aperçu"
                  className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/60">
              {lightboxItem.kind === "video" ? (
                <video
                  src={lightboxItem.url}
                  poster={lightboxItem.thumbnailUrl}
                  controls
                  className="max-h-[54vh] w-full"
                >
                  <track kind="captions" />
                </video>
              ) : (
                <img
                  src={lightboxItem.url}
                  alt={lightboxItem.title}
                  className="mx-auto max-h-[54vh] object-contain"
                />
              )}
            </div>

            {lightboxItem.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {lightboxItem.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setQuery(tag);
                      setSort("relevance");
                      setPage(1);
                      setLightboxItem(null);
                    }}
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-white/75 hover:border-[#FF850D] hover:text-[#FF850D]"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const target = lightboxItem;
                  setLightboxItem(null);
                  setEditorItem(target);
                }}
              >
                <Paintbrush className="h-4 w-4" aria-hidden="true" />
                Éditer / Canvas
              </Button>
              <a
                href={lightboxItem.downloadUrl}
                download
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Original
              </a>
              {(["png", "webp", "jpeg"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => void handleQuickConvert(lightboxItem, fmt)}
                  className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs uppercase text-white/90 hover:border-[#FF850D] hover:text-[#FF850D]"
                >
                  {fmt}
                </button>
              ))}
              <a
                href={lightboxItem.composeUrl}
                download={`${lightboxItem.id}-card.svg`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Sparkles className="h-4 w-4 text-[#FF850D]" aria-hidden="true" />
                Fiche SVG
              </a>
              <a
                href={lightboxItem.contextUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2 text-xs font-semibold text-white/85 hover:bg-white/10"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                JSON Contexte
              </a>
              <button
                type="button"
                onClick={() => void handleCopyUrl(lightboxItem.url)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs text-white/80 hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copier URL
              </button>
            </div>
          </div>
        </dialog>
      )}

      {/* Interactive HTML5 Canvas Editor & Format Converter Modal */}
      {editorItem && (
        <GalleryCanvasEditor
          item={editorItem}
          onClose={() => setEditorItem(null)}
          onPublished={() => {
            setKind("community");
            setBucket("all");
            setEntity("all");
            setLinked("all");
            setPage(1);
            void fetchGallery({
              q: "",
              kind: "community",
              entity: "all",
              series: "all",
              linked: "all",
              bucket: "all",
              sort: "newest",
              page: 1,
              limit,
            });
          }}
        />
      )}

      {/* Public Upload Modal with Drag-and-Drop Preview */}
      {uploadOpen && (
        <dialog
          open
          aria-modal="true"
          aria-label="Uploader un média dans la galerie"
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center bg-transparent p-4 text-white"
        >
          <button
            type="button"
            aria-label="Fermer la fenêtre d'upload"
            onClick={() => setUploadOpen(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-xs"
          />
          <form
            onSubmit={(e) => void handlePublicUpload(e)}
            className="relative z-10 w-full max-w-lg space-y-4 rounded-2xl border border-white/15 bg-[#141210] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Uploader un média dans la galerie</h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                aria-label="Fermer la fenêtre d'upload"
                className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-white/65">
              Formats vérifiés par signature binaire : PNG, JPEG, WebP, GIF. Stocké sur le CDN R2 et
              lié automatiquement à l&apos;API contextuelle.
            </p>

            {/* Drag-and-Drop Zone */}
            <label
              htmlFor={`${idPrefix}-upload-file`}
              onDragOver={(e) => {
                e.preventDefault();
                setUploadDragActive(true);
              }}
              onDragLeave={() => setUploadDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setUploadDragActive(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                if (dropped) handleUploadFilePick(dropped);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition ${
                uploadDragActive
                  ? "border-[#FF850D] bg-[#FF850D]/10"
                  : "border-white/20 bg-black/40 hover:border-white/40"
              }`}
            >
              {uploadPreviewUrl ? (
                <img
                  src={uploadPreviewUrl}
                  alt="Aperçu du fichier à uploader"
                  className="max-h-36 rounded-lg object-contain"
                />
              ) : (
                <Upload className="h-6 w-6 text-[#FF850D]" aria-hidden="true" />
              )}
              <span className="text-xs font-medium text-white/85">
                {uploadFile
                  ? `${uploadFile.name} (${(uploadFile.size / 1024).toFixed(1)} Ko)`
                  : "Glissez-déposez une image ici ou cliquez pour choisir"}
              </span>
              <input
                id={`${idPrefix}-upload-file`}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => handleUploadFilePick(e.target.files?.[0] ?? null)}
                aria-label="Fichier image à uploader"
                className="hidden"
              />
            </label>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor={`${idPrefix}-upload-title`}
                  className="mb-1 block text-xs text-white/75"
                >
                  Titre du média
                </label>
                <input
                  id={`${idPrefix}-upload-title`}
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Ex: Son Goku Super Saiyan Namek"
                  required
                  aria-label="Titre du média"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#FF850D] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`${idPrefix}-upload-series`}
                    className="mb-1 block text-xs text-white/75"
                  >
                    Série
                  </label>
                  <select
                    id={`${idPrefix}-upload-series`}
                    value={uploadSeries}
                    onChange={(e) => setUploadSeries(e.target.value)}
                    aria-label="Série Dragon Ball"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-[#FF850D] focus:outline-hidden"
                  >
                    <option value="DB">Dragon Ball</option>
                    <option value="DBZ">Dragon Ball Z</option>
                    <option value="DBGT">Dragon Ball GT</option>
                    <option value="DBKAI">Dragon Ball Kai</option>
                    <option value="DBS">Dragon Ball Super</option>
                    <option value="DB_DAIMA">Dragon Ball Daima</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-upload-author`}
                    className="mb-1 block text-xs text-white/75"
                  >
                    Pseudo / Crédit
                  </label>
                  <input
                    id={`${idPrefix}-upload-author`}
                    type="text"
                    value={uploadAuthor}
                    onChange={(e) => setUploadAuthor(e.target.value)}
                    placeholder="Communauté DBFR"
                    aria-label="Pseudo ou crédit auteur"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-[#FF850D] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-upload-tags`}
                  className="mb-1 block text-xs text-white/75"
                >
                  Tags (séparés par virgules)
                </label>
                <input
                  id={`${idPrefix}-upload-tags`}
                  type="text"
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="goku, namek, fanart"
                  aria-label="Tags séparés par virgules"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-[#FF850D] focus:outline-hidden"
                />
              </div>
            </div>

            {uploadStatus && <p className="font-mono text-xs text-[#FF850D]">{uploadStatus}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setUploadOpen(false)}>
                Annuler
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={uploading}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploading ? "Envoi…" : "Publier"}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </TvPageFrame>
  );
}
