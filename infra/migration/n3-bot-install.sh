#!/usr/bin/env bash
# Install the Discord gateway bot on the kept VPS (n3): system user, release tree
# pulled from n2 over the mesh, and the layout the unit expects under /opt/shenron.
set -euo pipefail

N2=root@10.200.77.5
LANE=/opt/shenron/lanes/bot

getent group shenron >/dev/null || sudo -n groupadd --system shenron
getent passwd shenron >/dev/null ||
  sudo -n useradd --system --gid shenron --home-dir /var/lib/shenron --shell /usr/sbin/nologin shenron

REV=$(ssh -n -o BatchMode=yes "$N2" "cat ${LANE}/current/.revision" | tr -d '\n')
echo "release ${REV}"

sudo -n install -d -o ubuntu -g ubuntu "${LANE}/${REV}"
rsync -a --info=stats2 --bwlimit=20000 -e "ssh -o BatchMode=yes" \
  "${N2}:${LANE}/current/" "${LANE}/${REV}/"

sudo -n ln -sfn "${LANE}/${REV}" "${LANE}/current"
sudo -n install -d /opt/shenron/current
sudo -n ln -sfn "${LANE}/current/shenron-bot" /opt/shenron/current/shenron-bot
sudo -n ln -sfn "${LANE}/current/share" /opt/shenron/current/share
sudo -n ln -sfn "${LANE}/current/skia.linux-x64-gnu.node" /opt/shenron/current/skia.linux-x64-gnu.node
sudo -n install -d -o shenron -g shenron /var/log/shenron
sudo -n chown -R shenron:shenron /var/lib/shenron

echo "--- layout"
ls -l /opt/shenron/current/
"${LANE}/current/shenron-bot" --version 2>&1 | head -3 || true
