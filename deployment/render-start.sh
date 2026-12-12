#!/bin/bash
set -euo pipefail
if [ "$(id -u)" = 0 ]; then
    chown -R biteflow /data
    chmod 750 /data
    exec setpriv --reuid=10001 --regid="$(id -g biteflow)" --init-groups bash "$0" "$@"
fi

export BF_WEB_PORT="${PORT:-10000}"

: "${BITEFLOW_ADMIN_EMAIL:?Missing admin email}"
: "${BITEFLOW_ADMIN_PASSWORD:?Missing admin password}"

if [ ! -s "$BITEFLOW_DB" ] || \
   [ "$(sqlite3 "$BITEFLOW_DB" "SELECT COUNT(*) FROM users WHERE role='admin' AND active=1;")" = "0" ]; then
    printf '%s\n' "$BITEFLOW_ADMIN_PASSWORD" | \
        /app/biteflow --init-admin "$BITEFLOW_ADMIN_EMAIL"
fi

unset BITEFLOW_ADMIN_PASSWORD BITEFLOW_ADMIN_EMAIL

/app/biteflow &
api_pid=$!

bash /opt/biteflow/web-start.sh &
web_pid=$!

trap 'kill "$api_pid" "$web_pid" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT

wait -n "$api_pid" "$web_pid"
