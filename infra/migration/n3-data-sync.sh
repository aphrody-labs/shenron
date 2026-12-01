#!/usr/bin/env bash
# Pull the 25 GB Shenron data directory from n2 onto the kept VPS (n3).
#
# The transfer runs as `ubuntu`, the only account on n3 holding a key for n2, so the tree is lent
# to `ubuntu` for the duration and handed back to `shenron` (the bot's user) at the end.
set -euo pipefail

sudo -n install -d /var/lib/shenron
sudo -n chown -R ubuntu:ubuntu /var/lib/shenron

rsync -a --info=stats2 --bwlimit=20000 \
  -e "ssh -o BatchMode=yes" \
  root@10.200.77.5:/var/lib/shenron/ /var/lib/shenron/

sudo -n chown -R shenron:shenron /var/lib/shenron
du -sh /var/lib/shenron
find /var/lib/shenron -type f | wc -l
