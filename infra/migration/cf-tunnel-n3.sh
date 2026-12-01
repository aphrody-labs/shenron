#!/usr/bin/env bash
# Create the n3 Cloudflare Tunnel that exposes the kept VPS to Cloudflare:
#   db.dragonballfr.com  -> tcp://127.0.0.1:5432  (Hyperdrive origin)
#   bot.dragonballfr.com -> http://127.0.0.1:3000 (bot internal API, added later)
set -euo pipefail

ACCT=${CLOUDFLARE_ACCOUNT_ID:?}
ZONE=255ff360c8d411f03086741b50539641 # dragonballfr.com
NAME=shenron-n3

api() {
  local method=$1 path=$2
  shift 2
  curl -sS -X "$method" \
    -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
    -H "Content-Type: application/json" \
    "https://api.cloudflare.com/client/v4/${path}" "$@"
}

existing=$(api GET "accounts/${ACCT}/cfd_tunnel?name=${NAME}&is_deleted=false" |
  bun -e 'const j = await Bun.stdin.json(); console.log(j.result?.[0]?.id ?? "")')

if [ -z "$existing" ]; then
  secret=$(openssl rand -base64 32)
  existing=$(api POST "accounts/${ACCT}/cfd_tunnel" \
    --data "$(bun -e 'console.log(JSON.stringify({ name: process.argv[1], tunnel_secret: process.argv[2], config_src: "cloudflare" }))' "$NAME" "$secret")" |
    bun -e 'const j = await Bun.stdin.json(); if (!j.success) { console.error(JSON.stringify(j.errors)); process.exit(1); } console.log(j.result.id)')
  echo "tunnel created: ${NAME} ${existing}"
else
  echo "tunnel exists: ${NAME} ${existing}"
fi

echo "TUNNEL_ID=${existing}"

api PUT "accounts/${ACCT}/cfd_tunnel/${existing}/configurations" --data '{
  "config": {
    "ingress": [
      { "hostname": "db.dragonballfr.com", "service": "tcp://127.0.0.1:5432" },
      { "service": "http_status:404" }
    ]
  }
}' | bun -e 'const j = await Bun.stdin.json(); console.log("config:", j.success ? JSON.stringify(j.result.config.ingress) : JSON.stringify(j.errors))'

# DNS: db.dragonballfr.com -> <tunnel>.cfargotunnel.com (proxied)
rec=$(api GET "zones/${ZONE}/dns_records?name=db.dragonballfr.com" |
  bun -e 'const j = await Bun.stdin.json(); console.log(j.result?.[0]?.id ?? "")')
body=$(bun -e 'console.log(JSON.stringify({ type: "CNAME", name: "db", content: process.argv[1] + ".cfargotunnel.com", proxied: true, ttl: 1, comment: "Hyperdrive origin for the n3 PostgreSQL cluster" }))' "$existing")
if [ -z "$rec" ]; then
  api POST "zones/${ZONE}/dns_records" --data "$body" |
    bun -e 'const j = await Bun.stdin.json(); console.log("dns created:", j.success ? j.result.name + " -> " + j.result.content : JSON.stringify(j.errors))'
else
  api PUT "zones/${ZONE}/dns_records/${rec}" --data "$body" |
    bun -e 'const j = await Bun.stdin.json(); console.log("dns updated:", j.success ? j.result.name + " -> " + j.result.content : JSON.stringify(j.errors))'
fi

token=$(api GET "accounts/${ACCT}/cfd_tunnel/${existing}/token" | bun -e 'const j = await Bun.stdin.json(); console.log(j.result)')
printf '%s' "$token" > /tmp/opencode/.shenron-n3-tunnel-token
echo "token written to /tmp/opencode/.shenron-n3-tunnel-token (${#token} chars)"
