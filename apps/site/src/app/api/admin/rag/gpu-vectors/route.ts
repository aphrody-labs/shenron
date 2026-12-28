/**
 * API Admin RAG — file de vectorisation GPU 768-dim (`shenron_compute.shenron_gpu_vectors`).
 *
 *   GET  /api/admin/rag/gpu-vectors?model=nomic-embed-text-v1.5&limit=32
 *   POST /api/admin/rag/gpu-vectors  { model, vectors: [{ documentId, embedding }] }
 *
 * Permet à un worker GPU distant (ex. APHRODY RTX 4070 `nomic-embed-text-v1.5`)
 * d'alimenter l'espace vectoriel 768-dim sans accès PostgreSQL direct.
 */
import { sql } from "drizzle-orm";
import { hasValidApiToken } from "@/lib/admin-guard";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const DEFAULT_MODEL = "nomic-embed-text-v1.5";
const EXPECTED_DIM = 768;
const MAX_BATCH = 64;

function unauthorized() {
  return Response.json(
    { error: "Jeton porteur requis." },
    { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
  );
}

export async function GET(req: Request) {
  if (!hasValidApiToken(req)) return unauthorized();

  const { searchParams } = new URL(req.url);
  const model = (searchParams.get("model") ?? DEFAULT_MODEL).trim().slice(0, 128) || DEFAULT_MODEL;
  const limit = Math.max(1, Math.min(MAX_BATCH, Number(searchParams.get("limit") ?? 32) || 32));
  const afterId = (searchParams.get("afterId") ?? "").trim();

  const countRows = (await db.execute(sql`
    SELECT
      (SELECT count(*)::int FROM shenron_compute.shenron_rag_documents WHERE corpus IN ('shenron', 'dragonball_shenron') AND coalesce(metadata->>'visible', 'true') <> 'false') AS total_docs,
      (SELECT count(*)::int FROM shenron_compute.shenron_gpu_vectors WHERE model = ${model}::text) AS indexed_docs,
      clock_timestamp() AS _fresh
  `)) as unknown as Array<{ total_docs: number; indexed_docs: number }>;

  const rows = (await db.execute(sql`
    SELECT d.id::text AS id, d.title, left(coalesce(d.content, ''), 2000) AS content, clock_timestamp() AS _fresh
    FROM shenron_compute.shenron_rag_documents d
    LEFT JOIN shenron_compute.shenron_gpu_vectors v
      ON v.document_id = d.id AND v.model = ${model}::text
    WHERE d.corpus IN ('shenron', 'dragonball_shenron')
      AND coalesce(d.metadata->>'visible', 'true') <> 'false'
      AND v.document_id IS NULL
      AND (${afterId === ""}::boolean OR d.id > ${afterId || "00000000-0000-0000-0000-000000000000"}::uuid)
    ORDER BY d.id ASC
    LIMIT ${limit}::int
  `)) as unknown as Array<{ id: string; title: string; content: string }>;

  const totalDocs = Number(countRows[0]?.total_docs ?? 0);
  const indexedDocs = Number(countRows[0]?.indexed_docs ?? 0);

  return Response.json(
    {
      model,
      dimensions: EXPECTED_DIM,
      totalDocs,
      indexedDocs,
      remainingDocs: Math.max(0, totalDocs - indexedDocs),
      items: rows,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

interface VectorEntry {
  documentId?: unknown;
  embedding?: unknown;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  if (!hasValidApiToken(req)) return unauthorized();

  let body: { model?: unknown; vectors?: VectorEntry[] };
  try {
    body = (await req.json()) as { model?: unknown; vectors?: VectorEntry[] };
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const model =
    typeof body.model === "string" && body.model.trim()
      ? body.model.trim().slice(0, 128)
      : DEFAULT_MODEL;
  const rawVectors = Array.isArray(body.vectors) ? body.vectors : [];
  if (rawVectors.length === 0) {
    return Response.json({ error: "Fournir `vectors`." }, { status: 400 });
  }
  if (rawVectors.length > MAX_BATCH) {
    return Response.json(
      { error: `Trop de vecteurs en un appel (max ${MAX_BATCH}).` },
      { status: 413 },
    );
  }

  let upserted = 0;
  let ignored = 0;

  for (const entry of rawVectors) {
    const documentId = typeof entry?.documentId === "string" ? entry.documentId.trim() : "";
    const embedding = Array.isArray(entry?.embedding) ? entry.embedding : null;
    if (
      !UUID_RE.test(documentId) ||
      !embedding ||
      embedding.length !== EXPECTED_DIM ||
      !embedding.every((v) => typeof v === "number" && Number.isFinite(v))
    ) {
      ignored++;
      continue;
    }
    const literal = `[${embedding.map((v) => v.toFixed(6)).join(",")}]`;
    await db.execute(sql`
      INSERT INTO shenron_compute.shenron_gpu_vectors (document_id, model, dimensions, embedding)
      VALUES (${documentId}::uuid, ${model}::text, ${EXPECTED_DIM}::int, ${literal}::text::vector(768))
      ON CONFLICT (document_id, model) DO UPDATE SET
        dimensions = EXCLUDED.dimensions,
        embedding = EXCLUDED.embedding,
        created_at = now()
    `);
    upserted++;
  }

  return Response.json(
    { model, dimensions: EXPECTED_DIM, upserted, ignored },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
