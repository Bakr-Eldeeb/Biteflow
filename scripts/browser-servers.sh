#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
temp="$(mktemp -d)"
export BITEFLOW_PORT=8189 BITEFLOW_DB="$temp/e2e.sqlite" BITEFLOW_DEMO=1
build/biteflow &
backend=$!
trap 'kill "$backend" 2>/dev/null || true; rm -rf -- "$temp"' EXIT
npm --prefix frontend run build -- --outDir "$temp/frontend"
cd frontend
npx vite preview --host 127.0.0.1 --port 5191 --strictPort --outDir "$temp/frontend"
