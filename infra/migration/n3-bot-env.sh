#!/usr/bin/env bash
# Adapt the environment copied from n2 to the kept VPS:
#   - PostgreSQL moves from the n2 instance on :5433 to the local n3 cluster on :5432
#   - the bot stops calling a local Rust backend and uses the public API hostname,
#     which Cloudflare Workers will serve after the cutover
set -euo pipefail

for f in /etc/shenron/bot.env /etc/shenron/server.env; do
  sudo -n test -f "$f" || continue
  sudo -n cp -n "$f" "$f.pre-n3"
  sudo -n sed -i -E 's#(DATABASE_URL="postgresql://[^@]+@127\.0\.0\.1):5433/#\1:5432/#' "$f"
  sudo -n sed -i -E 's#^SHENRON_API_URL=.*#SHENRON_API_URL="https://api.dragonballfr.com"#' "$f"
done

sudo -n systemctl enable --now valkey

echo "--- bot.env (redacted)"
sudo -n grep -E '^(DATABASE_URL|SHENRON_API_URL|REDIS_URL)=' /etc/shenron/bot.env |
  sed -E 's#://[^@]+@#://***@#'
echo "--- valkey"
systemctl is-active valkey
redis-cli ping 2>/dev/null || valkey-cli ping
