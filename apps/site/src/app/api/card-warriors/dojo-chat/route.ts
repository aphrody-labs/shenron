// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, ensureCardWarriorsSchema, rowsOf } from "@/lib/card-warriors/db-core";
import { getDojoStatus } from "@/lib/card-warriors/db-dojos";
import { sanitizeChatMessage } from "@/lib/card-warriors/pvp-guard";

export const dynamic = "force-dynamic";

let ready: Promise<void> | null = null;
async function ensureTable() {
  if (!ready) {
    ready = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.card_warriors_dojo_chat (
          id TEXT PRIMARY KEY,
          dojo_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          username TEXT NOT NULL,
          body TEXT NOT NULL,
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

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const status = await getDojoStatus(actor.userId, actor.discordId);
  if (!status.myDojoId) {
    return NextResponse.json({ ok: true, dojoId: null, messages: [] });
  }
  await ensureTable();
  const res = await db.execute(sql`
    SELECT id, username, body, created_at
    FROM public.card_warriors_dojo_chat
    WHERE dojo_id = ${status.myDojoId}
    ORDER BY created_at DESC
    LIMIT 40
  `);
  const messages = rowsOf<{
    id: string;
    username: string;
    body: string;
    created_at: string | Date;
  }>(res)
    .map((r) => ({
      id: r.id,
      username: r.username,
      body: r.body,
      createdAt: new Date(r.created_at).toISOString(),
    }))
    .toReversed();
  return NextResponse.json(
    { ok: true, dojoId: status.myDojoId, messages },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const status = await getDojoStatus(actor.userId, actor.discordId);
  if (!status.myDojoId) {
    return NextResponse.json({ ok: false, error: "no_dojo" }, { status: 400 });
  }
  const body = (await req.json().catch(() => ({}))) as { message?: string };
  const clean = sanitizeChatMessage(String(body.message ?? ""));
  if (!clean) return NextResponse.json({ ok: false, error: "empty_message" }, { status: 400 });
  await ensureTable();
  const id = crypto.randomUUID();
  await db.execute(sql`
    INSERT INTO public.card_warriors_dojo_chat (id, dojo_id, user_id, username, body)
    VALUES (${id}, ${status.myDojoId}, ${actor.userId}, ${actor.username}, ${clean})
  `);
  return NextResponse.json({ ok: true, id });
}
