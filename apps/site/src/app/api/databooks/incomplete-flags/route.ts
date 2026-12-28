/**
 * API Databooks — signalement individuel des planches incomplètes.
 *
 *   GET    /api/databooks/incomplete-flags[?bookId=N]   (admin ou jeton)
 *   POST   /api/databooks/incomplete-flags              (admin ou jeton)
 *   DELETE /api/databooks/incomplete-flags              (admin ou jeton)
 *
 * Stocke directement `incomplete`, `incomplete_reason`, `incomplete_by` et
 * `incomplete_at` sur la planche ciblée dans `bot.db_databooks.pages` (aucune
 * migration nécessaire, support des JSONB encodés en chaîne). Ne touche jamais
 * `text`, `text_fr` ni `image`.
 */
import { sql } from "drizzle-orm";
import { adminUserOrToken } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { parseDatabookId } from "@/lib/databooks-rules";
import { revalidateWikiEntity } from "@/lib/wiki-revalidate";

export const dynamic = "force-dynamic";

function forbidden() {
  return Response.json({ error: "Accès réservé aux administrateurs." }, { status: 403 });
}

interface FlagItem {
  bookId: number;
  bookTitle: string;
  pageNumber: number;
  image: string | null;
  reason: string;
  flaggedBy: string;
  flaggedAt: number | null;
  textLength: number;
  href: string;
}

const PAGES_JSONB_SQL = sql`CASE
  WHEN jsonb_typeof(d.pages) = 'array' THEN d.pages
  WHEN jsonb_typeof(d.pages) = 'string' AND left(d.pages #>> '{}', 1) = '[' THEN (d.pages #>> '{}')::jsonb
  ELSE '[]'::jsonb
END`;

export async function GET(req: Request) {
  const { allowed } = await adminUserOrToken(req);
  if (!allowed) return forbidden();

  const { searchParams } = new URL(req.url);
  const rawBookId = searchParams.get("bookId");
  const filterBookId = rawBookId ? parseDatabookId(rawBookId) : null;

  const rows = (await db.execute(sql`
    SELECT
      d.id::int AS book_id,
      d.title AS book_title,
      coalesce((elem ->> 'number')::int, ord::int) AS page_number,
      nullif(btrim(elem ->> 'image'), '') AS image,
      coalesce(nullif(btrim(elem ->> 'incomplete_reason'), ''), 'incomplete') AS reason,
      coalesce(nullif(btrim(elem ->> 'incomplete_by'), ''), 'admin') AS flagged_by,
      (elem ->> 'incomplete_at')::bigint AS flagged_at,
      length(coalesce(
        CASE WHEN jsonb_typeof(elem -> 'text') = 'object' THEN elem -> 'text' ->> 'markdown' ELSE elem ->> 'text' END,
        ''
      ))::int AS text_length,
      clock_timestamp() AS _fresh
    FROM bot.db_databooks d,
      jsonb_array_elements(${PAGES_JSONB_SQL}) WITH ORDINALITY AS t(elem, ord)
    WHERE coalesce(elem ->> 'incomplete', 'false') = 'true'
      AND (${filterBookId === null}::boolean OR d.id = ${filterBookId ?? 0}::bigint)
    ORDER BY (elem ->> 'incomplete_at')::bigint DESC NULLS LAST, d.id ASC, coalesce((elem ->> 'number')::int, ord::int) ASC
    LIMIT 1000
  `)) as unknown as Array<{
    book_id: number;
    book_title: string;
    page_number: number;
    image: string | null;
    reason: string;
    flagged_by: string;
    flagged_at: string | number | null;
    text_length: number;
  }>;

  const items: FlagItem[] = rows.map((r) => ({
    bookId: Number(r.book_id),
    bookTitle: r.book_title,
    pageNumber: Number(r.page_number),
    image: r.image,
    reason: r.reason,
    flaggedBy: r.flagged_by,
    flaggedAt: r.flagged_at == null ? null : Number(r.flagged_at),
    textLength: Number(r.text_length ?? 0),
    href: `/wiki/databooks/${r.book_id}?page=${r.page_number}`,
  }));

  return Response.json(
    {
      total: items.length,
      flaggedPages: filterBookId !== null ? items.map((i) => i.pageNumber) : undefined,
      items,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

interface FlagInput {
  bookId?: unknown;
  pageNumber?: unknown;
  reason?: unknown;
}

async function applyFlag(
  bookId: number,
  pageNumber: number,
  reason: string,
  by: string,
  flaggedAt: number,
): Promise<boolean> {
  const res = (await db.execute(sql`
    UPDATE bot.db_databooks d
    SET pages = coalesce((
      SELECT jsonb_agg(
        CASE
          WHEN coalesce((t.p ->> 'number')::int, t.ord::int) = ${pageNumber}::int
          THEN t.p || jsonb_build_object(
            'incomplete', true,
            'incomplete_reason', ${reason}::text,
            'incomplete_by', ${by}::text,
            'incomplete_at', ${flaggedAt}::bigint
          )
          ELSE t.p
        END ORDER BY t.ord)
      FROM jsonb_array_elements(${PAGES_JSONB_SQL}) WITH ORDINALITY AS t(p, ord)
    ), '[]'::jsonb)
    WHERE d.id = ${bookId}::bigint
    RETURNING d.id
  `)) as unknown as Array<{ id: unknown }>;
  return res.length > 0;
}

async function clearFlag(bookId: number, pageNumber: number): Promise<boolean> {
  const res = (await db.execute(sql`
    UPDATE bot.db_databooks d
    SET pages = coalesce((
      SELECT jsonb_agg(
        CASE
          WHEN coalesce((t.p ->> 'number')::int, t.ord::int) = ${pageNumber}::int
          THEN t.p - 'incomplete' - 'incomplete_reason' - 'incomplete_by' - 'incomplete_at'
          ELSE t.p
        END ORDER BY t.ord)
      FROM jsonb_array_elements(${PAGES_JSONB_SQL}) WITH ORDINALITY AS t(p, ord)
    ), '[]'::jsonb)
    WHERE d.id = ${bookId}::bigint
    RETURNING d.id
  `)) as unknown as Array<{ id: unknown }>;
  return res.length > 0;
}

export async function POST(req: Request) {
  const { allowed, me } = await adminUserOrToken(req);
  if (!allowed) return forbidden();

  let body: { bookId?: unknown; pageNumber?: unknown; reason?: unknown; by?: unknown; items?: FlagInput[] };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const actor =
    (typeof body.by === "string" && body.by.trim().slice(0, 64)) ||
    me?.user?.username ||
    me?.discordId ||
    "admin";
  const now = Date.now();

  const inputs: FlagInput[] = Array.isArray(body.items) && body.items.length > 0
    ? body.items.slice(0, 200)
    : [{ bookId: body.bookId, pageNumber: body.pageNumber, reason: body.reason }];

  let flagged = 0;
  let ignored = 0;
  const touchedBooks = new Set<number>();

  // Group by bookId to minimize SQL round trips during batch audits
  const byBook = new Map<number, Array<{ pageNumber: number; reason: string }>>();
  for (const inp of inputs) {
    const bookId = parseDatabookId(String(inp?.bookId ?? ""));
    const pageNumber = Number(inp?.pageNumber);
    if (bookId === null || !Number.isSafeInteger(pageNumber) || pageNumber <= 0) {
      ignored++;
      continue;
    }
    const reason =
      typeof inp?.reason === "string" && inp.reason.trim()
        ? inp.reason.trim().slice(0, 120)
        : "manual";
    const list = byBook.get(bookId) ?? [];
    list.push({ pageNumber, reason });
    byBook.set(bookId, list);
  }

  for (const [bookId, entries] of byBook) {
    if (entries.length === 1) {
      const ok = await applyFlag(bookId, entries[0]!.pageNumber, entries[0]!.reason, actor, now);
      if (ok) {
        flagged++;
        touchedBooks.add(bookId);
      } else {
        ignored++;
      }
      continue;
    }
    const map = Object.fromEntries(entries.map((e) => [String(e.pageNumber), e.reason]));
    const res = (await db.execute(sql`
      UPDATE bot.db_databooks d
      SET pages = coalesce((
        SELECT jsonb_agg(
          CASE
            WHEN m.reason IS NULL THEN t.p
            ELSE t.p || jsonb_build_object(
              'incomplete', true,
              'incomplete_reason', m.reason,
              'incomplete_by', ${actor}::text,
              'incomplete_at', ${now}::bigint
            )
          END ORDER BY t.ord)
        FROM jsonb_array_elements(${PAGES_JSONB_SQL}) WITH ORDINALITY AS t(p, ord)
        LEFT JOIN LATERAL (
          SELECT ${JSON.stringify(map)}::jsonb ->> coalesce(t.p ->> 'number', t.ord::text) AS reason
        ) m ON true
      ), '[]'::jsonb)
      WHERE d.id = ${bookId}::bigint
      RETURNING d.id
    `)) as unknown as Array<{ id: unknown }>;
    if (res.length > 0) {
      flagged += entries.length;
      touchedBooks.add(bookId);
    } else {
      ignored += entries.length;
    }
  }

  for (const id of touchedBooks) revalidateWikiEntity("db_databooks", { id });

  return Response.json(
    { ok: true, flagged, ignored, books: touchedBooks.size },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function DELETE(req: Request) {
  const { allowed } = await adminUserOrToken(req);
  if (!allowed) return forbidden();

  const { searchParams } = new URL(req.url);
  let bookId = parseDatabookId(searchParams.get("bookId") ?? "");
  let pageNumber = Number(searchParams.get("pageNumber"));

  if (bookId === null || !Number.isSafeInteger(pageNumber) || pageNumber <= 0) {
    try {
      const body = (await req.json()) as { bookId?: unknown; pageNumber?: unknown };
      bookId = parseDatabookId(String(body?.bookId ?? ""));
      pageNumber = Number(body?.pageNumber);
    } catch {}
  }

  if (bookId === null || !Number.isSafeInteger(pageNumber) || pageNumber <= 0) {
    return Response.json({ error: "`bookId` et `pageNumber` requis." }, { status: 400 });
  }

  const ok = await clearFlag(bookId, pageNumber);
  if (!ok) return Response.json({ error: "Fiche introuvable." }, { status: 404 });

  revalidateWikiEntity("db_databooks", { id: bookId });

  return Response.json(
    { ok: true, bookId, pageNumber, cleared: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
