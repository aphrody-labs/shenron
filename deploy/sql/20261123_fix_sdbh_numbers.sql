-- SPDX-License-Identifier: Apache-2.0
-- Super Dragon Ball Heroes promo episodes restart their numbering in every arc ("第N話", "BM N話",
-- "新時空大戦編N話"), so the title cannot give a unique number. Number the series in airing order
-- instead; this only runs while at least one SDBH episode has no number.
WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY air_date NULLS LAST, id) AS n
  FROM bot.db_episodes
  WHERE upper(series) = 'SDBH'
)
UPDATE bot.db_episodes e
SET number_in_series = ordered.n
FROM ordered
WHERE e.id = ordered.id
  AND EXISTS (SELECT 1 FROM bot.db_episodes WHERE upper(series) = 'SDBH' AND number_in_series IS NULL);
