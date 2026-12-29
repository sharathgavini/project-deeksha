# 07B · Garmin archive to Deeksha

This opt-in NAS job reads the existing Garmin MCP service. Setup lists tools only. The service keeps two stores: an archive that grows only when its own backfill runs, and recent data covering about 30 days that its daily refresh updates. The reader asks for recovery with source auto, which uses whichever store has the day, and merges recent activities into the archive list by ID. It does not trigger Garmin Connect login, run sync_now, change Garmin configuration or use any AI credits. Leave the existing Garmin archive refresh in place. Import after it finishes. The job uses three read-only tools, get_recovery_for_date, get_activities_by_date_range and get_recent_activities, through the Garmin container's loopback MCP endpoint. The existing MCP_BEARER_TOKEN stays inside that process environment. No browser cookie, OAuth refresh token, public URL or extra listening port is required.

## Deploy the application

For the running Deeksha stack only. First check that the current branch contains 07B, the tree is clean and Docker Desktop is running. In PowerShell, using the existing release settings:

```powershell
Set-Location D:\git\project-deeksha
$release = 'D:\deeksha-release\07B'
New-Item -ItemType Directory -Force -Path $release | Out-Null
Copy-Item -LiteralPath D:\deeksha-release\nas.json -Destination $release
node scripts/nas/bundle.ts $release
if ($LASTEXITCODE) { throw 'Release build failed' }
Get-Content "$release\DEPLOY.txt"
```

A prepared release only needs the final Get-Content command. Follow the printed steps on the trusted home LAN. Paste the generated checksum-specific line into TrueNAS → System → Shell. After Waiting, run the following in the same PowerShell session within three minutes.

```powershell
& "$release\send-to-nas.cmd"
```

Check for DONE in TrueNAS. The existing installer verifies the image, takes a database rollback copy and updates the app only. The LAN transfer is unencrypted. See [NAS.md](NAS.md) for rollback. Deploying leaves Garmin imports disabled. Test Health → Recovery with an empty week first.

## Install and check before private launch

The host job is separate from the application. On b7f1f44 the database importer is already present, but the bundled reader and host script predate date-range fill. Use the new pair together. No application restart is required. The generated Windows handoff file for this release is in the owner's Deeksha-deploy/Garmin folder outside Git. Copy SETUP.txt as one block into the trusted TrueNAS shell. It checks the embedded archive checksum, refuses to replace an existing garmin-job folder and runs only check. Review scripts/nas/garmin.sh and garmin.mjs before installing.

Alternatively, copy the two LF files from this checkout into a new private garmin-job directory beside compose.yaml using a trusted transfer. On a later image containing these changes the equivalent fresh installation is:

```sh
cd /mnt/scg_pool_1/apps/deeksha &&
mkdir -m 700 garmin-job &&
docker cp deeksha-app-1:/app/scripts/nas/garmin.sh garmin-job/ &&
docker cp deeksha-app-1:/app/scripts/nas/garmin.mjs garmin-job/ &&
bash garmin-job/garmin.sh check
```

The host needs GNU date, bash, flock and Docker. Check queries the local Garmin MCP tool list using its in-container bearer and verifies the Deeksha database schema. It reads no activities or recovery data. It cannot verify the archive contents, watch freshness or successful ingestion. For an upgrade, pause the previous job, preserve its owner file if present, replace both scripts together and run check. The old positional command is retired. Do not schedule both versions.

## Enable only after private launch

Real Garmin data belongs only in the intended private account. Retire synthetic accounts and review backup access and planning grants first. A planning grant can read these summaries. Only a full database backup includes them. Rolling back the app does not remove imported data.

On TrueNAS, inspect the account list locally. Never paste it into chat. Replace ACCOUNT_ID and EXACT_USERNAME below with the matching real account. Bind once. The private owner file stays on the NAS. Bind refuses an existing file or an account mismatch. Before restoring or replacing the database, disable the job and reverify the destination and Garmin source.

```sh
cd /mnt/scg_pool_1/apps/deeksha
docker compose exec -T db psql -U deeksha -d deeksha -c 'SELECT id,name FROM users ORDER BY id'
bash garmin-job/garmin.sh bind ACCOUNT_ID 'EXACT_USERNAME'
bash garmin-job/garmin.sh sync
```

Verify one known day in Health → Recovery and check the other account has no readings. Only then fill earlier history. Supply an inclusive range of India dates covered by the archive or the recent data. Days in neither store need a backfill in the Garmin service first, so fill each side of such a gap separately. For example:

```sh
bash garmin-job/garmin.sh fill 2026-11-01 2026-11-30
```

Fill runs oldest first in windows of at most seven days. A failed or entirely empty window stops the run and prints a retry range. An empty one says that Garmin has no readings for those dates. Earlier successful windows remain committed. Check upstream coverage before skipping any gap. Never interpret an absent reading as zero. Repeating a range updates matching rows. Sync and fill use one nonblocking lock, so run large fills outside scheduled jobs.

In TrueNAS Cron Jobs choose a trusted Docker-capable account. Suggested local schedule is minute 15 and hours 6,13,21 if after Garmin archive refresh. Keep standard error visible. Email delivery is parked. Check manually until configured.

```sh
bash /mnt/scg_pool_1/apps/deeksha/garmin-job/garmin.sh sync
```

Alternatively, copy `scripts/nas/garmin-schedule.py` to the NAS and run the following from the directory containing the copy. Preview checks the installed importer, its owner file and existing cron commands. The installer preserves an existing enabled job's schedule. Check Cron Jobs manually for wrapper scripts with unrelated names before applying. The new job runs as root to access Docker, at 06:15, 13:15 and 21:15 NAS local time. Apply checks connectivity before scheduling. Verify a completed import separately. Use either this script or a job made by hand, never both.

```sh
python3 garmin-schedule.py
python3 garmin-schedule.py --apply
```

Disable the job before rollback. Keep one Garmin source mapped to one person. Do not publish any ports or move credentials. Recheck after any Garmin container or schema change.

To inspect the schedule and latest recorded run, run `sh garmin-status.sh` on TrueNAS using a copy of `scripts/nas/garmin-status.sh`. It matches the command above and prints job metadata only.

## Known gaps

Seen on 29 December 2026. The Garmin service holds nothing for these dates, so Deeksha cannot import them: before November 2025, 10 to 16 December 2025, 17 June to 22 August 2026 and 17 to 29 November 2026. Its own backfill has to run first. That command belongs to the Garmin service, not to this repository. The owner was given one for the 2026 gaps, and whether it ran is not confirmed. Afterwards run these. A range that is still empty stops with a message and changes nothing.

```sh
cd /mnt/scg_pool_1/apps/deeksha
bash garmin-job/garmin.sh fill 2026-06-17 2026-08-22
bash garmin-job/garmin.sh fill 2026-11-17 2026-11-29
```

Recent data reaches back about 30 days, so without a scheduled sync later days are lost in the same way.

## Data and limits

- Seven India dates per sync, up to seven per fill window, one request at a time. Source timestamps and GPS tracks are not copied. The date shown as checked is the archive read time, not proof that the watch synced.
- Up to 500 activities per window. The view returns up to 50 per day. A truncated, malformed, empty or failed batch aborts. Missing metrics display as Not recorded. A later non-null measurement updates the existing value. A blank does not erase a previous reading. An upstream deletion is not propagated. Activities are deduplicated by ID and can move to a corrected day.
- The owner and date index bounds history reads. A single SQL statement updates both stores. Imported summaries are retained in the database. They do not overwrite manual sleep, ride logs, day modes or prescribed work, and are not added into Progress totals. Planning clients should call get_recovery_summary for the current or previous week and keep both sources distinct. No inferred score, diagnosis or automatic training adjustment.
- Synthetic tests cover JSON and SSE, omitted private payload fields, failed reads, corrections, duplicate activities, isolation and the mobile view. Neither a live provider call nor a real NAS job is part of verification.
