#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { printf 'BiteFlow: %s\n' "$*" >&2; exit 1; }
[[ "$(uname -s)" == Linux ]] || fail "Run this script inside Ubuntu WSL or Linux."
for dependency in node npm python3 curl; do
  command -v "$dependency" >/dev/null || fail "Install Linux $dependency inside Ubuntu."
done
[[ "$(node -p 'process.platform')" == linux ]] || fail "Windows Node.js detected. Put Linux Node.js and npm first in the WSL PATH."
npm_path="$(readlink -f "$(command -v npm)")"
case "$npm_path" in /mnt/[A-Za-z]/*|*.exe|*.cmd) fail "Windows npm detected. Activate Linux Node.js and npm in Ubuntu WSL.";; esac

export BITEFLOW_PORT="${BITEFLOW_PORT:-8080}"
export BITEFLOW_FRONTEND_PORT="${BITEFLOW_FRONTEND_PORT:-5173}"
export BITEFLOW_DB="${BITEFLOW_DB:-$PWD/biteflow-demo.sqlite}"
export BITEFLOW_DEMO="${BITEFLOW_DEMO:-1}"

python3 - "$BITEFLOW_PORT" "$BITEFLOW_FRONTEND_PORT" <<'PY'
import socket
import sys
ports = {}
for name, value in zip(("BITEFLOW_PORT", "BITEFLOW_FRONTEND_PORT"), sys.argv[1:]):
    if not value.isascii() or not value.isdecimal() or not 1 <= int(value) <= 65535:
        sys.exit(f"BiteFlow: {name} must be a TCP port from 1 to 65535.")
    ports[name] = int(value)
if len(set(ports.values())) != 2:
    sys.exit("BiteFlow: backend and frontend ports must differ.")
for name, port in ports.items():
    with socket.socket() as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind(("127.0.0.1", port))
            sock.listen()
        except OSError as exc:
            sys.exit(f"BiteFlow: {name}={port} unavailable ({exc.strerror}). Stop the listener or set a different port.")
PY

if [[ ! -x build/biteflow ]] || [[ -n "$(find backend -type f -newer build/biteflow -print -quit)" ]]; then
  scripts/build.sh
fi
if [[ ! -x frontend/node_modules/.bin/vite ]] || [[ ! -f frontend/node_modules/.package-lock.json ]] ||
   [[ frontend/package-lock.json -nt frontend/node_modules/.package-lock.json ]]; then
  npm --prefix frontend ci
fi

export BITEFLOW_STARTUP_ID="$(python3 -c 'import secrets; print(secrets.token_hex(16))')"
server=
frontend=
cleanup() {
  trap - EXIT INT TERM
  for pid in "${frontend:-}" "${server:-}"; do
    [[ -z "$pid" ]] || kill -TERM "$pid" 2>/dev/null || true
  done
  for pid in "${frontend:-}" "${server:-}"; do
    [[ -z "$pid" ]] || wait "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

await_health() {
  local pid="$1" port="$2" name="$3" headers
  for ((attempt=0; attempt<120; attempt++)); do
    kill -0 "$pid" 2>/dev/null || fail "$name exited before readiness. See the error above."
    if headers="$(curl --noproxy '*' --max-time 1 --fail --silent -D - -o /dev/null "http://127.0.0.1:$port/api/health")" &&
       printf '%s\n' "$headers" | tr -d '\r' | grep -Fxi "X-BiteFlow-Startup: $BITEFLOW_STARTUP_ID" >/dev/null; then
      return
    fi
    sleep .25
  done
  fail "$name did not reach this run's BiteFlow API on port $port. Check the listener, database path and proxy output."
}

printf 'BiteFlow database: %s\n' "$BITEFLOW_DB"
build/biteflow &
server=$!
await_health "$server" "$BITEFLOW_PORT" backend

node frontend/node_modules/vite/bin/vite.js frontend --config frontend/vite.config.ts \
  --host 127.0.0.1 --port "$BITEFLOW_FRONTEND_PORT" --strictPort &
frontend=$!
await_health "$frontend" "$BITEFLOW_FRONTEND_PORT" 'frontend proxy'
printf '\nBiteFlow ready: http://localhost:%s/\n' "$BITEFLOW_FRONTEND_PORT"
if wait -n "$server" "$frontend"; then
  fail "One service stopped. Both services are being shut down."
else
  fail "A service exited with status $?. Both services are being shut down."
fi
