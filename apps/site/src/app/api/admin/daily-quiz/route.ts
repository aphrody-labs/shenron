// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { isAdminOrToken } from "@/lib/admin-guard";
import { DEFAULT_DAILY_QUIZ_BANK } from "@/data/home-daily-quiz";
import { readDailyQuizBank, resetDailyQuizBank, writeDailyQuizBank } from "@/lib/daily-quiz-db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const questions = await readDailyQuizBank();
  return NextResponse.json(
    { ok: true, questions, defaultCount: DEFAULT_DAILY_QUIZ_BANK.length },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { questions?: unknown[] };
  if (!Array.isArray(body.questions)) {
    return NextResponse.json({ ok: false, error: "Liste de questions invalide." }, { status: 400 });
  }
  const saved = await writeDailyQuizBank(body.questions);
  return NextResponse.json({ ok: true, questions: saved }, { status: 200 });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action === "reset") {
    const saved = await resetDailyQuizBank();
    return NextResponse.json({ ok: true, questions: saved }, { status: 200 });
  }
  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
