-- SPDX-License-Identifier: Apache-2.0
-- Dragon Pixel V3: Leveling Zeni integration, Clan Tag, Moveset Loadout, Daily Quests & Boss Raid wins.

ALTER TABLE public.ryoki_arena_profiles
  ADD COLUMN IF NOT EXISTS clan_tag TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS loadout JSONB NOT NULL DEFAULT '{"special1":"ki_volley","special2":"rift_wave","ultimate":"hyper_beam"}'::jsonb,
  ADD COLUMN IF NOT EXISTS daily_quests_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS boss_wins INTEGER NOT NULL DEFAULT 0;
