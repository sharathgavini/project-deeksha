#!/bin/sh
# TrueNAS shell. Read job metadata only, without exposing other commands.
set -eu
command='bash /mnt/scg_pool_1/apps/deeksha/garmin-job/garmin.sh sync'
jobs=$(midclt call cronjob.query)
ids=$(printf '%s' "$jobs" | jq -c --arg cmd "$command" '[.[] | select(.command == $cmd) | .id]')
if [ "$ids" = '[]' ]; then
  echo 'No exact sync command found. Check for an existing equivalent job before adding one.'
  exit 1
fi
printf '%s' "$jobs" | jq --arg cmd "$command" '.[] | select(.command == $cmd) | {id,enabled,schedule}'
history=$(midclt call core.get_jobs '[["method","=","cronjob.run"]]')
printf '%s' "$history" | jq --argjson ids "$ids" '[.[] | select(.arguments[0] as $id | $ids | index($id))] | sort_by(.id) | last | if . then {state,time_started,time_finished} else "No matching run retained" end'
