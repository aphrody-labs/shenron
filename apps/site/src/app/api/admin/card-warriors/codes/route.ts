// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  createPromoCodeAdmin,
  deletePromoCodeAdmin,
  listPromoCodesAdmin,
  togglePromoCodeAdmin,
  updatePromoCodeAdmin,
} from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

function parseOptionalInt(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const n = Math.trunc(Number(s));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(): Promise<Response> {
  await requireAdmin();
  const codes = await listPromoCodesAdmin();
  return NextResponse.json({ ok: true, codes }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  const body = (await req.json().catch(() => ({}))) as {
    code?: string;
    description?: string;
    rewardZeni?: number;
    rewardShards?: number;
    rewardPackId?: string | null;
    rewardPackQty?: number;
    rewardCardIds?: number[];
    maxUses?: number | string | null;
    maxUsesPerUser?: number | string | null;
    expiresAt?: string | null;
  };
  const res = await createPromoCodeAdmin({
    code: typeof body.code === "string" ? body.code : "",
    description: typeof body.description === "string" ? body.description : "",
    rewardZeni: Number(body.rewardZeni) || 0,
    rewardShards: Number(body.rewardShards) || 0,
    rewardPackId: typeof body.rewardPackId === "string" ? body.rewardPackId : null,
    rewardPackQty: Number(body.rewardPackQty) || 0,
    rewardCardIds: Array.isArray(body.rewardCardIds) ? body.rewardCardIds.map(Number) : [],
    maxUses: parseOptionalInt(body.maxUses),
    maxUsesPerUser: parseOptionalInt(body.maxUsesPerUser),
    expiresAt: typeof body.expiresAt === "string" && body.expiresAt.trim() ? body.expiresAt : null,
    createdBy: admin.user?.username ?? admin.discordId ?? admin.sessionUserId,
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}

export async function PUT(req: NextRequest): Promise<Response> {
  await requireAdmin();
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    code?: string;
    description?: string;
    rewardZeni?: number;
    rewardShards?: number;
    rewardPackId?: string | null;
    rewardPackQty?: number;
    rewardCardIds?: number[];
    maxUses?: number | string | null;
    maxUsesPerUser?: number | string | null;
    expiresAt?: string | null;
    active?: boolean;
  };
  if (!body.id) {
    return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
  }
  const res = await updatePromoCodeAdmin({
    id: body.id,
    code: typeof body.code === "string" ? body.code : undefined,
    description: typeof body.description === "string" ? body.description : "",
    rewardZeni: Number(body.rewardZeni) || 0,
    rewardShards: Number(body.rewardShards) || 0,
    rewardPackId: typeof body.rewardPackId === "string" ? body.rewardPackId : null,
    rewardPackQty: Number(body.rewardPackQty) || 0,
    rewardCardIds: Array.isArray(body.rewardCardIds) ? body.rewardCardIds.map(Number) : [],
    maxUses: parseOptionalInt(body.maxUses),
    maxUsesPerUser: parseOptionalInt(body.maxUsesPerUser),
    expiresAt: typeof body.expiresAt === "string" && body.expiresAt.trim() ? body.expiresAt : null,
    active: typeof body.active === "boolean" ? body.active : undefined,
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}

export async function PATCH(req: NextRequest): Promise<Response> {
  await requireAdmin();
  const body = (await req.json().catch(() => ({}))) as { id?: string; active?: boolean };
  if (!body.id || typeof body.active !== "boolean") {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const ok = await togglePromoCodeAdmin(body.id, body.active);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}

export async function DELETE(req: NextRequest): Promise<Response> {
  await requireAdmin();
  const id = new URL(req.url).searchParams.get("id")?.trim() ?? "";
  if (!id) return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
  const ok = await deletePromoCodeAdmin(id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
