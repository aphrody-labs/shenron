-- SPDX-License-Identifier: Apache-2.0
-- Dragon Pixel V7: Admin base-item configuration & gift/promo codes

CREATE TABLE IF NOT EXISTS public.ryoki_arena_admin_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.ryoki_arena_promo_codes (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL DEFAULT '',
  reward_zeni INTEGER NOT NULL DEFAULT 0,
  reward_skill_points INTEGER NOT NULL DEFAULT 0,
  reward_pass_xp INTEGER NOT NULL DEFAULT 0,
  reward_cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_uses INTEGER,
  uses_count INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.ryoki_arena_promo_redemptions (
  code TEXT NOT NULL REFERENCES public.ryoki_arena_promo_codes(code) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (code, user_id)
);
