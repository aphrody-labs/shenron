-- SPDX-License-Identifier: Apache-2.0
-- Dragon Pixel V5: Persistent 24/7 Battle Royale Server Rooms & Live Presence

CREATE TABLE IF NOT EXISTS public.ryoki_arena_br_presence (
  user_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  clan_tag TEXT NOT NULL DEFAULT '',
  map_id TEXT NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ryoki_arena_br_presence_map_seen
  ON public.ryoki_arena_br_presence (map_id, last_seen DESC);
