// SPDX-License-Identifier: Apache-2.0

export type InlineWikiSegment =
  | { kind: "text"; text: string; key: string }
  | { kind: "link"; label: string; href: string; key: string };

const INLINE_WIKI_LINK_RE = /([^•;(\n]+?)\s*\((\/wiki\/[^)\s]+)\)/g;

/**
 * Splits a source or note string containing raw `Label (/wiki/...)` references
 * into structured text and internal link segments.
 */
export function parseInlineWikiLinks(input: string): InlineWikiSegment[] {
  if (!input.includes("(/wiki/")) {
    return [{ kind: "text", text: input, key: "t-0" }];
  }

  const segments: InlineWikiSegment[] = [];
  let cursor = 0;

  for (const match of input.matchAll(INLINE_WIKI_LINK_RE)) {
    const full = match[0];
    const rawLabel = match[1];
    const href = match[2];
    const start = match.index ?? 0;

    if (start > cursor) {
      segments.push({ kind: "text", text: input.slice(cursor, start), key: `t-${cursor}` });
    }

    const leadingWs = rawLabel.match(/^\s*/)?.[0] ?? "";
    const label = rawLabel.trim();

    if (leadingWs) {
      segments.push({ kind: "text", text: leadingWs, key: `ws-${start}` });
    }

    if (label && href) {
      segments.push({ kind: "link", label, href, key: `l-${start}-${href}` });
    } else {
      segments.push({ kind: "text", text: full, key: `t-${start}` });
    }

    cursor = start + full.length;
  }

  if (cursor < input.length) {
    segments.push({ kind: "text", text: input.slice(cursor), key: `t-${cursor}` });
  }

  return segments.length > 0 ? segments : [{ kind: "text", text: input, key: "t-0" }];
}

/**
 * Produces a short 1-2 character monogram for warriors without a portrait asset.
 */
export function warriorMonogram(name: string): string {
  const parts = name
    .replace(/\([^)]*\)/g, " ")
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}
