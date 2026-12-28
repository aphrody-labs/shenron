/**
 * API Manga — dépôt sécurisé de transcriptions OCR dans `bot.db_manga_pages`.
 *
 *   POST /api/manga/ocr   (jeton porteur requis)
 *
 * Corps :
 *   {
 *     "replace": false,   // défaut : false (protège les textes existants)
 *     "pages": [{
 *       "series": "DB",
 *       "tome": "vol1",
 *       "planche": 1,
 *       "text": "…",
 *       "lines": ["…"],   // facultatif
 *       "lang": "ja",     // facultatif
 *       "hasJa": true     // facultatif
 *     }]
 *   }
 *
 * `bot.db_manga_pages.id` n'a pas de séquence par défaut : les insertions
 * allouent `max(id) + 1` sous verrou transactionnel, avec une clé unique
 * `(series, tome, planche)`.
 */
import { sql } from "drizzle-orm";
import { hasValidApiToken } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { CORS_MANGA } from "@/lib/manga-cors";

export const dynamic = "force-dynamic";

const PAGES_MAX = 500;
const TEXT_MAX = 40_000;
const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff]/;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_MANGA });
}

interface MangaOcrInput {
  series?: unknown;
  tome?: unknown;
  planche?: unknown;
  text?: unknown;
  lines?: unknown;
  lang?: unknown;
  hasJa?: unknown;
}

interface NormalizedMangaOcr {
  series: string;
  tome: string;
  planche: number;
  text: string;
  lines: string[];
  lang: string;
  hasJa: number;
}

export async function POST(req: Request) {
  if (!hasValidApiToken(req)) {
    return Response.json(
      { error: "Jeton porteur requis." },
      { status: 401, headers: { ...CORS_MANGA, "WWW-Authenticate": "Bearer" } },
    );
  }

  let body: { replace?: unknown; pages?: MangaOcrInput[] };
  try {
    body = (await req.json()) as { replace?: unknown; pages?: MangaOcrInput[] };
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400, headers: CORS_MANGA });
  }

  const rawPages = Array.isArray(body.pages) ? body.pages : [];
  if (rawPages.length === 0) {
    return Response.json(
      { error: "Rien à déposer : fournir `pages`." },
      { status: 400, headers: CORS_MANGA },
    );
  }
  if (rawPages.length > PAGES_MAX) {
    return Response.json(
      { error: `Trop de pages en un appel (max ${PAGES_MAX}).` },
      { status: 413, headers: CORS_MANGA },
    );
  }

  const replace = body.replace === true;
  const dedup = new Map<string, NormalizedMangaOcr>();
  let ignored = 0;

  for (const raw of rawPages) {
    const series = typeof raw?.series === "string" ? raw.series.trim().slice(0, 64) : "";
    const tome = typeof raw?.tome === "string" ? raw.tome.trim().slice(0, 64) : "";
    const planche = Number(raw?.planche);
    const text = typeof raw?.text === "string" ? raw.text.trim().slice(0, TEXT_MAX) : "";
    if (!series || !tome || !Number.isSafeInteger(planche) || planche <= 0 || !text) {
      ignored++;
      continue;
    }
    const lines = Array.isArray(raw?.lines)
      ? raw.lines
          .filter((l): l is string => typeof l === "string")
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 500)
      : text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 500);
    const hasJa =
      typeof raw?.hasJa === "boolean"
        ? raw.hasJa
          ? 1
          : 0
        : CJK_RE.test(text)
          ? 1
          : 0;
    const lang =
      typeof raw?.lang === "string" && raw.lang.trim()
        ? raw.lang.trim().slice(0, 16)
        : hasJa
          ? "ja"
          : "fr";
    dedup.set(`${series}\0${tome}\0${planche}`, {
      series,
      tome,
      planche,
      text,
      lines,
      lang,
      hasJa,
    });
  }

  const items = [...dedup.values()];
  if (items.length === 0) {
    return Response.json(
      { inserted: 0, updated: 0, unchanged: 0, skippedExisting: 0, ignored },
      { headers: CORS_MANGA },
    );
  }

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;
  let skippedExisting = 0;

  await db.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE bot.db_manga_pages IN SHARE ROW EXCLUSIVE MODE`);
    const maxRows = (await tx.execute(sql`
      SELECT coalesce(max(id), 0)::bigint AS max_id FROM bot.db_manga_pages
    `)) as unknown as Array<{ max_id: string | number }>;
    let nextId = Number(maxRows[0]?.max_id ?? 0);

    for (const item of items) {
      const existingRows = (await tx.execute(sql`
        SELECT id::bigint AS id, text, clock_timestamp() AS _fresh
        FROM bot.db_manga_pages
        WHERE series = ${item.series}
          AND tome = ${item.tome}
          AND planche = ${item.planche}
        LIMIT 1
      `)) as unknown as Array<{ id: string | number; text: string | null }>;

      const existing = existingRows[0];
      const existingText = existing?.text?.trim() ?? "";

      if (existing && existingText === item.text) {
        unchanged++;
        continue;
      }
      if (existing && existingText.length > 0 && !replace) {
        skippedExisting++;
        continue;
      }

      const linesJson = JSON.stringify(item.lines);
      if (existing) {
        await tx.execute(sql`
          UPDATE bot.db_manga_pages
          SET lines = ${linesJson}::text,
              text = ${item.text}::text,
              lang = ${item.lang}::text,
              has_ja = ${item.hasJa}::bigint,
              line_count = ${item.lines.length}::bigint,
              char_count = ${item.text.length}::bigint
          WHERE id = ${Number(existing.id)}::bigint
        `);
        updated++;
      } else {
        const rowId = ++nextId;
        await tx.execute(sql`
          INSERT INTO bot.db_manga_pages
            (id, series, tome, planche, lines, text, lang, has_ja, line_count, char_count)
          VALUES (
            ${rowId}::bigint,
            ${item.series}::text,
            ${item.tome}::text,
            ${item.planche}::bigint,
            ${linesJson}::text,
            ${item.text}::text,
            ${item.lang}::text,
            ${item.hasJa}::bigint,
            ${item.lines.length}::bigint,
            ${item.text.length}::bigint
          )
        `);
        inserted++;
      }
    }
  });

  return Response.json(
    { inserted, updated, unchanged, skippedExisting, ignored },
    { headers: CORS_MANGA },
  );
}
