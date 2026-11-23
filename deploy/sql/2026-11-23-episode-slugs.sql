-- SPDX-License-Identifier: Apache-2.0
-- Additive idempotent migration: add deterministic ASCII slugs (`<id>-<slug>`) to bot.db_episodes.
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
SET LOCAL ROLE shenron;

ALTER TABLE bot.db_episodes
  ADD COLUMN IF NOT EXISTS slug text;

WITH normalized AS (
  SELECT
    id,
    rtrim(
      left(
        btrim(
          regexp_replace(
            translate(
              replace(
                replace(
                  replace(
                    lower(
                      coalesce(
                        nullif(btrim(title), ''),
                        nullif(btrim(title_romaji), ''),
                        CASE
                          WHEN number_in_series IS NOT NULL THEN series || '-ep-' || number_in_series::text
                          ELSE series
                        END
                      )
                    ),
                    'œ',
                    'oe'
                  ),
                  'æ',
                  'ae'
                ),
                'ß',
                'ss'
              ),
              'àáâãäåāăąçćĉċčďđèéêëēĕėęěĝğġģĥħìíîïĩīĭįıĵķĺļľłñńņňòóôõöøōŏőŕŗřśŝşšţťŧùúûüũūŭůűųŵýÿŷźżž',
              'aaaaaaaaacccccddeeeeeeeeegggghhiiiiiiiiijkllllnnnnooooooooorrrsssstttuuuuuuuuuuwyyyzzz'
            ),
            '[^a-z0-9]+',
            '-',
            'g'
          ),
          '-'
        ),
        96
      ),
      '-'
    ) AS base_slug
  FROM bot.db_episodes
  WHERE slug IS NULL OR btrim(slug) = ''
)
UPDATE bot.db_episodes AS e
SET slug = CASE
  WHEN n.base_slug <> '' THEN e.id::text || '-' || n.base_slug
  ELSE e.id::text || '-episode'
END
FROM normalized AS n
WHERE e.id = n.id;

CREATE UNIQUE INDEX IF NOT EXISTS db_episodes_slug_uidx
  ON bot.db_episodes (slug)
  WHERE slug IS NOT NULL;
