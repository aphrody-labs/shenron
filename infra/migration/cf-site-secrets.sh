#!/usr/bin/env bash
# Copy the environment the site Worker validates at boot (`apps/site/src/lib/env.ts`) from the
# kept VPS into Workers secrets. Values travel from n3 straight into `wrangler secret put` and are
# never printed, written to a file, or passed as an argument.
set -euo pipefail

WORKER=shenron-site
SOURCE=/etc/shenron/server.env

# Required by the boot schema, plus the ones the site needs to behave like production.
KEYS=(
  DATABASE_URL
  BETTER_AUTH_SECRET
  DISCORD_CLIENT_ID
  DISCORD_CLIENT_SECRET
  BETTER_AUTH_URL
  SHENRON_ADMIN_TOKEN
  SHENRON_USER_SECRET
  STRIPE_SECRET_KEY
  STRIPE_WEBHOOK_SECRET
  OWNER_ID
)

for key in "${KEYS[@]}"; do
  value=$(ssh -n -o BatchMode=yes n3 "sudo -n grep -m1 '^${key}=' ${SOURCE} || true" |
    sed -E "s/^${key}=//; s/^\"//; s/\"$//; s/^'//; s/'$//")
  if [ -z "$value" ]; then
    echo "skip ${key} (absent on n3)"
    continue
  fi
  printf '%s' "$value" | bunx wrangler secret put "$key" --name "$WORKER" >/dev/null 2>&1 &&
    echo "set ${key} (${#value} chars)" ||
    echo "FAILED ${key}"
done

echo "--- secrets on ${WORKER}"
bunx wrangler secret list --name "$WORKER" 2>/dev/null | grep -E '"name"' || true
