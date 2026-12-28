#!/bin/sh
# Deeksha backup for the NAS. Writes one verified dump, then removes old ones.
# Photos of food are left out of it. They go into files of their own, encrypted
# for photo-backup.crt beside compose.yaml. Only the owner has the key to open
# them, and it is never on this machine.
#   sh backup.sh [--rotate-only | --dry-run] [FOLDER]
# --rotate-only  no new dump, for use after a deployment
# --dry-run      lists what a rotation would delete now, changes nothing
# FOLDER holds compose.yaml. Without it, the folder of this script is used.
# Ends with 0, with 75 if the backup is fine but the photos were not backed up or
# the folder is over the limit, or with another code on an error. Without the line "Backup written" there is
# no new backup and nothing was deleted.
set -eu
umask 077
export LC_ALL=C

DAILY=7
WEEKLY=4
ROLLBACK=2
PHOTOS=2
# Opening a part needs as much memory as the part is large.
PART_BYTES=${PART_BYTES:-268435456}
CERTIFICATE=photo-backup.crt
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

status=0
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

sql() { docker compose exec -T db psql -U deeksha -d deeksha -tAc "$1" < /dev/null; }

# Whatever goes wrong here, the backup of everything else is done already.
no_photos() {
  rm -f -- backups/photos-unfinished.*
  warn "PHOTOS ARE NOT BACKED UP. $*"
  status=75
}
backup_photos() {
  rm -f -- backups/photos-unfinished.*
  if ! there=$(sql "SELECT to_regclass('public.photos') IS NOT NULL"); then
    no_photos "The database did not answer."; return 0
  fi
  if [ "$there" != t ]; then return 0; fi
  if ! count=$(sql 'SELECT count(*) FROM photos'); then
    no_photos "The database did not answer."; return 0
  fi
  if [ "$count" = 0 ]; then return 0; fi
  if [ ! -f "$CERTIFICATE" ]; then
    no_photos "There are $count, and $CERTIFICATE is missing. See docs/PRIVATE_LAUNCH.md, D5."; return 0
  fi
  if grep -q 'PRIVATE KEY' "$CERTIFICATE"; then
    no_photos "$CERTIFICATE holds a private key. Remove it from this machine and copy only the certificate."; return 0
  fi
  if ! openssl x509 -in "$CERTIFICATE" -noout 2> /dev/null; then
    no_photos "$CERTIFICATE is no certificate, or openssl is missing."; return 0
  fi
  # Nothing is ever written before it is encrypted. The first command of a pipe
  # cannot stop the script, so it leaves a file when it is done.
  export CERTIFICATE
  if ! {
    docker compose exec -T db pg_dump -U deeksha -Fc --data-only --table=public.photos deeksha < /dev/null \
      && : > backups/photos-unfinished.done
  } | split -b "$PART_BYTES" -d -a 3 \
    --filter='openssl cms -encrypt -binary -stream -outform DER -aes-256-gcm -out "$FILE" "$CERTIFICATE"' \
    - backups/photos-unfinished.part- || [ ! -f backups/photos-unfinished.done ]; then
    no_photos "Writing them failed."; return 0
  fi
  rm -- backups/photos-unfinished.done
  set -- backups/photos-unfinished.part-*
  if [ ! -s "$1" ]; then no_photos "Nothing was written."; return 0; fi
  day=$(date +%F)
  # An earlier run of today can have had another number of parts.
  for name in $(list "photos-$day" "$photo_part"); do rm -- "backups/$name"; done
  for path in "$@"; do
    mv -- "$path" "backups/photos-$day.${path##*-}-of-$(printf %03d $#).cms"
  done
  echo "Photos written: $count photos, photos-$day in $# part(s), encrypted"
}
photo_part='\.[0-9]{3}-of-[0-9]{3}\.cms'
rotate_photos() {
  dated='[0-9]{4}-[0-9]{2}-[0-9]{2}'
  for day in $(list photos- "$dated$photo_part" | cut -c8-17 | sort -ru | tail -n +"$((PHOTOS + 1))"); do
    for name in $(list "photos-$day" "$photo_part"); do drop "$name"; done
  done
}

if [ "$mode" = backup ]; then
  mkdir -p backups
  new=backups/unfinished
  docker compose exec -T db pg_dump -U deeksha -Fc --exclude-table-data=public.photos deeksha < /dev/null > "$new"
  readable "$new"
  day=$(date +%F)
  if [ "$(date +%u)" = 7 ]; then cp "$new" "backups/weekly-$day.dump"; fi
  mv "$new" "backups/deeksha-$day.dump"
  echo "Backup written: deeksha-$day.dump"
  backup_photos
fi

rotate_dated deeksha- "$DAILY"
rotate_dated weekly- "$WEEKLY"
rotate_rollback
rotate_photos
if [ "$mode" = dry-run ]; then exit 0; fi
chown -R --reference=. backups

# Counts every file in the folder, also those that are never rotated.
sizes=$(find backups -type f -exec ls -ln {} + | sort -k5,5nr)
total=$(printf '%s\n' "$sizes" | awk '{ sum += $5 } END { printf "%.0f", sum }')
if [ "$total" -gt "$LIMIT_BYTES" ]; then
  warn "Backups use $total bytes, more than $LIMIT_BYTES. No backup was lost. Largest files:"
  printf '%s\n' "$sizes" | head -n 5 >&2
  status=75
fi
exit "$status"
