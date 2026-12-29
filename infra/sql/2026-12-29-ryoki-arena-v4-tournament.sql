-- SPDX-License-Identifier: Apache-2.0
-- Dragon Pixel V4: Tenkaichi Tournament, Career Records, Achievements & Equipable Titles

ALTER TABLE public.ryoki_arena_profiles
  ADD COLUMN IF NOT EXISTS tournament_wins INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS best_combo INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_parries INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS claimed_achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipped_title TEXT NOT NULL DEFAULT '';
