#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Plan, build and activate a native Shenron systemd release (ADR 0010, zero Docker).
#
#   scripts/deploy/release.sh [--build-only | --ship-only | --auto | --plan] [revision]
#
#   --plan   print what --auto would do against the revisions production runs, change nothing
#   --auto   compare the revision (default origin/main) with what each systemd service runs
#            (scripts/deploy/active-release.ts), build native Bun 1.4.5 binaries for the changed
#            lanes, and activate via scripts/ops/cutover-systemd-prd.ts under
#            /run/lock/shenron-deploy.lock.
#            Exit 0 with nothing to do; exit 78 on migration HOLD; exit 65 on unclassified path.
set -euo pipefail
HERE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(cd -- "$HERE/../.." && pwd)
mode=all
case "${1:-}" in
  --build-only) mode=build; shift ;;
  --ship-only) mode=ship; shift ;;
  --auto) mode=auto; shift ;;
  --plan) mode=plan; shift ;;
  -h | --help) sed -n '3,12p' "$0"; exit 0 ;;
esac

build_native() {
  bun "$ROOT/scripts/deploy/environment.ts" --check
  bun "$ROOT/scripts/build/server.ts" --target linux-x64 --flavor production
  bun "$ROOT/scripts/build/bot.ts" --target linux-x64
}

activate_systemd() {
  local host="${SHENRON_DEPLOY_HOST:-prd}"
  if [ "${SHENRON_DEPLOY_TARGET:-}" = "local" ]; then
    bun "$ROOT/scripts/ops/cutover-systemd-prd.ts" --apply --local
  else
    bun "$ROOT/scripts/ops/cutover-systemd-prd.ts" --apply --host "$host"
  fi
}

if [ "$mode" = auto ] || [ "$mode" = plan ]; then
  SOURCE=${SHENRON_SOURCE_REPO:-$(git -C "$HERE" rev-parse --show-toplevel)}
  git -C "$SOURCE" fetch -q origin
  head=$(git -C "$SOURCE" rev-parse --verify "${1:-${SHENRON_BUILD_REVISION:-origin/main}}^{commit}")
  lanes() { bun "$HERE/lanes.ts" "$@"; }
  services=
  holds=
  declare -A active_revs=()
  declare -A pid_map=()
  for service in site bot; do
    bun "$HERE/active-release.ts" "$service" > "/tmp/shenron-active-$service.$$" &
    pid_map[$service]=$!
  done
  for service in site bot; do
    wait "${pid_map[$service]}" || true
    active_revs[$service]=$(cat "/tmp/shenron-active-$service.$$" 2>/dev/null || true)
    rm -f "/tmp/shenron-active-$service.$$"
  done
  declare -A cached_plans=()
  for service in site bot; do
    base=${active_revs[$service]}
    if [ -z "$base" ]; then
      echo "== $service: no active revision found, full native release"
      services="$services $service"
      continue
    fi
    git -C "$SOURCE" cat-file -e "$base^{commit}" 2>/dev/null || {
      echo "== $service runs $base, unknown to this clone: full native release"
      services="$services $service"
      continue
    }
    if [ -z "${cached_plans[$base]:-}" ]; then
      cached_plans[$base]=$(cd "$SOURCE" && lanes plan --base "$base" --head "$head" --format json)
    fi
    plan=${cached_plans[$base]}
    echo "== $service: $base -> $head"
    PLAN="$plan" SERVICE="$service" bun -e '
      const plan = JSON.parse(process.env.PLAN);
      const lines = [
        `   base ${plan.base.slice(0, 12)} -> head ${plan.head.slice(0, 12)}, ${plan.changedFiles} files`,
        `   rebuild: ${plan.rebuild.join(" ") || "nothing"}`,
        `   restart: ${plan.services.join(" ") || "nothing"}`,
        ...Object.entries(plan.holds).map(([hold, files]) => `   HOLD ${hold}: ${files.join(" ")}`),
        ...(plan.infraNotices.length ? [`   Infra must apply: ${plan.infraNotices.join(" ")}`] : []),
        ...(plan.unclassified.length ? [`   UNCLASSIFIED: ${plan.unclassified.join(" ")}`] : []),
      ];
      console.log(lines.join("\n"));
      if (plan.unclassified.length) process.exit(65);
    ' || { echo "Unclassified paths: classify them in deploy/environment.json" >&2; exit 65; }
    if PLAN="$plan" SERVICE="$service" bun -e 'process.exit(JSON.parse(process.env.PLAN).services.includes(process.env.SERVICE) ? 0 : 1)'; then
      services="$services $service"
    fi
    held=$(PLAN="$plan" bun -e 'console.log(Object.keys(JSON.parse(process.env.PLAN).holds).join(" "))')
    [ -z "$held" ] || holds="$held"
  done
  services=${services# }
  if [ -z "$services" ]; then
    echo "== nothing to deploy: no service artifact changes at $head"
    exit 0
  fi
  if [ -n "$holds" ] && [ "${SHENRON_ACCEPT_HOLDS:-0}" != 1 ]; then
    echo "== HOLD ($holds): apply them by hand (docs/operations/deploy.md), then rerun with SHENRON_ACCEPT_HOLDS=1" >&2
    exit 78
  fi
  echo "== release $head for: $services"
  [ "$mode" = auto ] || exit 0
  build_native
  activate_systemd
  exit 0
fi

if [ "$mode" != ship ]; then
  build_native
fi
if [ "$mode" != build ]; then
  activate_systemd
fi
