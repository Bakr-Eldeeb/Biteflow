#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../frontend"
if [[ "${BITEFLOW_BROWSER_SINGLE:-0}" != 1 ]]; then exec npm test -- "$@"; fi
# Single-process Chromium cannot safely reuse a process after closing its last context.
mapfile -t cases < <(node node_modules/@playwright/test/cli.js test --list "$@" | sed -nE 's/^ +([^ ]+\.spec\.ts:[0-9]+):[0-9]+ .*/\1/p')
(( ${#cases[@]} > 0 ))
for spec in "${cases[@]}"; do node node_modules/@playwright/test/cli.js test "$spec" --reporter=line; done
