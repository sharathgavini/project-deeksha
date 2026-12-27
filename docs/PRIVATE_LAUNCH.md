# Private launch

What has to be true before two people use Deeksha every day, and the order in which to get there. These are instructions. Nothing here has been deployed. [NAS.md](NAS.md) explains the limits and how to compare with Immich.

**State on 27 December 2026: ready for review, not for real data.** The review by Codex and the checks on the NAS are open. Until those pass, use only made-up records.

## Checked in the cloud, with synthetic data

| Check | How |
| --- | --- |
| Every automated check | See CHECKPOINT.md for the counts. Node 24, Chromium |
| An ordinary week of two people | `tests/e2e/dailyUse.test.ts`: capture, weekly plan, removal and restore, moving a task, study and recall, ride, gym, rehab, sleep, shared meal, groceries, private food, Progress, older days |
| Accounts apart | The same file and `tests/integration`: screens, reads, history, removed entries, search and export |
| The real image | Built from `Dockerfile`, started from `compose.yaml` with its limits, PostgreSQL 17 |
| Upgrade from ENG-07 | Five years of records, about 57,000 rows. Every row was the same before and after |
| Restart, and `down` followed by `up` | The same rows, and the session was still signed in |
| Rollback to ENG-07 and forward again | The old version read and saved. What was removed was hidden again afterwards |
| Backup and restore | `pg_dump -Fc`, restored to a second, empty database. Every row was the same |
| Memory | No restart and no out-of-memory event under the limits. Numbers in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) |

The cloud machine has a faster processor and disk than the NAS. Its times are no promise for the NAS.

## Still blocking

1. The review by Codex.
2. A backup from the NAS, restored elsewhere and looked at.
3. The limits, times and Immich on the NAS itself, steps 6 to 9 below.
4. HTTPS on the private address, tried from the PC and both phones.
5. Edge on Windows: `npm run verify` on the PC. Safari on an iPhone: the list below.

## What the NAS needs

- Docker with Compose, and an amd64 processor for the image as built below.
- Room for the image (about 0.35 GB), PostgreSQL's image (about 0.45 GB), the database and several backups. Five years of synthetic use without uploads took 43 MB, and 160 MB with PostgreSQL's own files.
- 640 MiB of memory that Immich does not need at its busiest. The limits are ceilings.
- A private HTTPS address and a proxy on the same host that forwards to `127.0.0.1:8787`, passes the `Origin` header on, accepts bodies of 5 MB, allows an answer to take 15 minutes (`/export`) and compresses JSON. Not reachable from the internet.
- A clock that is right. "Today" comes from the device in Indian time, sessions from the server.

## The database

- PostgreSQL 17, in the volume `records`. The app creates and extends its tables at each start. There is no separate migration command.
- From ENG-07 to FIX-02: one column, `entries.removed`, empty for all existing rows, and one partial index. No row is rewritten.
- From a version before ENG-07: eight more indexes, under a second for five years of data in the cloud. Pages that are open have to be reloaded.
- From the first planner versions, before entries had their own table: entries are moved. Those versions cannot read the result. Going back needs the backup.
- Never change the major version of PostgreSQL by editing the tag. It needs a dump and a restore.

## Order of work

1. **Review.** Codex approves the branch. The owner decides on the merge.
2. **PC.** Check out the approved commit. `npm ci`, then `npm run verify`.
3. **Image.** On the PC:

   ```sh
   docker buildx build --platform linux/amd64 --load -t deeksha:local -t deeksha:COMMIT .
   docker save -o deeksha-image.tar deeksha:local deeksha:COMMIT
   ```

   Write the commit in place of `COMMIT`. This tag is what a rollback uses.
4. **Folder.** Copy the image, `compose.yaml` and `.env.example` to a folder of its own on the NAS. An update keeps the folder and its name, since the volume is named after it.
5. **Settings.** On a first installation copy `.env.example` to `.env` and make it readable by you alone (`chmod 600 .env`). `DB_PASSWORD` and `INVITE`: two different random values of 32 or more letters and digits. `ORIGIN`: the exact HTTPS address without a slash at the end. `DB_PASSWORD` counts only when the volume is created, so do not change it later in this file alone.
6. **Backup.** On an update, take and check a backup first, as below.
7. **Start.**

   ```sh
   docker load -i deeksha-image.tar
   docker compose config --quiet
   docker compose up -d --no-build
   docker compose ps
   docker compose logs app
   ```

8. **Try it with two made-up accounts.** The three lists below: apart, restart, devices.
9. **Measure.** Follow "Verify under normal and busy conditions" in [NAS.md](NAS.md). Stop the rollout if Immich slows down, a container restarts or memory runs out.
10. **Start clean.** The made-up accounts cannot be removed in the app (F29). If this installation has never held real data, and only then, begin again under a new folder name, so with a new volume. Keep the old volume until the new one has a tested backup.
11. **Real accounts**, as below, then a first backup and a first restore of it.
12. **One week in parallel.** Keep the previous way of planning for a week, with a backup every night. Import older history only after that.

## Backup and restore

```sh
docker compose exec -T db pg_dump -U deeksha -Fc deeksha > deeksha-DATE.dump
```

It holds both accounts, the household and uploaded files. It is not encrypted. Keep it outside the repository, readable by you alone, with a copy on another machine. Suggested: every night outside the photo import, seven daily and four weekly copies. No automatic backup is part of the app.

A backup counts only once it was restored. This leaves the real database alone:

```sh
docker compose exec -T db createdb -U deeksha restored
docker compose exec -T db pg_restore -U deeksha -d restored --exit-on-error < deeksha-DATE.dump
docker compose exec -T db psql -U deeksha -d restored -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM records) records"
```

Compare the counts with the same question to the database `deeksha`. Then remove the copy, and check the name twice: `docker compose exec -T db dropdb -U deeksha restored`.

To use a backup for real, restore it as `restored` as above, then swap the two. This was tried in the cloud:

```sh
docker compose stop app
docker compose exec -T db psql -U deeksha -d postgres -c "ALTER DATABASE deeksha RENAME TO damaged" -c "ALTER DATABASE restored RENAME TO deeksha"
docker compose up -d --no-build
```

Keep `damaged` until all is checked. The JSON export in Progress is for reading. It cannot be restored (F19).

## Restart and persistence

1. Note three entries, one ride with numbers and one grocery tick.
2. `docker compose restart`, reload the page: all there, still signed in.
3. `docker compose down`, then `docker compose up -d --no-build`: the same. **Never `down -v`.** It deletes the volume.
4. Restart the NAS once at a quiet time. Both containers come back by themselves.

## Accounts apart

With two accounts on two devices, in one household:

1. Each writes a task, a food log and a symptom with a word that nobody else uses, and removes one task.
2. Each searches for the other's words, and looks at Removed entries, Health and Progress. Nothing of the other appears.
3. Each exports from Progress and searches the file for the other's words. Only shared meals and groceries may appear.
4. A shared meal and a grocery tick show for both within about ten seconds.
5. Sign out on one device. Back does not show private data after a reload.

## PC

- Edge and Chrome, light and dark. The address shows a valid certificate.
- Reach everything with the keyboard: add, open, remove, Undo, restore.
- Leave the page open over midnight. Today shows the new day.
- Export downloads a file that opens as JSON.

## iPhone

Safari was never tested. Look at these first, on both phones:

- Sign in, and still signed in the next morning. Sessions last seven days, then the password is asked again.
- The bottom bar is not covered by Safari's own bar or the home indicator, also with the keyboard open.
- Date and time fields, and numbers with a decimal comma or point.
- Lock the phone on Today in the evening and unlock it in the morning: the new day. The same with a half-written entry: it is still there, and the day follows after saving.
- Remove a task, tap Undo. Remove it again, restore it from Removed entries.
- Tick groceries together with the other phone, and once in a shop with a weak connection.
- Add to Home Screen opens the page. There is no offline use and no notification.

## Accounts and household

1. Each person opens the address on their own device and chooses Use invitation: a name of two or more letters or digits, a password of 12 or more characters from a password manager, and the value of `INVITE`.
2. There is no way to change or recover a password in the app yet (F29). Losing it needs work in the database.
3. One person opens the shared week in Food and chooses Start a household, then Invite your partner, which shows a code. It works once, for one day. The other enters it in the same place under I have a code.
4. After both have joined, put a new value in `INVITE` and run `docker compose up -d --no-build`, so the old one is of no use.
5. Look through the templates in Planner (Edit template) before confirming the first week.

## Going back

The volume stays in both cases.

- **To the version before FIX-02.** Load or tag the image of that version as `deeksha:local` and run `docker compose up -d --no-build`. No restore is needed. Removed entries show again in the old version and are hidden again after the next update. Reload open pages.
- **To a version from before a data move, or after damage.** Restore the backup from before the update, as above. What was written since then is lost, so export first if the app still answers.
- **Immich suffers.** `docker compose stop` in this folder only. Never prune images or volumes on this host.

## Known limits

- Conflicts are refused, not merged. The second device to save sees the change of the first and tries again. Private data does not refresh by itself (F13).
- Closing a form with typed text loses it without a question (F9).
- Rehab in Progress can read 100% although sessions were skipped (F10). The rule is for the owner to define.
- Recall ends after day 30 (F17).
- Removed entries are kept for good.
- All topics are loaded at the start and grow with use.
- An export that breaks off while it downloads shows only in the browser.
- No notifications, no offline use, no monthly recurrence, no automatic backup.
- Uploads for exercises are still there, although the plan is to replace them (02A).
