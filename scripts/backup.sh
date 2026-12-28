#!/bin/sh
# Deeksha backup for the NAS. Writes one verified dump, then removes old ones.
#   sh backup.sh [--rotate-only | --dry-run] [FOLDER]
# --rotate-only  no new dump, for use after a deployment
# --dry-run      lists what a rotation would delete now, changes nothing
# FOLDER holds compose.yaml. Without it, the folder of this script is used.
# Ends with 0, with 75 if the backup is fine but the folder is over the limit,
# or with another code on an error. Without the line "Backup written" there is
# no new backup and nothing was deleted.
set -eu
umask 077
export LC_ALL=C

DAILY=7
WEEKLY=4
ROLLBACK=2
LIMIT_BYTES=${LIMIT_BYTES:-5000000000}

mode=backup
case ${1:-} in
  --rotate-only | --dry-run) mode=${1#--}; shift ;;
  -*) echo "Unknown option: $1" >&2; exit 2 ;;
esac
cd "${1:-$(dirname "$0")}"
if [ ! -f compose.yaml ]; then
  echo "No compose.yaml in $(pwd). Not a Deeksha folder." >&2
  exit 2
fi

warn() { echo "WARNING: $*" >&2; }

# Reads the whole file, so a damaged one is noticed today.
readable() { docker compose exec -T db pg_restore -f /dev/null < "$1"; }

# Names in backups that start with $1 and whose rest matches $2 completely.
# Only regular files: no folders, no links, no unusual characters.
list() {
  for path in backups/"$1"*; do
    if [ ! -f "$path" ] || [ -L "$path" ]; then continue; fi
    case ${path#backups/} in *[!A-Za-z0-9._-]*) continue ;; esac
    printf '%s\n' "${path#backups/}" | grep -Ex -- "$1$2" || true
  done
}

drop() {
  if [ "$mode" = dry-run ]; then
    echo "Would delete backups/$1"
  else
    rm -- "backups/$1"
    echo "Deleted backups/$1"
  fi
}

# Daily and weekly names hold the date, so they sort by name.
rotate_dated() {
  for name in $(list "$1" '[0-9]{4}-[0-9]{2}-[0-9]{2}\.dump' | sort -r | tail -n +"$(($2 + 1))"); do
    drop "$name"
  done
}

# Rollback copies, before-COMMIT[-SUFFIX][.dump], go by modification time.
# Only what is older than the newest $ROLLBACK readable copies is deleted.
rotate_rollback() {
  names=$(list before- '[0-9a-f]{7,40}(-[A-Za-z0-9-]+)?(\.dump)?')
  # Unquoted on purpose: list allows no spaces or wildcards in names.
  set -- $names
  if [ $# -le "$ROLLBACK" ]; then return 0; fi
  good=0
  old=
  for name in $(cd backups && ls -1t -- "$@"); do
    if [ "$good" -ge "$ROLLBACK" ]; then
      old="$old $name"
    elif readable "backups/$name"; then
      good=$((good + 1))
    else
      warn "Rollback copy cannot be read, kept: backups/$name"
    fi
  done
  if [ "$good" -lt "$ROLLBACK" ]; then
    warn "Only $good readable rollback copies. Nothing deleted among them."
  fi
  for name in $old; do drop "$name"; done
}

if [ "$mode" = backup ]; then
  mkdir -p backups
  new=backups/unfinished
  docker compose exec -T db pg_dump -U deeksha -Fc deeksha < /dev/null > "$new"
  readable "$new"
  day=$(date +%F)
  if [ "$(date +%u)" = 7 ]; then cp "$new" "backups/weekly-$day.dump"; fi
  mv "$new" "backups/deeksha-$day.dump"
  echo "Backup written: deeksha-$day.dump"
fi

rotate_dated deeksha- "$DAILY"
rotate_dated weekly- "$WEEKLY"
rotate_rollback
if [ "$mode" = dry-run ]; then exit 0; fi
chown -R --reference=. backups

# Counts every file in the folder, also those that are never rotated.
sizes=$(find backups -type f -exec ls -ln {} + | sort -k5,5nr)
total=$(printf '%s\n' "$sizes" | awk '{ sum += $5 } END { printf "%.0f", sum }')
if [ "$total" -gt "$LIMIT_BYTES" ]; then
  warn "Backups use $total bytes, more than $LIMIT_BYTES. No backup was lost. Largest files:"
  printf '%s\n' "$sizes" | head -n 5 >&2
  exit 75
fi
