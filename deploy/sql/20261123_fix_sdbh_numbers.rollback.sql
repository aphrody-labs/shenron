-- SPDX-License-Identifier: Apache-2.0
-- Numbers were NULL before 20261123_fix_sdbh_numbers.sql ran; restore that state.
UPDATE bot.db_episodes SET number_in_series = NULL WHERE upper(series) = 'SDBH';
