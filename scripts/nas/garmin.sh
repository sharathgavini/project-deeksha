#!/bin/bash
# Run from the NAS host. No token, credentials or raw health data on disk.
set -euo pipefail
cd -- "$(dirname -- "$0")"
if [[ $# != 2 || ! "$1" =~ ^[1-9][0-9]*$ || -z "$2" ]]; then
  echo "Usage: bash garmin.sh ACCOUNT_ID USERNAME" >&2
  exit 2
fi
exec 9>.garmin-import.lock
flock -n 9 || { echo "Garmin import already running" >&2; exit 1; }
docker exec -i garmin-mcp node --input-type=module < garmin.mjs |
  docker exec -i deeksha-app-1 node --max-old-space-size=48 src/importGarmin.ts "$1" "$2"
