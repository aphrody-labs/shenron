#!/usr/bin/env bash
# Publish the native Rust backend of n3 through the shenron-n3 tunnel and move the API hostnames
# off n2. `db.dragonballfr.com` keeps its TCP rule for Hyperdrive.
set -euo pipefail

ACCT=${CLOUDFLARE_ACCOUNT_ID:?}
ZONE=255ff360c8d411f03086741b50539641
TUNNEL=aa58ae10-248c-479c-a5e7-cfcd914c00a5
HOSTS=(api bot mcp)

api() {
  local method=$1 path=$2
  shift 2
  curl -sS -X "$method" \
    -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
    -H "Content-Type: application/json" \
    "https://api.cloudflare.com/client/v4/${path}" "$@"
}

ingress='{"config":{"ingress":['
for h in "${HOSTS[@]}"; do
  ingress+="{\"hostname\":\"${h}.dragonballfr.com\",\"service\":\"http://127.0.0.1:3000\",\"originRequest\":{\"httpHostHeader\":\"${h}.dragonballfr.com\",\"connectTimeout\":10}},"
done
ingress+='{"hostname":"db.dragonballfr.com","service":"tcp://127.0.0.1:5432"},{"service":"http_status:404"}]}}'

api PUT "accounts/${ACCT}/cfd_tunnel/${TUNNEL}/configurations" --data "$ingress" |
  bun -e 'const j = await Bun.stdin.json();
    if (!j.success) { console.error(JSON.stringify(j.errors)); process.exit(1); }
    console.log("ingress:"); for (const r of j.result.config.ingress) console.log("  ", r.hostname ?? "(fallback)", "->", r.service);'

for h in "${HOSTS[@]}"; do
  rec=$(api GET "zones/${ZONE}/dns_records?name=${h}.dragonballfr.com" |
    bun -e 'const j = await Bun.stdin.json(); console.log(j.result?.[0]?.id ?? "")')
  body=$(bun -e 'console.log(JSON.stringify({ type: "CNAME", name: process.argv[1], content: process.argv[2] + ".cfargotunnel.com", proxied: true, ttl: 1, comment: "n3 tunnel (ADR 0013)" }))' "$h" "$TUNNEL")
  if [ -z "$rec" ]; then
    api POST "zones/${ZONE}/dns_records" --data "$body" | bun -e 'const j = await Bun.stdin.json(); console.log("dns created:", j.success ? j.result.name : JSON.stringify(j.errors))'
  else
    api PUT "zones/${ZONE}/dns_records/${rec}" --data "$body" | bun -e 'const j = await Bun.stdin.json(); console.log("dns ->", j.success ? j.result.name + " -> " + j.result.content : JSON.stringify(j.errors))'
  fi
done
