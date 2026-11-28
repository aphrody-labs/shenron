-- SPDX-License-Identifier: Apache-2.0
-- Auto-migration ledger, recursive indexer checkpoints, and real-time NOTIFY triggers
-- for Redis cache invalidation across Dragon Ball tables (idempotent).

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE IF NOT EXISTS public.shenron_schema_migrations (
  id text PRIMARY KEY,
  sha256 text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shenron_indexer_checkpoints (
  job text PRIMARY KEY,
  cursor text,
  status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'running', 'ok', 'error')),
  items_indexed integer NOT NULL DEFAULT 0,
  items_published integer NOT NULL DEFAULT 0,
  last_run_at timestamptz,
  last_error text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shenron_indexer_checkpoints_updated_idx
  ON public.shenron_indexer_checkpoints (updated_at DESC);

-- Real-time PG -> Redis invalidation channel listened to by shenron-server.
CREATE OR REPLACE FUNCTION public.shenron_notify_content_updated() RETURNS trigger
LANGUAGE plpgsql AS $fn$
BEGIN
  PERFORM pg_notify(
    'shenron_content_updated',
    json_build_object(
      'table', TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
      'op', TG_OP,
      'at', extract(epoch from now())
    )::text
  );
  RETURN NULL;
END
$fn$;

DO $triggers$
DECLARE
  tbl text;
  schema_name text;
  rel_name text;
  targets text[] := ARRAY[
    'bot.db_episodes',
    'bot.db_movies',
    'bot.db_characters',
    'bot.db_games',
    'bot.db_sagas',
    'bot.db_manga_volumes',
    'bot.db_sources',
    'bot.db_assets',
    'public.games_cdn_catalog',
    'public.external_source_records',
    'public.url_redirects'
  ];
BEGIN
  FOREACH tbl IN ARRAY targets LOOP
    IF to_regclass(tbl) IS NOT NULL THEN
      schema_name := split_part(tbl, '.', 1);
      rel_name := split_part(tbl, '.', 2);
      BEGIN
        EXECUTE format(
          'DROP TRIGGER IF EXISTS shenron_content_updated_trig ON %I.%I',
          schema_name,
          rel_name
        );
        EXECUTE format(
          'CREATE TRIGGER shenron_content_updated_trig AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION public.shenron_notify_content_updated()',
          schema_name,
          rel_name
        );
      EXCEPTION WHEN insufficient_privilege THEN
        NULL;
      END;
    END IF;
  END LOOP;
END
$triggers$;
