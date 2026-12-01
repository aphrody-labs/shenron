#!/usr/bin/env bash
# One-shot: create the Shenron role + database on n3 from the DATABASE_URL copied from n2.
set -euo pipefail

URL=$(sudo -n grep -m1 '^DATABASE_URL=' /etc/shenron/server.env | cut -d= -f2-)
URL=${URL%\"}; URL=${URL#\"}
URL=${URL%\'}; URL=${URL#\'}

rest=${URL#*://}
userpass=${rest%%@*}
hostpart=${rest#*@}
DBUSER=${userpass%%:*}
DBPASS=${userpass#*:}
DBNAME=${hostpart#*/}
DBNAME=${DBNAME%%\?*}

echo "parsed: user=${DBUSER} db=${DBNAME} secret_len=${#DBPASS}"

psqlq() { sudo -n -u postgres psql -At -c "$1"; }

if [ "$(psqlq "select count(*) from pg_roles where rolname = '${DBUSER}'")" = "0" ]; then
  sudo -n -u postgres psql -v ON_ERROR_STOP=1 \
    -c "create role \"${DBUSER}\" login superuser password '${DBPASS}'" >/dev/null
  echo "role ${DBUSER} created"
else
  sudo -n -u postgres psql -v ON_ERROR_STOP=1 \
    -c "alter role \"${DBUSER}\" login superuser password '${DBPASS}'" >/dev/null
  echo "role ${DBUSER} updated"
fi

if [ "$(psqlq "select count(*) from pg_database where datname = '${DBNAME}'")" = "0" ]; then
  sudo -n -u postgres createdb -O "${DBUSER}" "${DBNAME}"
  echo "database ${DBNAME} created"
else
  echo "database ${DBNAME} already present"
fi

echo "--- roles"
psqlq "select rolname from pg_roles where rolname not like 'pg\\_%'"
echo "--- databases"
psqlq "select datname from pg_database where not datistemplate"
