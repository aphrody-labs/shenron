-- SPDX-License-Identifier: Apache-2.0
-- Nightly sync runs and per-row snapshots used for intelligent rollback.
CREATE TABLE IF NOT EXISTS public.shenron_sync_runs (
  run_id uuid PRIMARY KEY,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'running',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  coverage_before jsonb,
  coverage_after jsonb,
  rolled_back jsonb NOT NULL DEFAULT '[]'::jsonb,
  report jsonb
);

CREATE TABLE IF NOT EXISTS public.shenron_sync_snapshots (
  run_id uuid NOT NULL,
  table_name text NOT NULL,
  row_id bigint NOT NULL,
  before_players jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  restored_at timestamptz,
  PRIMARY KEY (run_id, table_name, row_id)
);

CREATE INDEX IF NOT EXISTS shenron_sync_snapshots_created_idx
  ON public.shenron_sync_snapshots (created_at);
