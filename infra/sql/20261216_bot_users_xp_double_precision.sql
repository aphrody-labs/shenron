-- SPDX-License-Identifier: Apache-2.0
-- Raise bot.users.xp from bigint (max ~9.22e18, clamped at 2^53-1) to double precision
-- so the exponential 1..50 level curve (reaching 1e29 XP at level 50) never stalls or overflows.
ALTER TABLE bot.users
  ALTER COLUMN xp TYPE double precision
  USING COALESCE(xp, 0)::double precision;
