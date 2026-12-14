// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { isAdminOrToken } from "@/lib/admin-guard";
import {
  QUIZ_SUBJECTS,
  readQuizAuditOverview,
  readQuizPlayerInspection,
  resetMemberQuizStats,
} from "@/lib/knowledge-quiz-db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const discordId = url.searchParams.get("discordId")?.trim();

  if (discordId) {
    const inspection = await readQuizPlayerInspection(discordId);
    if (!inspection) {
      return NextResponse.json({ ok: false, error: "Joueur introuvable." }, { status: 404 });
    }
    return NextResponse.json(
      { ok: true, inspection, subjects: QUIZ_SUBJECTS },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  }

  const summaryOnly = url.searchParams.get("summaryOnly") === "1";
  const overview = await readQuizAuditOverview(150);
  if (summaryOnly) {
    const flagged = overview.players
      .filter((p) => p.suspicion.level === "critical" || p.suspicion.level === "suspect")
      .slice(0, 5)
      .map((p) => ({
        discordId: p.discordId,
        username: p.username,
        score10: p.score10,
        level: p.suspicion.level,
        score: p.suspicion.score,
        reasons: p.suspicion.reasons,
      }));
    return NextResponse.json(
      { ok: true, summary: overview.summary, flagged },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  }

  return NextResponse.json(
    { ok: true, ...overview, subjects: QUIZ_SUBJECTS },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    action?: string;
    discordId?: string;
  } | null;

  if (body?.action === "reset_player" && typeof body.discordId === "string" && body.discordId.trim()) {
    const ok = await resetMemberQuizStats(body.discordId.trim());
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
