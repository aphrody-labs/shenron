#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Atomic, flock-guarded cutover for dragonballfr.com + tv. + wiki. + games. + api. on prd.
# NEVER touches any rosegriffon service, container, vhost, or database.
set -euo pipefail

LOCK_FILE="/run/lock/shenron-deploy.lock"
RELEASE_DIR="${SHENRON_RELEASE_DIR:-/opt/shenron/current}"
NGINX_DIR="${SHENRON_NGINX_DIR:-/etc/nginx/sites-enabled}"

mkdir -p "$(dirname "$LOCK_FILE")"
exec 9>"$LOCK_FILE"
flock -w 120 9 || { echo "Failed to acquire $LOCK_FILE" >&2; exit 75; }

echo "==> [1/5] Apply canonical slugs + auto-indexer SQL migrations"
for sqlfile in \
  "$RELEASE_DIR/deploy/sql/2026-11-23-canonical-slugs-and-subdomains.sql" \
  "$RELEASE_DIR/deploy/sql/2026-11-23-dragon-ball-games-cdn.sql" \
  "$RELEASE_DIR/deploy/sql/2026-11-23-auto-indexer-checkpoints.sql"
do
  if [ -f "$sqlfile" ]; then
    if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq shenron-postgres; then
      docker exec -i shenron-postgres psql -U postgres -d shenron_site -v ON_ERROR_STOP=1 < "$sqlfile"
    else
      runuser -u postgres -- psql -p "${PGPORT:-5433}" -d shenron_site -v ON_ERROR_STOP=1 < "$sqlfile"
    fi
  fi
done

echo "==> [2/5] Install and restart hardened shenron-server, dev-server, python-media & bot systemd units"
install -d -m 0750 -o shenron -g shenron /var/lib/shenron /var/lib/shenron-dev /var/log/shenron
for unit in shenron-python-media.service shenron-server.service shenron-dev-server.service shenron-bot.service; do
  if [ -f "$RELEASE_DIR/deploy/systemd/$unit" ]; then
    install -m 0644 "$RELEASE_DIR/deploy/systemd/$unit" "/etc/systemd/system/$unit"
  fi
done
systemctl daemon-reload
systemctl enable shenron-python-media.service shenron-server.service shenron-dev-server.service shenron-bot.service
systemctl restart shenron-python-media.service || true
systemctl restart shenron-server.service
systemctl restart shenron-dev-server.service || true
systemctl restart shenron-bot.service

echo "==> [3/5] Verify shenron-server health and subdomain routing on 127.0.0.1:3000"
healthy=0
for attempt in $(seq 1 20); do
  if curl -fsS --max-time 5 http://127.0.0.1:3000/api/v1/health | grep -q '"ok":true'; then
    healthy=1
    break
  fi
  sleep 1
done
test "$healthy" -eq 1 || { echo "shenron-server failed health check" >&2; journalctl -u shenron-server.service -n 50 --no-pager; exit 1; }

curl -fsS -H 'Host: tv.dragonballfr.com' http://127.0.0.1:3000/ | grep -q 'sr-lang-tabs'
curl -fsS -H 'Host: wiki.dragonballfr.com' http://127.0.0.1:3000/series/dragon-ball-super-beerus | grep -q 'Dragon Ball Super: Beerus'
curl -fsS -H 'Host: games.dragonballfr.com' http://127.0.0.1:3000/ | grep -q 'Xenoverse'

echo "==> [4/5] Install nginx subdomain vhosts (dragonballfr, tv, wiki, games, api, dev) and reload"
if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq shenron-gateway; then
  GW_DIR="/srv/shenron/config/nginx"
  for conf in tv.conf wiki.conf games.conf dev.conf; do
    if [ -f "$RELEASE_DIR/deploy/nginx/$conf" ]; then
      install -m 0644 "$RELEASE_DIR/deploy/nginx/$conf" "$GW_DIR/$conf"
    fi
  done
  if [ -f "$GW_DIR/default.conf" ]; then
    sed -i -E 's#server 127\.0\.0\.1:5011#server 127.0.0.1:3000#g' "$GW_DIR/default.conf"
    sed -i -E 's#server_name dragonballfr\.com www\.dragonballfr\.com;#server_name dragonballfr.com www.dragonballfr.com api.dragonballfr.com;#g' "$GW_DIR/default.conf"
  fi
  docker exec shenron-gateway nginx -t
  docker exec shenron-gateway nginx -s reload
else
  for conf in dragonballfr.conf tv.conf wiki.conf games.conf dev.conf; do
    if [ -f "$RELEASE_DIR/deploy/nginx/$conf" ]; then
      install -m 0644 "$RELEASE_DIR/deploy/nginx/$conf" "$NGINX_DIR/shenron-$conf"
    fi
  done
  nginx -t
  systemctl reload nginx
fi

echo "==> [5/5] Stop retired legacy Shenron Docker frontends (strict allowlist; never rosegriffon)"
for name in shenron-site shenron-tv shenron-bot; do
  if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq "$name"; then
    docker stop "$name"
  fi
done

echo "==> Cutover complete: dragonballfr.com, tv., wiki., games. live on native shenron-server."
