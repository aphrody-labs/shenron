-- Real-time Dragon Ball Games XFS CDN & Steam Catalog table (PostgreSQL / Bun.SQL)
CREATE TABLE IF NOT EXISTS games_cdn_catalog (
  slug TEXT PRIMARY KEY,
  steam_app_id INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  engine_format TEXT NOT NULL,
  virtual_root TEXT NOT NULL,
  xfs_path TEXT NOT NULL,
  cdn_origin TEXT NOT NULL DEFAULT 'http://10.200.77.1:8800',
  installed_files INTEGER NOT NULL DEFAULT 0,
  installed_bytes BIGINT NOT NULL DEFAULT 0,
  steam_build_id TEXT,
  status TEXT NOT NULL DEFAULT 'catalog' CHECK (status IN ('catalog', 'downloading', 'installed', 'error')),
  synced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_games_cdn_catalog_steam_app_id ON games_cdn_catalog (steam_app_id);

INSERT INTO games_cdn_catalog (slug, steam_app_id, title, engine_format, virtual_root, xfs_path, status)
VALUES
  ('dbxv1',            323470,  'DRAGON BALL XENOVERSE',          'dimps-cpk',      '/Game/DBXV1',           '/srv/xbuild/steam/dbxv1',            'catalog'),
  ('dbxv2',            454650,  'DRAGON BALL XENOVERSE 2',        'dimps-cpk',      '/Game/DBXV2',           '/srv/xbuild/steam/dbxv2',            'installed'),
  ('dbfz',             678950,  'DRAGON BALL FighterZ',           'arcsys-ue4-pak', '/Game/DBFZ',            '/srv/xbuild/steam/dbfz',             'installed'),
  ('kakarot',          851850,  'DRAGON BALL Z: KAKAROT',         'cc2-ue4-pak',    '/Game/Kakarot',         '/srv/xbuild/steam/kakarot',          'catalog'),
  ('breakers',         1276760, 'DRAGON BALL: THE BREAKERS',      'dimps-cpk',      '/Game/Breakers',        '/srv/xbuild/steam/breakers',         'catalog'),
  ('sparking-zero',    1790600, 'DRAGON BALL: Sparking! ZERO',    'spike-ue5-pak',  '/Game/SparkingZero',    '/srv/xbuild/steam/sparking-zero',    'catalog'),
  ('gekishin-squadra', 2125000, 'DRAGON BALL GEKISHIN SQUADRA',   'ue4-pak',        '/Game/GekishinSquadra', '/srv/xbuild/steam/gekishin-squadra', 'catalog')
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  engine_format = EXCLUDED.engine_format,
  virtual_root = EXCLUDED.virtual_root,
  xfs_path = EXCLUDED.xfs_path,
  updated_at = NOW();
