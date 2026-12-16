// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isAdminOrToken } from "@/lib/admin-guard";
import { getSessionUser } from "@/lib/session";
import {
  normalizePwsTierCode,
  VALID_FEAT_TAGS,
  VALID_GAP_CONFIDENCE_LEVELS,
  type PowerConsensusFeatTag,
  type PowerConsensusSagaId,
  type PowerGapConfidence,
  type PwsSpeedTier,
} from "@/lib/power-consensus-shared";
import type {
  PwsChangeProposal,
  PwsProposalImage,
  PwsProposedChanges,
} from "@/lib/pws-proposals-types";

export const dynamic = "force-dynamic";

const PROPOSALS_IDENTITY = "site:pws-proposals-v1";
const MAX_STORED_PROPOSALS = 120;

const VALID_SAGAS = new Set<string>([
  "sdbh-xenoverse",
  "black-frieza-super-hero",
  "granola",
  "broly-dbs",
  "moro",
  "tdp",
  "goku-black",
  "champa",
  "resurrection-f",
  "battle-of-gods",
  "dbgt",
  "daima",
  "majin-buu",
  "films-dbz",
  "cell",
  "namek",
  "saiyan",
  "db-classique",
  "hors-serie",
]);

interface StoredProposals {
  items: PwsChangeProposal[];
}

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows?: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

async function readProposals(): Promise<PwsChangeProposal[]> {
  try {
    const res = await db.execute(sql`
      SELECT prefs
      FROM public.user_preferences
      WHERE identity = ${PROPOSALS_IDENTITY}
      LIMIT 1
    `);
    const rows = toRows<{ prefs?: unknown }>(res);
    const prefs = rows[0]?.prefs as StoredProposals | undefined;
    if (prefs && Array.isArray(prefs.items)) return prefs.items;
    return [];
  } catch {
    return [];
  }
}

async function writeProposals(items: PwsChangeProposal[]): Promise<void> {
  const json = JSON.stringify({ items: items.slice(0, MAX_STORED_PROPOSALS) });
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${PROPOSALS_IDENTITY}, ${PROPOSALS_IDENTITY}, NULL, ${json}::jsonb, 1, NOW())
    ON CONFLICT (identity)
    DO UPDATE SET
      prefs = EXCLUDED.prefs,
      "eventCount" = COALESCE(public.user_preferences."eventCount", 0) + 1,
      "updatedAt" = NOW()
  `);
}

/**
 * GET /api/pws/proposals — STRICTLY ADMIN ONLY.
 * Private justifications and ephemeral argument images are never visible to anyone else.
 */
export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const items = await readProposals();
  const pendingCount = items.filter((i) => i.status === "pending").length;
  return NextResponse.json(
    { ok: true, items, pendingCount },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

/**
 * POST /api/pws/proposals — Public submission of a scale/position/info contribution.
 * Stores private justification and ephemeral evidence previews without writing to R2.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    entryId?: string;
    entryName?: string;
    entryCurrentRank?: number;
    entryCurrentSagaId?: string;
    authorName?: string;
    privateArgument?: string;
    changes?: PwsProposedChanges;
    evidenceImages?: PwsProposalImage[];
  } | null;

  if (!body || typeof body.entryId !== "string" || !body.entryId.trim()) {
    return NextResponse.json({ ok: false, error: "Personnage ciblé manquant." }, { status: 400 });
  }
  const privateArgument =
    typeof body.privateArgument === "string" ? body.privateArgument.trim() : "";
  if (privateArgument.length < 10) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Merci d'écrire une justification détaillée (au moins 10 caractères) pour l'administrateur.",
      },
      { status: 400 },
    );
  }

  const session = await getSessionUser().catch(() => null);
  const authorName =
    session?.user?.username ||
    (typeof body.authorName === "string" && body.authorName.trim()
      ? body.authorName.trim().slice(0, 60)
      : "Contributeur anonyme");

  const rawChanges = body.changes ?? { targetScope: "general" };
  const cleanChanges: PwsProposedChanges = {
    targetScope: rawChanges.targetScope === "saga" ? "saga" : "general",
  };
  if (
    typeof rawChanges.proposedRank === "number" &&
    Number.isFinite(rawChanges.proposedRank) &&
    rawChanges.proposedRank >= 1
  ) {
    cleanChanges.proposedRank = Math.round(rawChanges.proposedRank);
  }
  if (typeof rawChanges.tiedWithPrev === "boolean")
    cleanChanges.tiedWithPrev = rawChanges.tiedWithPrev;
  if (typeof rawChanges.sagaId === "string" && VALID_SAGAS.has(rawChanges.sagaId)) {
    cleanChanges.sagaId = rawChanges.sagaId as PowerConsensusSagaId;
  }
  if (typeof rawChanges.name === "string" && rawChanges.name.trim()) {
    cleanChanges.name = rawChanges.name.trim().slice(0, 120);
  }
  if (typeof rawChanges.formLabel === "string" && rawChanges.formLabel.trim()) {
    cleanChanges.formLabel = rawChanges.formLabel.trim().slice(0, 160);
  }
  const normTier = normalizePwsTierCode(rawChanges.tierId);
  if (normTier) cleanChanges.tierId = normTier;
  if (typeof rawChanges.speedTier === "string" && rawChanges.speedTier.trim()) {
    cleanChanges.speedTier = rawChanges.speedTier.trim().slice(0, 40) as PwsSpeedTier;
  }
  if (typeof rawChanges.officialPowerNote === "string") {
    cleanChanges.officialPowerNote = rawChanges.officialPowerNote.trim().slice(0, 100);
  }
  if (
    typeof rawChanges.gapOverNext === "number" &&
    Number.isFinite(rawChanges.gapOverNext) &&
    rawChanges.gapOverNext >= 1
  ) {
    cleanChanges.gapOverNext = Math.min(1e9, Math.round(rawChanges.gapOverNext * 1000) / 1000);
  }
  if (
    typeof rawChanges.gapTargetId === "string" &&
    rawChanges.gapTargetId.trim() &&
    rawChanges.gapTargetId.trim() !== body.entryId.trim()
  ) {
    cleanChanges.gapTargetId = rawChanges.gapTargetId.trim().slice(0, 120);
  }
  if (rawChanges.gapDirection === "stronger" || rawChanges.gapDirection === "weaker") {
    cleanChanges.gapDirection = rawChanges.gapDirection;
  }
  if (
    typeof rawChanges.gapConfidence === "string" &&
    VALID_GAP_CONFIDENCE_LEVELS.has(rawChanges.gapConfidence as PowerGapConfidence)
  ) {
    cleanChanges.gapConfidence = rawChanges.gapConfidence as PowerGapConfidence;
  }
  if (typeof rawChanges.gapNote === "string" && rawChanges.gapNote.trim()) {
    cleanChanges.gapNote = rawChanges.gapNote.trim().slice(0, 160);
  }
  if (typeof rawChanges.justification === "string" && rawChanges.justification.trim()) {
    cleanChanges.justification = rawChanges.justification.trim().slice(0, 500);
  }
  if (typeof rawChanges.source === "string" && rawChanges.source.trim()) {
    cleanChanges.source = rawChanges.source.trim().slice(0, 180);
  }
  if (Array.isArray(rawChanges.feats)) {
    cleanChanges.feats = rawChanges.feats
      .filter((f): f is PowerConsensusFeatTag => VALID_FEAT_TAGS.has(f))
      .slice(0, 40);
  }

  const cleanImages: PwsProposalImage[] = [];
  if (Array.isArray(body.evidenceImages)) {
    for (const img of body.evidenceImages) {
      if (!img || typeof img !== "object") continue;
      if (typeof img.dataUrl !== "string" || !img.dataUrl.startsWith("data:image/")) continue;
      cleanImages.push({
        id:
          typeof img.id === "string" && img.id.trim()
            ? img.id.trim().slice(0, 60)
            : `ev-${cleanImages.length}`,
        name: typeof img.name === "string" ? img.name.trim().slice(0, 100) : "preuve.webp",
        dataUrl: img.dataUrl,
        width: Number.isFinite(img.width) ? img.width : 0,
        height: Number.isFinite(img.height) ? img.height : 0,
      });
    }
  }

  const proposal: PwsChangeProposal = {
    id: `prop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    entryId: body.entryId.trim().slice(0, 100),
    entryName: (typeof body.entryName === "string" ? body.entryName.trim() : body.entryId).slice(
      0,
      120,
    ),
    entryCurrentRank: Number.isFinite(body.entryCurrentRank) ? Number(body.entryCurrentRank) : 0,
    entryCurrentSagaId:
      typeof body.entryCurrentSagaId === "string" && VALID_SAGAS.has(body.entryCurrentSagaId)
        ? (body.entryCurrentSagaId as PowerConsensusSagaId)
        : "majin-buu",
    authorName,
    authorUserId: session?.user?.id ? String(session.user.id) : undefined,
    createdAt: new Date().toISOString(),
    status: "pending",
    privateArgument: privateArgument.slice(0, 3000),
    changes: cleanChanges,
    evidenceImages: cleanImages,
  };

  try {
    const existing = await readProposals();
    await writeProposals([proposal, ...existing]);
    return NextResponse.json(
      { ok: true, id: proposal.id },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/pws/proposals] save failed:", err);
    return NextResponse.json(
      { ok: false, error: "Impossible d'enregistrer ta proposition pour le moment." },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/pws/proposals — STRICTLY ADMIN ONLY.
 * Approve / Reject a proposal (automatically purges ephemeral evidence images unless
 * admin explicitly saved them to R2!), or mark an image as savedSiteUrl.
 */
export async function PATCH(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    id?: string;
    action?: "approve" | "reject" | "delete" | "save_image_ref";
    adminNote?: string;
    imageId?: string;
    savedSiteUrl?: string;
  } | null;

  if (!body?.id || !body?.action) {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }

  const existing = await readProposals();
  let updated: PwsChangeProposal[];

  if (body.action === "delete") {
    updated = existing.filter((p) => p.id !== body.id);
  } else if (body.action === "save_image_ref" && body.imageId && body.savedSiteUrl) {
    updated = existing.map((p) =>
      p.id !== body.id
        ? p
        : {
            ...p,
            evidenceImages: p.evidenceImages.map((img) =>
              img.id === body.imageId ? { ...img, savedSiteUrl: body.savedSiteUrl } : img,
            ),
          },
    );
  } else if (body.action === "approve" || body.action === "reject") {
    updated = existing.map((p) =>
      p.id !== body.id
        ? p
        : {
            ...p,
            status: body.action === "approve" ? "approved" : "rejected",
            reviewedAt: new Date().toISOString(),
            adminNote: body.adminNote?.trim().slice(0, 300) || undefined,
            // Automatically purge ephemeral image blobs on close so storage NEVER bloats;
            // keep only images the admin explicitly chose to save on the site!
            evidenceImages: p.evidenceImages
              .filter((img) => Boolean(img.savedSiteUrl))
              .map((img) => ({ ...img, dataUrl: img.savedSiteUrl! })),
          },
    );
  } else {
    return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
  }

  await writeProposals(updated);
  return NextResponse.json(
    {
      ok: true,
      items: updated,
      pendingCount: updated.filter((i) => i.status === "pending").length,
    },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
