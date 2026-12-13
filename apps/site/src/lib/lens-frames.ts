// SPDX-License-Identifier: Apache-2.0
/**
 * Tier 0 pure-TS perceptual and color matcher against pre-indexed anime frames
 * (`LENS_FRAME_INDEX`) and curated visual anchors.
 */

import { colorSignatureSimilarity, hashSimilarity } from "@/lib/lens-hash";
import { LENS_FRAME_INDEX } from "@/lib/lens-frame-index";
import type { LensClientSignature, LensMatch } from "@/lib/lens-types";

const SERIES_LABELS: Readonly<Record<string, string>> = {
  DB: "Dragon Ball",
  DBZ: "Dragon Ball Z",
  DBZ_KAI: "Dragon Ball Z Kai",
  DBZ_KAI_FINAL: "Dragon Ball Z Kai: Final Chapters",
  DBGT: "Dragon Ball GT",
  DBS: "Dragon Ball Super",
  DB_DAIMA: "Dragon Ball Daima",
};

export function formatEpisodeTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatSeriesName(code: string): string {
  return SERIES_LABELS[code] ?? code.replace(/_/g, " ");
}

export function findIndexedSignatureByUrl(
  url: string | null | undefined,
): LensClientSignature | null {
  if (!url) return null;
  const trimmed = url.trim();
  const base = LENS_FRAME_INDEX.frameBase;
  for (const frame of LENS_FRAME_INDEX.frames) {
    if (trimmed === `${base}${frame.p}` || trimmed.endsWith(`/${frame.p}`)) {
      if (!frame.dh || !frame.ah) return null;
      return {
        dHash: frame.dh,
        aHash: frame.ah,
        dominantHex: frame.d,
        hue: frame.h,
        luma: frame.l,
        contrast: frame.k,
        saturation: frame.sa,
      };
    }
  }
  return null;
}

export function matchPerceptualIndex(
  signature: LensClientSignature | null,
  limit = 8,
): LensMatch[] {
  if (!signature) return [];

  const scored: LensMatch[] = [];

  for (const frame of LENS_FRAME_INDEX.frames) {
    const colorSim = colorSignatureSimilarity(signature, {
      dominantHex: frame.d,
      hue: frame.h,
      luma: frame.l,
      contrast: frame.k,
      saturation: frame.sa,
    });

    const signals: string[] = ["color"];
    let rawScore: number;
    let dSim = 0;
    if (frame.dh && frame.ah) {
      dSim = hashSimilarity(signature.dHash, frame.dh);
      const aSim = hashSimilarity(signature.aHash, frame.ah);
      rawScore = dSim * 0.54 + aSim * 0.28 + colorSim * 0.18;
      signals.unshift("aHash", "dHash");
      if (dSim >= 0.92 && aSim >= 0.9) {
        rawScore = Math.max(rawScore, 0.96);
      }
    } else {
      // Conservative cap when matching without precomputed perceptual hash.
      rawScore = Math.min(0.76, colorSim * 0.92);
    }

    // Monochrome/manga-like high-contrast grayscale queries require actual structural hash alignment.
    if (signature.saturation < 0.08 && signature.contrast > 0.22 && dSim < 0.68) {
      continue;
    }

    const score = Math.round(rawScore * 100);
    if (score < 48) continue;

    const seriesLabel = formatSeriesName(frame.s);
    const tc = formatEpisodeTimecode(frame.t);
    const canonQuery = `${seriesLabel} episode ${frame.n}`;

    scored.push({
      id: `anime:${frame.e}:${frame.t}:${frame.p}`,
      kind: "anime",
      score,
      tier: "perceptual",
      title: `${seriesLabel} · Ep. ${frame.n}`,
      subtitle: frame.p,
      locator: `${seriesLabel} · Ep. ${frame.n} · ${tc}`,
      url: `/tv?series=${encodeURIComponent(frame.s)}&q=${encodeURIComponent(String(frame.n))}`,
      imageUrl: `${LENS_FRAME_INDEX.frameBase}${frame.p}`,
      excerptJa: null,
      excerptFr: null,
      canonQuery,
      canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
      matchSignals: signals,
      metadata: {
        episodeId: frame.e,
        series: frame.s,
        episodeNumber: frame.n,
        timecodeSec: frame.t,
        dominantHex: frame.d,
      },
    });
  }

  for (const extra of LENS_FRAME_INDEX.extraVisuals) {
    const colorSim = colorSignatureSimilarity(signature, extra);
    const signals: string[] = ["color"];
    let rawScore = Math.min(0.76, colorSim * 0.92);
    if (extra.dHash && extra.aHash) {
      const dSim = hashSimilarity(signature.dHash, extra.dHash);
      const aSim = hashSimilarity(signature.aHash, extra.aHash);
      rawScore = dSim * 0.54 + aSim * 0.28 + colorSim * 0.18;
      signals.unshift("aHash", "dHash");
    }
    const score = Math.round(rawScore * 100);
    if (score < 45) continue;
    const canonQuery = extra.canonQuery ?? extra.title;
    scored.push({
      id: extra.id,
      kind: extra.kind,
      score,
      tier: "perceptual",
      title: extra.title,
      subtitle: extra.subtitle,
      locator: extra.locator,
      url: extra.url,
      imageUrl: extra.imageUrl,
      excerptJa: null,
      excerptFr: null,
      canonQuery,
      canonUrl: `/wiki/canon?q=${encodeURIComponent(canonQuery)}`,
      matchSignals: signals,
      metadata: {
        dominantHex: extra.dominantHex,
      },
    });
  }

  return scored.toSorted((a, b) => b.score - a.score).slice(0, limit);
}
