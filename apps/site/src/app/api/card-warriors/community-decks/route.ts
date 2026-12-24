// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  num,
  parseJson,
  rowsOf,
} from "@/lib/card-warriors/db-core";
import { encodeDeckCode } from "@/lib/card-warriors/deck-extras";
import { TEAM_STYLE_PRESETS } from "@/lib/card-warriors/deck-strategy";

export const dynamic = "force-dynamic";

let ready: Promise<void> | null = null;
async function ensureTable() {
  if (!ready) {
    ready = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.card_warriors_public_decks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          author_name TEXT NOT NULL,
          title TEXT NOT NULL,
          style_id TEXT NOT NULL,
          main_cards JSONB NOT NULL,
          sp_cards JSONB NOT NULL,
          share_code TEXT NOT NULL,
          likes INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
}

export async function GET(req: NextRequest): Promise<Response> {
  await ensureTable();
  const styleFilter = req.nextUrl.searchParams.get("style")?.trim() || "";
  const res = styleFilter
    ? await db.execute(sql`
        SELECT id, author_name, title, style_id, main_cards, sp_cards, share_code, likes, created_at
        FROM public.card_warriors_public_decks
        WHERE style_id = ${styleFilter}
        ORDER BY likes DESC, created_at DESC
        LIMIT 30
      `)
    : await db.execute(sql`
        SELECT id, author_name, title, style_id, main_cards, sp_cards, share_code, likes, created_at
        FROM public.card_warriors_public_decks
        ORDER BY likes DESC, created_at DESC
        LIMIT 30
      `);
  const decks = rowsOf<{
    id: string;
    author_name: string;
    title: string;
    style_id: string;
    main_cards: unknown;
    sp_cards: unknown;
    share_code: string;
    likes: number;
    created_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    authorName: r.author_name,
    title: r.title,
    styleId: r.style_id,
    mainCards: parseJson<number[]>(r.main_cards, []),
    spCards: parseJson<number[]>(r.sp_cards, []),
    shareCode: r.share_code,
    likes: num(r.likes, 0),
    createdAt: new Date(r.created_at).toISOString(),
  }));
  return NextResponse.json({ ok: true, decks }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  await ensureMemberProfile(actor);
  await ensureTable();

  const body = (await req.json().catch(() => ({}))) as {
    action?: "publish" | "like";
    deckId?: string;
    title?: string;
    styleId?: string;
    mainCards?: number[];
    spCards?: number[];
  };

  if (body.action === "like") {
    const id = String(body.deckId ?? "").trim();
    if (!id) return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
    const lock = await db.execute(sql`
      INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id)
      VALUES (${`deck-like:${id}`}, ${actor.userId})
      ON CONFLICT (code_id, user_id) DO NOTHING
      RETURNING code_id
    `);
    if (rowsOf(lock).length === 0) {
      return NextResponse.json({ ok: false, error: "already_liked" }, { status: 409 });
    }
    await db.execute(sql`
      UPDATE public.card_warriors_public_decks SET likes = likes + 1 WHERE id = ${id}
    `);
    return NextResponse.json({ ok: true });
  }

  const mainCards = Array.isArray(body.mainCards) ? body.mainCards.slice(0, 25) : [];
  const spCards = Array.isArray(body.spCards) ? body.spCards.slice(0, 5) : [];
  if (mainCards.length !== 25) {
    return NextResponse.json({ ok: false, error: "deck_must_have_25" }, { status: 400 });
  }
  const title = String(body.title ?? "")
    .trim()
    .slice(0, 60);
  if (!title) return NextResponse.json({ ok: false, error: "missing_title" }, { status: 400 });
  const validStyle = TEAM_STYLE_PRESETS.some((s) => s.id === body.styleId)
    ? String(body.styleId)
    : "saiyan";
  const shareCode = encodeDeckCode({ mainCards, spCards, sleeve: "0000" });
  const id = crypto.randomUUID();

  await db.execute(sql`
    INSERT INTO public.card_warriors_public_decks (
      id, user_id, author_name, title, style_id, main_cards, sp_cards, share_code
    )
    VALUES (
      ${id}, ${actor.userId}, ${actor.username}, ${title}, ${validStyle},
      ${JSON.stringify(mainCards)}::jsonb, ${JSON.stringify(spCards)}::jsonb, ${shareCode}
    )
  `);
  return NextResponse.json({ ok: true, id, shareCode });
}
