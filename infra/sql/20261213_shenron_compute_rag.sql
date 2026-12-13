-- SPDX-License-Identifier: Apache-2.0
-- PostgreSQL 18 + pgvector canonical RAG storage under `shenron_compute.*`.
-- Normalizes any legacy `aphrody_rag_*` / `aphrody_shenron_vectors` base tables
-- in place (preserving all indexed documents and E5 vectors), exposes canonical
-- `shenron_*` base tables + HNSW/GIN indexes expected by pipeline and Rust API,
-- adds `shenron_gpu_vectors` (768-dim HNSW) for local CUDA embedding models such
-- as `nomic-embed-text-v1.5`, and exposes updatable `aphrody_*` compatibility views.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS shenron_compute;

DO $$
DECLARE
  v_relkind "char";
  v_conname text;
BEGIN
  -- 1. Cache state singleton table
  SELECT c.relkind INTO v_relkind
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'shenron_compute' AND c.relname = 'aphrody_rag_cache_state';

  IF v_relkind = 'r' AND to_regclass('shenron_compute.shenron_rag_cache_state') IS NULL THEN
    ALTER TABLE shenron_compute.aphrody_rag_cache_state RENAME TO shenron_rag_cache_state;
    IF to_regclass('shenron_compute.aphrody_rag_cache_state_pkey') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_rag_cache_state_pkey') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_rag_cache_state_pkey RENAME TO shenron_rag_cache_state_pkey;
    END IF;
  END IF;

  -- 2. Documents table
  SELECT c.relkind INTO v_relkind
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'shenron_compute' AND c.relname = 'aphrody_rag_documents';

  IF v_relkind = 'r' AND to_regclass('shenron_compute.shenron_rag_documents') IS NULL THEN
    DROP TRIGGER IF EXISTS aphrody_rag_document_cache_revision ON shenron_compute.aphrody_rag_documents;
    ALTER TABLE shenron_compute.aphrody_rag_documents RENAME TO shenron_rag_documents;
    IF to_regclass('shenron_compute.aphrody_rag_documents_pkey') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_rag_documents_pkey') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_rag_documents_pkey RENAME TO shenron_rag_documents_pkey;
    END IF;
    IF to_regclass('shenron_compute.aphrody_rag_documents_corpus_entity_id_key') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_rag_documents_corpus_entity_id_key') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_rag_documents_corpus_entity_id_key RENAME TO shenron_rag_documents_corpus_entity_id_key;
    END IF;
    IF to_regclass('shenron_compute.aphrody_rag_editorial_fts') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_rag_editorial_fts') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_rag_editorial_fts RENAME TO shenron_rag_editorial_fts;
    END IF;
    IF to_regclass('shenron_compute.aphrody_rag_source_generation') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_rag_source_generation') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_rag_source_generation RENAME TO shenron_rag_source_generation;
    END IF;
  END IF;

  -- 3. E5-small 384-dim vectors table
  SELECT c.relkind INTO v_relkind
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'shenron_compute' AND c.relname = 'aphrody_shenron_vectors';

  IF v_relkind = 'r' AND to_regclass('shenron_compute.shenron_vectors') IS NULL THEN
    DROP TRIGGER IF EXISTS aphrody_rag_vector_cache_revision ON shenron_compute.aphrody_shenron_vectors;
    ALTER TABLE shenron_compute.aphrody_shenron_vectors RENAME TO shenron_vectors;
    IF to_regclass('shenron_compute.aphrody_shenron_vectors_pkey') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_vectors_pkey') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_shenron_vectors_pkey RENAME TO shenron_vectors_pkey;
    END IF;
    IF to_regclass('shenron_compute.aphrody_shenron_vectors_cosine') IS NOT NULL
       AND to_regclass('shenron_compute.shenron_vectors_cosine') IS NULL THEN
      ALTER INDEX shenron_compute.aphrody_shenron_vectors_cosine RENAME TO shenron_vectors_cosine;
    END IF;
    SELECT conname INTO v_conname
    FROM pg_constraint
    WHERE conrelid = 'shenron_compute.shenron_vectors'::regclass
      AND conname = 'aphrody_shenron_vectors_document_id_fkey';
    IF v_conname IS NOT NULL THEN
      ALTER TABLE shenron_compute.shenron_vectors
        RENAME CONSTRAINT aphrody_shenron_vectors_document_id_fkey TO shenron_vectors_document_id_fkey;
    END IF;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS shenron_compute.shenron_rag_cache_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  epoch uuid NOT NULL DEFAULT gen_random_uuid(),
  revision bigint NOT NULL DEFAULT 0
);

INSERT INTO shenron_compute.shenron_rag_cache_state (singleton)
VALUES (true)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS shenron_compute.shenron_rag_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  corpus text NOT NULL,
  entity_id text NOT NULL,
  title text NOT NULL,
  url text,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (corpus, entity_id)
);

CREATE INDEX IF NOT EXISTS shenron_rag_editorial_fts
  ON shenron_compute.shenron_rag_documents
  USING gin (to_tsvector('simple', (title || ' ') || content));

CREATE INDEX IF NOT EXISTS shenron_rag_source_generation
  ON shenron_compute.shenron_rag_documents
  USING btree (corpus, (metadata ->> 'originSourceId'), (metadata ->> 'syncGeneration'));

CREATE INDEX IF NOT EXISTS shenron_rag_documents_visible_kind_idx
  ON shenron_compute.shenron_rag_documents
  USING btree (corpus, (metadata ->> 'kind'))
  WHERE COALESCE(metadata ->> 'visible', 'true') <> 'false';

CREATE TABLE IF NOT EXISTS shenron_compute.shenron_vectors (
  document_id uuid PRIMARY KEY REFERENCES shenron_compute.shenron_rag_documents(id) ON DELETE CASCADE,
  model text NOT NULL CHECK (model = 'Xenova/multilingual-e5-small'),
  embedding vector(384) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shenron_vectors_cosine
  ON shenron_compute.shenron_vectors
  USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS shenron_compute.shenron_gpu_vectors (
  document_id uuid NOT NULL REFERENCES shenron_compute.shenron_rag_documents(id) ON DELETE CASCADE,
  model text NOT NULL,
  dimensions integer NOT NULL CHECK (dimensions > 0),
  embedding vector(768) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, model)
);

CREATE INDEX IF NOT EXISTS shenron_gpu_vectors_cosine
  ON shenron_compute.shenron_gpu_vectors
  USING hnsw (embedding vector_cosine_ops);

CREATE OR REPLACE FUNCTION shenron_compute.shenron_rag_bump_cache_revision()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE shenron_compute.shenron_rag_cache_state SET revision = revision + 1 WHERE singleton;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS shenron_rag_document_cache_revision ON shenron_compute.shenron_rag_documents;
CREATE TRIGGER shenron_rag_document_cache_revision
  AFTER INSERT OR DELETE OR UPDATE ON shenron_compute.shenron_rag_documents
  FOR EACH STATEMENT EXECUTE FUNCTION shenron_compute.shenron_rag_bump_cache_revision();

DROP TRIGGER IF EXISTS shenron_rag_vector_cache_revision ON shenron_compute.shenron_vectors;
CREATE TRIGGER shenron_rag_vector_cache_revision
  AFTER INSERT OR DELETE OR UPDATE ON shenron_compute.shenron_vectors
  FOR EACH STATEMENT EXECUTE FUNCTION shenron_compute.shenron_rag_bump_cache_revision();

DROP TRIGGER IF EXISTS shenron_gpu_vector_cache_revision ON shenron_compute.shenron_gpu_vectors;
CREATE TRIGGER shenron_gpu_vector_cache_revision
  AFTER INSERT OR DELETE OR UPDATE ON shenron_compute.shenron_gpu_vectors
  FOR EACH STATEMENT EXECUTE FUNCTION shenron_compute.shenron_rag_bump_cache_revision();

DO $$
BEGIN
  IF to_regclass('shenron_compute.aphrody_rag_cache_state') IS NULL THEN
    EXECUTE 'CREATE VIEW shenron_compute.aphrody_rag_cache_state AS SELECT singleton, epoch, revision FROM shenron_compute.shenron_rag_cache_state';
  END IF;
  IF to_regclass('shenron_compute.aphrody_rag_documents') IS NULL THEN
    EXECUTE 'CREATE VIEW shenron_compute.aphrody_rag_documents AS SELECT id, corpus, entity_id, title, url, content, metadata, created_at, updated_at FROM shenron_compute.shenron_rag_documents';
  END IF;
  IF to_regclass('shenron_compute.aphrody_shenron_vectors') IS NULL THEN
    EXECUTE 'CREATE VIEW shenron_compute.aphrody_shenron_vectors AS SELECT document_id, model, embedding, created_at FROM shenron_compute.shenron_vectors';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shenron') THEN
    GRANT USAGE ON SCHEMA shenron_compute TO shenron;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA shenron_compute TO shenron;
  END IF;
END
$$;
