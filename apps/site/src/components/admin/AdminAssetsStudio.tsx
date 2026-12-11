// SPDX-License-Identifier: Apache-2.0
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@astryxdesign/core/Banner";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from "@astryxdesign/core/Table";
import { Badge, Button } from "@cloudflare/kumo";
import { toast } from "@/lib/toast";
import {
  Copy,
  ExternalLink,
  FileCode2,
  Film,
  Folder,
  HardDrive,
  ImageIcon,
  LayoutGrid,
  List,
  Music,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

interface AdminFileEntry {
  key: string;
  path: string;
  name: string;
  url: string;
  mime: string;
  kind: "image" | "video" | "audio" | "svg" | "other";
  bytes: number;
  etag: string | null;
  uploadedAt: string | null;
  deletable: boolean;
  contextUrl: string;
  composeUrl: string;
  cropUrl?: string;
}

interface AdminFolderEntry {
  prefix: string;
  path: string;
  name: string;
}

interface FilesResponse {
  backend: "r2-live" | "cdn-catalog";
  prefix: string;
  folders: AdminFolderEntry[];
  files: AdminFileEntry[];
  truncated: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const QUICK_PREFIXES = [
  { label: "Racine assets/", prefix: "assets/" },
  { label: "Wiki", prefix: "assets/wiki/" },
  { label: "Galerie publique", prefix: "assets/gallery/public/" },
  { label: "Manga", prefix: "assets/manga/" },
  { label: "Épisodes", prefix: "assets/episodes/" },
] as const;

const KIND_TABS = [
  { id: "all", label: "Tous les fichiers", Icon: HardDrive },
  { id: "image", label: "Images", Icon: ImageIcon },
  { id: "video", label: "Vidéos", Icon: Film },
  { id: "svg", label: "SVG", Icon: FileCode2 },
  { id: "audio", label: "Audio", Icon: Music },
] as const;

export function AdminAssetsStudio() {
  const tw = useTranslations("wikiAdminUi");
  const [prefix, setPrefix] = useState("assets/wiki/");
  const [kind, setKind] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<FilesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadSubdir, setUploadSubdir] = useState("uploads");
  const [notice, setNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams({ prefix, kind, q: query });
      const res = await fetch(`/api/admin/files?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as FilesResponse;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [prefix, kind, query]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNotice(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("subdir", uploadSubdir);
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      const msg = `Fichier importé sur R2 : ${body.path ?? file.name}`;
      setNotice(msg);
      toast.success(msg);
      await loadFiles();
    } catch (err) {
      const msg = `Erreur upload : ${err instanceof Error ? err.message : "échec"}`;
      setNotice(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (key: string) => {
    setNotice(null);
    const res = await fetch(`/api/admin/files?key=${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setNotice(`Supprimé : ${key}`);
      toast.success(`Supprimé : ${key}`);
      await loadFiles();
    } else {
      setNotice(`Suppression refusée pour ${key}`);
      toast.error(`Suppression refusée pour ${key}`);
    }
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text);
    setNotice(`${label} copié`);
    toast.success(`${label} copié`);
  };

  const parentPrefix = (() => {
    const clean = prefix.replace(/\/+$/, "");
    const idx = clean.lastIndexOf("/");
    return idx > 0 ? `${clean.slice(0, idx + 1)}` : "assets/";
  })();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{tw("assetsStudioTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{tw("assetsStudioSubtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={data?.backend === "r2-live" ? "primary" : "secondary"}>
            {data?.backend === "r2-live" ? tw("r2Live") : tw("cdnCatalog")}
          </Badge>
          <a
            href="/admin/db-universe/assets"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
          >
            {tw("dbAssets")}
          </a>
          <a
            href="/tv/gallery"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {tw("publicTvGallery")}
          </a>
          <Button variant="primary" size="sm" onClick={() => void loadFiles()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {tw("refresh")}
          </Button>
        </div>
      </header>

      {/* Upload & Quick Prefixes */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_PREFIXES.map((item) => (
              <button
                key={item.prefix}
                type="button"
                onClick={() => setPrefix(item.prefix)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  prefix === item.prefix
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-muted/40 hover:bg-muted"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {KIND_TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setKind(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  kind === id
                    ? "bg-foreground text-background"
                    : "border border-border bg-background hover:bg-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
            <div className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tw("filterPlaceholder")}
                className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {tw("directR2Upload")}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="text"
              value={uploadSubdir}
              onChange={(e) => setUploadSubdir(e.target.value)}
              placeholder={tw("subdirPlaceholder")}
              className="w-36 rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs"
            />
            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? tw("importing") : tw("importImage")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => void handleUpload(e)}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>
          {notice && (
            <div className="mt-2">
              <Banner
                status="info"
                title={notice}
                isDismissable
                dismissLabel={tw("dismiss")}
                onDismiss={() => setNotice(null)}
              />
            </div>
          )}
        </div>
      </section>

      {/* Current directory breadcrumb & folders */}
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="text-muted-foreground">{tw("prefixLabel")}</span>
            <span className="rounded bg-muted px-2 py-0.5 font-semibold">/{prefix}</span>
            {prefix !== "assets/" && (
              <button
                type="button"
                onClick={() => setPrefix(parentPrefix)}
                className="rounded border border-border px-2 py-0.5 hover:bg-muted"
              >
                {tw("parentDir")}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {data
                ? `${data.folders.length} dossiers · ${data.files.length} fichiers`
                : tw("loading")}
            </span>
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                  viewMode === "grid" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                {tw("viewGrid")}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                  viewMode === "table" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                {tw("viewTable")}
              </button>
            </div>
          </div>
        </div>

        {data && data.folders.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {data.folders.map((folder) => (
              <button
                key={folder.prefix}
                type="button"
                onClick={() => setPrefix(folder.prefix)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Folder className="h-3.5 w-3.5 text-primary" />
                {folder.name}/
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mb-4">
            <Banner status="error" title={error} />
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {tw("loadingFileServer")}
          </div>
        ) : data && data.files.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {tw("noFilesInPrefix")}
          </div>
        ) : viewMode === "table" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>{tw("colName")}</TableHeaderCell>
                <TableHeaderCell>{tw("colKind")}</TableHeaderCell>
                <TableHeaderCell>{tw("colSize")}</TableHeaderCell>
                <TableHeaderCell>{tw("colMime")}</TableHeaderCell>
                <TableHeaderCell>{tw("colActions")}</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.files.map((file) => (
                <TableRow key={file.key}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      {file.kind === "image" || file.kind === "svg" ? (
                        <img
                          src={file.url}
                          alt={file.name}
                          loading="lazy"
                          className="h-9 w-12 shrink-0 rounded border border-border object-cover"
                        />
                      ) : file.kind === "video" ? (
                        <Film className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      ) : (
                        <HardDrive
                          className="h-5 w-5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span className="max-w-[240px] truncate font-mono text-xs" title={file.key}>
                        {file.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase">
                      {file.kind}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs">{formatBytes(file.bytes)}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-[11px] text-muted-foreground">{file.mime}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyText(file.url, "URL CDN")}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        {tw("cdn")}
                      </button>
                      <a
                        href={file.contextUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted"
                      >
                        {tw("context")}
                      </a>
                      <a
                        href={file.composeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        {tw("card")}
                      </a>
                      {file.deletable && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(file.key)}
                          className="inline-flex items-center gap-1 rounded-md border border-destructive/40 px-2 py-1 text-[11px] text-destructive hover:bg-destructive/10"
                          title={tw("deleteOnR2")}
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data?.files.map((file) => (
              <article
                key={file.key}
                className="flex flex-col overflow-hidden rounded-xl border border-border bg-background"
              >
                <div className="relative flex h-36 items-center justify-center overflow-hidden bg-muted/40">
                  {file.kind === "image" || file.kind === "svg" ? (
                    <img
                      src={file.url}
                      alt={file.name}
                      loading="lazy"
                      className="h-full w-full object-contain p-2"
                    />
                  ) : file.kind === "video" ? (
                    <Film className="h-10 w-10 text-primary" />
                  ) : (
                    <HardDrive className="h-10 w-10 text-muted-foreground" />
                  )}
                  <span className="absolute left-2 top-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                    {file.kind}
                  </span>
                  <span className="absolute right-2 top-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] text-white">
                    {formatBytes(file.bytes)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div className="truncate font-mono text-xs font-semibold" title={file.key}>
                    {file.name}
                  </div>
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    {file.mime}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                    <button
                      type="button"
                      onClick={() => copyText(file.url, "URL CDN")}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted"
                    >
                      <Copy className="h-3 w-3" />
                      {tw("cdn")}
                    </button>
                    <a
                      href={file.contextUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted"
                    >
                      {tw("context")}
                    </a>
                    <a
                      href={file.composeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted"
                    >
                      <Sparkles className="h-3 w-3" />
                      {tw("card")}
                    </a>
                    {file.deletable && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(file.key)}
                        className="ml-auto inline-flex items-center gap-1 rounded-md border border-destructive/40 px-2 py-1 text-[11px] text-destructive hover:bg-destructive/10"
                        title={tw("deleteOnR2")}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
