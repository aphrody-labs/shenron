-- SPDX-License-Identifier: Apache-2.0
-- Rollback for 20261216_bot_users_xp_double_precision.sql (clamps values > bigint max).
ALTER TABLE bot.users
  ALTER COLUMN xp TYPE bigint
  USING LEAST(GREATEST(0, TRUNC(COALESCE(xp, 0))), 9223372036854775807)::bigint;
