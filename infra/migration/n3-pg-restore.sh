#!/usr/bin/env bash
# Pull the live shenron_site dump from n2 over the mesh and restore it into the local n3 cluster.
set -euo pipefail

DUMP=/var/tmp/shenron_site.dump
N2=root@10.200.77.5

echo "== dumping from n2 (custom format, compressed)"
ssh -n -o BatchMode=yes "$N2" \
  'set -a; . /etc/shenron/server.env; set +a; pg_dump -Fc -Z3 --no-owner --no-acl "$DATABASE_URL"' \
  > "$DUMP"

ls -lh "$DUMP"

echo "== restoring into n3"
sudo -n -u postgres pg_restore --no-owner --no-acl --exit-on-error -j 4 \
  -d shenron_site "$DUMP" 2>&1 | tail -20

echo "== verifying"
sudo -n -u postgres psql -At -d shenron_site -c \
  "select pg_size_pretty(pg_database_size('shenron_site'))"
sudo -n -u postgres psql -At -d shenron_site -c \
  "select schemaname||'.'||relname||' '||n_live_tup from pg_stat_user_tables order by n_live_tup desc limit 15"
