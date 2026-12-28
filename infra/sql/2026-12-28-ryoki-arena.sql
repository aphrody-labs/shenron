-- SPDX-License-Identifier: Apache-2.0
-- Ryoki Arena: player progression, cosmetics, transformations, skill tree & matches.

CREATE TABLE IF NOT EXISTS public.ryoki_arena_profiles (
  user_id TEXT PRIMARY KEY,
  discord_id TEXT,
  username TEXT NOT NULL,
  avatar TEXT,
  ryoki INTEGER NOT NULL DEFAULT 100,
  level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  skill_points INTEGER NOT NULL DEFAULT 1,
  skill_tree_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  stat_hp_upgrades INTEGER NOT NULL DEFAULT 0,
  stat_force_upgrades INTEGER NOT NULL DEFAULT 0,
  stat_speed_upgrades INTEGER NOT NULL DEFAULT 0,
  stat_ki_upgrades INTEGER NOT NULL DEFAULT 0,
  stat_competence_level INTEGER NOT NULL DEFAULT 1,
  tori_kyo_level INTEGER NOT NULL DEFAULT 0,
  weapon_mastery JSONB NOT NULL DEFAULT '{"epee":0,"katana":0,"pistolet":0,"faux":0,"lance":0,"gants":0}'::jsonb,
  equipped_weapon TEXT NOT NULL DEFAULT 'none',
  owned_cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  appearance JSONB NOT NULL DEFAULT '{}'::jsonb,
  transformation JSONB NOT NULL DEFAULT '{}'::jsonb,
  pvp_wins INTEGER NOT NULL DEFAULT 0,
  pvp_losses INTEGER NOT NULL DEFAULT 0,
  br_kills INTEGER NOT NULL DEFAULT 0,
  br_best_streak INTEGER NOT NULL DEFAULT 0,
  last_daily_reward_date TEXT,
  total_skill_points_bought INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ryoki_arena_profiles_ryoki_idx
  ON public.ryoki_arena_profiles (ryoki DESC);

CREATE INDEX IF NOT EXISTS ryoki_arena_profiles_level_idx
  ON public.ryoki_arena_profiles (level DESC);

CREATE TABLE IF NOT EXISTS public.ryoki_arena_matches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.ryoki_arena_profiles(user_id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  result TEXT NOT NULL,
  ryoki_delta INTEGER NOT NULL,
  streak INTEGER NOT NULL DEFAULT 0,
  opponent_name TEXT,
  map_id TEXT NOT NULL,
  xp_gained INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ryoki_arena_matches_user_idx
  ON public.ryoki_arena_matches (user_id, created_at DESC);
