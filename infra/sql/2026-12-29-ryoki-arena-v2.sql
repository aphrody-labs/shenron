-- SPDX-License-Identifier: Apache-2.0
-- Dragon Pixel V2: Character Evolution Rank, Passive Combat Skills, Daily Rotating Shop & Battle Pass.

ALTER TABLE public.ryoki_arena_profiles
  ADD COLUMN IF NOT EXISTS evolution_rank INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS passive_combo_level INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS passive_ki_regen_level INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS passive_parry_level INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_shop_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pass_xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pass_premium BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pass_claimed_free JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pass_claimed_premium JSONB NOT NULL DEFAULT '[]'::jsonb;
