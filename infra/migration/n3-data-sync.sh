#!/usr/bin/env bash
# Pull the 25 GB Shenron data directory from n2 onto the kept VPS (n3).
set -euo pipefail
sudo -n install -d -o ubuntu -g ubuntu /var/lib/shenron
rsync -a --delete --info=stats2 --bwlimit=20000 \
  -e "ssh -o BatchMode=yes" \
  root@10.200.77.5:/var/lib/shenron/ /var/lib/shenron/
du -sh /var/lib/shenron
