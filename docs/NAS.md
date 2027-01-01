# Deeksha on a shared TrueNAS host

[PRIVATE_LAUNCH.md](PRIVATE_LAUNCH.md) is the runbook: installation, HTTPS, update, backup, rollback. This file explains the limits and how to find out whether Deeksha disturbs Immich.

Deeksha is a Compose project of its own, with its own database, volume and secrets. Leave Immich and its datasets untouched. This is a source repository, not a YAML-only TrueNAS app. Never make the login page public. Access from outside goes only through [the certificate gate](PRIVATE_LAUNCH.md#the-certificate-gate).

## Limits and storage

- Node has 256 MiB and half a logical CPU. PostgreSQL has 384 MiB and half a logical CPU. These are ceilings, not reservations. Check restarts and out-of-memory events before trusting them. Never run the demo as the production server.
- Node has four pooled database connections. PostgreSQL uses 64 MiB shared buffers, 2 MiB work memory per operation and 16 connections. Docker local logs rotate at 5 MB with three files per service. Database WAL target is soft. No GPU or model container is requested.
- Database files, images, logs, snapshots and backups consume separate space. The named volume lives in Docker's own storage and has no hard disk quota. Track actual usage and investigate at 5 GiB of database data. Keep adequate pool free space and configure dataset alerts. Never cap a shared Immich dataset or delete WAL manually. An independent SSD-backed app pool is preferable if already available. Use references to existing media.
- Uploaded exercise demonstrations are stored in the database, up to 5 MB each and 100 MB per account. The database backup includes them.
- Photos of food are stored in the database too, up to 1 MB each and 2 GB per account, about 0.7 GB a year for a person with six a day. The nightly dump leaves them out. They have an encrypted backup of their own, of which two are kept.
- An open Week or Groceries screen asks for changes every five seconds. The answer takes two small indexed queries unless something changed. A hidden tab or an open form asks nothing.
- Single-entry edits are incremental. A start reads the last eight weeks and what is in use, and older rows are read when a screen asks for them.
- An export (`/export`) is written while it is read, long notes one at a time, and holds one of the four database connections, for at most 15 minutes. At most two run at once.
- After importing a large history run `ANALYZE` in the database, restart the app, which does it, or wait for autovacuum. The app stays usable before that.
- A stop waits for requests in progress and then ends the server, usually in under a second. Docker ends it after ten seconds in any case.

## Compare with Immich

1. After startup settles, compare Immich photo browsing and uploads before and after starting Deeksha. Repeat during a normal import or thumbnail run using the same client and albums. Record NAS CPU, available memory, pool latency, Immich responsiveness and background job progress. CPU limits do not constrain shared disk I/O.
2. Run the two commands of step A9 in the runbook several times. If Node 24 is already available on the Docker host, `node scripts/nas-check.ts` also reports the database size. It exits unsuccessfully if either container has restarted, was killed for memory, has a different CPU or memory limit, or uses a different logging driver. Inspect the cause before continuing. Do not install Node on the appliance for this.
3. On a LAN client with Node 24, set ORIGIN to the exact private HTTPS origin without a trailing slash. Set TEST_USER and TEST_PASSWORD for a synthetic Deeksha account in the current shell only. Run `node scripts/latency.ts` from the repo. It logs in, samples 30 sequential planner reads and signs out. Remove credentials from the environment. Repeat with the same populated account under both conditions. Target a 95th percentile below 100 ms for a small household dataset. On a faster machine, under the same limits, the 95th percentile was 81 to 91 ms with one year of heavy use and 163 to 186 ms with five, so expect more on the NAS. This does not measure rendering. Check Today visually on a phone too.
4. If Immich slows materially, stop only this project with `docker compose stop` and repeat the comparison. Review storage contention before tuning memory. If memory limits cause restarts, stop the rollout. Never prune unrelated containers, volumes or images.

## Install a new version with one command

For an installation that already runs. `scripts/nas/bundle.ts` builds the image of the current commit and writes a bundle, a file to double-click and `DEPLOY.txt` to a folder outside Git. That folder holds `nas.json` with the address, a free port from 1024 up, and the app folder of the NAS, which never go into Git:

```json
{ "address": "NAS_ADDRESS", "port": 18999, "folder": "/mnt/POOL/apps/deeksha" }
```

```sh
node scripts/nas/bundle.ts FOLDER
```

This works on Windows and on a Mac with Node 24 and Docker Desktop. The image is always built for `linux/amd64`, which the NAS runs, also on a Mac with an Apple processor. Double-click `send-to-nas.cmd` on Windows and `send-to-nas.command` on a Mac.

The owner then follows `DEPLOY.txt`. One pasted line lets the NAS take one connection for three minutes and accept only the bundle with that checksum. The transfer is not encrypted, so use it at home only. The bundle holds the app, no secrets and no data.

`scripts/nas/deploy.sh` then checks the folder, the checksum, 2 GB of free space and that the running app answers. It writes `backups/before-COMMIT.dump` and reads it back, keeps the running image as `deeksha:before-COMMIT`, and starts the new one. If that does not answer within 90 seconds it starts the old one again. The last line is DONE or FAILED. `sh deploy/deploy.sh rollback` goes back later. It never changes volumes, `.env` or a Compose file, deletes no backup and restores no database. When a release changes `compose.yaml`, use the update in the runbook instead.

## OPS-02 · local rollback drill

Run `./scripts/rehearse-release.ps1 -Previous deeksha:OLDHASH -Candidate deeksha:NEWHASH` on Windows with both images and postgres:17-alpine already in Docker Desktop. The drill refuses remote engines. It creates a private internal network and disposable PostgreSQL storage, registers a synthetic account, tests sign-in after upgrade, forces a crash, starts the previous image and verifies the same login. This exercises compatibility under the NAS memory and CPU ceilings. It does not exercise TrueNAS, reconfigure the host, or run the actual installer.

For a future pull-based release, build and test on the PC or CI, publish a versioned image to a private registry, and let a NAS-side job pull a pinned digest with read-only credentials. Validate the digest, disk space and backups before activation. Keep the previous image for rollback and use expand-first database changes. This removes the inbound transfer listener but requires registry access, credential rotation and a trusted deploy job. No registry, agent or automatic updates have been configured.

The local 34667af → b7f1f44 upgrade and crash drill passed on 29 December 2026. The prior version authenticated the synthetic account again after 1.248 seconds.

## Garmin recovery (07B)

See [GARMIN.md](GARMIN.md) for release commands, account binding, the optional NAS schedule and privacy limits. Keep the import disabled on synthetic data.
