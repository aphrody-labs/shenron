// SPDX-License-Identifier: Apache-2.0
/**
 * Canonical public CDN/asset URL resolver for all `/admin/db-universe/*` views.
 * Delegates to `@/lib/assets` (`assetUrl`) so every `assets/wiki/*`, `assets/ext/*`,
 * `assets/dbz/*`, and DB mirror path resolves to `https://cdn.dragonballfr.com` or
 * `/api/wiki-assets/*` instead of the retired legacy bot static host.
 */
import { assetUrl } from "@/lib/assets";
import { CDN_ORIGIN } from "@/lib/config";

export function assetCdnUrl(path: string): string {
  const trimmed = (path ?? "").trim();
  if (!trimmed) return "";
  // Encode non-ASCII characters (e.g. Japanese filenames) without double-encoding existing `%XX`.
  // oxlint-disable-next-line no-control-regex
  const encoded = trimmed.replace(/[^\x00-\x7F]/g, (ch) => encodeURIComponent(ch));
  const resolved = assetUrl(encoded);
  if (resolved) return resolved;
  const clean = encoded.replace(/^\.?\//, "");
  return `${CDN_ORIGIN}/${clean}`;
}
