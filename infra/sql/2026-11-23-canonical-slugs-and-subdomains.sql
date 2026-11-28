-- SPDX-License-Identifier: Apache-2.0
-- Canonical slugs, broken DBS_BEERUS image URL repair, and availability hygiene
-- for wiki.dragonballfr.com & tv.dragonballfr.com (idempotent, safe to re-run).

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL ROLE shenron;

-- 1. Ensure bot.db_episodes.slug exists and is backfilled with clean human-readable ASCII slugs.
ALTER TABLE bot.db_episodes
  ADD COLUMN IF NOT EXISTS slug text;

WITH series_map(code, slug_prefix) AS (
  VALUES
    ('DB', 'dragon-ball'),
    ('DBZ', 'dragon-ball-z'),
    ('DBZ_KAI', 'dragon-ball-z-kai'),
    ('DBZ_KAI_FINAL', 'dragon-ball-z-kai-final-chapters'),
    ('DBGT', 'dragon-ball-gt'),
    ('DBS', 'dragon-ball-super'),
    ('DBS_BEERUS', 'dragon-ball-super-beerus'),
    ('DB_DAIMA', 'dragon-ball-daima'),
    ('SDBH', 'super-dragon-ball-heroes')
),
normalized AS (
  SELECT
    e.id,
    coalesce(sm.slug_prefix, lower(regexp_replace(e.series, '[^a-zA-Z0-9]+', '-', 'g'))) AS series_slug,
    CASE
      WHEN e.number_in_series IS NOT NULL THEN lpad(e.number_in_series::text, 3, '0')
      ELSE lpad(e.id::text, 3, '0')
    END AS ep_num,
    rtrim(
      left(
        btrim(
          regexp_replace(
            translate(
              replace(
                replace(
                  replace(
                    lower(coalesce(nullif(btrim(e.title), ''), nullif(btrim(e.title_romaji), ''), 'episode')),
                    'œ', 'oe'
                  ),
                  'æ', 'ae'
                ),
                'ß', 'ss'
              ),
              'àáâãäåāăąçćĉċčďđèéêëēĕėęěĝğġģĥħìíîïĩīĭįıĵķĺļľłñńņňòóôõöøōŏőŕŗřśŝşšţťŧùúûüũūŭůűųŵýÿŷźżž',
              'aaaaaaaaacccccddeeeeeeeeegggghhiiiiiiiiijkllllnnnnooooooooorrrsssstttuuuuuuuuuuwyyyzzz'
            ),
            '[^a-z0-9]+', '-', 'g'
          ),
          '-'
        ),
        72
      ),
      '-'
    ) AS title_slug
  FROM bot.db_episodes e
  LEFT JOIN series_map sm ON upper(e.series) = sm.code
  WHERE e.slug IS NULL
     OR btrim(e.slug) = ''
     OR e.slug ~ '^[0-9]+$'
),
candidates AS (
  SELECT
    id,
    series_slug || '-' || ep_num || CASE WHEN title_slug <> '' THEN '-' || title_slug ELSE '' END AS base_slug,
    row_number() OVER (
      PARTITION BY series_slug || '-' || ep_num || CASE WHEN title_slug <> '' THEN '-' || title_slug ELSE '' END
      ORDER BY id
    ) AS dup_rank
  FROM normalized
)
UPDATE bot.db_episodes AS e
SET slug = CASE
  WHEN c.dup_rank = 1 THEN c.base_slug
  ELSE c.base_slug || '-' || e.id::text
END
FROM candidates AS c
WHERE e.id = c.id;

CREATE UNIQUE INDEX IF NOT EXISTS db_episodes_slug_uidx
  ON bot.db_episodes (slug)
  WHERE slug IS NOT NULL;

-- 2. Add canonical ASCII slugs to bot.db_characters.
ALTER TABLE bot.db_characters
  ADD COLUMN IF NOT EXISTS slug text;

WITH normalized_chars AS (
  SELECT
    id,
    rtrim(
      left(
        btrim(
          regexp_replace(
            translate(
              replace(
                replace(
                  replace(lower(coalesce(nullif(btrim(name), ''), 'personnage-' || id::text)), 'œ', 'oe'),
                  'æ', 'ae'
                ),
                'ß', 'ss'
              ),
              'àáâãäåāăąçćĉċčďđèéêëēĕėęěĝğġģĥħìíîïĩīĭįıĵķĺļľłñńņňòóôõöøōŏőŕŗřśŝşšţťŧùúûüũūŭůűųŵýÿŷźżž',
              'aaaaaaaaacccccddeeeeeeeeegggghhiiiiiiiiijkllllnnnnooooooooorrrsssstttuuuuuuuuuuwyyyzzz'
            ),
            '[^a-z0-9]+', '-', 'g'
          ),
          '-'
        ),
        72
      ),
      '-'
    ) AS base_slug
  FROM bot.db_characters
  WHERE slug IS NULL OR btrim(slug) = ''
),
char_candidates AS (
  SELECT
    id,
    CASE WHEN base_slug <> '' THEN base_slug ELSE 'personnage-' || id::text END AS base_slug,
    row_number() OVER (
      PARTITION BY CASE WHEN base_slug <> '' THEN base_slug ELSE 'personnage-' || id::text END
      ORDER BY id
    ) AS dup_rank
  FROM normalized_chars
)
UPDATE bot.db_characters AS c
SET slug = CASE
  WHEN cc.dup_rank = 1 THEN cc.base_slug
  ELSE cc.base_slug || '-' || c.id::text
END
FROM char_candidates AS cc
WHERE c.id = cc.id;

CREATE UNIQUE INDEX IF NOT EXISTS db_characters_slug_uidx
  ON bot.db_characters (slug)
  WHERE slug IS NOT NULL;

-- 3. Repair external dragonball-super.com image links that fail hotlinking/image proxy on DBS_BEERUS #006/#007.
UPDATE bot.db_episodes
SET image = regexp_replace(
  image,
  '^https?://dragonball-super\.com/img/story/',
  'https://cdn.dragonballfr.com/assets/crawl/dragon-ball-super.com/'
)
WHERE image ~ '^https?://dragonball-super\.com/img/story/';

-- 4. Strip internal/non-legal "shenron" test entries from bot.db_episodes.availability so
-- "Regarder légalement" only lists verified legal platforms (Crunchyroll, ADN, etc.).
UPDATE bot.db_episodes
SET availability = (
  SELECT coalesce(jsonb_agg(elem), '[]'::jsonb)
  FROM jsonb_array_elements(availability) AS elem
  WHERE lower(coalesce(elem->>'provider', '')) NOT IN ('shenron', 'shenron-cdn', 'internal', 'test')
    AND lower(coalesce(elem->>'label', '')) <> 'shenron'
)
WHERE availability IS NOT NULL
  AND jsonb_typeof(availability) = 'array'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(availability) AS elem
    WHERE lower(coalesce(elem->>'provider', '')) IN ('shenron', 'shenron-cdn', 'internal', 'test')
       OR lower(coalesce(elem->>'label', '')) = 'shenron'
  );
