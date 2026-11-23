#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Atomic, flock-guarded cutover for unified dragonballfr.com + subdomain 308 consolidation on prd.
# NEVER touches any rosegriffon service, container, vhost, or database.
set -euo pipefail

LOCK_FILE="/run/lock/shenron-deploy.lock"
RELEASE_DIR="${SHENRON_RELEASE_DIR:-/opt/shenron/current}"
NGINX_DIR="${SHENRON_NGINX_DIR:-/etc/nginx/sites-enabled}"

mkdir -p "$(dirname "$LOCK_FILE")"
exec 9>"$LOCK_FILE"
flock -w 120 9 || { echo "Failed to acquire $LOCK_FILE" >&2; exit 75; }

echo "==> [1/6] Apply canonical slugs + auto-indexer SQL migrations"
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

echo "==> [2/6] Install and restart hardened shenron-server, dev-server, python-media & bot systemd units"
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

echo "==> [3/6] Verify unified shenron-server health and 308 consolidation on 127.0.0.1:3000"
healthy=0
for attempt in $(seq 1 30); do
  if health_json="$(curl -fsS --max-time 10 http://127.0.0.1:3000/api/v1/health 2>/dev/null)" \
    && [[ "$health_json" == *'"ok":true'* ]] \
    && home_html="$(curl -fsS --max-time 10 -H 'Host: dragonballfr.com' http://127.0.0.1:3000/ 2>/dev/null)" \
    && [[ "${home_html,,}" == *'<!doctype html>'* ]]; then
    healthy=1
    break
  fi
  sleep 1
done
test "$healthy" -eq 1 || { echo "shenron-server failed health check" >&2; journalctl -u shenron-server.service -n 50 --no-pager; exit 1; }

for host in tv.dragonballfr.com wiki.dragonballfr.com manga.dragonballfr.com studio.dragonballfr.com koharu.dragonballfr.com games.dragonballfr.com admin.dragonballfr.com; do
  status="$(curl -sS -o /dev/null -w '%{http_code}' -H "Host: $host" http://127.0.0.1:3000/)"
  test "$status" = "308" || { echo "Expected 308 for Host $host, got $status" >&2; exit 1; }
done

echo "==> [4/6] Install hardened NGINX configs (00-shenron-base + vhosts + default/cdn update)"
if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq shenron-gateway; then
  for GW_DIR in /srv/shenron/current/nginx /srv/shenron/config/nginx; do
    [ -d "$GW_DIR" ] || continue
    for conf in 00-shenron-base.conf api.conf tv.conf wiki.conf manga.conf games.conf admin.conf dev.conf zz-koharu.conf; do
      if [ -f "$RELEASE_DIR/deploy/nginx/$conf" ]; then
        install -m 0644 "$RELEASE_DIR/deploy/nginx/$conf" "$GW_DIR/$conf"
      fi
    done
    for target_conf in default.conf cdn-dragonballfr-ssl.conf zz-dragonballfr-subdomains.conf; do
      if [ -f "$GW_DIR/$target_conf" ]; then
        python3 - "$GW_DIR/$target_conf" <<'PY'
import re, sys
from pathlib import Path

path = Path(sys.argv[1])
text = path.read_text()
text = text.replace("127.0.0.1:5011", "127.0.0.1:3000")
# Share SSL protocol/cache/cipher parameters identically from 00-shenron-base.conf
text = re.sub(r"^[ \t]*ssl_protocols[^\n]*\n", "", text, flags=re.MULTILINE)

if path.name == "default.conf":
    text = text.replace("}server {", "}\nserver {")
    text = text.replace(
        "listen 443 ssl;\n listen [::]:443 ssl;\n server_name dragonballfr.com",
        "listen 443 ssl default_server;\n listen [::]:443 ssl default_server;\n http2 on;\n server_name dragonballfr.com",
    )
    text = text.replace(
        "listen 443 ssl default_server;\n listen [::]:443 ssl default_server;\n server_name dragonballfr.com",
        "listen 443 ssl default_server;\n listen [::]:443 ssl default_server;\n http2 on;\n server_name dragonballfr.com",
    )
elif "http2 on;" not in text and "listen 443 ssl;" in text:
    text = re.sub(r"(listen \[::\]:443 ssl;)", r"\1\n    http2 on;", text)

path.write_text(text)
PY
      fi
    done
  done
  docker exec shenron-gateway nginx -t
  docker exec shenron-gateway nginx -s reload
else
  for conf in 00-shenron-base.conf dragonballfr.conf api.conf tv.conf wiki.conf manga.conf games.conf admin.conf dev.conf zz-koharu.conf; do
    if [ -f "$RELEASE_DIR/deploy/nginx/$conf" ]; then
      install -m 0644 "$RELEASE_DIR/deploy/nginx/$conf" "$NGINX_DIR/shenron-$conf"
    fi
  done
  nginx -t
  systemctl reload nginx
fi

echo "==> [5/6] Synchronize shenron-edge (Pingora shadow/successor) configuration"
if [ -f "$RELEASE_DIR/deploy/edge/prd.toml" ] && [ -d /etc/shenron-edge ]; then
  install -m 0644 "$RELEASE_DIR/deploy/edge/prd.toml" /etc/shenron-edge/edge.toml
  if systemctl is-active --quiet shenron-edge 2>/dev/null; then
    systemctl reload shenron-edge
  elif pgrep -f '/shenron-edge' >/dev/null 2>&1; then
    pkill -HUP -f '/shenron-edge' || true
  fi
fi

echo "==> [6/6] Cutover complete: unified dragonballfr.com, subdomain 308s, hardened NGINX & shenron-edge synchronized."
