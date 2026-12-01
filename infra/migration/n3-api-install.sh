#!/usr/bin/env bash
# Move the native Rust backend (`shenron serve`) to the kept VPS.
#
# It is the last workload still pinning n2: the site Worker reads the wiki launch configuration and
# /api/public/* from it, and the Discord bot calls it through SHENRON_API_URL. The release binary
# built on n2 is copied as-is; n3 has 6 cores and never builds Rust.
set -euo pipefail

N2=root@10.200.77.5
LANE=/opt/shenron/lanes/rust

REV=$(ssh -n -o BatchMode=yes "$N2" "cat ${LANE}/current/.revision" | tr -d '\n')
echo "release ${REV}"

sudo -n install -d -o ubuntu -g ubuntu "${LANE}/${REV}"
rsync -a --info=stats2 --bwlimit=20000 -e "ssh -o BatchMode=yes" \
  "${N2}:${LANE}/current/" "${LANE}/${REV}/"

sudo -n ln -sfn "${LANE}/${REV}" "${LANE}/current"
sudo -n ln -sfn "${LANE}/current/shenron" /opt/shenron/current/shenron
sudo -n ln -sfn "${LANE}/current/shenron-mcp" /opt/shenron/current/shenron-mcp
sudo -n ln -sfn "${LANE}/current/native" /opt/shenron/current/native

echo "--- layout"
ls -l /opt/shenron/current/
/opt/shenron/current/shenron --version 2>&1 | head -2 || true
