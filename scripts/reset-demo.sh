#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
echo 'Stop BiteFlow first. This resets only biteflow-demo.sqlite and its SQLite sidecars.'
read -r -p 'Type RESET to delete local demonstration data: ' answer
[[ "$answer" == RESET ]] || exit 1
rm -f -- biteflow-demo.sqlite biteflow-demo.sqlite-shm biteflow-demo.sqlite-wal
