#!/bin/bash
# Private NAS folder. Never trace the pipe or copy the Garmin secret.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
fail() { echo "$*" >&2; exit 1; }
exec 9>.garmin-import.lock
flock -n 9 || fail "Garmin import already running or flock unavailable"

# Check the account before reading the archive. The importer also checks it
# in the same SQL statement as each write.
check() {
  [[ -s garmin.mjs ]] || fail "Missing garmin.mjs"
  docker exec -i garmin-mcp node --input-type=module - check < garmin.mjs || fail "Check Garmin container, tools and bearer configuration"
  docker exec deeksha-app-1 node --input-type=module -e '
    import pg from "pg";
    const db=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000});
    try {
      await db.connect();
      await db.query("SELECT 1 FROM garmin_days,garmin_activities LIMIT 0");
      const [id,name]=process.argv.slice(1);
      if(id){
        const r=await db.query("SELECT 1 FROM users WHERE id=$1 AND name=$2 AND NOT EXISTS (SELECT 1 FROM garmin_days WHERE owner<>$1)",[id,name]);
        if(!r.rowCount)process.exitCode=1;
      }
    } catch { process.exitCode=1 } finally { await db.end() }
  ' "$@" || fail "Check Deeksha database, schema and account binding"
}
identity() {
  [[ $# == 2 && "$1" =~ ^[1-9][0-9]{0,9}$ && "$2" =~ ^[a-z0-9._-]{2,50}$ ]] || fail "Expected numeric ID and exact username"
}
today=$(TZ=Asia/Kolkata date +%F)
valid_date() {
  [[ "$1" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && "$1" > 1999-12-31 && "$1" == "$(date -u -d "$1" +%F 2>/dev/null)" ]]
}
case "${1:-}" in
  check)
    [[ $# == 1 ]] || fail "Usage: check"
    check
    echo "Garmin tools, authentication and Deeksha schema checked. No archive read."
    exit 0 ;;
  bind)
    shift
    identity "$@"
    [[ ! -e owner ]] || fail "Already bound. Review the installed owner file."
    check "$@"
    (set -C; printf '%s %s\n' "$1" "$2" > owner)
    echo "Account bound. No sync scheduled."
    exit 0 ;;
  sync)
    [[ $# == 1 ]] || fail "Usage: sync"
    cursor=$(date -u -d "$today -6 days" +%F)
    until_day=$today ;;
  fill)
    [[ $# == 3 ]] && valid_date "$2" && valid_date "$3" || fail "Usage: fill YYYY-MM-DD YYYY-MM-DD"
    [[ ! "$2" > "$3" && ! "$3" > "$today" ]] || fail "Range must be ordered and end no later than today"
    cursor=$2
    until_day=$3 ;;
  *) fail "Use check, bind ID USERNAME, sync or fill FROM TO" ;;
esac
[[ -f owner && ! -L owner ]] || fail "Bind a real account first"
read -r id name < owner
identity "$id" "$name"
check "$id" "$name"
# A failed window can be retried without repeating earlier committed weeks.
while :; do
  last=$(date -u -d "$cursor +6 days" +%F)
  if [[ "$last" > "$until_day" ]]; then last=$until_day; fi
  # Read fully first, so that a failed read never starts the importer.
  if ! packet=$(docker exec -i -e "GARMIN_FROM=$cursor" -e "GARMIN_TO=$last" garmin-mcp node --input-type=module < garmin.mjs) ||
    ! printf '%s\n' "$packet" | docker exec -i deeksha-app-1 node --max-old-space-size=48 src/importGarmin.ts "$id" "$name"; then
    fail "Garmin stopped at $cursor through $last. Check coverage and retry: fill $cursor $until_day"
  fi
  [[ "$last" != "$until_day" ]] || break
  cursor=$(date -u -d "$last +1 day" +%F)
done
