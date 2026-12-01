#!/usr/bin/env bash
# Enable TLS on the n3 PostgreSQL cluster (Hyperdrive refuses plaintext origins)
# and require scram-sha-256 for TCP connections coming from the cloudflared tunnel.
set -euo pipefail

DATA=/var/lib/postgres/data

if ! sudo -n test -f "$DATA/server.crt"; then
  sudo -n openssl req -new -x509 -days 3650 -nodes -text \
    -out "$DATA/server.crt" -keyout "$DATA/server.key" \
    -subj "/CN=db.dragonballfr.com" 2>/dev/null
  sudo -n chown postgres:postgres "$DATA/server.crt" "$DATA/server.key"
  sudo -n chmod 600 "$DATA/server.key"
  echo "certificate generated"
else
  echo "certificate already present"
fi

sudo -n -u postgres psql -v ON_ERROR_STOP=1 -c "alter system set ssl = on" >/dev/null
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -c "alter system set ssl_cert_file = 'server.crt'" >/dev/null
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -c "alter system set ssl_key_file = 'server.key'" >/dev/null
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -c "alter system set listen_addresses = 'localhost'" >/dev/null
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -c "alter system set password_encryption = 'scram-sha-256'" >/dev/null

if ! sudo -n grep -q '^host *all *all *127.0.0.1/32 *scram-sha-256' "$DATA/pg_hba.conf"; then
  sudo -n sed -i -E 's|^host +all +all +127\.0\.0\.1/32 +.*|host    all             all             127.0.0.1/32            scram-sha-256|' "$DATA/pg_hba.conf"
  echo "pg_hba.conf updated"
fi

sudo -n systemctl reload postgresql
sleep 2

echo "--- ssl status"
sudo -n -u postgres psql -At -c "show ssl"
echo "--- hba (host lines)"
sudo -n grep -E '^host' "$DATA/pg_hba.conf"
