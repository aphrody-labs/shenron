// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";
import { SITE_URL } from "@/lib/config";
import { readCdnPage, safeCdnPath } from "./cdn-catalog";

export type AdminMediaKindFilter = "all" | "image" | "video" | "audio" | "svg" | "other";

export interface AdminMediaFileItem {
  path: string;
  url: string;
  name: string;
  mime: string;
  kind: Exclude<AdminMediaKindFilter, "all">;
  bytes: number;
  sha256: string | null;
  contextUrl: string;
  composeUrl: string;
  cropUrl?: string;
}

export interface AdminMediaLibraryPage {
  directory: string;
  parent: string | null;
  revision: string;
  page: number;
  totalPages: number;
  totalFiles: number;
  kind: AdminMediaKindFilter;
  folders: { path: string; name: string }[];
  files: AdminMediaFileItem[];
}

export class AdminMediaQueryError extends Error {}

function classifyMime(mime: string): Exclude<AdminMediaKindFilter, "all"> {
  if (mime === "image/svg+xml") return "svg";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/") || mime === "application/vnd.apple.mpegurl") return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "other";
}

/** Browse the integrity-checked CDN projection across images, videos, audio, SVG, and files. */
export async function readAdminMediaLibrary(
  params: URLSearchParams,
): Promise<AdminMediaLibraryPage> {
  const directory = params.get("path") ?? "/assets/wiki/";
  const page = Number(params.get("page") ?? 1);
  const rawKind = (params.get("kind") ?? "all").toLowerCase();
  const kind: AdminMediaKindFilter =
    rawKind === "image" ||
    rawKind === "video" ||
    rawKind === "audio" ||
    rawKind === "svg" ||
    rawKind === "other"
      ? rawKind
      : "all";
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const sort = (params.get("sort") ?? "name").toLowerCase();

  if (
    !safeCdnPath(directory) ||
    !directory.endsWith("/") ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100_000
  ) {
    throw new AdminMediaQueryError("Invalid media library query");
  }
  const data = await readCdnPage({ path: directory, page });
  const parent =
    directory === "/"
      ? null
      : directory.slice(0, -1).slice(0, directory.slice(0, -1).lastIndexOf("/") + 1);

  let files: AdminMediaFileItem[] = data.page.entries
    .filter((entry) => entry.mime !== "inode/directory")
    .map((entry) => {
      const fileKind = classifyMime(entry.mime);
      const url = new URL(
        entry.path.split("/").map(encodeURIComponent).join("/"),
        DEFAULT_PUBLIC_ORIGINS.cdn,
      ).href;
      const name = entry.path.split("/").at(-1) ?? entry.path;
      return {
        path: entry.path,
        url,
        name,
        mime: entry.mime,
        kind: fileKind,
        bytes: entry.size,
        sha256: entry.sha256,
        contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(url)}`,
        composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&layout=card&embed=1`,
        cropUrl:
          fileKind === "image"
            ? `${SITE_URL}/api/assets/crop?src=${encodeURIComponent(url)}&x=0&y=0&w=1&h=1`
            : undefined,
      };
    });

  if (kind !== "all") {
    files = files.filter((f) => f.kind === kind);
  }
  if (q) {
    files = files.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q) ||
        f.mime.toLowerCase().includes(q),
    );
  }
  if (sort === "size_desc") {
    files.sort((a, b) => b.bytes - a.bytes);
  } else if (sort === "size_asc") {
    files.sort((a, b) => a.bytes - b.bytes);
  } else if (sort === "mime") {
    files.sort((a, b) => a.mime.localeCompare(b.mime) || a.name.localeCompare(b.name));
  } else {
    files.sort((a, b) => a.name.localeCompare(b.name));
  }

  return {
    directory,
    parent,
    revision: data.index.revision,
    page: data.page.page + 1,
    totalPages: data.page.totalPages,
    totalFiles: data.directory?.fileCount ?? data.index.totalFiles,
    kind,
    folders: data.page.entries
      .filter((entry) => entry.mime === "inode/directory")
      .map((entry) => ({
        path: entry.path,
        name: entry.path.slice(0, -1).split("/").at(-1) ?? entry.path,
      })),
    files,
  };
}
