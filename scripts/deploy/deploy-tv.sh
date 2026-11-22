#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Ultra-fast native Bun deploy for apps/tv with health-gated auto-rollback.
set -euo pipefail

TARGET="${SHENRON_TV_HOST:-prd}"
REMOTE_DIR="/srv/shenron-tv-bun"
STAGE_DIR="/srv/shenron-tv-bun.next"
PREV_DIR="/srv/shenron-tv-bun.prev"

echo "== Staging apps/tv on ${TARGET}:${STAGE_DIR}"
ssh "$TARGET" "rm -rf ${STAGE_DIR} && mkdir -p ${STAGE_DIR}/src"
scp apps/tv/package.json "${TARGET}:${STAGE_DIR}/package.json"
scp apps/tv/src/*.ts "${TARGET}:${STAGE_DIR}/src/"

echo "== Activating with health gate and auto-rollback under deploy lock"
ssh "$TARGET" "flock -w 120 /run/lock/shenron-deploy.lock bash -s" <<'EOF'
set -euo pipefail
REMOTE_DIR="/srv/shenron-tv-bun"
STAGE_DIR="/srv/shenron-tv-bun.next"
PREV_DIR="/srv/shenron-tv-bun.prev"

rm -rf "$PREV_DIR"
if [ -d "$REMOTE_DIR" ]; then
  mv "$REMOTE_DIR" "$PREV_DIR"
fi
mv "$STAGE_DIR" "$REMOTE_DIR"

sudo -n systemctl restart shenron-tv-bun.service
sleep 1

if curl -fsS --max-time 5 http://127.0.0.1:8794/api/health >/dev/null && \
   curl -fsS --max-time 5 http://127.0.0.1:8794/tv >/dev/null; then
  echo "DEPLOY_OK"
else
  echo "HEALTH_FAILED — rolling back to ${PREV_DIR}" >&2
  rm -rf "$REMOTE_DIR"
  if [ -d "$PREV_DIR" ]; then
    mv "$PREV_DIR" "$REMOTE_DIR"
    sudo -n systemctl restart shenron-tv-bun.service
  fi
  exit 1
fi
EOF
