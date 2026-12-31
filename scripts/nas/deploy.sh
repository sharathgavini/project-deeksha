#!/bin/sh
# Installs one version of Deeksha on the NAS, or goes back to the one before.
#   sh deploy.sh            installs what lies beside this script
#   sh deploy.sh rollback   starts the version from before the last deployment
# Runs in a folder of its own inside the app folder. It backs up the database
# first and only ever replaces the app. It never touches volumes, .env or a
# Compose file, deletes no backup and restores no database.
# The last line starts with DONE or FAILED.
set -eu
umask 077
export LC_ALL=C

IMAGE=${DEEKSHA_IMAGE:-deeksha}
MIN_FREE_KB=${MIN_FREE_KB:-2097152}
WAIT=${WAIT:-90}

here=$(cd "$(dirname "$0")" && pwd)
# The web shell can sign out at any time. The work goes on without it, and what
# it says stays in the log.
if [ "${1:-}" != --inside ]; then
  log=$here/last.log
  if ! flock -n "$here/lock" true; then
    echo "FAILED, another deployment is still running. See: tail -n 20 $log"
    exit 1
  fi
  : > "$log"
  nohup setsid sh "$here/deploy.sh" --inside "$@" > "$log" 2>&1 < /dev/null &
  work=$!
  tail -n +1 -f --pid="$work" "$log"
  wait "$work"
  exit
fi
action=${2:-install}

changed=
new=
finish() {
  code=$?
  trap - EXIT
  # A backup that was not finished.
  if [ -n "$new" ]; then rm -f -- "$new"; fi
  if [ "$code" -ne 0 ] && [ -z "$changed" ]; then
    echo "Nothing was changed."
    echo "FAILED, old version still running"
  fi
  exit "$code"
}
trap finish EXIT
stop() { echo "PROBLEM: $*"; exit 1; }

exec 9> "$here/lock"
flock -n 9 || stop "Another deployment is still running."

cd "$here/.."
for file in compose.yaml .env; do
  [ -f "$file" ] || stop "No $file in $(pwd). This is not the app folder."
done
[ -d backups ] || stop "No backups folder in $(pwd). This is not the app folder."
docker compose config --images 2> /dev/null | grep -qx "$IMAGE:local" \
  || stop "Compose does not run $IMAGE:local here."

running() {
  id=$(docker compose ps -q app) && [ -n "$id" ] \
    && docker inspect -f '{{.Image}}' "$id"
}
id_of() { docker image inspect -f '{{.Id}}' "$1" 2> /dev/null; }
# The server only listens once the database answered and has its tables.
answers() {
  docker compose exec -T app node -e \
    'fetch("http://127.0.0.1:3000/",{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' \
    < /dev/null > /dev/null 2>&1
}
# Three answers in a row, so that an app that restarts all the time is none.
healthy() {
  end=$(($(date +%s) + WAIT))
  good=0
  while [ "$(date +%s)" -lt "$end" ]; do
    if [ "$(running)" = "$1" ] && answers; then
      good=$((good + 1))
      if [ "$good" -ge 3 ]; then return 0; fi
    else
      good=0
    fi
    sleep 1
  done
  return 1
}
# Only the app. The database keeps running as it is.
start() {
  docker tag "$1" "$IMAGE:local" \
    && docker compose up -d --no-build --no-deps app 2>&1 \
    && healthy "$(id_of "$1")"
}

old=$(running) || stop "The app is not running."
docker compose exec -T db pg_isready -q -U deeksha < /dev/null \
  || stop "The database does not answer."

if [ "$action" = rollback ]; then
  [ -s "$here/previous" ] || stop "No earlier version is noted here."
  back=$(cat "$here/previous")
  target=$(id_of "$back") || stop "The image $back is gone."
  if [ "$old" = "$target" ]; then
    changed=no
    healthy "$target" || { echo "FAILED, the earlier version is chosen and does not answer"; exit 1; }
    echo "DONE, the earlier version was already running"
    exit 0
  fi
  echo "Going back to $back ..."
  changed=yes
  if start "$back"; then
    echo "The database was not restored. Nothing you entered is lost."
    echo "DONE, the earlier version is running"
    exit 0
  fi
  echo "FAILED, the earlier version does not answer. See: docker compose logs --tail 50 app"
  exit 1
fi
[ "$action" = install ] || stop "Unknown action: $action"

commit=$(cat "$here/commit")
case $commit in *[!0-9a-f]* | "") stop "No version is named here." ;; esac
echo "Checking $commit ..."
(cd "$here" && sha256sum -c --status image.sha256) \
  || stop "The checksum of the image is wrong."
root=$(docker info -f '{{.DockerRootDir}}')
[ -d "$root" ] || root=.
for place in . "$root"; do
  free=$(df -Pk "$place" | awk 'NR==2 {print $4}')
  [ "$free" -ge "$MIN_FREE_KB" ] || stop "Not enough free space: $((free / 1024)) MB, needs $((MIN_FREE_KB / 1024)) MB."
done
# Otherwise a failed start could not be told from the state before.
answers || stop "The app that runs now does not answer, so there is nothing safe to go back to."

echo "Backing up the database ..."
# As in backup.sh, photos of food never land in a file that is not encrypted.
new=backups/unfinished-$commit
docker compose exec -T db pg_dump -U deeksha -Fc \
  --exclude-table-data=public.photos deeksha < /dev/null > "$new"
[ -s "$new" ] || stop "The backup is empty."
docker compose exec -T db pg_restore --list < "$new" > /dev/null \
  || stop "The backup cannot be read."
docker compose exec -T db pg_restore -f /dev/null < "$new" \
  || stop "The backup cannot be read."
backup=backups/before-$commit.dump
[ ! -e "$backup" ] || backup=backups/before-$commit-$(date +%Y%m%d-%H%M%S).dump
chmod 600 "$new"
chown --reference=backups "$new" 2> /dev/null || true
mv -n -- "$new" "$backup"
[ -s "$backup" ] || stop "The backup could not be kept."
new=
echo "Backup written and read back: $backup"

echo "Loading the image ..."
docker load -q -i "$here/image.tar"
next=$(id_of "$IMAGE:$commit") || stop "The file does not hold $IMAGE:$commit."
if [ "$next" = "$old" ]; then
  changed=no
  rm -f -- "$here/image.tar" "$here/bundle.tar"
  echo "DONE, $commit was already running"
  exit 0
fi
# The name moves on only when there is something new to go back to.
docker tag "$old" "$IMAGE:before-$commit"
echo "$IMAGE:before-$commit" > "$here/previous"

echo "Starting $commit ..."
changed=yes
if start "$IMAGE:$commit"; then
  rm -f -- "$here/image.tar" "$here/bundle.tar"
  echo "The version before is kept as $IMAGE:before-$commit"
  echo "DONE, $commit is running"
  exit 0
fi
echo "PROBLEM: $commit did not answer within $WAIT seconds. Going back ..."
if start "$IMAGE:before-$commit"; then
  echo "FAILED, old version still running"
else
  echo "FAILED, and the old version does not answer either. See: docker compose logs --tail 50 app"
fi
exit 1
