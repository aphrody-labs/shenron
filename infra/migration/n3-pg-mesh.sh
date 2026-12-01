#!/usr/bin/env bash
# Let n2 reach the n3 cluster over the WireGuard mesh so there is exactly one live database
# while the web tier is still hosted on n2. The public interface stays closed: only the mesh
# address is added, and only n2 is allowed in pg_hba.
set -euo pipefail

DATA=/var/lib/postgres/data

sudo -n -u postgres psql -v ON_ERROR_STOP=1 \
  -c "alter system set listen_addresses = 'localhost,10.200.77.3'" >/dev/null

if ! sudo -n grep -q '^host .*10\.200\.77\.5/32' "$DATA/pg_hba.conf"; then
  printf 'host    all             all             10.200.77.5/32          scram-sha-256\n' |
    sudo -n tee -a "$DATA/pg_hba.conf" >/dev/null
fi

sudo -n systemctl restart postgresql
sleep 4
sudo -n -u postgres psql -At -c "show listen_addresses"
ss -lntp 2>/dev/null | grep 5432 || sudo -n ss -lntp | grep 5432
