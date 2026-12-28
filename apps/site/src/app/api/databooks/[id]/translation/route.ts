/**
 * API Databooks — dépôt des traductions françaises (`text_fr`).
 *
 *   POST /api/databooks/:id/translation   (jeton porteur requis)
 *
 * Corps :
 *   {
 *     "pages": [{ "number": 1, "textFr": "…" }],
 *     "by": "aphrody-gemma4-12b"            // facultatif
 *   }
 *
 * Fusion atomique en SQL : ne touche que `text_fr`, `text_fr_by` et `text_fr_at`
 * sur les planches citées (jamais `text` ni `image` ni `verifiee`), en déballant
 * les tableaux `pages` encodés en chaîne JSONB. `textFr: null` retire les trois
 * clés ; une chaîne vide est ignorée pour éviter d'effacer une traduction valide.
 */
import { sql } from "drizzle-orm";
import { hasValidApiToken } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { getDatabook } from "@/lib/databooks";
import { parseDatabookId } from "@/lib/databooks-rules";
import { indexDatabook } from "@/lib/databooks-redis";
import { revalidateWikiEntity } from "@/lib/wiki-revalidate";
import { databooksFreeze } from "@/lib/databooks-freeze";

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

const TEXT_MAX = 40_000;
const PAGES_MAX = 2_000;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

interface TranslationBody {
  pages?: { number?: unknown; textFr?: unknown }[];
  by?: unknown;
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const freeze = databooksFreeze();
  if (freeze) {
    return Response.json(
      { error: "Écritures databooks gelées.", reason: freeze.reason },
      { status: 423, headers: CORS },
    );
  }
  if (!hasValidApiToken(req)) {
    return Response.json(
      { error: "Jeton porteur requis." },
      { status: 401, headers: { ...CORS, "WWW-Authenticate": "Bearer" } },
    );
  }
  const id = parseDatabookId((await ctx.params).id);
  if (id === null) {
    return Response.json({ error: "Fiche introuvable." }, { status: 404, headers: CORS });
  }

  let body: TranslationBody;
  try {
    body = (await req.json()) as TranslationBody;
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400, headers: CORS });
  }

  const entries = Array.isArray(body.pages) ? body.pages : [];
  if (entries.length === 0) {
    return Response.json(
      { error: "Rien à déposer : fournir `pages`." },
      { status: 400, headers: CORS },
    );
  }
  if (entries.length > PAGES_MAX) {
    return Response.json(
      { error: `Trop de pages en un appel (max ${PAGES_MAX}).` },
      { status: 413, headers: CORS },
    );
  }

  const author =
    typeof body.by === "string" && body.by.trim()
      ? body.by.trim().slice(0, 80)
      : "aphrody-gemma4-12b";

  const before = await getDatabook(id);
  if (!before) {
    return Response.json({ error: "Fiche introuvable." }, { status: 404, headers: CORS });
  }

  const translations = new Map<number, string | null>();
  let ignored = 0;
  for (const entry of entries) {
    const n = Number(entry?.number);
    if (!Number.isSafeInteger(n) || n <= 0) {
      ignored++;
      continue;
    }
    if (entry?.textFr === null) {
      translations.set(n, null);
      continue;
    }
    const text = typeof entry?.textFr === "string" ? entry.textFr.trim() : "";
    if (!text) {
      ignored++;
      continue;
    }
    translations.set(n, text.slice(0, TEXT_MAX));
  }

  if (translations.size === 0) {
    return Response.json(
      {
        id,
        deposited: 0,
        ignored,
        unknownPages: 0,
        totalPages: before.pages.length,
        translatedPages: 0,
      },
      { headers: CORS },
    );
  }

  const known = new Set(before.pages.map((p) => p.number));
  let unknownPages = 0;
  for (const n of translations.keys()) {
    if (!known.has(n)) unknownPages++;
  }

  const table = Object.fromEntries([...translations].map(([n, t]) => [String(n), t]));
  const updatedAt = Date.now();

  const updatedRows = (await db.execute(sql`
    UPDATE bot.db_databooks d
    SET pages = coalesce((
      SELECT jsonb_agg(
        CASE
          WHEN m.v IS NULL THEN t.p
          WHEN jsonb_typeof(m.v) = 'null' THEN t.p - 'text_fr' - 'text_fr_by' - 'text_fr_at'
          ELSE t.p || jsonb_build_object(
            'text_fr', m.v,
            'text_fr_by', ${author}::text,
            'text_fr_at', ${updatedAt}::bigint
          )
        END ORDER BY t.ord)
      FROM jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(d.pages) = 'array' THEN d.pages
          WHEN jsonb_typeof(d.pages) = 'string' AND left(d.pages #>> '{}', 1) = '[' THEN (d.pages #>> '{}')::jsonb
          ELSE '[]'::jsonb
        END
      ) WITH ORDINALITY AS t(p, ord)
      LEFT JOIN LATERAL (
        SELECT ${JSON.stringify(table)}::jsonb -> coalesce(t.p ->> 'number', t.ord::text) AS v
      ) m ON true
    ), '[]'::jsonb)
    WHERE d.id = ${id}
    RETURNING
      (
        SELECT count(*)::int
        FROM jsonb_array_elements(
          CASE
            WHEN jsonb_typeof(d.pages) = 'array' THEN d.pages
            WHEN jsonb_typeof(d.pages) = 'string' AND left(d.pages #>> '{}', 1) = '[' THEN (d.pages #>> '{}')::jsonb
            ELSE '[]'::jsonb
          END
        ) elem
        WHERE nullif(btrim(elem ->> 'text_fr'), '') IS NOT NULL
      ) AS translated_pages,
      (
        SELECT count(*)::int
        FROM jsonb_array_elements(
          CASE
            WHEN jsonb_typeof(d.pages) = 'array' THEN d.pages
            WHEN jsonb_typeof(d.pages) = 'string' AND left(d.pages #>> '{}', 1) = '[' THEN (d.pages #>> '{}')::jsonb
            ELSE '[]'::jsonb
          END
        ) elem
      ) AS total_pages
  `)) as unknown as Array<{ translated_pages: number; total_pages: number }>;

  const stats = updatedRows[0] ?? { translated_pages: 0, total_pages: before.pages.length };

  revalidateWikiEntity("db_databooks", { id });
  const after = await getDatabook(id);
  if (after) {
    await indexDatabook(after).catch((e) =>
      console.error("[api/databooks/translation] indexation Redis échouée:", e),
    );
  }

  return Response.json(
    {
      id,
      deposited: translations.size,
      ignored,
      unknownPages,
      totalPages: Number(stats.total_pages),
      translatedPages: Number(stats.translated_pages),
    },
    { headers: CORS },
  );
}
