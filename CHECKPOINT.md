# Pending items completed locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Latest pushed build `53a0d26` (`D:\deeksha-release\53a0d26`). All pending non-parked local items are now done (not pushed, not deployed):

- Two-account shared activity e2e (`tests/e2e/sharedEvents.test.ts`): proved partner sees a shared Planner block on Planner/Today and loses it when unshared.
- Real bug fixed (`web/app/useAccount.ts`, `web/app/Workspace.tsx`): `putAll` and `takeOut` called `track.share()` inside `saveEntries`'s `after` callback while `running.current` was still `true`, so `POST /share` was silently dropped. Now `saveEntries` sends `shareChanges` inside the same `run()`.
- Synthetic encrypted photo backup/restore test (`tests/integration/photoBackup.test.ts`): round-trips `samplePhoto(640)` through `openssl cms -encrypt/-decrypt -binary -stream -outform DER -aes-256-gcm` matching `scripts/backup.sh` with a temporary self-signed key.
- Repo restructuring plan (`docs/RESTRUCTURING.md`): phased, domain-grouped target layout for the 36 flat files in `src/`, preserving `scripts/structure.ts` and `web/features/`.
- Updated `tests/unit/historyStore.test.ts` eviction assertions to match `unused = 5` from `cd12cee`.

Changed paths: `web/app/{Workspace,useAccount}.ts*`, `tests/e2e/sharedEvents.test.ts`, `tests/integration/photoBackup.test.ts`, `tests/unit/historyStore.test.ts`, `docs/RESTRUCTURING.md`, `CHECKPOINT.md`, `CLAUDE.md`.

Verified locally: `npm run check` (300 files, 0 structure problems), `npm run build`, `npm run check:bundle` (736,298 / 740,000; 265,684 / 268,000 gzip; first-load 307,601 / 308,000; largest screen 36,080 / 45,000), `npm test` (380/382 before the 2 `historyStore` updates; `historyStore.test.ts` 15/15 after), `tests/integration/photoBackup.test.ts` passed (325 ms), `tests/e2e/sharedEvents.test.ts` passed, and full `npm run test:e2e` (192/194 passed; `refresh.test.ts:102` passed on rerun; `garmin.test.ts:42` had a pre-existing sub-pixel tab `y` diff of ~1.4 px during transition).

Still owner-side or parked: explicit approval to push and build/deploy NAS release; running Garmin cron check and older `training_readiness` fills on TrueNAS; real owner-key photo restore drill on NAS; NAS warning emails and Google Calendar (parked).
