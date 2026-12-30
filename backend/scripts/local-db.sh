#!/bin/sh
# Starts or stops a private PostgreSQL for development and tests, on port 5433 and this computer only.
# It keeps its files in backend/.local-db and never touches another PostgreSQL installation.
# Usage: PG_BIN=/path/to/postgresql/bin sh scripts/local-db.sh start|stop
set -e
cd "$(dirname "$0")/.."
PATH="${PG_BIN:+$PG_BIN:}$PATH"
case "$1" in
  start)
    # "trust" needs no password. That is fine for sample data that only this computer can reach.
    [ -d .local-db ] || initdb -D .local-db -U solmare -A trust -E UTF8 --no-locale > /dev/null
    pg_ctl -D .local-db -o "-p 5433 -c listen_addresses=localhost" -l .local-db/server.log -w start > /dev/null 2>&1 < /dev/null
    for name in solmare solmare_test; do createdb -h localhost -p 5433 -U solmare "$name" 2> /dev/null || true; done
    echo "PostgreSQL is running on localhost:5433" ;;
  stop) pg_ctl -D .local-db -w stop ;;
  *) echo "Use start or stop"; exit 1 ;;
esac
