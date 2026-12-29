# 07B · Garmin archive to Deeksha

This opt-in NAS job reads the existing Garmin MCP archive. It does not trigger Garmin Connect login, run sync_now, change Garmin configuration or use any AI credits. Leave the existing Garmin archive refresh in place. Import after it finishes. The job uses two read-only tools, get_recovery_for_date and get_activities_by_date_range, through the Garmin container's loopback MCP endpoint. The existing MCP_BEARER_TOKEN stays inside that process environment. No browser cookie, OAuth refresh token, public URL or extra listening port is required.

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

## Enable only after private launch

**Do not run on the synthetic stack.** A real import stores private health data in the selected account and regular database backups. An existing planning grant can read it. An application rollback does not remove already stored data. Review account access, backup policy and planning grants first. The imported data is separate from the private JSON export. Only full database backup covers it.

The host needs bash, flock and Docker access. The expected names are garmin-mcp and deeksha-app-1. One source maps to one personal account. Never schedule this same archive for a second person. In the trusted TrueNAS shell, after verifying the installed release:

```sh
cd /mnt/scg_pool_1/apps/deeksha
docker compose exec -T db psql -U deeksha -d deeksha -c 'SELECT id,name FROM users ORDER BY id'
docker exec garmin-mcp node -e 'if (!process.env.MCP_BEARER_TOKEN) process.exit(1); console.log("Garmin bearer configured")'
```

Stop if the credential is missing. Do not print it. If both checks succeed, install the two reviewed scripts in a private folder outside the image. Copy them again when upgrading the bridge. Run only scripts from a trusted build because the reader runs inside the Garmin container.

```sh
cd /mnt/scg_pool_1/apps/deeksha
install -d -m 700 garmin-job
docker cp deeksha-app-1:/app/scripts/nas/garmin.sh garmin-job/
docker cp deeksha-app-1:/app/scripts/nas/garmin.mjs garmin-job/
bash garmin-job/garmin.sh ACCOUNT_ID 'EXACT_USERNAME'
```

Replace both placeholders with your own Deeksha numeric ID and exact stored username. Both must match. A successful run prints counts only. Open Health → Recovery and compare a known day with Garmin. Confirm another account has no readings. If the first run fails, fix the cause before scheduling. Do not weaken authentication or publish a new port.

In TrueNAS Cron Jobs, run as a trusted user that can access Docker and the private folder. Suggested local schedule 06:15, 13:15 and 21:15 if those follow the upstream sync. Set minute 15, hours 6,13,21 and every day. Keep failure reporting enabled.

```sh
bash /mnt/scg_pool_1/apps/deeksha/garmin-job/garmin.sh ACCOUNT_ID 'EXACT_USERNAME'
```

Disable the cron job before rollback or to pause imports. No additional daemon runs. Changes to the Garmin container, port, bearer mode or tool schema require revalidation.

## Data and limits

- Seven India dates per run, one request at a time. Source timestamps and GPS tracks are not copied. The date shown as checked is the archive read time, not proof that the watch synced.
- Up to 500 activities per run. The view returns up to 50 per day. A truncated, malformed, empty or failed batch aborts. Missing metrics display as unknown. A later non-null measurement updates the existing value. A blank does not erase a previous reading. An upstream deletion is not propagated. Activities are deduplicated by ID and can move to a corrected day.
- The owner and date index bounds history reads. A single SQL statement updates both stores. Imported summaries are retained in the database. They do not overwrite manual sleep, ride logs, day modes or prescribed work, and are not added into Progress totals. Planning clients should call get_recovery_summary for the current or previous week and keep both sources distinct. No inferred score, diagnosis or automatic training adjustment.
- Synthetic tests cover JSON and SSE, omitted private payload fields, failed reads, corrections, duplicate activities, isolation and the mobile view. Neither a live provider call nor a real NAS job is part of verification.
