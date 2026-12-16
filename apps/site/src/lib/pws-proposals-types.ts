// SPDX-License-Identifier: Apache-2.0
/**
 * Client-safe types and browser image transcoder for PWS community change proposals.
 * Evidence images are compressed client-side (so users can pick any file size with
 * zero upload size limit) and kept ONLY ephemerally inside pending proposals without
 * touching the site's R2 bucket unless the admin explicitly chooses to save them.
 */

import type {
  PowerConsensusFeatTag,
  PowerConsensusSagaId,
  PowerConsensusTierId,
  PowerGapConfidence,
  PowerGapDirection,
  PwsSpeedTier,
} from "@/lib/power-consensus-shared";

export interface PwsProposalImage {
  id: string;
  name: string;
  /** Ephemeral WebP data URL — purged when the proposal is resolved unless saved to R2 by admin */
  dataUrl: string;
  width: number;
  height: number;
  /** Populated ONLY if admin explicitly clicks "Enregistrer sur le site" */
  savedSiteUrl?: string;
}

export interface PwsProposedChanges {
  targetScope: "general" | "saga";
  proposedRank?: number;
  tiedWithPrev?: boolean;
  sagaId?: PowerConsensusSagaId;
  name?: string;
  formLabel?: string;
  tierId?: PowerConsensusTierId;
  speedTier?: PwsSpeedTier;
  officialPowerNote?: string;
  gapOverNext?: number;
  gapTargetId?: string;
  gapDirection?: PowerGapDirection;
  gapConfidence?: PowerGapConfidence;
  gapNote?: string;
  justification?: string;
  source?: string;
  feats?: PowerConsensusFeatTag[];
}

export interface PwsChangeProposal {
  id: string;
  entryId: string;
  entryName: string;
  entryCurrentRank: number;
  entryCurrentSagaId: PowerConsensusSagaId;
  authorName: string;
  authorUserId?: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  /** Private justification visible ONLY to admin */
  privateArgument: string;
  /** Proposed changes to the character's scale/rank/metadata */
  changes: PwsProposedChanges;
  /** Ephemeral evidence images — NOT saved to R2 unless admin explicitly approves saving them */
  evidenceImages: PwsProposalImage[];
  reviewedAt?: string;
  adminNote?: string;
}

/**
 * Transcodes ANY user-selected image file (regardless of original resolution or file size)
 * into a crisp, readable WebP preview on the client so there is never an upload size error.
 */
export async function transcodeEvidenceImageClient(file: File): Promise<PwsProposalImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image illisible"));
      el.src = objectUrl;
    });

    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponible");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL("image/webp", 0.8);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    }

    return {
      id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name.slice(0, 100),
      dataUrl,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Converts an ephemeral data URL back to a File when admin explicitly saves it to R2 */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header?.match(/data:([^;]+);/);
  const mime = mimeMatch?.[1] || "image/webp";
  const bin = atob(base64 ?? "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = mime.includes("png") ? "png" : mime.includes("jpeg") ? "jpg" : "webp";
  const cleanName = `${filename.replace(/\.[^.]+$/, "") || "preuve"}.${ext}`;
  return new File([bytes], cleanName, { type: mime, lastModified: Date.now() });
}
