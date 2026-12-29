-- SPDX-License-Identifier: Apache-2.0
-- Dragon Pixel V8: Admin Custom Maps & Custom AI Fighters

CREATE TABLE IF NOT EXISTS public.ryoki_arena_admin_maps (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.ryoki_arena_admin_ais (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
